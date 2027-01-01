import fs from "node:fs";
import path from "node:path";

function unescapeXml(str) {
  return String(str ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function getParagraphText(pXml) {
  const tRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let text = "";
  let m;
  while ((m = tRegex.exec(pXml)) !== null) {
    text += unescapeXml(m[1]);
  }
  return text.trim();
}

function detectHeadingLevel(pXml) {
  const pStyleMatch = pXml.match(/<w:pStyle\s+w:val="([^"]+)"/i);
  const styleVal = pStyleMatch ? pStyleMatch[1] : "";
  const lower = styleVal.toLowerCase();

  if (/^(title)$/i.test(styleVal)) return { level: 0, style: styleVal };
  if (/^(subtitle)$/i.test(styleVal)) return { level: 0, style: styleVal };

  const hMatch = lower.match(/^(?:heading|judul)[\s_-]*(\d)$/);
  if (hMatch) {
    return { level: parseInt(hMatch[1], 10), style: styleVal };
  }

  const outlineMatch = pXml.match(/<w:outlineLvl\s+w:val="(\d+)"/i);
  if (outlineMatch) {
    return { level: parseInt(outlineMatch[1], 10) + 1, style: styleVal || "Outline" };
  }

  return null;
}

function extractPlaceholders(xml) {
  const found = new Set();
  const pRegex = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  let m;
  while ((m = pRegex.exec(xml)) !== null) {
    const text = getParagraphText(m[0]);
    const phRegex = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
    let pm;
    while ((pm = phRegex.exec(text)) !== null) {
      found.add(`{{${pm[1].toUpperCase()}}}`);
    }
  }
  return found;
}

function extractTables(docXml) {
  const tables = [];
  // Top-level simple scan for <w:tbl>...</w:tbl>
  let searchIdx = 0;
  let tblIndex = 1;
  while (true) {
    const start = docXml.indexOf("<w:tbl", searchIdx);
    if (start === -1) break;
    // Skip <w:tblPr>, <w:tblGrid>, etc.
    const nextChar = docXml[start + 6];
    if (nextChar !== ">" && nextChar !== " " && nextChar !== "\t" && nextChar !== "\r" && nextChar !== "\n") {
      searchIdx = start + 6;
      continue;
    }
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
    if (end === -1) break;
    const tblXml = docXml.slice(start, end);
    const rows = tblXml.match(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g) || [];
    const headers = [];
    let columns = 0;
    if (rows.length > 0) {
      const cells = rows[0].match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g) || [];
      columns = cells.length;
      for (const cell of cells) {
        const paras = cell.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) || [];
        headers.push(
          paras
            .map(getParagraphText)
            .filter(Boolean)
            .join(" ")
            .slice(0, 60)
        );
      }
    }
    tables.push({
      index: tblIndex++,
      rows: rows.length,
      columns,
      headers,
    });
    searchIdx = end;
  }
  return tables;
}

