#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadDeps } from "./deps.mjs";
import {
  auditDocument,
  collectMermaidBlocks,
  loadBrandingFile,
  parseDocument,
} from "./markdown-parser.mjs";
import { renderMermaidBlocks } from "./mermaid-renderer.mjs";
import { buildDocxBuffer } from "./docx-builder.mjs";
import { detectTemplateFeatures, mergeWithTemplate } from "./template-merger.mjs";
import {
  convertDocxToPdfWithLibreOffice,
  convertHtmlToPdfWithBrowser,
  findBrowser,
  findLibreOffice,
  renderHtmlDocument,
} from "./pdf-builder.mjs";
import { formatInspectReport, inspectDocx } from "./inspect-doc.mjs";
import { writeSampleTemplate } from "./create-sample-template.mjs";

function printHelp() {
  console.log(`Boring Documentation Skills — Word (.docx) & PDF (.pdf) Exporter

Usage:
  node scripts/export-doc.mjs <input.md> [options]
  node scripts/export-doc.mjs --inspect <example.docx> [--json]
  node scripts/export-doc.mjs --create-template <corporate-template.docx>

Options:
  --format <docx|pdf|both>       Output format (default: both)
  --out <path>                   Output file path or directory (default: same dir as input)
  --branding <file.yaml>         YAML branding config (logo, colors, font, header/footer)
  --template <file.docx>         Corporate .docx template or reference .docx example
  --template-mode <mode>         auto | placeholder | replace-body (default: auto)
  --no-cover                     Omit generated cover page
  --keep-cover                   Keep generated cover page even in placeholder template mode
  --pdf-engine <engine>          auto | html | libreoffice (default: auto)
  --check                        Audit Markdown (frontmatter, images, [TBD], MOP sections)
  --inspect <file.docx>          Inspect reference .docx structure, tables, theme, placeholders
  --json                         Output JSON for --inspect or --check
  --create-template <file.docx>  Write a starter corporate-template.docx
  -h, --help                     Show this help message
`);
}

function parseArgs(argv) {
  const args = {
    input: null,
    format: "both",
    out: null,
    branding: null,
    template: null,
    templateMode: "auto",
    noCover: false,
    keepCover: false,
    pdfEngine: "auto",
    check: false,
    inspect: null,
    json: false,
    createTemplate: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") args.help = true;
    else if (a === "--check") args.check = true;
    else if (a === "--json") args.json = true;
    else if (a === "--no-cover") args.noCover = true;
    else if (a === "--keep-cover") args.keepCover = true;
    else if (a === "--format" && argv[i + 1]) args.format = argv[++i].toLowerCase();
    else if (a === "--out" && argv[i + 1]) args.out = argv[++i];
    else if (a === "--branding" && argv[i + 1]) args.branding = argv[++i];
    else if (a === "--template" && argv[i + 1]) args.template = argv[++i];
    else if (a === "--template-mode" && argv[i + 1]) args.templateMode = argv[++i].toLowerCase();
    else if (a === "--pdf-engine" && argv[i + 1]) args.pdfEngine = argv[++i].toLowerCase();
    else if (a === "--inspect" && argv[i + 1]) args.inspect = argv[++i];
    else if (a === "--create-template" && argv[i + 1]) args.createTemplate = argv[++i];
    else if (a.startsWith("-")) {
      throw new Error(`Unknown option: ${a}`);
    } else if (!args.input) {
      args.input = a;
    } else {
      throw new Error(`Unexpected extra argument: ${a}`);
    }
  }
  return args;
}

function resolveOutputPaths(inputPath, outArg, format) {
  const inputAbs = path.resolve(inputPath);
  const stem = path.basename(inputAbs, path.extname(inputAbs));
  const wantDocx = format === "docx" || format === "both";
  const wantPdf = format === "pdf" || format === "both";

  if (!outArg) {
    const dir = path.dirname(inputAbs);
    return {
      docxPath: wantDocx ? path.join(dir, `${stem}.docx`) : null,
      pdfPath: wantPdf ? path.join(dir, `${stem}.pdf`) : null,
    };
  }

  const outAbs = path.resolve(outArg);
  const ext = path.extname(outAbs).toLowerCase();
  const isFileTarget =
    (ext === ".docx" || ext === ".pdf") &&
    !(wantDocx && wantPdf);

  if (isFileTarget) {
    return {
      docxPath: wantDocx ? outAbs : null,
      pdfPath: wantPdf ? outAbs : null,
    };
  }

  fs.mkdirSync(outAbs, { recursive: true });
  return {
    docxPath: wantDocx ? path.join(outAbs, `${stem}.docx`) : null,
    pdfPath: wantPdf ? path.join(outAbs, `${stem}.pdf`) : null,
  };
}

