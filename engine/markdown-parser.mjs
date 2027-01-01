import fs from "node:fs";
import path from "node:path";

export const DEFAULT_BRANDING = {
  logo: "",
  primary_color: "#111111",
  secondary_color: "#333333",
  accent_color: "#555555",
  text_color: "#1A1A1A",
  muted_color: "#666666",
  font_family: "Calibri",
  header_text: "",
  footer_text: "",
  page_size: "A4",
  margin_in: 0.85,
};

export const LABELS = {
  en: {
    preparedFor: "Prepared For",
    preparedBy: "Prepared By",
    client: "Client",
    project: "Project",
    documentId: "Document ID",
    version: "Version",
    status: "Status",
    date: "Date",
    author: "Author",
    reviewer: "Reviewer",
    approver: "Approver",
    classification: "Classification",
    organization: "Organization",
    documentControl: "Document Control",
    revisionHistory: "Version History",
    initialRelease: "Initial release",
    tableOfContents: "Table of Contents",
    description: "Description",
    page: "Page",
    of: "of",
    figure: "Figure",
    field: "Field",
    value: "Value",
    tocHint: "Update table of contents in Word (Right-click -> Update Field) if page numbers change.",
  },
  id: {
    preparedFor: "Disiapkan Untuk",
    preparedBy: "Disiapkan Oleh",
    client: "Klien",
    project: "Proyek",
    documentId: "ID Dokumen",
    version: "Versi",
    status: "Status",
    date: "Tanggal",
    author: "Penulis",
    reviewer: "Peninjau",
    approver: "Penyetuju",
    classification: "Klasifikasi",
    organization: "Organisasi",
    documentControl: "Kontrol Dokumen",
    revisionHistory: "Riwayat Versi",
    initialRelease: "Rilis awal",
    tableOfContents: "Daftar Isi",
    description: "Deskripsi",
    page: "Halaman",
    of: "dari",
    figure: "Gambar",
    field: "Kolom",
    value: "Nilai",
    tocHint: "Perbarui daftar isi di Microsoft Word (Klik kanan -> Update Field) bila nomor halaman berubah.",
  },
};

export function getLabels(language = "en") {
  return String(language).toLowerCase().startsWith("id") ? LABELS.id : LABELS.en;
}

const CALLOUT_TITLES = {
  NOTE: { en: "Note", id: "Catatan" },
  TIP: { en: "Tip", id: "Tips" },
  IMPORTANT: { en: "Important", id: "Penting" },
  WARNING: { en: "Warning", id: "Peringatan" },
  CAUTION: { en: "Caution", id: "Perhatian" },
  CRITICAL: { en: "Critical", id: "Kritis" },
  ROLLBACK: { en: "Rollback", id: "Rollback" },
};

export function getCalloutTitle(variant, language = "en") {
  const key = String(variant || "NOTE").toUpperCase();
  const langKey = String(language).toLowerCase().startsWith("id") ? "id" : "en";
  return (CALLOUT_TITLES[key] && CALLOUT_TITLES[key][langKey]) || key;
}

export function normalizeHex(color, fallback = "#111111") {
  if (!color || typeof color !== "string") return fallback;
  const trimmed = color.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split("")
      .map((c) => c + c)
      .join("")
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}

export function hexNoHash(color, fallback = "111111") {
  return normalizeHex(color, `#${fallback}`).slice(1);
}

export function extractFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    return { rawFrontmatter: "", body: markdown, frontmatterLines: 0 };
  }
  const frontmatterLines = match[0].split(/\r?\n/).length - 1;
  return {
    rawFrontmatter: match[1],
    body: markdown.slice(match[0].length),
    frontmatterLines,
  };
}

