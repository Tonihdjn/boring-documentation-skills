#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadDeps } from "../engine/deps.mjs";
import { parseDocument } from "../engine/markdown-parser.mjs";
import { renderHtmlDocument } from "../engine/pdf-builder.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SKILLS_DIR = path.join(ROOT, "skills");
const runExportTest = process.argv.includes("--export-test");

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function runNode(scriptPath, args = [], cwd = ROOT) {
  const res = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    stdio: "pipe",
    encoding: "utf8",
    timeout: 180000,
  });
  return res;
}

function extractFrontmatter(content) {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  return m ? m[1] : null;
}

function validateSkillSpec(skills, yaml) {
  console.log("\n[1/3] Validating Agent Skills spec (agentskills.io) & internal links...");
  for (const skill of skills) {
    const skillDir = path.join(SKILLS_DIR, skill);
    const skillMdPath = path.join(skillDir, "SKILL.md");
    assert(fs.existsSync(skillMdPath), `Missing ${skill}/SKILL.md`);

    const content = fs.readFileSync(skillMdPath, "utf8");
    const rawFm = extractFrontmatter(content);
    assert(rawFm, `${skill}/SKILL.md missing YAML frontmatter`);

    const fm = yaml.load(rawFm);
    assert(fm && typeof fm === "object", `${skill}/SKILL.md invalid YAML frontmatter`);
    assert(fm.name === skill, `${skill}/SKILL.md name '${fm.name}' must match folder '${skill}'`);
    assert(
      /^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name) && fm.name.length <= 64,
      `${skill}/SKILL.md name violates kebab-case / 64-char limit`
    );
    assert(
      typeof fm.description === "string" && fm.description.trim().length > 20 && fm.description.length <= 1024,
      `${skill}/SKILL.md description must be 21..1024 chars (got ${String(fm.description || "").length})`
    );
    if (fm.compatibility) {
      assert(String(fm.compatibility).length <= 500, `${skill}/SKILL.md compatibility exceeds 500 chars`);
    }

    // Verify referenced local paths (skip dynamic template-<mode>.md globs)
    const refMatches = content.matchAll(/`((?:references|assets|scripts)\/[a-zA-Z0-9._/-]+)`/g);
    const checked = new Set();
    for (const m of refMatches) {
      const rel = m[1];
      if (rel.includes("<") || rel.includes("*") || checked.has(rel)) continue;
      checked.add(rel);
      const target = path.join(skillDir, rel);
      assert(fs.existsSync(target), `${skill}/SKILL.md references missing file: ${rel}`);
    }

    console.log(`  OK: ${skill} (desc ${fm.description.length} chars, ${checked.size} referenced paths verified)`);
  }
}

function validateSyncParity() {
  console.log("\n[2/3] Checking engine -> skills sync parity...");
  const res = runNode(path.join(ROOT, "tools", "sync-skills.mjs"), ["--check"]);
  if (res.status !== 0) {
    throw new Error(`Sync parity check failed:\n${res.stderr || res.stdout}`);
  }
  console.log(`  OK: ${res.stdout.trim()}`);
}

function verifyXmlWellFormed(xml, label) {
  // Lightweight structural sanity check: XML prolog / root open-close & balanced key OOXML tags
  assert(xml && xml.trim().length > 0, `${label}: empty XML`);
  const tagsToBalance = ["w:document", "w:body", "w:tbl", "w:tr", "w:tc", "w:p", "w:r", "w:sdt", "w:sdtContent", "w:numbering", "w:abstractNum", "w:num", "Relationships"];
  for (const tag of tagsToBalance) {
    const opens = (xml.match(new RegExp(`<${tag}(?:\\s[^>]*?)?>`, "g")) || []).filter(
      (s) => !s.endsWith("/>")
    ).length;
    const closes = (xml.match(new RegExp(`</${tag}>`, "g")) || []).length;
    assert(opens === closes, `${label}: unbalanced <${tag}> (open=${opens}, close=${closes})`);
  }
}

const LEGACY_BLUE_COLORS = ["0EA5E9", "1B365D", "3B6998", "0563C1"];