function printAuditReport(audit, asJson) {
  if (asJson) {
    console.log(JSON.stringify(audit, null, 2));
    return;
  }
  console.log(`Audit: ${audit.file}`);
  console.log(
    `Stats: ${audit.stats.headings} headings | ${audit.stats.tables} tables | ${audit.stats.figures} figures | ${audit.stats.mermaidBlocks} mermaid | ${audit.stats.words} words`
  );
  console.log(`Errors: ${audit.errors.length} | Warnings: ${audit.warnings.length} | [TBD]: ${audit.tbdCount}`);

  if (audit.errors.length > 0) {
    console.log("\nERRORS:");
    for (const e of audit.errors) console.log(`  - ${e}`);
  }
  if (audit.warnings.length > 0) {
    console.log("\nWARNINGS:");
    for (const w of audit.warnings) console.log(`  - ${w}`);
  }
  if (audit.tbdItems.length > 0) {
    console.log("\nOPEN [TBD] MARKERS:");
    for (const t of audit.tbdItems) {
      console.log(`  - Line ${t.line}: ${t.marker}  (${t.context})`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const { docx, marked, yaml, JSZip, mermaidBundlePath } = await loadDeps({ quiet: args.json });

  if (args.createTemplate) {
    const out = await writeSampleTemplate(args.createTemplate, { docx });
    console.log(`Created starter corporate template: ${out}`);
    return;
  }

  if (args.inspect) {
    const report = await inspectDocx(args.inspect, { JSZip });
    if (args.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(formatInspectReport(report));
    }
    return;
  }

  if (!args.input) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  if (!["docx", "pdf", "both"].includes(args.format)) {
    throw new Error(`Invalid --format '${args.format}'. Expected docx, pdf, or both.`);
  }
  if (!["auto", "placeholder", "replace-body"].includes(args.templateMode)) {
    throw new Error(
      `Invalid --template-mode '${args.templateMode}'. Expected auto, placeholder, or replace-body.`
    );
  }
  if (!["auto", "html", "libreoffice"].includes(args.pdfEngine)) {
    throw new Error(
      `Invalid --pdf-engine '${args.pdfEngine}'. Expected auto, html, or libreoffice.`
    );
  }

  const inputAbs = path.resolve(args.input);
  if (!fs.existsSync(inputAbs)) {
    throw new Error(`Input file not found: ${inputAbs}`);
  }
  const markdown = fs.readFileSync(inputAbs, "utf8");
  const cliBranding = args.branding ? loadBrandingFile(args.branding, yaml) : {};
  const parsed = parseDocument(markdown, inputAbs, { marked, yaml, cliBranding });

  if (args.check) {
    const audit = auditDocument(parsed, inputAbs);
    printAuditReport(audit, args.json);
    if (!audit.ok) process.exitCode = 1;
    return;
  }

  const { docxPath, pdfPath } = resolveOutputPaths(inputAbs, args.out, args.format);
  const templateBuffer = args.template ? fs.readFileSync(path.resolve(args.template)) : null;

  let resolvedTemplateMode = null;
  let templateHasTocSdt = false;
  let templateHasFrontMatter = false;
  if (templateBuffer) {
    const tplFeatures = await detectTemplateFeatures(templateBuffer, JSZip, args.templateMode);
    resolvedTemplateMode = tplFeatures.mode;
    templateHasTocSdt = tplFeatures.hasTocSdt;
    templateHasFrontMatter = tplFeatures.hasFrontMatter;
  }

  // Avoid double cover pages when injecting into a corporate placeholder template
  const effectiveNoCover = args.noCover
    ? true
    : args.keepCover
      ? false
      : resolvedTemplateMode === "placeholder";

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "boring-docs-export-"));
  const warnings = [];
  const mermaidImages = new Map();

  try {
    // Render Mermaid diagrams into high-DPI monochrome PNGs (headless browser + local mermaid.js, fallback mmdc)
    const mermaidBlocks = collectMermaidBlocks(parsed.blocks);
    if (mermaidBlocks.length > 0) {
      const mRes = await renderMermaidBlocks(mermaidBlocks, path.join(tmpDir, "mermaid"), {
        mermaidBundlePath,
        branding: parsed.metadata.branding,
      });
      for (const [idx, pngPath] of mRes.images.entries()) {
        mermaidImages.set(idx, pngPath);
      }
      warnings.push(...mRes.warnings);
    }

    const wantLibreOfficePdf =
      Boolean(pdfPath) &&
      (args.pdfEngine === "libreoffice" ||
        (args.pdfEngine === "auto" && Boolean(templateBuffer) && Boolean(findLibreOffice())));

    const needDocxBuffer = Boolean(docxPath) || wantLibreOfficePdf;
    let finalDocxBuffer = null;
    let writtenDocxPath = null;

    if (needDocxBuffer) {
      const innerDocx = await buildDocxBuffer(parsed, {
        docx,
        mermaidImages,
        options: {
          noCover: effectiveNoCover,
          noFrontMatter: templateHasFrontMatter,
          bareTocForTemplate: templateHasTocSdt,
        },
      });

      if (templateBuffer) {
        const merged = await mergeWithTemplate(templateBuffer, innerDocx, parsed.metadata, {
          JSZip,
          templateMode: resolvedTemplateMode,
        });
        finalDocxBuffer = merged.buffer;
        resolvedTemplateMode = merged.mode;
      } else {
        finalDocxBuffer = innerDocx;
      }

      if (docxPath) {
        fs.mkdirSync(path.dirname(docxPath), { recursive: true });
        fs.writeFileSync(docxPath, finalDocxBuffer);
        writtenDocxPath = docxPath;
      }
    }

    let pdfResult = null;
    if (pdfPath) {
      if (wantLibreOfficePdf) {
        const srcDocx = writtenDocxPath || path.join(tmpDir, "temp-for-pdf.docx");
        if (!writtenDocxPath) {
          fs.writeFileSync(srcDocx, finalDocxBuffer);
        }
        pdfResult = convertDocxToPdfWithLibreOffice(srcDocx, pdfPath);
      } else {
        const html = renderHtmlDocument(parsed, {
          mermaidImages,
          options: { noCover: effectiveNoCover, noFrontMatter: false },
        });
        pdfResult = convertHtmlToPdfWithBrowser(html, pdfPath);
        if (!pdfResult) {
          // Fallback to LibreOffice if no Chromium/Edge browser is installed
          if (findLibreOffice()) {
            warnings.push("No Chrome/Edge browser found; falling back to LibreOffice PDF conversion.");
            const srcDocx = writtenDocxPath || path.join(tmpDir, "temp-for-pdf.docx");
            if (!writtenDocxPath) {
              const fallbackBuf = await buildDocxBuffer(parsed, {
                docx,
                mermaidImages,
                options: { noCover: effectiveNoCover, noFrontMatter: false },
              });
              fs.writeFileSync(srcDocx, fallbackBuf);
            }
            pdfResult = convertDocxToPdfWithLibreOffice(srcDocx, pdfPath);
          } else {
            throw new Error(
              "No PDF renderer available. Install Google Chrome/Microsoft Edge or LibreOffice."
            );
          }
        }
      }
    }

    const audit = auditDocument(parsed, inputAbs);
    console.log("Export completed successfully:");
    if (writtenDocxPath) {
      const sz = fs.statSync(writtenDocxPath).size;
      console.log(
        `  DOCX: ${writtenDocxPath} (${sz} bytes)${
          resolvedTemplateMode ? ` [template-mode=${resolvedTemplateMode}]` : ""
        }`
      );
    }
    if (pdfResult) {
      const sz = fs.statSync(pdfResult.path).size;
      console.log(`  PDF : ${pdfResult.path} (${sz} bytes) [engine=${pdfResult.engine}]`);
    }
    if (audit.tbdCount > 0) {
      console.log(`  Note: ${audit.tbdCount} open [TBD] marker(s) remain in document.`);
    }
    const uniqueWarnings = [...new Set(warnings)];
    if (uniqueWarnings.length > 0) {
      console.log("Warnings:");
      for (const w of uniqueWarnings) console.log(`  - ${w}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`ERROR: ${err?.message || err}`);
  process.exit(1);
});
