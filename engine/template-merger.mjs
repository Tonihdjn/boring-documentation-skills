import path from "node:path";
import { getLabels } from "./markdown-parser.mjs";

const MIME_BY_EXT = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  webp: "image/webp",
};

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function unescapeXml(str) {
  return String(str ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function extractParagraphText(pXml) {
  const tRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let text = "";
  let m;
  while ((m = tRegex.exec(pXml)) !== null) {
    text += unescapeXml(m[1]);
  }
  return text;
}

export function buildTemplateVars(metadata) {
  const labels = getLabels(metadata.language);
  const firstRev =
    metadata.revision_history && metadata.revision_history.length > 0
      ? metadata.revision_history[0]
      : null;
  return {
    TITLE: metadata.title || "",
    SUBTITLE: metadata.subtitle || "",
    DOC_TYPE: metadata.doc_type || "",
    DOC_ID: metadata.doc_id || "",
    VERSION: metadata.version || "",
    STATUS: metadata.status || "",
    DATE: metadata.date || "",
    AUTHOR: metadata.author || "",
    REVIEWER: metadata.reviewer || "",
    APPROVER: metadata.approver || "",
    CLIENT: metadata.client || "",
    PROJECT: metadata.project || "",
    ORGANIZATION: metadata.organization || "",
    CLASSIFICATION: (metadata.classification || "").toUpperCase(),
    TOC_TITLE: labels.tableOfContents,
    REV_VERSION: firstRev ? firstRev.version || "" : metadata.version || "1.0",
    REV_DATE: firstRev ? firstRev.date || "" : metadata.date || "",
    REV_AUTHOR: firstRev ? firstRev.author || "-" : metadata.author || "-",
    REV_DESCRIPTION: firstRev ? firstRev.description || "" : labels.initialRelease,
  };
}

/**
 * Replaces {{KEY}} placeholders across split <w:t> runs within each <w:p>.
 * Case-insensitive matching on placeholder names.
 */
export function replacePlaceholdersInXml(xml, vars) {
  const upperVars = {};
  for (const [k, v] of Object.entries(vars)) {
    upperVars[k.toUpperCase()] = String(v ?? "");
  }

  return xml.replace(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g, (pXml) => {
    const nodes = [];
    const tRegex = /(<w:t(?:\s[^>]*)?>)([\s\S]*?)(<\/w:t>)/g;
    let m;
    let fullText = "";

    while ((m = tRegex.exec(pXml)) !== null) {
      const decoded = unescapeXml(m[2]);
      nodes.push({
        startInXml: m.index,
        endInXml: m.index + m[0].length,
        openTag: m[1],
        closeTag: m[3],
        text: decoded,
        startChar: fullText.length,
        endChar: fullText.length + decoded.length,
      });
      fullText += decoded;
    }

    if (nodes.length === 0 || !fullText.includes("{{")) {
      return pXml;
    }

    const phRegex = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;
    const matches = [];
    let pm;
    while ((pm = phRegex.exec(fullText)) !== null) {
      const key = pm[1].toUpperCase();
      if (Object.prototype.hasOwnProperty.call(upperVars, key)) {
        matches.push({
          start: pm.index,
          end: pm.index + pm[0].length,
          replacement: upperVars[key],
        });
      }
    }

    if (matches.length === 0) return pXml;

    // Apply replacements back-to-front so char offsets stay valid across nodes
    const updatedTexts = nodes.map((n) => n.text);
    for (let i = matches.length - 1; i >= 0; i--) {
      const { start, end, replacement } = matches[i];
      let placed = false;
      for (let j = 0; j < nodes.length; j++) {
        const n = nodes[j];
        if (n.endChar <= start || n.startChar >= end) continue;
        const localStart = Math.max(0, start - n.startChar);
        const localEnd = Math.min(updatedTexts[j].length, end - n.startChar);
        if (!placed) {
          updatedTexts[j] =
            updatedTexts[j].slice(0, localStart) +
            replacement +
            updatedTexts[j].slice(localEnd);
          placed = true;
        } else {
          updatedTexts[j] =
            updatedTexts[j].slice(0, localStart) + updatedTexts[j].slice(localEnd);
        }
      }
    }

    // Rebuild paragraph XML back-to-front
    let out = pXml;
    for (let j = nodes.length - 1; j >= 0; j--) {
      const n = nodes[j];
      if (updatedTexts[j] === n.text) continue;
      let openTag = n.openTag;
      if (!/xml:space\s*=/.test(openTag)) {
        openTag = openTag.replace(/>$/, ' xml:space="preserve">');
      }
      const replacementXml = `${openTag}${escapeXml(updatedTexts[j])}${n.closeTag}`;
      out = out.slice(0, n.startInXml) + replacementXml + out.slice(n.endInXml);
    }
    return out;
  });
}

function findTocSdtRange(xml) {
  const stack = [];
  const tokenRegex = /<(\/?)w:sdt(?:\s[^>]*)?>/g;
  let m;
  while ((m = tokenRegex.exec(xml)) !== null) {
    const isClose = m[1] === "/";
    if (!isClose) {
      if (!m[0].endsWith("/>")) {
        stack.push(m.index);
      }
    } else if (stack.length > 0) {
      const start = stack.pop();
      const end = m.index + "</w:sdt>".length;
      const slice = xml.slice(start, end);
      if (
        /w:docPartGallery\s+w:val="Table of Contents"/i.test(slice) ||
        /<w:instrText(?:\s[^>]*)?>[^<]*\bTOC\b/i.test(slice)
      ) {
        return { start, end };
      }
    }
  }
  return null;
}

function readBookmarkText(xml, name, fallback) {
  const re = new RegExp(
    `<w:bookmarkStart\\b[^>]*w:name="${name}"[^>]*/>([\\s\\S]*?)<w:bookmarkEnd\\b`
  );
  const m = xml.match(re);
  if (!m) return fallback;
  const txt = extractParagraphText(m[1]).trim();
  return txt || fallback;
}

function expandRevisionHistoryRows(docXml, metadata) {
  const labels = getLabels(metadata.language);
  const rows =
    metadata.revision_history && metadata.revision_history.length > 0
      ? metadata.revision_history
      : [
          {
            version: metadata.version || "1.0",
            date: metadata.date || "",
            author: metadata.author || "-",
            description: labels.initialRelease,
          },
        ];

  return docXml.replace(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g, (trXml) => {
    const paras = trXml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) || [];
    const combinedText = paras.map(extractParagraphText).join(" ");
    if (!/\{\{\s*REV_(?:DESCRIPTION|VERSION)\s*\}\}/i.test(combinedText)) {
      return trXml;
    }
    return rows
      .map((r) =>
        replacePlaceholdersInXml(trXml, {
          REV_VERSION: r.version || "",
          REV_DATE: r.date || "",
          REV_AUTHOR: r.author || "-",
          REV_DESCRIPTION: r.description || "",
        })
      )
      .join("");
  });
}

function prependFrontMatterToTocSdt(sdtXml, tplDocXml, metadata) {
  if (
    !tplDocXml.includes('w:name="_TplDocCtrl"') ||
    !tplDocXml.includes('w:name="_TplVerHist"')
  ) {
    return sdtXml;
  }

  const openMatch = sdtXml.match(
    /(<w:sdtContent><w:p>)(<w:pPr>[\s\S]*?<\/w:pPr>)(<w:r><w:fldChar w:fldCharType="begin"[^>]*\/><w:instrText[^>]*>[\s\S]*?<\/w:instrText><w:fldChar w:fldCharType="separate"\/><\/w:r>)/
  );
  if (!openMatch) return sdtXml;

  const labels = getLabels(metadata.language);
  const docCtrlTitle = readBookmarkText(tplDocXml, "_TplDocCtrl", labels.documentControl);
  const verHistTitle = readBookmarkText(tplDocXml, "_TplVerHist", labels.revisionHistory);

  const tabPosMatch = sdtXml.match(/<w:tab\b[^>]*w:pos="(\d+)"/);
  const tabPos = tabPosMatch ? tabPosMatch[1] : "9458";

  const makeEntry = (styleId, anchor, title, leadRuns = "") =>
    `<w:p><w:pPr><w:pStyle w:val="${styleId}"/><w:tabs><w:tab w:val="right" w:pos="${tabPos}" w:leader="dot"/></w:tabs></w:pPr>${leadRuns}<w:hyperlink w:history="1" w:anchor="${anchor}"><w:r><w:t xml:space="preserve">${escapeXml(title)}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/><w:instrText xml:space="preserve">PAGEREF ${anchor} \\h</w:instrText><w:fldChar w:fldCharType="separate"/><w:fldChar w:fldCharType="end"/></w:r></w:hyperlink></w:p>`;

  const [, sdtContentP, firstPPr, fieldStartRuns] = openMatch;
  const docCtrlPara = makeEntry("TOC1", "_TplDocCtrl", docCtrlTitle, fieldStartRuns);
  const verHistPara = makeEntry("TOC2", "_TplVerHist", verHistTitle);

  return (
    sdtXml.slice(0, openMatch.index) +
    `<w:sdtContent>${docCtrlPara}${verHistPara}<w:p>${firstPPr}` +
    sdtXml.slice(openMatch.index + openMatch[0].length)
  );
}

export async function detectTemplateFeatures(templateBuffer, JSZip, requestedMode = "auto") {
  const zip = await JSZip.loadAsync(templateBuffer);
  const docEntry = zip.file("word/document.xml");
  if (!docEntry) {
    throw new Error("Invalid .docx template: missing word/document.xml");
  }
  const docXml = await docEntry.async("string");
  let mode = requestedMode;
  let hasFrontMatter = false;
  const pRegex = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  let m;
  while ((m = pRegex.exec(docXml)) !== null) {
    const pText = extractParagraphText(m[0]);
    if (mode !== "placeholder" && mode !== "replace-body") {
      if (/\{\{\s*CONTENT\s*\}\}/i.test(pText)) {
        mode = "placeholder";
      }
    }
    if (/\{\{\s*REV_DESCRIPTION\s*\}\}/i.test(pText)) {
      hasFrontMatter = true;
    }
  }
  if (mode !== "placeholder" && mode !== "replace-body") {
    mode = "replace-body";
  }
  const hasTocSdt = mode === "placeholder" && findTocSdtRange(docXml) !== null;
  hasFrontMatter = mode === "placeholder" && hasFrontMatter;
  return { mode, hasTocSdt, hasFrontMatter };
}

export async function detectTemplateMode(templateBuffer, JSZip, requestedMode = "auto") {
  const { mode } = await detectTemplateFeatures(templateBuffer, JSZip, requestedMode);
  return mode;
}

function ensureContentTypes(contentTypesXml, extensions, overrides = []) {
  let xml = contentTypesXml;
  for (const ext of extensions) {
    const clean = ext.toLowerCase().replace(/^\./, "");
    const mime = MIME_BY_EXT[clean];
    if (!mime) continue;
    const exists = new RegExp(`Extension=["']${clean}["']`, "i").test(xml);
    if (!exists) {
      xml = xml.replace(
        /<\/Types>/,
        `  <Default Extension="${clean}" ContentType="${mime}"/>\n</Types>`
      );
    }
  }
  for (const ov of overrides) {
    const exists = xml.includes(`PartName="${ov.partName}"`);
    if (!exists) {
      xml = xml.replace(
        /<\/Types>/,
        `  <Override PartName="${ov.partName}" ContentType="${ov.contentType}"/>\n</Types>`
      );
    }
  }
  return xml;
}

function parseRelationships(relsXml) {
  const rels = [];
  const regex = /<Relationship\b([^>]*?)\/>/g;
  let m;
  while ((m = regex.exec(relsXml)) !== null) {
    const attrs = m[1];
    const id = (attrs.match(/\bId="([^"]*)"/) || [])[1] || "";
    const type = (attrs.match(/\bType="([^"]*)"/) || [])[1] || "";
    const target = (attrs.match(/\bTarget="([^"]*)"/) || [])[1] || "";
    const targetMode = (attrs.match(/\bTargetMode="([^"]*)"/) || [])[1] || "";
    rels.push({ id, type, target, targetMode, raw: m[0] });
  }
  return rels;
}

function getMaxId(xml, attrRegex) {
  let max = 0;
  let m;
  while ((m = attrRegex.exec(xml)) !== null) {
    const n = parseInt(m[1], 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return max;
}

function extractBodyInner(docXml) {
  const startMatch = docXml.match(/<w:body(?:\s[^>]*)?>/);
  const endIdx = docXml.lastIndexOf("</w:body>");
  if (!startMatch || endIdx === -1) {
    throw new Error("Malformed OOXML: missing <w:body>...</w:body>");
  }
  const innerStart = startMatch.index + startMatch[0].length;
  const inner = docXml.slice(innerStart, endIdx);
  return {
    beforeBody: docXml.slice(0, innerStart),
    inner,
    afterBody: docXml.slice(endIdx),
  };
}

function splitTrailingSectPr(bodyInner) {
  const idx = bodyInner.lastIndexOf("<w:sectPr");
  if (idx === -1) {
    return { content: bodyInner, sectPr: "" };
  }
  const closeIdx = bodyInner.indexOf("</w:sectPr>", idx);
  if (closeIdx === -1) {
    // self-closing <w:sectPr .../>
    const scIdx = bodyInner.indexOf("/>", idx);
    if (scIdx !== -1 && bodyInner.slice(scIdx + 2).trim() === "") {
      return {
        content: bodyInner.slice(0, idx),
        sectPr: bodyInner.slice(idx),
      };
    }
    return { content: bodyInner, sectPr: "" };
  }
  const afterClose = bodyInner.slice(closeIdx + "</w:sectPr>".length);
  if (afterClose.trim() === "") {
    return {
      content: bodyInner.slice(0, idx),
      sectPr: bodyInner.slice(idx),
    };
  }
  return { content: bodyInner, sectPr: "" };
}

function mergeNumberingXml(tplNumXml, genNumXml) {
  if (!genNumXml) return { xml: tplNumXml, numIdMap: new Map() };

  const numIdMap = new Map();
  const absIdMap = new Map();

  if (!tplNumXml) {
    return { xml: genNumXml, numIdMap };
  }

  const maxTplAbs = getMaxId(tplNumXml, /<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"/g);
  const maxTplNum = getMaxId(tplNumXml, /<w:num\b[^>]*w:numId="(\d+)"/g);
  const absOffset = maxTplAbs + 100;
  const numOffset = maxTplNum + 100;

  const absBlocks = [];
  const absRegex = /<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>[\s\S]*?<\/w:abstractNum>/g;
  let m;
  while ((m = absRegex.exec(genNumXml)) !== null) {
    const oldId = m[1];
    const newId = String(parseInt(oldId, 10) + absOffset);
    absIdMap.set(oldId, newId);
    const updated = m[0].replace(
      /w:abstractNumId="\d+"/,
      `w:abstractNumId="${newId}"`
    );
    absBlocks.push(updated);
  }

  const numBlocks = [];
  const numRegex = /<w:num\b[^>]*w:numId="(\d+)"[^>]*>[\s\S]*?<\/w:num>/g;
  while ((m = numRegex.exec(genNumXml)) !== null) {
    const oldId = m[1];
    const newId = String(parseInt(oldId, 10) + numOffset);
    numIdMap.set(oldId, newId);
    let updated = m[0].replace(/w:numId="\d+"/, `w:numId="${newId}"`);
    updated = updated.replace(
      /<w:abstractNumId\s+w:val="(\d+)"\s*\/>/g,
      (_, refOld) => `<w:abstractNumId w:val="${absIdMap.get(refOld) || refOld}"/>`
    );
    numBlocks.push(updated);
  }

  let out = tplNumXml;
  // OOXML schema requirement: ALL <w:abstractNum> elements MUST appear before the first <w:num> element.
  if (absBlocks.length > 0) {
    const firstNumMatch = out.match(/<w:num(?:\s|>)/);
    if (firstNumMatch) {
      out =
        out.slice(0, firstNumMatch.index) +
        absBlocks.join("\n") +
        "\n" +
        out.slice(firstNumMatch.index);
    } else {
      out = out.replace(/<\/w:numbering>/, `${absBlocks.join("\n")}\n</w:numbering>`);
    }
  }
  if (numBlocks.length > 0) {
    out = out.replace(/<\/w:numbering>/, `${numBlocks.join("\n")}\n</w:numbering>`);
  }

  return { xml: out, numIdMap };
}

function mergeStylesXml(tplStylesXml, genStylesXml) {
  if (!tplStylesXml || !genStylesXml) return tplStylesXml || genStylesXml;
  const existingIds = new Set();
  const idRegex = /<w:style\b[^>]*w:styleId="([^"]+)"/g;
  let m;
  while ((m = idRegex.exec(tplStylesXml)) !== null) {
    existingIds.add(m[1]);
  }

  const additions = [];
  const styleRegex = /<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>[\s\S]*?<\/w:style>/g;
  while ((m = styleRegex.exec(genStylesXml)) !== null) {
    if (!existingIds.has(m[1])) {
      additions.push(m[0]);
      existingIds.add(m[1]);
    }
  }

  if (additions.length === 0) return tplStylesXml;
  return tplStylesXml.replace(/<\/w:styles>/, `${additions.join("\n")}\n</w:styles>`);
}

function ensureUpdateFields(settingsXml) {
  if (!settingsXml) return settingsXml;
  if (/<w:updateFields\b/i.test(settingsXml)) {
    return settingsXml.replace(
      /<w:updateFields\b[^>]*\/?>/i,
      '<w:updateFields w:val="true"/>'
    );
  }
  return settingsXml.replace(
    /<\/w:settings>/,
    '  <w:updateFields w:val="true"/>\n</w:settings>'
  );
}

export async function mergeWithTemplate(
  templateBuffer,
  generatedBuffer,
  metadata,
  { JSZip, templateMode = "auto" }
) {
  const mode = await detectTemplateMode(templateBuffer, JSZip, templateMode);
  const tplZip = await JSZip.loadAsync(templateBuffer);
  const genZip = await JSZip.loadAsync(generatedBuffer);
  const vars = buildTemplateVars(metadata);

  // 1. Copy media files from generated doc with collision-safe names
  const mediaNameMap = new Map();
  const addedExtensions = new Set();
  let mediaIdx = 1;
  const genMediaFiles = Object.keys(genZip.files).filter(
    (f) => f.startsWith("word/media/") && !genZip.files[f].dir
  );
  for (const oldPath of genMediaFiles) {
    const baseName = path.posix.basename(oldPath);
    const ext = path.posix.extname(baseName).replace(/^\./, "").toLowerCase();
    const newBase = `gen_media_${mediaIdx++}_${baseName}`;
    const newPath = `word/media/${newBase}`;
    const data = await genZip.file(oldPath).async("nodebuffer");
    tplZip.file(newPath, data);
    mediaNameMap.set(`media/${baseName}`, `media/${newBase}`);
    mediaNameMap.set(`/word/media/${baseName}`, `media/${newBase}`);
    if (ext) addedExtensions.add(ext);
  }

  // 2. Merge relationships (images & hyperlinks)
  const tplRelsPath = "word/_rels/document.xml.rels";
  let tplRelsXml = tplZip.file(tplRelsPath)
    ? await tplZip.file(tplRelsPath).async("string")
    : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  const tplRels = parseRelationships(tplRelsXml);
  const usedRids = new Set(tplRels.map((r) => r.id));

  let ridCounter = 1;
  const nextRid = () => {
    while (usedRids.has(`rIdGen${ridCounter}`)) ridCounter++;
    const id = `rIdGen${ridCounter++}`;
    usedRids.add(id);
    return id;
  };

  const rIdMap = new Map();
  const newRelTags = [];
  if (genZip.file("word/_rels/document.xml.rels")) {
    const genRelsXml = await genZip.file("word/_rels/document.xml.rels").async("string");
    const genRels = parseRelationships(genRelsXml);
    for (const rel of genRels) {
      const isImage = rel.type.includes("/image");
      const isHyperlink = rel.type.includes("/hyperlink");
      if (!isImage && !isHyperlink) continue;
      const newId = nextRid();
      rIdMap.set(rel.id, newId);
      const mappedTarget = isImage ? mediaNameMap.get(rel.target) || rel.target : rel.target;
      const modeAttr = rel.targetMode ? ` TargetMode="${escapeXml(rel.targetMode)}"` : "";
      newRelTags.push(
        `  <Relationship Id="${newId}" Type="${escapeXml(rel.type)}" Target="${escapeXml(mappedTarget)}"${modeAttr}/>`
      );
    }
  }

  // 3. Merge numbering definitions
  const addedOverrides = [];
  let numIdMap = new Map();
  const genNumFile = genZip.file("word/numbering.xml");
  if (genNumFile) {
    const genNumXml = await genNumFile.async("string");
    const tplNumFile = tplZip.file("word/numbering.xml");
    const tplNumXml = tplNumFile ? await tplNumFile.async("string") : null;
    const mergedNum = mergeNumberingXml(tplNumXml, genNumXml);
    numIdMap = mergedNum.numIdMap;
    tplZip.file("word/numbering.xml", mergedNum.xml);

    if (!tplNumFile) {
      const hasNumRel = tplRels.some((r) => r.type.includes("/numbering"));
      if (!hasNumRel) {
        newRelTags.push(
          `  <Relationship Id="${nextRid()}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>`
        );
      }
      addedOverrides.push({
        partName: "/word/numbering.xml",
        contentType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml",
      });
    }
  }

  if (newRelTags.length > 0) {
    tplRelsXml = tplRelsXml.replace(
      /<\/Relationships>/,
      `${newRelTags.join("\n")}\n</Relationships>`
    );
    tplZip.file(tplRelsPath, tplRelsXml);
  }

  // 4. Update [Content_Types].xml
  if (tplZip.file("[Content_Types].xml")) {
    const ctXml = await tplZip.file("[Content_Types].xml").async("string");
    tplZip.file(
      "[Content_Types].xml",
      ensureContentTypes(ctXml, addedExtensions, addedOverrides)
    );
  }

  // 5. Merge missing styles only (corporate styles always win!)
  if (tplZip.file("word/styles.xml") && genZip.file("word/styles.xml")) {
    const tplStyles = await tplZip.file("word/styles.xml").async("string");
    const genStyles = await genZip.file("word/styles.xml").async("string");
    tplZip.file("word/styles.xml", mergeStylesXml(tplStyles, genStyles));
  }

  // 6. Rewrite generated body XML (rIds, numIds, DrawingML docPr IDs)
  const genDocXml = await genZip.file("word/document.xml").async("string");
  const { inner: genInner } = extractBodyInner(genDocXml);
  let { content: rewrittenBody } = splitTrailingSectPr(genInner);

  if (rIdMap.size > 0) {
    rewrittenBody = rewrittenBody.replace(
      /\b(r:embed|r:link|r:id)="([^"]+)"/g,
      (full, attr, oldId) => (rIdMap.has(oldId) ? `${attr}="${rIdMap.get(oldId)}"` : full)
    );
  }
  if (numIdMap.size > 0) {
    rewrittenBody = rewrittenBody.replace(
      /<w:numId\s+w:val="(\d+)"\s*\/>/g,
      (full, oldId) =>
        numIdMap.has(oldId) ? `<w:numId w:val="${numIdMap.get(oldId)}"/>` : full
    );
  }
  rewrittenBody = rewrittenBody.replace(
    /<wp:docPr\b([^>]*?)\bid="(\d+)"/g,
    (_, attrs, oldId) => `<wp:docPr${attrs}id="${parseInt(oldId, 10) + 50000}"`
  );

  // 7. Substitute metadata placeholders in template headers & footers
  for (const filePath of Object.keys(tplZip.files)) {
    if (/^word\/(header|footer)\d*\.xml$/i.test(filePath) && !tplZip.files[filePath].dir) {
      const xml = await tplZip.file(filePath).async("string");
      tplZip.file(filePath, replacePlaceholdersInXml(xml, vars));
    }
  }

  // 8. Substitute metadata placeholders & inject body into template document.xml
  let tplDocXml = await tplZip.file("word/document.xml").async("string");
  const maxTplBookmarkId = getMaxId(
    tplDocXml,
    /<w:bookmark(?:Start|End)\b[^>]*w:id="(\d+)"/g
  );
  const bookmarkOffset = maxTplBookmarkId + 1000;
  rewrittenBody = rewrittenBody
    .replace(
      /(<w:bookmark(?:Start|End)\b[^>]*\bw:id=")(\d+)(")/g,
      (_, prefix, oldId, suffix) => `${prefix}${parseInt(oldId, 10) + bookmarkOffset}${suffix}`
    )
    .replace(/w:name="_Toc(\d+)"/g, 'w:name="_GenToc$1"')
    .replace(/w:anchor="_Toc(\d+)"/g, 'w:anchor="_GenToc$1"')
    .replace(/PAGEREF _Toc(\d+)\b/g, "PAGEREF _GenToc$1");

  if (mode === "placeholder") {
    tplDocXml = expandRevisionHistoryRows(tplDocXml, metadata);
  }
  tplDocXml = replacePlaceholdersInXml(tplDocXml, vars);

  if (mode === "placeholder") {
    const genTocRange = findTocSdtRange(rewrittenBody);
    const tplTocRange = findTocSdtRange(tplDocXml);
    if (genTocRange && tplTocRange) {
      let populatedTocSdt = rewrittenBody.slice(genTocRange.start, genTocRange.end);
      rewrittenBody =
        rewrittenBody.slice(0, genTocRange.start) + rewrittenBody.slice(genTocRange.end);
      populatedTocSdt = prependFrontMatterToTocSdt(populatedTocSdt, tplDocXml, metadata);
      tplDocXml =
        tplDocXml.slice(0, tplTocRange.start) +
        populatedTocSdt +
        tplDocXml.slice(tplTocRange.end);
    }

    let injected = false;
    tplDocXml = tplDocXml.replace(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g, (pXml) => {
      if (!injected && /\{\{\s*CONTENT\s*\}\}/i.test(extractParagraphText(pXml))) {
        injected = true;
        return rewrittenBody;
      }
      return pXml;
    });
    if (!injected) {
      throw new Error(
        "Template mode 'placeholder' selected, but {{CONTENT}} marker was not found in word/document.xml."
      );
    }
  } else {
    const { beforeBody, inner: tplInner, afterBody } = extractBodyInner(tplDocXml);
    const { sectPr } = splitTrailingSectPr(tplInner);
    tplDocXml = `${beforeBody}${rewrittenBody}${sectPr}${afterBody}`;
  }

  tplZip.file("word/document.xml", tplDocXml);

  // 9. Ensure TOC/fields update automatically when opened in Word
  if (tplZip.file("word/settings.xml")) {
    const settingsXml = await tplZip.file("word/settings.xml").async("string");
    tplZip.file("word/settings.xml", ensureUpdateFields(settingsXml));
  }

  return {
    buffer: await tplZip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
    mode,
  };
}
