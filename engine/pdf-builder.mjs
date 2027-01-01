import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { getCalloutTitle, getLabels } from "./markdown-parser.mjs";

const CALLOUT_CSS = {
  NOTE: { border: "#555555", bg: "#F7F7F7", title: "#222222" },
  TIP: { border: "#555555", bg: "#F7F7F7", title: "#222222" },
  IMPORTANT: { border: "#222222", bg: "#F2F2F2", title: "#111111" },
  WARNING: { border: "#333333", bg: "#EFEFEF", title: "#111111" },
  CAUTION: { border: "#111111", bg: "#EAEAEA", title: "#000000" },
  CRITICAL: { border: "#000000", bg: "#E5E5E5", title: "#000000" },
  ROLLBACK: { border: "#000000", bg: "#E5E5E5", title: "#000000" },
};

function findOnPath(candidates) {
  const probeCmd = process.platform === "win32" ? "where" : "which";
  for (const name of candidates) {
    const res = spawnSync(probeCmd, [name], { stdio: "pipe", encoding: "utf8" });
    if (res.status === 0 && res.stdout) {
      const first = res.stdout.trim().split(/\r?\n/)[0];
      if (first && fs.existsSync(first)) return first;
    }
  }
  return null;
}

export function findLibreOffice() {
  if (process.env.LIBREOFFICE_PATH && fs.existsSync(process.env.LIBREOFFICE_PATH)) {
    return process.env.LIBREOFFICE_PATH;
  }
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
          "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
        ]
      : process.platform === "darwin"
        ? ["/Applications/LibreOffice.app/Contents/MacOS/soffice"]
        : ["/usr/bin/soffice", "/usr/bin/libreoffice", "/usr/local/bin/soffice"];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return findOnPath(["soffice", "libreoffice"]);
}

export function findBrowser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
          ]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/usr/bin/microsoft-edge",
          ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return findOnPath([
    "google-chrome",
    "chromium",
    "chromium-browser",
    "microsoft-edge",
    "chrome",
    "msedge",
  ]);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cssString(str) {
  return `"${String(str ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ")}"`;
}

function imageToDataUrl(imgPath) {
  if (!imgPath || !fs.existsSync(imgPath)) return null;
  const ext = path.extname(imgPath).toLowerCase();
  const mime =
    ext === ".png"
      ? "image/png"
      : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".gif"
          ? "image/gif"
          : ext === ".svg"
            ? "image/svg+xml"
            : ext === ".webp"
              ? "image/webp"
              : "image/png";
  const b64 = fs.readFileSync(imgPath).toString("base64");
  return `data:${mime};base64,${b64}`;
}