export function loadBrandingFile(brandingPath, yaml) {
  if (!brandingPath) return {};
  const abs = path.resolve(brandingPath);
  const raw = fs.readFileSync(abs, "utf8");
  const parsed = yaml.load(raw) || {};
  if (typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Branding file must be a YAML mapping: ${abs}`);
  }
  const out = { ...parsed };
  if (out.logo && !path.isAbsolute(out.logo)) {
    out.logo = path.resolve(path.dirname(abs), out.logo);
  }
  return out;
}

export function splitTbdSegments(text) {
  if (!text) return [];
  const regex = /(\[TBD(?::[^\]]*)?\])/gi;
  const parts = [];
  let lastIndex = 0;
  let m;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ type: "text", text: text.slice(lastIndex, m.index) });
    }
    parts.push({ type: "tbd", text: m[1] });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push({ type: "text", text: text.slice(lastIndex) });
  }
  return parts;
}

function unescapeHtmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function normalizeInlineTokens(tokens = [], baseDir = "") {
  const result = [];
  for (const tok of tokens) {
    if (!tok) continue;
    switch (tok.type) {
      case "text": {
        if (Array.isArray(tok.tokens) && tok.tokens.length > 0) {
          result.push(...normalizeInlineTokens(tok.tokens, baseDir));
        } else {
          result.push(...splitTbdSegments(unescapeHtmlEntities(tok.text || tok.raw || "")));
        }
        break;
      }
      case "escape": {
        result.push({ type: "text", text: unescapeHtmlEntities(tok.text || "") });
        break;
      }
      case "strong": {
        result.push({
          type: "strong",
          tokens: normalizeInlineTokens(tok.tokens || [], baseDir),
        });
        break;
      }
      case "em": {
        result.push({
          type: "em",
          tokens: normalizeInlineTokens(tok.tokens || [], baseDir),
        });
        break;
      }
      case "del": {
        result.push({
          type: "del",
          tokens: normalizeInlineTokens(tok.tokens || [], baseDir),
        });
        break;
      }
      case "codespan": {
        result.push({
          type: "codespan",
          text: unescapeHtmlEntities(tok.text || ""),
        });
        break;
      }
      case "link": {
        result.push({
          type: "link",
          href: tok.href || "",
          title: tok.title || "",
          tokens: normalizeInlineTokens(tok.tokens || [], baseDir),
        });
        break;
      }
      case "image": {
        const href = tok.href || "";
        const isRemote = /^https?:\/\//i.test(href) || /^data:/i.test(href);
        const resolvedPath = isRemote ? href : path.resolve(baseDir, href);
        result.push({
          type: "image",
          href,
          alt: tok.text || "",
          title: tok.title || "",
          resolvedPath,
          isRemote,
        });
        break;
      }
      case "br": {
        result.push({ type: "br" });
        break;
      }
      case "html": {
        const raw = tok.raw || tok.text || "";
        if (/^<br\s*\/?>$/i.test(raw.trim())) {
          result.push({ type: "br" });
        }
        break;
      }
      default: {
        if (tok.text) {
          result.push(...splitTbdSegments(unescapeHtmlEntities(tok.text)));
        }
        break;
      }
    }
  }
  return result;
}

export function flattenInlineText(tokens = []) {
  let out = "";
  for (const tok of tokens) {
    if (!tok) continue;
    if (tok.type === "text" || tok.type === "tbd" || tok.type === "codespan") {
      out += tok.text || "";
    } else if (tok.type === "br") {
      out += "\n";
    } else if (tok.type === "image") {
      out += tok.alt || "";
    } else if (Array.isArray(tok.tokens)) {
      out += flattenInlineText(tok.tokens);
    }
  }
  return out;
}

function isPagebreakText(raw) {
  const t = String(raw || "").trim();
  return (
    /^<!--\s*page-?break\s*-->$/i.test(t) ||
    /^\\pagebreak$/i.test(t) ||
    /^\\newpage$/i.test(t)
  );
}

function normalizeListItems(items = [], baseDir = "") {
  return items.map((item) => {
    const inlineTokens = [];
    const subBlocks = [];
    for (const sub of item.tokens || []) {
      if (sub.type === "text") {
        if (Array.isArray(sub.tokens) && sub.tokens.length > 0) {
          inlineTokens.push(...normalizeInlineTokens(sub.tokens, baseDir));
        } else {
          inlineTokens.push(...splitTbdSegments(unescapeHtmlEntities(sub.text || "")));
        }
      } else if (sub.type === "paragraph") {
        if (inlineTokens.length === 0) {
          inlineTokens.push(...normalizeInlineTokens(sub.tokens || [], baseDir));
        } else {
          subBlocks.push({
            type: "paragraph",
            tokens: normalizeInlineTokens(sub.tokens || [], baseDir),
          });
        }
      } else if (sub.type === "list") {
        subBlocks.push({
          type: "list",
          ordered: Boolean(sub.ordered),
          start: sub.start || 1,
          items: normalizeListItems(sub.items || [], baseDir),
        });
      } else if (sub.type === "code") {
        if ((sub.lang || "").toLowerCase() === "mermaid") {
          subBlocks.push({ type: "mermaid", code: sub.text || "" });
        } else {
          subBlocks.push({
            type: "code",
            lang: (sub.lang || "").trim(),
            text: sub.text || "",
          });
        }
      } else if (sub.type === "blockquote") {
        subBlocks.push(...normalizeBlockquote(sub, baseDir));
      } else if (sub.type === "checkbox") {
        // handled by item.task / item.checked
      }
    }
    return {
      task: Boolean(item.task),
      checked: Boolean(item.checked),
      tokens: inlineTokens,
      children: subBlocks,
    };
  });
}

function normalizeBlockquote(tok, baseDir) {
  const innerBlocks = normalizeBlockTokens(tok.tokens || [], baseDir);
  if (innerBlocks.length > 0 && innerBlocks[0].type === "paragraph") {
    const firstText = flattenInlineText(innerBlocks[0].tokens);
    const match = firstText.match(
      /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|ROLLBACK|CRITICAL)\]\s*(?:\r?\n)?/i
    );
    if (match) {
      const variant = match[1].toUpperCase();
      // Strip the [!VARIANT] marker from the leading tokens of the first paragraph
      let remaining = match[0].length;
      const newFirstTokens = [];
      for (const inline of innerBlocks[0].tokens) {
        if (remaining <= 0) {
          newFirstTokens.push(inline);
          continue;
        }
        if (inline.type === "text" || inline.type === "tbd") {
          if (inline.text.length <= remaining) {
            remaining -= inline.text.length;
          } else {
            const sliced = inline.text.slice(remaining);
            remaining = 0;
            if (sliced) newFirstTokens.push({ ...inline, text: sliced });
          }
        } else if (inline.type === "br") {
          remaining = 0;
        } else {
          remaining = 0;
          newFirstTokens.push(inline);
        }
      }

      // Check if an explicit custom title sits on the same line before a line break
      const restBlocks = [];
      if (newFirstTokens.length > 0) {
        restBlocks.push({ type: "paragraph", tokens: newFirstTokens });
      }
      restBlocks.push(...innerBlocks.slice(1));

      return [
        {
          type: "callout",
          variant,
          blocks: restBlocks,
        },
      ];
    }
  }
  return [{ type: "blockquote", blocks: innerBlocks }];
}

function normalizeBlockTokens(tokens = [], baseDir = "") {
  const blocks = [];
  for (const tok of tokens) {
    if (!tok) continue;
    switch (tok.type) {
      case "space":
        break;
      case "html": {
        if (isPagebreakText(tok.raw || tok.text)) {
          blocks.push({ type: "pagebreak" });
        }
        break;
      }
      case "hr": {
        blocks.push({ type: "hr" });
        break;
      }
      case "heading": {
        const inlineTokens = normalizeInlineTokens(tok.tokens || [], baseDir);
        blocks.push({
          type: "heading",
          depth: Math.min(Math.max(tok.depth || 1, 1), 4),
          text: flattenInlineText(inlineTokens),
          tokens: inlineTokens,
        });
        break;
      }
      case "paragraph": {
        const rawTrim = (tok.raw || "").trim();
        if (isPagebreakText(rawTrim)) {
          blocks.push({ type: "pagebreak" });
          break;
        }
        const rawTokens = (tok.tokens || []).filter(
          (t) => !(t.type === "text" && !String(t.text || "").trim())
        );
        if (rawTokens.length === 1 && rawTokens[0].type === "image") {
          const img = rawTokens[0];
          const href = img.href || "";
          const isRemote = /^https?:\/\//i.test(href) || /^data:/i.test(href);
          blocks.push({
            type: "figure",
            href,
            alt: img.text || "",
            title: img.title || "",
            resolvedPath: isRemote ? href : path.resolve(baseDir, href),
            isRemote,
          });
          break;
        }
        blocks.push({
          type: "paragraph",
          tokens: normalizeInlineTokens(tok.tokens || [], baseDir),
        });
        break;
      }
      case "blockquote": {
        blocks.push(...normalizeBlockquote(tok, baseDir));
        break;
      }
      case "list": {
        blocks.push({
          type: "list",
          ordered: Boolean(tok.ordered),
          start: tok.start || 1,
          items: normalizeListItems(tok.items || [], baseDir),
        });
        break;
      }
      case "table": {
        const align = Array.isArray(tok.align)
          ? tok.align.map((a) => a || "left")
          : [];
        const header = (tok.header || []).map((cell) => {
          if (cell && typeof cell === "object" && Array.isArray(cell.tokens)) {
            return normalizeInlineTokens(cell.tokens, baseDir);
          }
          const txt = typeof cell === "object" ? cell?.text || "" : String(cell || "");
          return splitTbdSegments(unescapeHtmlEntities(txt));
        });
        const rows = (tok.rows || []).map((row) =>
          (row || []).map((cell) => {
            if (cell && typeof cell === "object" && Array.isArray(cell.tokens)) {
              return normalizeInlineTokens(cell.tokens, baseDir);
            }
            const txt = typeof cell === "object" ? cell?.text || "" : String(cell || "");
            return splitTbdSegments(unescapeHtmlEntities(txt));
          })
        );
        blocks.push({ type: "table", align, header, rows });
        break;
      }
      case "code": {
        const lang = String(tok.lang || "").trim().toLowerCase();
        if (lang === "mermaid") {
          blocks.push({ type: "mermaid", code: tok.text || "" });
        } else {
          blocks.push({
            type: "code",
            lang: String(tok.lang || "").trim(),
            text: tok.text || "",
          });
        }
        break;
      }
      default: {
        if (tok.text) {
          blocks.push({
            type: "paragraph",
            tokens: splitTbdSegments(unescapeHtmlEntities(tok.text)),
          });
        }
        break;
      }
    }
  }
  return blocks;
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

export function parseDocument(markdown, mdPath, { marked, yaml, cliBranding = {} }) {
  const baseDir = mdPath ? path.dirname(path.resolve(mdPath)) : process.cwd();
  const { rawFrontmatter, body, frontmatterLines } = extractFrontmatter(markdown);

  let fm = {};
  if (rawFrontmatter.trim()) {
    const loaded = yaml.load(rawFrontmatter);
    if (loaded && typeof loaded === "object" && !Array.isArray(loaded)) {
      fm = loaded;
    }
  }

  const fmBranding =
    fm.branding && typeof fm.branding === "object" ? { ...fm.branding } : {};
  if (fmBranding.logo && !path.isAbsolute(fmBranding.logo)) {
    fmBranding.logo = path.resolve(baseDir, fmBranding.logo);
  }

  const branding = {
    ...DEFAULT_BRANDING,
    ...fmBranding,
    ...cliBranding,
  };
  branding.primary_color = normalizeHex(branding.primary_color, DEFAULT_BRANDING.primary_color);
  branding.secondary_color = normalizeHex(branding.secondary_color, DEFAULT_BRANDING.secondary_color);
  branding.accent_color = normalizeHex(branding.accent_color, DEFAULT_BRANDING.accent_color);
  branding.text_color = normalizeHex(branding.text_color, DEFAULT_BRANDING.text_color);
  branding.muted_color = normalizeHex(branding.muted_color, DEFAULT_BRANDING.muted_color);
  branding.page_size = String(branding.page_size || "A4").toUpperCase() === "LETTER" ? "Letter" : "A4";
  branding.margin_in = Number(branding.margin_in) > 0 ? Number(branding.margin_in) : 0.85;

  const fallbackTitle = mdPath
    ? path.basename(mdPath, path.extname(mdPath)).replace(/[-_]+/g, " ")
    : "Untitled Document";

  const language = String(fm.language || "en").toLowerCase().startsWith("id") ? "id" : "en";
  const today = new Date().toISOString().slice(0, 10);

  const metadata = {
    title: String(fm.title || fallbackTitle),
    subtitle: String(fm.subtitle || ""),
    doc_type: String(fm.doc_type || "Technical Document"),
    doc_id: String(fm.doc_id || "DOC-001"),
    version: String(fm.version || "1.0"),
    status: String(fm.status || "Draft"),
    date: String(fm.date || today),
    classification: String(fm.classification || "INTERNAL"),
    author: String(fm.author || ""),
    reviewer: String(fm.reviewer || ""),
    approver: String(fm.approver || ""),
    client: String(fm.client || ""),
    project: String(fm.project || ""),
    organization: String(fm.organization || ""),
    language,
    revision_history: Array.isArray(fm.revision_history)
      ? fm.revision_history.map((r) => ({
          version: String(r?.version || ""),
          date: String(r?.date || ""),
          author: String(r?.author || ""),
          description: String(r?.description || ""),
        }))
      : [],
    branding,
  };

  const lexed = marked.lexer(body, { gfm: true, breaks: false });
  const blocks = normalizeBlockTokens(lexed, baseDir);

  const headings = [];
  const usedIds = new Map();
  for (const b of blocks) {
    if (b.type === "heading") {
      const baseId = slugify(b.text) || `section-${headings.length + 1}`;
      const count = usedIds.get(baseId) || 0;
      usedIds.set(baseId, count + 1);
      b.id = count === 0 ? baseId : `${baseId}-${count + 1}`;
      headings.push({ depth: b.depth, text: b.text, id: b.id });
    }
  }

  return {
    metadata,
    blocks,
    headings,
    rawMarkdown: markdown,
    rawBody: body,
    frontmatter: fm,
    frontmatterLines,
    baseDir,
  };
}

export function collectMermaidBlocks(blocks = []) {
  const out = [];
  let index = 0;
  const walk = (list = []) => {
    for (const b of list) {
      if (!b) continue;
      if (b.type === "mermaid") {
        index += 1;
        out.push({ index, code: b.code || "" });
      }
      if (Array.isArray(b.blocks)) {
        walk(b.blocks);
      }
      if (Array.isArray(b.items)) {
        for (const it of b.items) {
          walk(it.children || []);
        }
      }
    }
  };
  walk(blocks);
  return out;
}

export function auditDocument(parsed, mdPath) {
  const errors = [];
  const warnings = [];
  const tbdItems = [];

  // 1. Check required frontmatter fields
  const requiredFields = ["title", "doc_type", "doc_id", "version", "date", "author"];
  for (const field of requiredFields) {
    const val = parsed.frontmatter?.[field];
    if (val === undefined || val === null || String(val).trim() === "") {
      warnings.push(`Missing or empty frontmatter field: '${field}'`);
    }
  }

  // 2. Check logo file if specified
  const logoPath = parsed.metadata?.branding?.logo;
  if (logoPath && !/^https?:\/\//i.test(logoPath) && !/^data:/i.test(logoPath)) {
    if (!fs.existsSync(logoPath)) {
      errors.push(`Branding logo file not found: ${logoPath}`);
    }
  }

  // 3. Check document content & headings
  if (!parsed.blocks || parsed.blocks.length === 0) {
    errors.push("Document body is empty.");
  }
  if (!parsed.headings || parsed.headings.length === 0) {
    warnings.push("Document contains no Markdown headings (H1-H4).");
  }

  // 4. Verify local image paths in figures and inline tokens
  const checkImage = (img) => {
    if (!img || img.isRemote) return;
    if (!fs.existsSync(img.resolvedPath)) {
      errors.push(`Broken image path: '${img.href}' (resolved to ${img.resolvedPath})`);
    }
  };
  const walkInline = (tokens = []) => {
    for (const t of tokens) {
      if (t.type === "image") checkImage(t);
      if (Array.isArray(t.tokens)) walkInline(t.tokens);
    }
  };
  let calloutCount = 0;
  const walkBlocks = (blocks = []) => {
    for (const b of blocks) {
      if (b.type === "callout") calloutCount += 1;
      if (b.type === "figure") checkImage(b);
      if (Array.isArray(b.tokens)) walkInline(b.tokens);
      if (Array.isArray(b.blocks)) walkBlocks(b.blocks);
      if (Array.isArray(b.items)) {
        for (const it of b.items) {
          walkInline(it.tokens);
          walkBlocks(it.children);
        }
      }
      if (b.type === "table") {
        b.header.forEach(walkInline);
        b.rows.forEach((r) => r.forEach(walkInline));
      }
    }
  };
  walkBlocks(parsed.blocks);

  if (calloutCount > 0) {
    warnings.push(
      `Document contains ${calloutCount} callout block(s) ([!NOTE]/[!IMPORTANT]/etc.); prefer plain prose paragraphs or tables for natural enterprise formatting.`
    );
  }

  // 5. Find [TBD] occurrences with line numbers
  const lines = parsed.rawMarkdown.split(/\r?\n/);
  const tbdRegex = /\[TBD(?::[^\]]*)?\]/gi;
  for (let i = 0; i < lines.length; i++) {
    let m;
    while ((m = tbdRegex.exec(lines[i])) !== null) {
      tbdItems.push({ line: i + 1, marker: m[0], context: lines[i].trim().slice(0, 120) });
    }
  }

  // 6. MOP-specific critical section checks
  const docTypeLower = String(parsed.metadata?.doc_type || "").toLowerCase();
  const isMop =
    docTypeLower.includes("method of procedure") ||
    docTypeLower === "mop" ||
    /\bmop\b/.test(docTypeLower);
  if (isMop) {
    const headingText = parsed.headings.map((h) => h.text.toLowerCase()).join(" | ");
    const checks = [
      {
        label: "Prerequisites / Pre-Check",
        regex: /pre-?check|prerequisite|prasyarat|pemeriksaan awal|persiapan/,
      },
      {
        label: "Execution / Procedure",
        regex: /execution|procedure|step-by-step|eksekusi|prosedur|langkah/,
      },
      {
        label: "Verification / Post-Check",
        regex: /post-?check|verification|smoke test|verifikasi|pengujian/,
      },
      {
        label: "Rollback / Backout Plan",
        regex: /rollback|backout|back-out|pemulihan/,
      },
    ];
    for (const chk of checks) {
      if (!chk.regex.test(headingText)) {
        warnings.push(`MOP is missing recommended section: ${chk.label}`);
      }
    }
  }

  // 7. Count stats
  const wordCount = parsed.rawBody
    .replace(/```[\s\S]*?```/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    file: mdPath ? path.resolve(mdPath) : "",
    ok: errors.length === 0,
    errors,
    warnings,
    tbdCount: tbdItems.length,
    tbdItems,
    stats: {
      headings: parsed.headings.length,
      blocks: parsed.blocks.length,
      words: wordCount,
      mermaidBlocks: parsed.blocks.filter((b) => b.type === "mermaid").length,
      tables: parsed.blocks.filter((b) => b.type === "table").length,
      figures: parsed.blocks.filter((b) => b.type === "figure").length,
    },
  };
}