async function assertNoLegacyColors(zip, docxPath) {
  const filesToCheck = ["word/document.xml", "word/styles.xml"];
  for (const f of Object.keys(zip.files)) {
    if (/^word\/(header|footer)\d*\.xml$/i.test(f)) filesToCheck.push(f);
  }
  for (const f of filesToCheck) {
    const entry = zip.file(f);
    if (!entry) continue;
    const xml = await entry.async("string");
    for (const hex of LEGACY_BLUE_COLORS) {
      assert(
        !new RegExp(hex, "i").test(xml),
        `Legacy blue color '#${hex}' found in ${path.basename(docxPath)}:${f}`
      );
    }
  }
}

async function assertDocxIntegrity(docxPath, JSZip, { expectNoPlaceholders = false, expectMonochrome = false, expectTocBefore = null, expectSingleToc = false, expectPopulatedToc = false } = {}) {
  const buf = fs.readFileSync(docxPath);
  assert(buf.length > 2000, `DOCX too small (${buf.length} bytes): ${docxPath}`);
  const zip = await JSZip.loadAsync(buf);

  const docFile = zip.file("word/document.xml");
  assert(docFile, `Missing word/document.xml in ${docxPath}`);
  const docXml = await docFile.async("string");
  verifyXmlWellFormed(docXml, `${path.basename(docxPath)}:word/document.xml`);

  if (expectMonochrome) {
    await assertNoLegacyColors(zip, docxPath);
  }

  if (expectSingleToc) {
    const tocCount = (docXml.match(/<w:sdt(?:\s|>)/g) || []).length;
    assert(tocCount === 1, `Expected exactly 1 TOC <w:sdt> in ${docxPath}, found ${tocCount}`);
  }

  if (expectTocBefore) {
    const tocPos = docXml.search(/<w:sdt(?:\s|>)/);
    const markerPos = docXml.indexOf(expectTocBefore);
    assert(tocPos !== -1, `Missing TOC <w:sdt> in ${docxPath}`);
    assert(markerPos !== -1, `Missing marker '${expectTocBefore}' in ${docxPath}`);
    assert(
      tocPos < markerPos,
      `Expected TOC <w:sdt> (pos ${tocPos}) before '${expectTocBefore}' (pos ${markerPos}) in ${docxPath}`
    );
  }

  if (expectPopulatedToc) {
    assert(
      docXml.includes("_Toc1") || docXml.includes("_GenToc1"),
      `Expected populated TOC bookmark '_Toc1' or '_GenToc1' in ${docxPath}`
    );
  }

  if (expectNoPlaceholders) {
    // Check visible text of paragraphs for leftover metadata/content placeholders
    const allXmls = [docXml];
    for (const f of Object.keys(zip.files)) {
      if (/^word\/(header|footer)\d*\.xml$/i.test(f)) {
        const x = await zip.file(f).async("string");
        verifyXmlWellFormed(x, `${path.basename(docxPath)}:${f}`);
        allXmls.push(x);
      }
    }
    for (const x of allXmls) {
      const textOnly = (x.match(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g) || [])
        .map((s) => s.replace(/<[^>]+>/g, ""))
        .join(" ");
      for (const marker of [
        "{{TITLE}}",
        "{{DOC_ID}}",
        "{{CONTENT}}",
        "{{VERSION}}",
        "{{AUTHOR}}",
        "{{REV_VERSION}}",
        "{{REV_DATE}}",
        "{{REV_AUTHOR}}",
        "{{REV_DESCRIPTION}}",
      ]) {
        assert(!textOnly.includes(marker), `Leftover placeholder '${marker}' found in ${docxPath}`);
      }
    }
  }

  // Verify relationship IDs referenced in document.xml exist in word/_rels/document.xml.rels
  const relsFile = zip.file("word/_rels/document.xml.rels");
  assert(relsFile, `Missing word/_rels/document.xml.rels in ${docxPath}`);
  const relsXml = await relsFile.async("string");
  verifyXmlWellFormed(relsXml, `${path.basename(docxPath)}:document.xml.rels`);

  const relMap = new Map();
  for (const m of relsXml.matchAll(/<Relationship\b[^>]*\/>/g)) {
    const id = (m[0].match(/\bId="([^"]+)"/) || [])[1];
    const target = (m[0].match(/\bTarget="([^"]+)"/) || [])[1];
    const targetMode = (m[0].match(/\bTargetMode="([^"]+)"/) || [])[1];
    if (id) relMap.set(id, { target, targetMode });
  }

  for (const m of docXml.matchAll(/\b(?:r:embed|r:id)="([^"]+)"/g)) {
    const rid = m[1];
    assert(relMap.has(rid), `Broken relationship ID '${rid}' in ${docxPath}`);
    const info = relMap.get(rid);
    if (info.targetMode !== "External" && info.target) {
      const zipPath = info.target.startsWith("/")
        ? info.target.slice(1)
        : `word/${info.target}`;
      assert(zip.file(zipPath), `Missing relationship target '${zipPath}' for '${rid}' in ${docxPath}`);
    }
  }

  // OOXML numbering schema order: all <w:abstractNum> MUST precede first <w:num>
  const numFile = zip.file("word/numbering.xml");
  if (numFile) {
    const numXml = await numFile.async("string");
    verifyXmlWellFormed(numXml, `${path.basename(docxPath)}:numbering.xml`);
    const lastAbs = numXml.lastIndexOf("</w:abstractNum>");
    const firstNumMatch = numXml.match(/<w:num(?:\s|>)/);
    if (lastAbs !== -1 && firstNumMatch) {
      assert(
        lastAbs < firstNumMatch.index,
        `Invalid OOXML numbering.xml order in ${docxPath}: <w:abstractNum> appears after <w:num>`
      );
    }
  }
}