export function renderHtmlDocument(parsed, { mermaidImages = new Map(), options = {} } = {}) {
  const meta = parsed.metadata;
  const brand = meta.branding;
  const labels = getLabels(meta.language);
  const noCover = Boolean(options.noCover);
  const noFrontMatter = Boolean(options.noFrontMatter);

  const primary = brand.primary_color || "#111111";
  const secondary = brand.secondary_color || "#333333";
  const accent = brand.accent_color || "#555555";
  const textColor = brand.text_color || "#1A1A1A";
  const muted = brand.muted_color || "#666666";
  const font = brand.font_family || "Calibri";

  function renderInline(tokens = []) {
    return tokens
      .map((tok) => {
        if (!tok) return "";
        switch (tok.type) {
          case "text":
            return escapeHtml(tok.text);
          case "tbd":
            return `<span class="tbd-badge">${escapeHtml(tok.text)}</span>`;
          case "codespan":
            return `<code class="inline-code">${escapeHtml(tok.text)}</code>`;
          case "strong":
            return `<strong>${renderInline(tok.tokens)}</strong>`;
          case "em":
            return `<em>${renderInline(tok.tokens)}</em>`;
          case "del":
            return `<del>${renderInline(tok.tokens)}</del>`;
          case "br":
            return "<br />";
          case "link":
            return `<a href="${escapeHtml(tok.href)}">${renderInline(tok.tokens) || escapeHtml(tok.href)}</a>`;
          case "image": {
            const src = tok.isRemote ? tok.href : imageToDataUrl(tok.resolvedPath);
            return src
              ? `<img src="${src}" alt="${escapeHtml(tok.alt)}" class="inline-img" />`
              : `<span class="missing-img">[Image unavailable: ${escapeHtml(tok.alt || tok.href)}]</span>`;
          }
          default:
            return "";
        }
      })
      .join("");
  }

  let mermaidCounter = 0;

  function renderListHtml(listBlock) {
    const hasTasks = listBlock.items.some((i) => i.task);
    const tag = listBlock.ordered ? "ol" : "ul";
    const cls = hasTasks ? ' class="task-list"' : "";
    const startAttr = listBlock.ordered && listBlock.start && listBlock.start !== 1
      ? ` start="${listBlock.start}"`
      : "";
    const itemsHtml = listBlock.items
      .map((it) => {
        const box = it.task
          ? `<span class="checkbox ${it.checked ? "checked" : ""}">${it.checked ? "&#9745;" : "&#9744;"}</span> `
          : "";
        const children = (it.children || []).map(renderBlockHtml).join("\n");
        return `<li${it.task ? ' class="task-item"' : ""}>${box}${renderInline(it.tokens)}${children}</li>`;
      })
      .join("\n");
    return `<${tag}${cls}${startAttr}>${itemsHtml}</${tag}>`;
  }

  function renderBlockHtml(blk) {
    switch (blk.type) {
      case "pagebreak":
        return '<div class="page-break"></div>';
      case "hr":
        return "<hr />";
      case "heading": {
        const tag = `h${blk.depth}`;
        return `<${tag} id="${escapeHtml(blk.id || "")}">${renderInline(blk.tokens)}</${tag}>`;
      }
      case "paragraph":
        return `<p>${renderInline(blk.tokens)}</p>`;
      case "blockquote":
        return `<blockquote>${(blk.blocks || []).map(renderBlockHtml).join("\n")}</blockquote>`;
      case "callout": {
        const c = CALLOUT_CSS[blk.variant] || CALLOUT_CSS.NOTE;
        const title = getCalloutTitle(blk.variant, meta.language);
        return `<div class="callout" style="border-left-color:${c.border};background:${c.bg};">
  <div class="callout-title" style="color:${c.title};">${escapeHtml(title)}</div>
  <div class="callout-body">${(blk.blocks || []).map(renderBlockHtml).join("\n")}</div>
</div>`;
      }
      case "list":
        return renderListHtml(blk);
      case "table": {
        const thead = blk.header.length
          ? `<thead><tr>${blk.header
              .map(
                (cell, i) =>
                  `<th style="text-align:${blk.align[i] || "left"}">${renderInline(cell)}</th>`
              )
              .join("")}</tr></thead>`
          : "";
        const tbody = `<tbody>${blk.rows
          .map(
            (row) =>
              `<tr>${row
                .map(
                  (cell, i) =>
                    `<td style="text-align:${blk.align[i] || "left"}">${renderInline(cell)}</td>`
                )
                .join("")}</tr>`
          )
          .join("")}</tbody>`;
        return `<table class="data-table">${thead}${tbody}</table>`;
      }
      case "code": {
        const label = blk.lang
          ? `<div class="code-lang">${escapeHtml(blk.lang.toUpperCase())}</div>`
          : "";
        return `<div class="code-block">${label}<pre><code>${escapeHtml(blk.text)}</code></pre></div>`;
      }
      case "mermaid": {
        mermaidCounter += 1;
        const imgPath = mermaidImages.get(mermaidCounter);
        if (imgPath && fs.existsSync(imgPath)) {
          const dataUrl = imageToDataUrl(imgPath);
          return `<figure class="figure"><img src="${dataUrl}" alt="Diagram ${mermaidCounter}" /><figcaption>${escapeHtml(labels.figure)}: Diagram ${mermaidCounter}</figcaption></figure>`;
        }
        return `<div class="code-block"><div class="code-lang">MERMAID DIAGRAM (SOURCE)</div><pre><code>${escapeHtml(blk.code)}</code></pre></div>`;
      }
      case "figure": {
        const src = blk.isRemote ? blk.href : imageToDataUrl(blk.resolvedPath);
        if (!src) {
          return `<p class="missing-img">[Figure unavailable: ${escapeHtml(blk.alt || blk.href)}]</p>`;
        }
        const cap = blk.alt || blk.title || "";
        return `<figure class="figure"><img src="${src}" alt="${escapeHtml(cap)}" />${
          cap ? `<figcaption>${escapeHtml(labels.figure)}: ${escapeHtml(cap)}</figcaption>` : ""
        }</figure>`;
      }
      default:
        return "";
    }
  }

  const headerLeft = brand.header_text || meta.title;
  const headerRight = `${meta.doc_id} | v${meta.version}`;
  const footerLeft =
    brand.footer_text ||
    [meta.organization, meta.classification.toUpperCase()].filter(Boolean).join(" — ");

  const logoUrl =
    brand.logo && (/^data:|^https?:/i.test(brand.logo) ? brand.logo : imageToDataUrl(brand.logo));

  const preparedByVal = [meta.organization, meta.author].filter(Boolean).join(" — ");
  const preparedForVal = meta.client || meta.project || "";
  const coverStrip = [
    meta.doc_id,
    `v${meta.version}`,
    meta.date,
    meta.classification.toUpperCase(),
  ]
    .filter(Boolean)
    .join("   ·   ");

  const coverHtml = noCover
    ? ""
    : `<section class="cover-page">
  <div class="cover-top">
    ${
      logoUrl
        ? `<img src="${logoUrl}" alt="Logo" class="cover-logo" />`
        : meta.organization
          ? `<div class="cover-org-mark">${escapeHtml(meta.organization)}</div>`
          : ""
    }
  </div>
  <div class="cover-center">
    <h1 class="cover-title">${escapeHtml(meta.title)}</h1>
    <div class="cover-doctype">${escapeHtml(meta.doc_type)}</div>
    ${meta.subtitle ? `<p class="cover-subtitle">${escapeHtml(meta.subtitle)}</p>` : ""}
    ${
      preparedByVal || preparedForVal
        ? `<div class="cover-attribution">
      ${
        preparedByVal
          ? `<div class="cover-attr-label">${escapeHtml(labels.preparedBy)}:</div>
      <div class="cover-attr-value">${escapeHtml(preparedByVal)}</div>`
          : ""
      }
      ${preparedByVal && preparedForVal ? `<div class="cover-attr-divider"></div>` : ""}
      ${
        preparedForVal
          ? `<div class="cover-attr-label">${escapeHtml(labels.preparedFor)}:</div>
      <div class="cover-attr-value">${escapeHtml(preparedForVal)}</div>`
          : ""
      }
    </div>`
        : ""
    }
  </div>
  <div class="cover-bottom">${escapeHtml(coverStrip)}</div>
</section>`;

  const docControlRows = [
    [labels.documentId, meta.doc_id],
    [labels.version, meta.version],
    [labels.status, meta.status],
    [labels.date, meta.date],
    [labels.classification, meta.classification],
    [labels.organization, meta.organization || "-"],
    [labels.client, meta.client || "-"],
    [labels.project, meta.project || "-"],
    [labels.author, meta.author || "-"],
    [labels.reviewer, meta.reviewer || "-"],
    [labels.approver, meta.approver || "-"],
  ];

  const revisionRows =
    meta.revision_history && meta.revision_history.length > 0
      ? meta.revision_history
      : [
          {
            version: meta.version,
            date: meta.date,
            author: meta.author || "-",
            description: labels.initialRelease,
          },
        ];

  const revHtml = `<h2 id="revision-history">${escapeHtml(labels.revisionHistory)}</h2>
<table class="data-table">
  <thead><tr><th style="width:15%">${escapeHtml(labels.version)}</th><th style="width:18%">${escapeHtml(labels.date)}</th><th style="width:24%">${escapeHtml(labels.author)}</th><th style="width:43%">${escapeHtml(labels.description)}</th></tr></thead>
  <tbody>
    ${revisionRows
      .map(
        (r) =>
          `<tr><td>${escapeHtml(r.version)}</td><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.author)}</td><td>${escapeHtml(r.description)}</td></tr>`
      )
      .join("")}
  </tbody>
</table>`;

  const tocItems = [
    `<li class="toc-l1"><a href="#document-control">${escapeHtml(labels.documentControl)}</a></li>`,
    `<li class="toc-l2"><a href="#revision-history">${escapeHtml(labels.revisionHistory)}</a></li>`,
    ...(parsed.headings || [])
      .filter((h) => h.depth <= 3)
      .map(
        (h) =>
          `<li class="toc-l${h.depth}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`
      ),
  ].join("\n");

  const frontMatterHtml = noFrontMatter
    ? ""
    : `<section class="front-matter">
  <h1>${escapeHtml(labels.tableOfContents)}</h1>
  <ul class="toc-list">${tocItems}</ul>
  <div class="page-break"></div>
  <h1 id="document-control">${escapeHtml(labels.documentControl)}</h1>
  <table class="kv-table">
    ${docControlRows
      .map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`)
      .join("")}
  </table>
  ${revHtml}