export async function inspectDocx(filePath, { JSZip }) {
  const absPath = path.resolve(filePath);
  const buf = fs.readFileSync(absPath);
  const zip = await JSZip.loadAsync(buf);

  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error(`Invalid .docx file (missing word/document.xml): ${absPath}`);
  }
  const docXml = await docFile.async("string");

  // 1. Outline (Headings H1-H4, Title, Subtitle)
  const outline = [];
  const pRegex = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  let m;
  while ((m = pRegex.exec(docXml)) !== null) {
    const info = detectHeadingLevel(m[0]);
    if (!info || info.level > 4) continue;
    const text = getParagraphText(m[0]);
    if (!text) continue;
    outline.push({ level: info.level, style: info.style, text });
  }

  // 2. Tables
  const tables = extractTables(docXml);

  // 3. Placeholders across document, headers, footers
  const placeholders = new Set([...extractPlaceholders(docXml)]);
  const headers = [];
  const footers = [];
  for (const name of Object.keys(zip.files)) {
    if (/^word\/header\d*\.xml$/i.test(name)) {
      headers.push(name);
      const xml = await zip.file(name).async("string");
      for (const ph of extractPlaceholders(xml)) placeholders.add(ph);
    }
    if (/^word\/footer\d*\.xml$/i.test(name)) {
      footers.push(name);
      const xml = await zip.file(name).async("string");
      for (const ph of extractPlaceholders(xml)) placeholders.add(ph);
    }
  }
  const placeholderList = [...placeholders].sort();
  const hasContentMarker = placeholderList.includes("{{CONTENT}}");

  // 4. Layout (page size, margins, media count)
  let pageSize = "Unknown";
  let widthIn = null;
  let heightIn = null;
  const pgSz = docXml.match(/<w:pgSz\b([^>]*)\/>/);
  if (pgSz) {
    const w = parseInt((pgSz[1].match(/w:w="(\d+)"/) || [])[1] || "0", 10);
    const h = parseInt((pgSz[1].match(/w:h="(\d+)"/) || [])[1] || "0", 10);
    if (w && h) {
      widthIn = +(w / 1440).toFixed(2);
      heightIn = +(h / 1440).toFixed(2);
      if (Math.abs(w - 11906) < 100 && Math.abs(h - 16838) < 100) pageSize = "A4";
      else if (Math.abs(w - 12240) < 100 && Math.abs(h - 15840) < 100) pageSize = "Letter";
      else pageSize = "Custom";
    }
  }

  let marginsIn = null;
  const pgMar = docXml.match(/<w:pgMar\b([^>]*)\/>/);
  if (pgMar) {
    const getMar = (k) => {
      const val = parseInt((pgMar[1].match(new RegExp(`w:${k}="(\\d+)"`)) || [])[1] || "0", 10);
      return +(val / 1440).toFixed(2);
    };
    marginsIn = {
      top: getMar("top"),
      right: getMar("right"),
      bottom: getMar("bottom"),
      left: getMar("left"),
    };
  }

  const mediaCount = Object.keys(zip.files).filter(
    (f) => f.startsWith("word/media/") && !zip.files[f].dir
  ).length;

  // 5. Theme (fonts & colors)
  const fonts = new Set();
  const accentColors = new Set();
  if (zip.file("word/theme/theme1.xml")) {
    const themeXml = await zip.file("word/theme/theme1.xml").async("string");
    const majorFont = themeXml.match(/<a:majorFont>[\s\S]*?<a:latin\s+typeface="([^"]+)"/);
    const minorFont = themeXml.match(/<a:minorFont>[\s\S]*?<a:latin\s+typeface="([^"]+)"/);
    if (majorFont) fonts.add(majorFont[1]);
    if (minorFont) fonts.add(minorFont[1]);
    const colorMatches = themeXml.matchAll(/<a:accent[1-6]>[\s\S]*?<a:srgbClr\s+val="([0-9A-Fa-f]{6})"/g);
    for (const cm of colorMatches) accentColors.add(`#${cm[1].toUpperCase()}`);
  }
  if (zip.file("word/styles.xml")) {
    const stylesXml = await zip.file("word/styles.xml").async("string");
    const rFonts = stylesXml.matchAll(/<w:rFonts[^>]*w:ascii="([^"]+)"/g);
    let count = 0;
    for (const rf of rFonts) {
      if (count++ >= 5) break;
      fonts.add(rf[1]);
    }
    const hColors = stylesXml.matchAll(/<w:color\s+w:val="([0-9A-Fa-f]{6})"/g);
    let cCount = 0;
    for (const hc of hColors) {
      if (cCount++ >= 6) break;
      accentColors.add(`#${hc[1].toUpperCase()}`);
    }
  }

  return {
    file: absPath,
    recommendedTemplateMode: hasContentMarker ? "placeholder" : "replace-body",
    hasContentMarker,
    placeholders: placeholderList,
    layout: {
      pageSize,
      widthIn,
      heightIn,
      marginsIn,
      hasHeader: headers.length > 0,
      hasFooter: footers.length > 0,
      headerCount: headers.length,
      footerCount: footers.length,
      mediaCount,
    },
    theme: {
      fonts: [...fonts],
      colors: [...accentColors],
    },
    outline,
    tables,
  };
}

export function formatInspectReport(report) {
  const lines = [
    `# DOCX Inspection Report`,
    ``,
    `- **File**: \`${report.file}\``,
    `- **Recommended Template Mode**: \`${report.recommendedTemplateMode}\``,
    `- **Has \`{{CONTENT}}\` Marker**: ${report.hasContentMarker ? "Yes" : "No"}`,
    `- **Page Size**: ${report.layout.pageSize}${report.layout.widthIn ? ` (${report.layout.widthIn}" x ${report.layout.heightIn}")` : ""}`,
    `- **Margins (in)**: ${report.layout.marginsIn ? `T:${report.layout.marginsIn.top} R:${report.layout.marginsIn.right} B:${report.layout.marginsIn.bottom} L:${report.layout.marginsIn.left}` : "Unknown"}`,
    `- **Headers / Footers / Media**: ${report.layout.headerCount} / ${report.layout.footerCount} / ${report.layout.mediaCount}`,
    `- **Fonts Detected**: ${report.theme.fonts.length ? report.theme.fonts.join(", ") : "None detected"}`,
    `- **Colors Detected**: ${report.theme.colors.length ? report.theme.colors.join(", ") : "None detected"}`,
    ``,
  ];

  if (report.placeholders.length > 0) {
    lines.push(`## Placeholders (${report.placeholders.length})`);
    lines.push(report.placeholders.map((p) => `- \`${p}\``).join("\n"));
    lines.push("");
  }

  lines.push(`## Document Outline (${report.outline.length} headings)`);
  if (report.outline.length === 0) {
    lines.push("_No styled headings detected._");
  } else {
    for (const h of report.outline) {
      const indent = "  ".repeat(Math.max(h.level - 1, 0));
      const badge = h.level === 0 ? `[${h.style}]` : `H${h.level}`;
      lines.push(`${indent}- ${badge} ${h.text}`);
    }
  }
  lines.push("");

  lines.push(`## Tables (${report.tables.length})`);
  if (report.tables.length === 0) {
    lines.push("_No tables detected._");
  } else {
    for (const t of report.tables) {
      const hdrs = t.headers.filter(Boolean).join(" | ") || "(empty headers)";
      lines.push(`- Table #${t.index}: ${t.rows} rows x ${t.columns} cols — Headers: ${hdrs}`);
    }
  }
  return lines.join("\n");
}