function assertBorderlessCoverTable(docXml, label) {
  const start = docXml.search(/<w:tbl(?:\s|>)/);
  assert(start !== -1, `${label}: missing cover layout <w:tbl>`);
  let depth = 0;
  let pos = start;
  let end = -1;
  while (pos < docXml.length) {
    const nextOpen = docXml.indexOf("<w:tbl", pos + 1);
    const nextClose = docXml.indexOf("</w:tbl>", pos);
    if (nextClose === -1) break;
    if (
      nextOpen !== -1 &&
      nextOpen < nextClose &&
      [">", " ", "\t", "\r", "\n"].includes(docXml[nextOpen + 6])
    ) {
      depth += 1;
      pos = nextOpen + 6;
    } else {
      if (depth === 0) {
        end = nextClose + "</w:tbl>".length;
        break;
      }
      depth -= 1;
      pos = nextClose + "</w:tbl>".length;
    }
  }
  assert(end !== -1, `${label}: unclosed cover layout <w:tbl>`);
  const coverTbl = docXml.slice(start, end);
  const tcBorders = coverTbl.match(/<w:tcBorders>[\s\S]*?<\/w:tcBorders>/g) || [];
  for (const b of tcBorders) {
    assert(
      !/w:val="single"/i.test(b),
      `${label}: cover layout table must not have single cell/frame border: ${b}`
    );
  }
}