</section>
<div class="page-break"></div>`;

  const bodyHtml = parsed.blocks.map(renderBlockHtml).join("\n");
  const pageSizeCss = brand.page_size === "Letter" ? "Letter" : "A4";
  const marginMm = Math.round((brand.margin_in || 0.85) * 25.4);

  return `<!DOCTYPE html>
<html lang="${escapeHtml(meta.language)}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(meta.title)}</title>
<style>
  @page {
    size: ${pageSizeCss};
    margin: ${marginMm}mm ${Math.max(marginMm - 2, 14)}mm ${marginMm}mm ${Math.max(marginMm - 2, 14)}mm;
    @top-left {
      content: ${cssString(headerLeft)};
      font-family: ${cssString(font)}, "Segoe UI", Arial, sans-serif;
      font-size: 8pt;
      font-weight: 600;
      color: ${muted};
      border-bottom: 0.75pt solid #CCCCCC;
      padding-bottom: 4pt;
      margin-bottom: 8pt;
      vertical-align: bottom;
    }
    @top-right {
      content: ${cssString(headerRight)};
      font-family: ${cssString(font)}, "Segoe UI", Arial, sans-serif;
      font-size: 8pt;
      color: ${muted};
      border-bottom: 0.75pt solid #CCCCCC;
      padding-bottom: 4pt;
      margin-bottom: 8pt;
      vertical-align: bottom;
    }
    @bottom-left {
      content: ${cssString(footerLeft)};
      font-family: ${cssString(font)}, "Segoe UI", Arial, sans-serif;
      font-size: 8pt;
      color: ${muted};
      border-top: 0.75pt solid #CCCCCC;
      padding-top: 4pt;
      margin-top: 8pt;
      vertical-align: top;
    }
    @bottom-right {
      content: ${cssString(labels.page + " ")} counter(page) ${cssString(" " + labels.of + " ")} counter(pages);
      font-family: ${cssString(font)}, "Segoe UI", Arial, sans-serif;
      font-size: 8pt;
      font-weight: 600;
      color: ${muted};
      border-top: 0.75pt solid #CCCCCC;
      padding-top: 4pt;
      margin-top: 8pt;
      vertical-align: top;
    }
  }
  ${noCover ? "" : `@page :first {
    margin: 14mm 14mm 14mm 14mm;
    @top-left { content: none; border: none; }
    @top-right { content: none; border: none; }
    @bottom-left { content: none; border: none; }
    @bottom-right { content: none; border: none; }
  }`}
  * { box-sizing: border-box; }
  body {
    font-family: ${cssString(font)}, "Segoe UI", Arial, sans-serif;
    font-size: 9.5pt;
    line-height: 1.48;
    color: ${textColor};
    margin: 0;
    padding: 0;
  }
  .cover-page {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: ${pageSizeCss === "Letter" ? "251mm" : "268mm"};
    border: 0.75pt solid ${secondary};
    padding: 22pt 36pt 20pt 36pt;
    page-break-after: always;
    break-after: page;
  }
  .cover-top {
    text-align: right;
    min-height: 36pt;
  }
  .cover-logo {
    max-width: 190px;
    max-height: 60px;
    display: inline-block;
  }
  .cover-org-mark {
    font-size: 12pt;
    font-weight: 700;
    color: ${primary};
    letter-spacing: 0.3px;
  }
  .cover-center {
    text-align: center;
    margin: auto 0;
    padding: 0 18pt;
  }
  .cover-title {
    font-size: 25pt;
    line-height: 1.2;
    font-weight: 700;
    font-variant: small-caps;
    letter-spacing: 0.5px;
    color: ${primary};
    margin: 0 0 10pt 0;
    border: none;
    padding: 0;
  }
  .cover-doctype {
    font-size: 13.5pt;
    font-weight: 700;
    font-variant: small-caps;
    letter-spacing: 0.6px;
    color: ${secondary};
    margin: 0 0 8pt 0;
  }
  .cover-subtitle {
    font-size: 10.5pt;
    color: ${muted};
    margin: 0;
  }
  .cover-attribution {
    margin-top: 52pt;
    text-align: center;
  }
  .cover-attr-label {
    font-size: 8.8pt;
    color: ${muted};
    margin-bottom: 2pt;
  }
  .cover-attr-value {
    font-size: 10.5pt;
    font-weight: 700;
    color: ${primary};
  }
  .cover-attr-divider {
    width: 0.75pt;
    height: 18pt;
    background: #888888;
    margin: 14pt auto;
  }
  .cover-bottom {
    border-top: 0.5pt solid #E0E0E0;
    padding-top: 8pt;
    text-align: center;
    font-size: 8.5pt;
    color: ${muted};
    letter-spacing: 0.4px;
  }
  h1 {
    font-size: 15.5pt;
    color: ${primary};
    border-bottom: 1pt solid ${accent};
    padding-bottom: 4pt;
    margin: 18pt 0 9pt 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  h2 {
    font-size: 12.5pt;
    color: ${secondary};
    margin: 14pt 0 6pt 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  h3 {
    font-size: 10.8pt;
    color: ${primary};
    margin: 11pt 0 4pt 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  h4 {
    font-size: 9.8pt;
    color: ${muted};
    margin: 9pt 0 4pt 0;
    break-after: avoid;
    page-break-after: avoid;
  }
  p { margin: 0 0 6.5pt 0; }
  a { color: ${secondary}; text-decoration: none; }
  hr { border: none; border-top: 0.75pt solid #CCCCCC; margin: 12pt 0; }
  .page-break { page-break-before: always; break-before: page; }
  table.kv-table, table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 8pt 0 11pt 0;
    font-size: 8.6pt;
  }
  table.kv-table th {
    width: 30%;
    background: #F2F2F2;
    color: ${primary};
    text-align: left;
    font-weight: 700;
    padding: 5.5pt 8pt;
    border: 0.6pt solid #CCCCCC;
  }
  table.kv-table td {
    padding: 5.5pt 8pt;
    border: 0.6pt solid #CCCCCC;
    background: #FFFFFF;
  }
  table.data-table thead { display: table-header-group; }
  table.data-table tr { break-inside: avoid; page-break-inside: avoid; }
  table.data-table th {
    background: ${primary};
    color: #FFFFFF;
    font-weight: 700;
    padding: 6pt 7pt;
    border: 0.6pt solid #333333;
    border-bottom: 1.25pt solid ${accent};
  }
  table.data-table td {
    padding: 5pt 7pt;
    border: 0.6pt solid #CCCCCC;
    vertical-align: top;
  }
  table.data-table tbody tr:nth-child(even) td { background: #F7F7F7; }
  .callout {
    border: 0.6pt solid #D4D4D4;
    border-left: 4pt solid #333333;
    border-radius: 3pt;
    padding: 8pt 11pt;
    margin: 9pt 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .callout-title {
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.4px;
    margin-bottom: 3pt;
  }
  .callout-body p:last-child { margin-bottom: 0; }
  blockquote {
    border-left: 3pt solid ${secondary};
    padding: 4pt 10pt;
    margin: 8pt 0;
    color: #444444;
    font-style: italic;
    background: #F7F7F7;
  }
  .code-block {
    background: #F5F5F5;
    border: 0.6pt solid #D4D4D4;
    border-left: 2.5pt solid ${secondary};
    border-radius: 2pt;
    margin: 8pt 0 10pt 0;
    padding: 6pt 9pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .code-lang {
    font-size: 6.8pt;
    font-weight: 700;
    color: ${muted};
    letter-spacing: 0.5px;
    margin-bottom: 3pt;
  }
  .code-block pre {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    font-family: Consolas, "Cascadia Mono", Menlo, monospace;
    font-size: 7.9pt;
    line-height: 1.38;
    color: #111111;
  }
  code.inline-code {
    font-family: Consolas, "Cascadia Mono", Menlo, monospace;
    font-size: 8.4pt;
    background: #F2F2F2;
    padding: 0.5pt 3pt;
    border-radius: 2pt;
    color: #111111;
  }
  .tbd-badge {
    background: #E5E5E5;
    color: #111111;
    border: 0.5pt solid #999999;
    font-weight: 700;
    padding: 0.5pt 3pt;
    border-radius: 2pt;
  }
  ul, ol { margin: 4pt 0 8pt 0; padding-left: 18pt; }
  li { margin: 2pt 0; }
  ul.task-list { list-style: none; padding-left: 4pt; }
  li.task-item { margin: 2.5pt 0; }
  .checkbox {
    color: ${muted};
    font-weight: 700;
    font-size: 10pt;
  }
  .checkbox.checked { color: ${primary}; }
  .figure {
    text-align: center;
    margin: 10pt 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .figure img {
    max-width: 100%;
    max-height: 460px;
    height: auto;
    border: 0.5pt solid #D4D4D4;
  }
  .figure figcaption {
    font-size: 8pt;
    color: ${muted};
    font-style: italic;
    margin-top: 4pt;
  }
  .inline-img { max-height: 28px; vertical-align: middle; }
  .missing-img { color: #444444; font-style: italic; }
  .toc-list { list-style: none; padding: 0; margin: 8pt 0; }
  .toc-list li {
    border-bottom: 0.5pt dotted #CCCCCC;
    padding: 3pt 0;
    font-size: 9.2pt;
  }
  .toc-list li.toc-l1 { font-weight: 700; margin-top: 4pt; }
  .toc-list li.toc-l1 a { color: ${primary}; }
  .toc-list li.toc-l2 { padding-left: 14pt; }
  .toc-list li.toc-l3 { padding-left: 28pt; font-size: 8.6pt; }
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
${coverHtml}
${frontMatterHtml}
<main class="content">
${bodyHtml}
</main>
</body>
</html>`;
}

export function convertDocxToPdfWithLibreOffice(docxPath, outPdfPath) {
  const soffice = findLibreOffice();
  if (!soffice) {
    throw new Error(
      "LibreOffice (soffice) not found. Install LibreOffice or use --pdf-engine html."
    );
  }
  const absDocx = path.resolve(docxPath);
  const absOut = path.resolve(outPdfPath);
  const outDir = path.dirname(absOut);
  fs.mkdirSync(outDir, { recursive: true });

  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), "boring-docs-lo-"));
  try {
    const profileUrl = pathToFileURL(tmpProfile).href;
    const res = spawnSync(
      soffice,
      [
        "--headless",
        "--nologo",
        "--nofirststartwizard",
        `-env:UserInstallation=${profileUrl}`,
        "--convert-to",
        "pdf",
        "--outdir",
        outDir,
        absDocx,
      ],
      { stdio: "pipe", encoding: "utf8", timeout: 120000 }
    );

    if (res.error) {
      throw new Error(`LibreOffice failed: ${res.error.message}`);
    }
    if (res.status !== 0) {
      throw new Error(
        `LibreOffice exited with code ${res.status}: ${res.stderr || res.stdout}`
      );
    }

    const producedName = `${path.basename(absDocx, path.extname(absDocx))}.pdf`;
    const producedPath = path.join(outDir, producedName);
    if (!fs.existsSync(producedPath)) {
      throw new Error(`LibreOffice did not produce expected PDF: ${producedPath}`);
    }
    if (path.resolve(producedPath) !== absOut) {
      if (fs.existsSync(absOut)) fs.unlinkSync(absOut);
      fs.renameSync(producedPath, absOut);
    }
    return { path: absOut, engine: "libreoffice" };
  } finally {
    fs.rmSync(tmpProfile, { recursive: true, force: true });
  }
}

export function convertHtmlToPdfWithBrowser(html, outPdfPath) {
  const browser = findBrowser();
  if (!browser) {
    return null;
  }

  const absOut = path.resolve(outPdfPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "boring-docs-pdf-"));
  const htmlPath = path.join(tmpDir, "document.html");
  fs.writeFileSync(htmlPath, html, "utf8");
  const htmlUrl = pathToFileURL(htmlPath).href;

  try {
    const baseArgs = [
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--no-pdf-header-footer",
      "--print-to-pdf-no-header",
      `--print-to-pdf=${absOut}`,
      htmlUrl,
    ];

    let res = spawnSync(browser, ["--headless=new", ...baseArgs], {
      stdio: "pipe",
      encoding: "utf8",
      timeout: 90000,
    });

    if (res.error || res.status !== 0 || !fs.existsSync(absOut) || fs.statSync(absOut).size === 0) {
      res = spawnSync(browser, ["--headless", ...baseArgs], {
        stdio: "pipe",
        encoding: "utf8",
        timeout: 90000,
      });
    }

    if (res.error || !fs.existsSync(absOut) || fs.statSync(absOut).size === 0) {
      throw new Error(
        `Browser PDF export failed (${browser}): ${res.error?.message || res.stderr || res.stdout}`
      );
    }

    return { path: absOut, engine: `browser:${path.basename(browser)}` };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