async function runExportTests(skills, JSZip, { marked, yaml }) {
  console.log("\n[3/3] Running end-to-end export, inspect, branding, and template-merge tests...");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "boring-docs-test-"));

  try {
    // A. --check on every template markdown across all 4 skills + zero > [! callout markers
    for (const skill of skills) {
      const skillDir = path.join(SKILLS_DIR, skill);
      const exporter = path.join(skillDir, "scripts", "export-doc.mjs");
      const templates = fs
        .readdirSync(path.join(skillDir, "assets"))
        .filter((f) => f.endsWith(".md"));
      assert(templates.length > 0, `No markdown templates in ${skill}/assets/`);
      for (const tpl of templates) {
        const tplPath = path.join(skillDir, "assets", tpl);
        const tplContent = fs.readFileSync(tplPath, "utf8");
        assert(!/>\s*\[!/m.test(tplContent), `Template ${skill}/assets/${tpl} must not contain '> [!' callout markers`);
        const res = runNode(exporter, [tplPath, "--check"]);
        assert(res.status === 0, `--check failed for ${skill}/assets/${tpl}:\n${res.stderr}\n${res.stdout}`);
      }
      console.log(`  OK: --check passed on ${templates.length} template(s) in ${skill} (no callout boxes)`);
    }

    // B. --inspect (text & JSON) on starter corporate-template.docx
    const asmExporter = path.join(SKILLS_DIR, "assessment-document", "scripts", "export-doc.mjs");
    const corpTpl = path.join(SKILLS_DIR, "assessment-document", "assets", "corporate-template.docx");
    const inspectText = runNode(asmExporter, ["--inspect", corpTpl]);
    assert(inspectText.status === 0, `--inspect failed:\n${inspectText.stderr}`);
    const inspectJsonRes = runNode(asmExporter, ["--inspect", corpTpl, "--json"]);
    assert(inspectJsonRes.status === 0, `--inspect --json failed:\n${inspectJsonRes.stderr}`);
    const inspectObj = JSON.parse(inspectJsonRes.stdout);
    assert(inspectObj.hasContentMarker === true, "corporate-template.docx missing {{CONTENT}} marker");
    assert(inspectObj.recommendedTemplateMode === "placeholder", "Expected recommendedTemplateMode='placeholder'");
    assert(inspectObj.layout.hasHeader && inspectObj.layout.hasFooter, "corporate-template.docx missing header/footer");
    await assertDocxIntegrity(corpTpl, JSZip, {
      expectMonochrome: true,
      expectSingleToc: true,
      expectTocBefore: "{{CONTENT}}",
    });
    const corpZip = await JSZip.loadAsync(fs.readFileSync(corpTpl));
    const corpDocXml = await corpZip.file("word/document.xml").async("string");
    const titleParas = (corpDocXml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) || []).filter((p) =>
      p.includes("{{TITLE}}")
    );
    assert(titleParas.length > 0, "corporate-template.docx missing {{TITLE}} paragraph");
    for (const p of titleParas) {
      assert(!p.includes("<w:left"), "corporate-template.docx {{TITLE}} paragraph must not have a left accent border");
      assert(p.includes('w:val="center"'), "corporate-template.docx {{TITLE}} paragraph must be centered");
    }
    assert(!corpDocXml.includes("Replace this cover layout"), "corporate-template.docx still contains helper cover text");
    const tocPos = corpDocXml.search(/<w:sdt(?:\s|>)/);
    const docCtrlPos = corpDocXml.indexOf("Document Control");
    const verHistPos = corpDocXml.indexOf("Version History");
    const contentPos = corpDocXml.indexOf("{{CONTENT}}");
    assert(
      tocPos !== -1 && tocPos < docCtrlPos && docCtrlPos < verHistPos && verHistPos < contentPos,
      `Expected corporate-template.docx order TOC < Document Control < Version History < {{CONTENT}} (got ${tocPos}, ${docCtrlPos}, ${verHistPos}, ${contentPos})`
    );
    assertBorderlessCoverTable(corpDocXml, "corporate-template.docx");
    console.log(`  OK: --inspect detected ${inspectObj.placeholders.length} placeholders & mode=placeholder (monochrome borderless cover, no left bar, 4-page TOC -> Doc Control/Version History -> {{CONTENT}})`);

    // C. Default --format both export for all 4 skills
    const sampleBySkill = {
      "assessment-document": "template.md",
      "lld-document": "template-infra.md",
      "method-of-procedure": "template.md",
      documentation: "template-runbook.md",
    };

    const generatedDocxPaths = {};
    for (const skill of skills) {
      const skillDir = path.join(SKILLS_DIR, skill);
      const exporter = path.join(skillDir, "scripts", "export-doc.mjs");
      const mdPath = path.join(skillDir, "assets", sampleBySkill[skill]);
      const outDir = path.join(tmpDir, skill);
      const res = runNode(exporter, [mdPath, "--format", "both", "--out", outDir]);
      assert(res.status === 0, `Export failed for ${skill}:\n${res.stderr}\n${res.stdout}`);

      const stem = path.basename(mdPath, ".md");
      const docxOut = path.join(outDir, `${stem}.docx`);
      const pdfOut = path.join(outDir, `${stem}.pdf`);
      assert(fs.existsSync(docxOut), `Missing DOCX output for ${skill}`);
      assert(fs.existsSync(pdfOut), `Missing PDF output for ${skill}`);
      assert(fs.statSync(pdfOut).size > 5000, `PDF too small for ${skill}`);
      await assertDocxIntegrity(docxOut, JSZip, {
        expectMonochrome: true,
        expectSingleToc: true,
        expectTocBefore: "Document Control",
        expectPopulatedToc: true,
      });
      const defZip = await JSZip.loadAsync(fs.readFileSync(docxOut));
      const defXml = await defZip.file("word/document.xml").async("string");
      assertBorderlessCoverTable(defXml, `${skill}:template.docx`);
      if (skill === "lld-document") {
        const mediaPngs = Object.keys(defZip.files).filter(
          (f) => /^word\/media\/.*\.png$/i.test(f) && !defZip.files[f].dir
        );
        assert(mediaPngs.length >= 1, "lld-document default export should embed >= 1 rendered Mermaid PNG in word/media/");
        assert(!defXml.includes("MERMAID DIAGRAM (SOURCE)"), "lld-document default export fell back to Mermaid source code block");
      }
      generatedDocxPaths[skill] = docxOut;
      console.log(
        `  OK: ${skill} default export -> DOCX (${fs.statSync(docxOut).size}B), PDF (${fs.statSync(pdfOut).size}B)`
      );
    }

    // D. Branding YAML export
    const brandingDir = path.join(tmpDir, "branding-test");
    const brandingRes = runNode(asmExporter, [
      path.join(SKILLS_DIR, "assessment-document", "assets", "template.md"),
      "--format",
      "both",
      "--branding",
      path.join(SKILLS_DIR, "assessment-document", "assets", "branding.example.yaml"),
      "--out",
      brandingDir,
    ]);
    assert(brandingRes.status === 0, `Branding export failed:\n${brandingRes.stderr}\n${brandingRes.stdout}`);
    await assertDocxIntegrity(path.join(brandingDir, "template.docx"), JSZip);
    console.log("  OK: --branding export succeeded");

    // E. Corporate template merge (auto placeholder mode) + LibreOffice PDF
    const tplMergeDir = path.join(tmpDir, "tpl-placeholder");
    const tplMergeRes = runNode(asmExporter, [
      path.join(SKILLS_DIR, "assessment-document", "assets", "template.md"),
      "--format",
      "both",
      "--template",
      corpTpl,
      "--out",
      tplMergeDir,
    ]);
    assert(tplMergeRes.status === 0, `Placeholder template merge failed:\n${tplMergeRes.stderr}\n${tplMergeRes.stdout}`);
    const mergedPlaceholderDocx = path.join(tplMergeDir, "template.docx");
    const mergedPlaceholderPdf = path.join(tplMergeDir, "template.pdf");
    await assertDocxIntegrity(mergedPlaceholderDocx, JSZip, {
      expectNoPlaceholders: true,
      expectMonochrome: true,
      expectSingleToc: true,
      expectTocBefore: "Document Control",
      expectPopulatedToc: true,
    });
    assert(fs.existsSync(mergedPlaceholderPdf) && fs.statSync(mergedPlaceholderPdf).size > 5000, "Missing/empty placeholder-merged PDF");
    assert(tplMergeRes.stdout.includes("template-mode=placeholder"), "Expected auto template-mode=placeholder");
    console.log(
      `  OK: --template placeholder merge -> DOCX (${fs.statSync(mergedPlaceholderDocx).size}B), PDF (${fs.statSync(mergedPlaceholderPdf).size}B)`
    );

    // E2. Corporate template merge with 3 revision_history rows -> dynamic row expansion + TOC front matter + no bookmark collisions
    const rev3Md = path.join(tmpDir, "rev3.md");
    fs.writeFileSync(
      rev3Md,
      `---
title: "Platform Migration Assessment"
subtitle: "Three-Revision Front Matter Verification"
doc_type: "Assessment Document"
doc_id: "ASM-REV-003"
version: "1.2"
status: "In Review"
date: "2027-01-01"
classification: "CONFIDENTIAL"
author: "Architecture Team"
reviewer: "Security Lead"
approver: "CTO"
client: "Acme Retail Inc."
project: "Core Platform Modernization"
organization: "Advisory Engineering"
language: "en"
revision_history:
  - version: "1.0"
    date: "2026-12-10"
    author: "Architecture Team"
    description: "Initial baseline assessment draft"
  - version: "1.1"
    date: "2026-12-20"
    author: "Architecture Team"
    description: "Added resilience and DR findings after workshops"
  - version: "1.2"
    date: "2027-01-01"
    author: "Architecture Team"
    description: "Finalized remediation roadmap and executive summary"
---

# 1. Executive Summary
Executive summary body text.

## 1.1 Key Findings
Findings summary.

# 2. Scope
Scope details.
`,
      "utf8"
    );
    const rev3Dir = path.join(tmpDir, "tpl-rev3");
    const rev3Res = runNode(asmExporter, [
      rev3Md,
      "--format",
      "both",
      "--template",
      corpTpl,
      "--out",
      rev3Dir,
    ]);
    assert(rev3Res.status === 0, `3-rev placeholder merge failed:\n${rev3Res.stderr}\n${rev3Res.stdout}`);
    const rev3Docx = path.join(rev3Dir, "rev3.docx");
    const rev3Pdf = path.join(rev3Dir, "rev3.pdf");
    await assertDocxIntegrity(rev3Docx, JSZip, {
      expectNoPlaceholders: true,
      expectMonochrome: true,
      expectSingleToc: true,
      expectTocBefore: "Document Control",
    });
    assert(fs.existsSync(rev3Pdf) && fs.statSync(rev3Pdf).size > 5000, "Missing/empty 3-rev merged PDF");
    const rev3Zip = await JSZip.loadAsync(fs.readFileSync(rev3Docx));
    const rev3Xml = await rev3Zip.file("word/document.xml").async("string");
    for (const desc of [
      "Initial baseline assessment draft",
      "Added resilience and DR findings after workshops",
      "Finalized remediation roadmap and executive summary",
    ]) {
      assert(rev3Xml.includes(desc), `Missing expanded revision row '${desc}' in ${rev3Docx}`);
    }
    const headingDocCtrlCount = (
      rev3Xml.match(/<w:p(?:\s[^>]*)?><w:pPr>(?:(?!<\/w:pPr>).)*?<w:pStyle w:val="Heading1"\/>(?:(?!<\/w:p>).)*?Document Control[\s\S]*?<\/w:p>/g) || []
    ).length;
    assert(headingDocCtrlCount === 1, `Expected exactly 1 Heading1 'Document Control' in ${rev3Docx}, found ${headingDocCtrlCount}`);
    const sdtBlock = (rev3Xml.match(/<w:sdt(?:\s|>)/) && rev3Xml.slice(rev3Xml.search(/<w:sdt(?:\s|>)/), rev3Xml.indexOf("</w:sdt>") + 8)) || "";
    assert(sdtBlock.includes("Document Control"), "Merged TOC missing 'Document Control'");
    assert(sdtBlock.includes("Version History"), "Merged TOC missing 'Version History'");
    assert(sdtBlock.includes("_GenToc1"), "Merged TOC missing renamed body anchor '_GenToc1'");
    const bmNames = [...rev3Xml.matchAll(/<w:bookmarkStart\b[^>]*w:name="([^"]+)"/g)].map((m) => m[1]);
    const bmIds = [...rev3Xml.matchAll(/<w:bookmarkStart\b[^>]*w:id="(\d+)"/g)].map((m) => m[1]);
    assert(bmNames.length === new Set(bmNames).size, `Duplicate bookmark names in ${rev3Docx}: ${bmNames.join(", ")}`);
    assert(bmIds.length === new Set(bmIds).size, `Duplicate bookmark IDs in ${rev3Docx}: ${bmIds.join(", ")}`);
    console.log(
      `  OK: --template 3-row Version History merge -> DOCX (${fs.statSync(rev3Docx).size}B), PDF (${fs.statSync(rev3Pdf).size}B), ${bmNames.length} unique bookmarks`
    );

    // F. Reference old .docx example merge (auto replace-body mode) + LibreOffice PDF
    const refDocx = generatedDocxPaths["method-of-procedure"];
    const rbDir = path.join(tmpDir, "tpl-replace-body");
    const mopExporter = path.join(SKILLS_DIR, "method-of-procedure", "scripts", "export-doc.mjs");
    const rbRes = runNode(mopExporter, [
      path.join(SKILLS_DIR, "method-of-procedure", "assets", "template.md"),
      "--format",
      "both",
      "--template",
      refDocx,
      "--out",
      rbDir,
    ]);
    assert(rbRes.status === 0, `replace-body merge failed:\n${rbRes.stderr}\n${rbRes.stdout}`);
    const rbDocx = path.join(rbDir, "template.docx");
    const rbPdf = path.join(rbDir, "template.pdf");
    await assertDocxIntegrity(rbDocx, JSZip);
    assert(fs.existsSync(rbPdf) && fs.statSync(rbPdf).size > 5000, "Missing/empty replace-body PDF");
    assert(rbRes.stdout.includes("template-mode=replace-body"), "Expected auto template-mode=replace-body");
    console.log(
      `  OK: --template replace-body merge -> DOCX (${fs.statSync(rbDocx).size}B), PDF (${fs.statSync(rbPdf).size}B)`
    );

    // G. Regression check: legacy > [!IMPORTANT] renders as plain prose (no shaded callout box/table)
    const calloutMd = path.join(tmpDir, "callout-plain.md");
    const calloutMdText = `---
title: "Plain Prose Callout Fallback Test"
doc_type: "Assessment Document"
doc_id: "TEST-001"
version: "1.0"
date: "2027-01-01"
author: "Tester"
language: "en"
---

# 1. Summary

> [!IMPORTANT]
> Plain prose check.
`;
    fs.writeFileSync(calloutMd, calloutMdText, "utf8");
    const calloutCheck = runNode(asmExporter, [calloutMd, "--check"]);
    assert(calloutCheck.status === 0, `callout-plain --check failed:\n${calloutCheck.stderr}\n${calloutCheck.stdout}`);
    assert(calloutCheck.stdout.includes("callout block(s)"), "Expected --check warning for legacy callout syntax");
    const calloutDir = path.join(tmpDir, "callout-plain");
    const calloutRes = runNode(asmExporter, [calloutMd, "--format", "both", "--out", calloutDir]);
    assert(calloutRes.status === 0, `callout-plain export failed:\n${calloutRes.stderr}\n${calloutRes.stdout}`);
    const calloutDocx = path.join(calloutDir, "callout-plain.docx");
    await assertDocxIntegrity(calloutDocx, JSZip, { expectMonochrome: true, expectSingleToc: true });
    const cZip = await JSZip.loadAsync(fs.readFileSync(calloutDocx));
    const cXml = await cZip.file("word/document.xml").async("string");
    assertBorderlessCoverTable(cXml, "callout-plain.docx");
    const tblCount = (cXml.match(/<w:tbl(?:\s|>)/g) || []).length;
    assert(tblCount === 3, `Expected exactly 3 tables (cover, doc control, version history) with plain prose callout, got ${tblCount}`);
    assert(cXml.includes("Important:"), "Expected inline 'Important:' lead-in in callout-plain.docx");
    const parsedCallout = parseDocument(calloutMdText, calloutMd, { marked, yaml });
    const renderedHtml = renderHtmlDocument(parsedCallout);
    assert(!renderedHtml.includes('class="callout"'), "Rendered HTML must not contain class=\"callout\"");
    assert(renderedHtml.includes("<strong>Important:</strong>"), "Rendered HTML missing inline '<strong>Important:</strong>'");
    console.log("  OK: legacy > [!IMPORTANT] renders as plain prose in DOCX (3 tables) & HTML (no callout box) + --check warns");

    // H. Built-in monochrome Mermaid rendering test (ADashboard flowchart LR + sequenceDiagram)
    const mmdMd = path.join(tmpDir, "mermaid-test.md");
    fs.writeFileSync(
      mmdMd,
      `---
title: "Mermaid Rendering Verification"
doc_type: "System Documentation"
doc_id: "SYS-MMD-001"
version: "1.0"
date: "2027-01-01"
author: "Tester"
language: "en"
---

# 1. Architecture & Component Map

\`\`\`mermaid
flowchart LR
    Browser["Browser"] --> Web["Next.js (web/)"]
    Web -->|"rewrite /api/*"| API["FastAPI (backend/)"]
    API --> GenBI["genbi/ planner + validator + engine"]
    API --> Chat["backend/chat LangGraph"]
    API --> Pipe["pipelines/ sales, feeds, sop"]
    GenBI --> LLM["LLM providers"]
    Chat --> LLM
    Chat --> GenBI
    API --> SB["Supabase Postgres + Storage + pgvector"]
    Pipe --> SB
    GenBI -.->|optional| OS["OpenSearch"]
    Chat -.->|optional| LF["Langfuse"]
\`\`\`

# 2. Request Sequence

\`\`\`mermaid
sequenceDiagram
    participant B as Browser
    participant W as Next.js
    participant A as FastAPI
    B->>W: GET /api/dashboard
    W->>A: Rewrite /api/*
    A-->>W: 200 JSON
    W-->>B: Render UI
\`\`\`
`,
      "utf8"
    );
    const mmdDir = path.join(tmpDir, "mermaid-out");
    const mmdRes = runNode(asmExporter, [mmdMd, "--format", "both", "--out", mmdDir]);
    assert(mmdRes.status === 0, `mermaid-test export failed:\n${mmdRes.stderr}\n${mmdRes.stdout}`);
    assert(!/mermaid.*(fail|not found|unavailable|code block)/i.test(mmdRes.stdout), `Unexpected Mermaid warning:\n${mmdRes.stdout}`);
    const mmdDocx = path.join(mmdDir, "mermaid-test.docx");
    const mmdPdf = path.join(mmdDir, "mermaid-test.pdf");
    await assertDocxIntegrity(mmdDocx, JSZip, { expectMonochrome: true, expectSingleToc: true });
    const mmdZip = await JSZip.loadAsync(fs.readFileSync(mmdDocx));
    const mmdXml = await mmdZip.file("word/document.xml").async("string");
    assert(!mmdXml.includes("MERMAID DIAGRAM (SOURCE)"), "mermaid-test.docx fell back to MERMAID DIAGRAM (SOURCE)");
    const mmdPngs = Object.keys(mmdZip.files).filter(
      (f) => /^word\/media\/.*\.png$/i.test(f) && !mmdZip.files[f].dir
    );
    assert(mmdPngs.length === 2, `Expected 2 embedded Mermaid PNGs in mermaid-test.docx, found ${mmdPngs.length}`);
    for (const p of mmdPngs) {
      const buf = await mmdZip.file(p).async("nodebuffer");
      assert(buf.length > 2000, `Embedded Mermaid PNG too small (${buf.length}B): ${p}`);
    }
    assert(fs.existsSync(mmdPdf) && fs.statSync(mmdPdf).size > 10000, "mermaid-test.pdf missing or too small");
    console.log(
      `  OK: built-in Mermaid renderer embedded ${mmdPngs.length} PNGs (flowchart LR + sequenceDiagram) -> DOCX (${fs.statSync(mmdDocx).size}B), PDF (${fs.statSync(mmdPdf).size}B)`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const { marked, yaml, JSZip } = await loadDeps();
  const skills = fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  assert(skills.length === 4, `Expected 4 skills under skills/, found ${skills.length}: ${skills.join(", ")}`);
  validateSkillSpec(skills, yaml);
  validateSyncParity();
  if (runExportTest) {
    await runExportTests(skills, JSZip, { marked, yaml });
  }
  console.log("\nALL CHECKS PASSED.");
}

main().catch((err) => {
  console.error(`\nVALIDATION FAILED: ${err?.message || err}`);
  process.exit(1);
});
