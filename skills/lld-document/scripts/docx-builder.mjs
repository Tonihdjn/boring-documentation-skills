import fs from "node:fs";
import path from "node:path";
import { getCalloutTitle, getLabels, hexNoHash } from "./markdown-parser.mjs";

const CALLOUT_STYLES = {
  NOTE: { border: "555555", fill: "F7F7F7", title: "222222" },
  TIP: { border: "555555", fill: "F7F7F7", title: "222222" },
  IMPORTANT: { border: "222222", fill: "F2F2F2", title: "111111" },
  WARNING: { border: "333333", fill: "EFEFEF", title: "111111" },
  CAUTION: { border: "111111", fill: "EAEAEA", title: "000000" },
  CRITICAL: { border: "000000", fill: "E5E5E5", title: "000000" },
  ROLLBACK: { border: "000000", fill: "E5E5E5", title: "000000" },
};

const INCH_TO_TWIP = 1440;
const INCH_TO_PX = 96;

export function detectImageType(filePath, buf) {
  const ext = path.extname(filePath || "").toLowerCase();
  if (ext === ".png") return "png";
  if (ext === ".jpg" || ext === ".jpeg") return "jpg";
  if (ext === ".gif") return "gif";
  if (ext === ".bmp") return "bmp";

  if (buf && buf.length >= 8) {
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return "png";
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "gif";
    if (buf[0] === 0x42 && buf[1] === 0x4d) return "bmp";
  }
  return null;
}

export function getImageDimensions(buf, type) {
  if (!buf || buf.length < 24) return { width: 600, height: 360 };
  try {
    if (type === "png" && buf.length >= 24) {
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      if (width > 0 && height > 0) return { width, height };
    }
    if (type === "gif" && buf.length >= 10) {
      const width = buf.readUInt16LE(6);
      const height = buf.readUInt16LE(8);
      if (width > 0 && height > 0) return { width, height };
    }
    if (type === "bmp" && buf.length >= 26) {
      const width = Math.abs(buf.readInt32LE(18));
      const height = Math.abs(buf.readInt32LE(22));
      if (width > 0 && height > 0) return { width, height };
    }
    if (type === "jpg") {
      let offset = 2;
      while (offset + 9 < buf.length) {
        if (buf[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = buf[offset + 1];
        if (marker === 0xd8 || marker === 0xd9) {
          offset += 2;
          continue;
        }
        const len = buf.readUInt16BE(offset + 2);
        if (
          (marker >= 0xc0 && marker <= 0xc3) ||
          (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) ||
          (marker >= 0xcd && marker <= 0xcf)
        ) {
          const height = buf.readUInt16BE(offset + 5);
          const width = buf.readUInt16BE(offset + 7);
          if (width > 0 && height > 0) return { width, height };
          break;
        }
        if (len < 2) break;
        offset += 2 + len;
      }
    }
  } catch {
    // Fallback below
  }
  return { width: 600, height: 360 };
}

function fitDimensions(width, height, maxWidthPx, maxHeightPx) {
  let w = width || maxWidthPx;
  let h = height || Math.round(maxWidthPx * 0.6);
  const ratio = Math.min(maxWidthPx / w, maxHeightPx / h, 1);
  // Upscale tiny images slightly? Keep native if smaller than max, only downscale if bigger.
  if (w > maxWidthPx || h > maxHeightPx) {
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }
  return { width: Math.max(w, 16), height: Math.max(h, 16) };
}

function mapAlignment(docx, align) {
  switch (String(align || "left").toLowerCase()) {
    case "center":
      return docx.AlignmentType.CENTER;
    case "right":
      return docx.AlignmentType.RIGHT;
    case "justify":
      return docx.AlignmentType.JUSTIFIED;
    default:
      return docx.AlignmentType.LEFT;
  }
}

export async function buildDocxBuffer(parsed, { docx, mermaidImages = new Map(), options = {} }) {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    ExternalHyperlink,
    Footer,
    Header,
    HeadingLevel,
    HeightRule,
    ImageRun,
    LevelFormat,
    Packer,
    PageBreak,
    PageNumber,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableOfContents,
    TableRow,
    TabStopPosition,
    TabStopType,
    TextRun,
    UnderlineType,
    VerticalAlign,
    WidthType,
  } = docx;

  const meta = parsed.metadata;
  const brand = meta.branding;
  const labels = getLabels(meta.language);
  const noCover = Boolean(options.noCover);
  const noFrontMatter = Boolean(options.noFrontMatter);
  const bareTocForTemplate = Boolean(options.bareTocForTemplate);

  const primary = hexNoHash(brand.primary_color, "111111");
  const secondary = hexNoHash(brand.secondary_color, "333333");
  const accent = hexNoHash(brand.accent_color, "555555");
  const textColor = hexNoHash(brand.text_color, "1A1A1A");
  const mutedColor = hexNoHash(brand.muted_color, "666666");
  const fontFamily = brand.font_family || "Calibri";

  const isLetter = brand.page_size === "Letter";
  const pageWidthTwip = isLetter ? 12240 : 11906;
  const pageHeightTwip = isLetter ? 15840 : 16838;
  const marginTwip = Math.round((brand.margin_in || 0.85) * INCH_TO_TWIP);
  const contentWidthTwip = pageWidthTwip - marginTwip * 2;
  const contentHeightTwip = pageHeightTwip - marginTwip * 2;
  const maxImageWidthPx = Math.round((contentWidthTwip / INCH_TO_TWIP) * INCH_TO_PX * 0.94);

  const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" };
  const frameBorder = { style: BorderStyle.SINGLE, size: 6, color: secondary };
  const subtleBottom = { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC" };

  function renderInline(tokens = [], style = {}) {
    const out = [];
    for (const tok of tokens) {
      if (!tok) continue;
      if (tok.type === "text") {
        if (!tok.text) continue;
        out.push(
          new TextRun({
            text: tok.text,
            font: style.font || fontFamily,
            size: style.size ?? 20,
            color: style.color || textColor,
            bold: style.bold,
            italics: style.italics,
            strike: style.strike,
          })
        );
      } else if (tok.type === "tbd") {
        out.push(
          new TextRun({
            text: tok.text,
            font: style.font || fontFamily,
            size: style.size ?? 20,
            color: "111111",
            bold: true,
            shading: { type: ShadingType.CLEAR, fill: "E5E5E5" },
          })
        );
      } else if (tok.type === "codespan") {
        out.push(
          new TextRun({
            text: tok.text,
            font: "Consolas",
            size: Math.max((style.size ?? 20) - 2, 14),
            color: "111111",
            bold: style.bold,
            shading: { type: ShadingType.CLEAR, fill: "F2F2F2" },
          })
        );
      } else if (tok.type === "strong") {
        out.push(...renderInline(tok.tokens, { ...style, bold: true }));
      } else if (tok.type === "em") {
        out.push(...renderInline(tok.tokens, { ...style, italics: true }));
      } else if (tok.type === "del") {
        out.push(...renderInline(tok.tokens, { ...style, strike: true }));
      } else if (tok.type === "br") {
        out.push(new TextRun({ break: 1 }));
      } else if (tok.type === "link") {
        const linkRuns = renderInline(tok.tokens, {
          ...style,
          color: secondary,
          underline: { type: "single" },
        }).map((r) => r);
        if (tok.href && /^https?:|^mailto:/i.test(tok.href)) {
          out.push(
            new ExternalHyperlink({
              link: tok.href,
              children: linkRuns.length
                ? linkRuns
                : [
                    new TextRun({
                      text: tok.href,
                      font: style.font || fontFamily,
                      size: style.size ?? 20,
                      color: secondary,
                      underline: {},
                    }),
                  ],
            })
          );
        } else {
          out.push(...linkRuns);
        }
      } else if (tok.type === "image" && !tok.isRemote && fs.existsSync(tok.resolvedPath)) {
        try {
          const buf = fs.readFileSync(tok.resolvedPath);
          const type = detectImageType(tok.resolvedPath, buf);
          if (type) {
            const dims = getImageDimensions(buf, type);
            const fitted = fitDimensions(dims.width, dims.height, maxImageWidthPx, 480);
            out.push(
              new ImageRun({
                type,
                data: buf,
                transformation: { width: fitted.width, height: fitted.height },
              })
            );
          }
        } catch {
          out.push(new TextRun({ text: `[Image: ${tok.alt || tok.href}]`, italics: true }));
        }
      }
    }
    return out;
  }

  function makeImageParagraph(imgPath, caption, maxW = maxImageWidthPx, maxH = 520) {
    const buf = fs.readFileSync(imgPath);
    const type = detectImageType(imgPath, buf);
    if (!type) return null;
    const dims = getImageDimensions(buf, type);
    const fitted = fitDimensions(dims.width, dims.height, maxW, maxH);
    const items = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 140, after: caption ? 60 : 140 },
        keepNext: Boolean(caption),
        children: [
          new ImageRun({
            type,
            data: buf,
            transformation: { width: fitted.width, height: fitted.height },
          }),
        ],
      }),
    ];
    if (caption) {
      items.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 160 },
          children: [
            new TextRun({
              text: `${labels.figure}: ${caption}`,
              font: fontFamily,
              size: 17,
              italics: true,
              color: mutedColor,
            }),
          ],
        })
      );
    }
    return items;
  }

  function renderCodeBox(text, langLabel = "") {
    const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    const runs = [];
    if (langLabel) {
      runs.push(
        new TextRun({
          text: langLabel.toUpperCase(),
          font: fontFamily,
          size: 13,
          bold: true,
          color: mutedColor,
        }),
        new TextRun({ break: 1 })
      );
    }
    lines.forEach((line, idx) => {
      if (idx > 0) runs.push(new TextRun({ break: 1 }));
      runs.push(
        new TextRun({
          text: line.length > 0 ? line : " ",
          font: "Consolas",
          size: 16,
          color: "111111",
        })
      );
    });

    const tbl = new Table({
      width: { size: contentWidthTwip, type: WidthType.DXA },
      columnWidths: [contentWidthTwip],
      rows: [
        new TableRow({
          cantSplit: lines.length <= 28,
          children: [
            new TableCell({
              width: { size: contentWidthTwip, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: "F5F5F5" },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D4" },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D4" },
                left: { style: BorderStyle.SINGLE, size: 12, color: secondary },
                right: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D4" },
              },
              margins: { top: 100, bottom: 100, left: 150, right: 130 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 230 },
                  children: runs,
                }),
              ],
            }),
          ],
        }),
      ],
    });
    return [tbl, new Paragraph({ spacing: { before: 0, after: 100 }, children: [] })];
  }

  function renderCallout(variant, innerBlocks = []) {
    const styleCfg = CALLOUT_STYLES[variant] || CALLOUT_STYLES.NOTE;
    const titleText = getCalloutTitle(variant, meta.language);
    const cellChildren = [
      new Paragraph({
        spacing: { before: 0, after: 60 },
        children: [
          new TextRun({
            text: titleText,
            font: fontFamily,
            size: 18,
            bold: true,
            color: styleCfg.title,
          }),
        ],
      }),
    ];

    for (const blk of innerBlocks) {
      if (blk.type === "paragraph") {
        cellChildren.push(
          new Paragraph({
            spacing: { before: 20, after: 50, line: 250 },
            children: renderInline(blk.tokens, { size: 19, color: textColor }),
          })
        );
      } else if (blk.type === "list") {
        cellChildren.push(...renderList(blk, 0));
      } else if (blk.type === "code") {
        cellChildren.push(
          new Paragraph({
            spacing: { before: 40, after: 40 },
            shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
            children: [
              new TextRun({
                text: blk.text,
                font: "Consolas",
                size: 16,
                color: "111111",
              }),
            ],
          })
        );
      }
    }

    const tbl = new Table({
      width: { size: contentWidthTwip, type: WidthType.DXA },
      columnWidths: [contentWidthTwip],
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: contentWidthTwip, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: styleCfg.fill },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D4" },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D4" },
                left: { style: BorderStyle.SINGLE, size: 24, color: styleCfg.border },
                right: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D4" },
              },
              margins: { top: 100, bottom: 90, left: 170, right: 150 },
              children: cellChildren,
            }),
          ],
        }),
      ],
    });
    return [tbl, new Paragraph({ spacing: { before: 0, after: 110 }, children: [] })];
  }

  function renderTable(block) {
    const colCount = Math.max(
      block.header.length,
      ...block.rows.map((r) => r.length),
      1
    );
    const colWidth = Math.floor(contentWidthTwip / colCount);
    const colWidths = Array.from({ length: colCount }, (_, idx) =>
      idx === colCount - 1 ? contentWidthTwip - colWidth * (colCount - 1) : colWidth
    );

    const rows = [];

    if (block.header.length > 0) {
      rows.push(
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: Array.from({ length: colCount }, (_, i) => {
            const cellTokens = block.header[i] || [];
            return new TableCell({
              width: { size: colWidths[i], type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: primary },
              verticalAlign: VerticalAlign.CENTER,
              borders: {
                top: { style: BorderStyle.SINGLE, size: 4, color: primary },
                bottom: { style: BorderStyle.SINGLE, size: 6, color: accent },
                left: { style: BorderStyle.SINGLE, size: 4, color: "333333" },
                right: { style: BorderStyle.SINGLE, size: 4, color: "333333" },
              },
              margins: { top: 85, bottom: 85, left: 100, right: 100 },
              children: [
                new Paragraph({
                  alignment: mapAlignment(docx, block.align[i]),
                  spacing: { before: 0, after: 0, line: 230 },
                  children: renderInline(cellTokens, {
                    size: 18,
                    bold: true,
                    color: "FFFFFF",
                  }),
                }),
              ],
            });
          }),
        })
      );
    }

    block.rows.forEach((rowCells, rIdx) => {
      const fill = rIdx % 2 === 1 ? "F7F7F7" : "FFFFFF";
      rows.push(
        new TableRow({
          cantSplit: true,
          children: Array.from({ length: colCount }, (_, i) => {
            const cellTokens = rowCells[i] || [];
            return new TableCell({
              width: { size: colWidths[i], type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill },
              verticalAlign: VerticalAlign.TOP,
              borders: {
                top: thinBorder,
                bottom: thinBorder,
                left: thinBorder,
                right: thinBorder,
              },
              margins: { top: 75, bottom: 75, left: 100, right: 100 },
              children: [
                new Paragraph({
                  alignment: mapAlignment(docx, block.align[i]),
                  spacing: { before: 0, after: 0, line: 230 },
                  children: renderInline(cellTokens, {
                    size: 17,
                    color: textColor,
                  }),
                }),
              ],
            });
          }),
        })
      );
    });

    const tbl = new Table({
      width: { size: contentWidthTwip, type: WidthType.DXA },
      columnWidths: colWidths,
      rows,
    });
    return [tbl, new Paragraph({ spacing: { before: 0, after: 110 }, children: [] })];
  }

  let orderedListCounter = 1;
  const numberingConfigs = [
    {
      reference: "boring-bullet",
      levels: [0, 1, 2, 3].map((lvl) => ({
        level: lvl,
        format: LevelFormat.BULLET,
        text: lvl === 0 ? "•" : lvl === 1 ? "◦" : "▪",
        alignment: AlignmentType.LEFT,
        style: {
          paragraph: {
            indent: { left: 420 + lvl * 360, hanging: 240 },
          },
        },
      })),
    },
    {
      reference: "boring-number",
      levels: [0, 1, 2, 3].map((lvl) => ({
        level: lvl,
        format:
          lvl === 0
            ? LevelFormat.DECIMAL
            : lvl === 1
              ? LevelFormat.LOWER_LETTER
              : LevelFormat.LOWER_ROMAN,
        text: `%${lvl + 1}.`,
        alignment: AlignmentType.LEFT,
        style: {
          paragraph: {
            indent: { left: 420 + lvl * 360, hanging: 260 },
          },
        },
      })),
    },
  ];

  function createOrderedInstanceRef() {
    const ref = `boring-num-${orderedListCounter++}`;
    numberingConfigs.push({
      reference: ref,
      levels: [0, 1, 2, 3].map((lvl) => ({
        level: lvl,
        format:
          lvl === 0
            ? LevelFormat.DECIMAL
            : lvl === 1
              ? LevelFormat.LOWER_LETTER
              : LevelFormat.LOWER_ROMAN,
        text: `%${lvl + 1}.`,
        alignment: AlignmentType.LEFT,
        style: {
          paragraph: {
            indent: { left: 420 + lvl * 360, hanging: 260 },
          },
        },
      })),
    });
    return ref;
  }

  function renderList(listBlock, level = 0, parentRef = null) {
    const out = [];
    const safeLevel = Math.min(level, 3);
    const ref = listBlock.ordered
      ? level === 0
        ? createOrderedInstanceRef()
        : parentRef || "boring-number"
      : "boring-bullet";

    for (const item of listBlock.items || []) {
      const runs = [];
      if (item.task) {
        runs.push(
          new TextRun({
            text: item.checked ? "☑  " : "☐  ",
            font: "Segoe UI Symbol",
            size: 20,
            color: item.checked ? primary : mutedColor,
            bold: true,
          })
        );
        runs.push(...renderInline(item.tokens, { size: 19, color: textColor }));
        out.push(
          new Paragraph({
            indent: { left: 360 + safeLevel * 320, hanging: 240 },
            spacing: { before: 30, after: 45, line: 250 },
            children: runs,
          })
        );
      } else {
        runs.push(...renderInline(item.tokens, { size: 19, color: textColor }));
        out.push(
          new Paragraph({
            numbering: { reference: ref, level: safeLevel },
            spacing: { before: 30, after: 45, line: 250 },
            children: runs,
          })
        );
      }
      for (const child of item.children || []) {
        if (child.type === "list") {
          out.push(...renderList(child, safeLevel + 1, ref));
        } else if (child.type === "code") {
          out.push(...renderCodeBox(child.text, child.lang));
        } else if (child.type === "mermaid") {
          out.push(...renderMermaidBlock(child));
        } else if (child.type === "callout") {
          out.push(...renderCallout(child.variant, child.blocks));
        } else if (child.type === "paragraph") {
          out.push(
            new Paragraph({
              indent: { left: 500 + safeLevel * 320 },
              spacing: { before: 20, after: 45, line: 245 },
              children: renderInline(child.tokens, { size: 19, color: textColor }),
            })
          );
        }
      }
    }
    return out;
  }

  let mermaidIndex = 0;
  function renderMermaidBlock(block) {
    mermaidIndex += 1;
    const imgPath = mermaidImages.get(mermaidIndex);
    if (imgPath && fs.existsSync(imgPath)) {
      const figs = makeImageParagraph(imgPath, `Diagram ${mermaidIndex}`);
      if (figs) return figs;
    }
    return renderCodeBox(block.code, "mermaid diagram (source)");
  }

  function renderBlocks(blocks = []) {
    const out = [];
    for (const blk of blocks) {
      switch (blk.type) {
        case "pagebreak":
          out.push(new Paragraph({ children: [new PageBreak()] }));
          break;
        case "hr":
          out.push(
            new Paragraph({
              spacing: { before: 120, after: 120 },
              border: { bottom: subtleBottom },
              children: [],
            })
          );
          break;
        case "heading": {
          const levelMap = {
            1: HeadingLevel.HEADING_1,
            2: HeadingLevel.HEADING_2,
            3: HeadingLevel.HEADING_3,
            4: HeadingLevel.HEADING_4,
          };
          out.push(
            new Paragraph({
              heading: levelMap[blk.depth] || HeadingLevel.HEADING_1,
              keepNext: true,
              spacing: {
                before: blk.depth === 1 ? 260 : blk.depth === 2 ? 200 : 150,
                after: blk.depth === 1 ? 100 : 70,
              },
              border:
                blk.depth === 1
                  ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent } }
                  : undefined,
              children: renderInline(blk.tokens, {
                size: blk.depth === 1 ? 30 : blk.depth === 2 ? 25 : blk.depth === 3 ? 22 : 20,
                bold: true,
                color: blk.depth === 1 ? primary : blk.depth === 2 ? secondary : primary,
              }),
            })
          );
          break;
        }
        case "paragraph": {
          out.push(
            new Paragraph({
              spacing: { before: 30, after: 95, line: 265 },
              children: renderInline(blk.tokens, { size: 19, color: textColor }),
            })
          );
          break;
        }
        case "blockquote": {
          const inner = blk.blocks.flatMap((b) =>
            b.type === "paragraph"
              ? [
                  new Paragraph({
                    indent: { left: 280 },
                    spacing: { before: 40, after: 60, line: 250 },
                    border: {
                      left: { style: BorderStyle.SINGLE, size: 16, color: secondary },
                    },
                    children: renderInline(b.tokens, {
                      size: 19,
                      italics: true,
                      color: "444444",
                    }),
                  }),
                ]
              : renderBlocks([b])
          );
          out.push(...inner);
          break;
        }
        case "callout":
          out.push(...renderCallout(blk.variant, blk.blocks));
          break;
        case "list":
          out.push(...renderList(blk, 0));
          out.push(new Paragraph({ spacing: { before: 0, after: 60 }, children: [] }));
          break;
        case "table":
          out.push(...renderTable(blk));
          break;
        case "code":
          out.push(...renderCodeBox(blk.text, blk.lang));
          break;
        case "mermaid":
          out.push(...renderMermaidBlock(blk));
          break;
        case "figure": {
          if (!blk.isRemote && fs.existsSync(blk.resolvedPath)) {
            const figs = makeImageParagraph(blk.resolvedPath, blk.alt || blk.title || "");
            if (figs) {
              out.push(...figs);
              break;
            }
          }
          out.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 100, after: 100 },
              children: [
                new TextRun({
                  text: `[Figure unavailable: ${blk.alt || blk.href}]`,
                  italics: true,
                  color: "444444",
                  size: 18,
                }),
              ],
            })
          );
          break;
        }
        default:
          break;
      }
    }
    return out;
  }

  function makeKvTable(rowsData) {
    const labelW = Math.round(contentWidthTwip * 0.32);
    const valW = contentWidthTwip - labelW;
    return new Table({
      width: { size: contentWidthTwip, type: WidthType.DXA },
      columnWidths: [labelW, valW],
      rows: rowsData.map(([k, v], idx) =>
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: labelW, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: "F2F2F2" },
              borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
              margins: { top: 75, bottom: 75, left: 110, right: 110 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: k,
                      font: fontFamily,
                      size: 18,
                      bold: true,
                      color: primary,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: valW, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? "FAFAFA" : "FFFFFF" },
              borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
              margins: { top: 75, bottom: 75, left: 110, right: 110 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: v || "-",
                      font: fontFamily,
                      size: 18,
                      color: textColor,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      ),
    });
  }

  const children = [];

  // Page 1: Framed Executive Monochrome Cover
  if (!noCover) {
    let topRightPara;
    if (brand.logo && !/^https?:/i.test(brand.logo) && fs.existsSync(brand.logo)) {
      const logoBuf = fs.readFileSync(brand.logo);
      const logoType = detectImageType(brand.logo, logoBuf);
      if (logoType) {
        const dims = getImageDimensions(logoBuf, logoType);
        const fitted = fitDimensions(dims.width, dims.height, 200, 65);
        topRightPara = new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 0, after: 0 },
          children: [
            new ImageRun({
              type: logoType,
              data: logoBuf,
              transformation: { width: fitted.width, height: fitted.height },
            }),
          ],
        });
      }
    }
    if (!topRightPara) {
      topRightPara = new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { before: 0, after: 0 },
        children: meta.organization
          ? [
              new TextRun({
                text: meta.organization,
                font: fontFamily,
                size: 22,
                bold: true,
                color: primary,
              }),
            ]
          : [],
      });
    }

    const preparedByVal = [meta.organization, meta.author].filter(Boolean).join(" — ");
    const preparedForVal = meta.client || meta.project || "";
    const hasAttribution = Boolean(preparedByVal || preparedForVal);

    const heroChildren = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 140 },
        children: [
          new TextRun({
            text: meta.title,
            font: fontFamily,
            size: 52,
            bold: true,
            smallCaps: true,
            color: primary,
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: meta.subtitle ? 120 : hasAttribution ? 760 : 0 },
        children: [
          new TextRun({
            text: meta.doc_type,
            font: fontFamily,
            size: 28,
            bold: true,
            smallCaps: true,
            color: secondary,
          }),
        ],
      }),
    ];

    if (meta.subtitle) {
      heroChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: hasAttribution ? 760 : 0 },
          children: [
            new TextRun({
              text: meta.subtitle,
              font: fontFamily,
              size: 21,
              color: mutedColor,
            }),
          ],
        })
      );
    }

    if (preparedByVal) {
      heroChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: [
            new TextRun({
              text: `${labels.preparedBy}:`,
              font: fontFamily,
              size: 18,
              color: mutedColor,
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({
              text: preparedByVal,
              font: fontFamily,
              size: 21,
              bold: true,
              color: primary,
            }),
          ],
        })
      );
    }

    if (preparedByVal && preparedForVal) {
      heroChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 260, after: 260 },
          children: [
            new TextRun({ text: "|", font: fontFamily, size: 24, color: "888888" }),
          ],
        })
      );
    }

    if (preparedForVal) {
      heroChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40 },
          children: [
            new TextRun({
              text: `${labels.preparedFor}:`,
              font: fontFamily,
              size: 18,
              color: mutedColor,
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({
              text: preparedForVal,
              font: fontFamily,
              size: 21,
              bold: true,
              color: primary,
            }),
          ],
        })
      );
    }

    const coverStrip = [
      meta.doc_id,
      `v${meta.version}`,
      meta.date,
      meta.classification.toUpperCase(),
    ]
      .filter(Boolean)
      .join("   ·   ");

    children.push(
      new Table({
        width: { size: contentWidthTwip, type: WidthType.DXA },
        columnWidths: [contentWidthTwip],
        rows: [
          new TableRow({
            cantSplit: true,
            height: { value: Math.round(contentHeightTwip * 0.14), rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: contentWidthTwip, type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                borders: { top: frameBorder, left: frameBorder, right: frameBorder, bottom: noBorder },
                margins: { top: 260, bottom: 120, left: 420, right: 420 },
                children: [topRightPara],
              }),
            ],
          }),
          new TableRow({
            cantSplit: true,
            height: { value: Math.round(contentHeightTwip * 0.70), rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: contentWidthTwip, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                borders: { top: noBorder, left: frameBorder, right: frameBorder, bottom: noBorder },
                margins: { top: 120, bottom: 120, left: 520, right: 520 },
                children: heroChildren,
              }),
            ],
          }),
          new TableRow({
            cantSplit: true,
            height: { value: Math.round(contentHeightTwip * 0.08), rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: contentWidthTwip, type: WidthType.DXA },
                verticalAlign: VerticalAlign.BOTTOM,
                borders: { top: noBorder, left: frameBorder, right: frameBorder, bottom: frameBorder },
                margins: { top: 120, bottom: 220, left: 420, right: 420 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    border: { top: { style: BorderStyle.SINGLE, size: 4, color: "E0E0E0" } },
                    spacing: { before: 80, after: 0 },
                    children: [
                      new TextRun({
                        text: coverStrip,
                        font: fontFamily,
                        size: 17,
                        color: mutedColor,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );

    children.push(
      new Paragraph({ spacing: { before: 0, after: 0, line: 20 }, children: [new PageBreak()] })
    );
  }

  // Emit bare TOC SDT for template hoisting even when template owns Page 3 front matter
  if (bareTocForTemplate) {
    children.push(
      new TableOfContents(labels.tableOfContents, {
        hyperlink: true,
        headingStyleRange: "1-3",
      })
    );
  }

  // Front Matter: Table of Contents FIRST (Page 2), then Document Control & Version History (Page 3)
  if (!noFrontMatter) {
    if (!bareTocForTemplate) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 110 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent } },
          children: [
            new TextRun({
              text: labels.tableOfContents,
              font: fontFamily,
              size: 28,
              bold: true,
              color: primary,
            }),
          ],
        })
      );
      children.push(
        new TableOfContents(labels.tableOfContents, {
          hyperlink: true,
          headingStyleRange: "1-3",
        })
      );
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 0 },
          children: [
            new TextRun({
              text: labels.tocHint,
              font: fontFamily,
              size: 16,
              italics: true,
              color: mutedColor,
            }),
          ],
        })
      );
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        keepNext: true,
        spacing: { before: 60, after: 110 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent } },
        children: [
          new TextRun({
            text: labels.documentControl,
            font: fontFamily,
            size: 28,
            bold: true,
            color: primary,
          }),
        ],
      })
    );

    children.push(
      makeKvTable([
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
      ])
    );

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

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        keepNext: true,
        spacing: { before: 280, after: 100 },
        children: [
          new TextRun({
            text: labels.revisionHistory,
            font: fontFamily,
            size: 24,
            bold: true,
            color: secondary,
          }),
        ],
      })
    );

    const colW = [
      Math.round(contentWidthTwip * 0.15),
      Math.round(contentWidthTwip * 0.18),
      Math.round(contentWidthTwip * 0.24),
      contentWidthTwip -
        Math.round(contentWidthTwip * 0.15) -
        Math.round(contentWidthTwip * 0.18) -
        Math.round(contentWidthTwip * 0.24),
    ];
    children.push(
      new Table({
        width: { size: contentWidthTwip, type: WidthType.DXA },
        columnWidths: colW,
        rows: [
          new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [labels.version, labels.date, labels.author, labels.description].map(
              (hdr, idx) =>
                new TableCell({
                  width: { size: colW[idx], type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, fill: primary },
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: primary },
                    bottom: { style: BorderStyle.SINGLE, size: 6, color: accent },
                    left: { style: BorderStyle.SINGLE, size: 4, color: "333333" },
                    right: { style: BorderStyle.SINGLE, size: 4, color: "333333" },
                  },
                  margins: { top: 80, bottom: 80, left: 100, right: 100 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({
                          text: hdr,
                          font: fontFamily,
                          size: 18,
                          bold: true,
                          color: "FFFFFF",
                        }),
                      ],
                    }),
                  ],
                })
            ),
          }),
          ...revisionRows.map((rev, rIdx) =>
            new TableRow({
              cantSplit: true,
              children: [rev.version, rev.date, rev.author, rev.description].map((val, idx) =>
                new TableCell({
                  width: { size: colW[idx], type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, fill: rIdx % 2 === 1 ? "F7F7F7" : "FFFFFF" },
                  borders: {
                    top: thinBorder,
                    bottom: thinBorder,
                    left: thinBorder,
                    right: thinBorder,
                  },
                  margins: { top: 75, bottom: 75, left: 100, right: 100 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({
                          text: val || "-",
                          font: fontFamily,
                          size: 17,
                          color: textColor,
                        }),
                      ],
                    }),
                  ],
                })
              ),
            })
          ),
        ],
      })
    );

    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // Main document body
  children.push(...renderBlocks(parsed.blocks));

  const headerLeft = brand.header_text || meta.title;
  const headerRight = `${meta.doc_id}  |  v${meta.version}`;
  const footerLeft =
    brand.footer_text ||
    [meta.organization, meta.classification.toUpperCase()].filter(Boolean).join("  —  ");

  const defaultHeader = new Header({
    children: [
      new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC" } },
        spacing: { before: 0, after: 80 },
        children: [
          new TextRun({ text: headerLeft, font: fontFamily, size: 16, color: mutedColor, bold: true }),
          new TextRun({ text: `\t${headerRight}`, font: fontFamily, size: 16, color: mutedColor }),
        ],
      }),
    ],
  });

  const defaultFooter = new Footer({
    children: [
      new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
        border: { top: { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC" } },
        spacing: { before: 80, after: 0 },
        children: [
          new TextRun({ text: footerLeft, font: fontFamily, size: 16, color: mutedColor }),
          new TextRun({
            text: `\t${labels.page} `,
            font: fontFamily,
            size: 16,
            color: mutedColor,
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: fontFamily,
            size: 16,
            color: mutedColor,
            bold: true,
          }),
          new TextRun({
            text: ` ${labels.of} `,
            font: fontFamily,
            size: 16,
            color: mutedColor,
          }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            font: fontFamily,
            size: 16,
            color: mutedColor,
            bold: true,
          }),
        ],
      }),
    ],
  });

  const emptyHeader = new Header({ children: [new Paragraph({ children: [] })] });
  const emptyFooter = new Footer({ children: [new Paragraph({ children: [] })] });

  const doc = new Document({
    title: meta.title,
    subject: meta.subtitle || meta.doc_type,
    creator: meta.author || meta.organization || "Boring Documentation Skills",
    features: {
      updateFields: true,
    },
    styles: {
      default: {
        document: {
          run: { font: fontFamily, size: 19, color: textColor },
          paragraph: { spacing: { line: 260, after: 80 } },
        },
        hyperlink: {
          run: { color: secondary, underline: { type: UnderlineType.SINGLE } },
        },
        heading5: {
          run: { font: fontFamily, size: 19, bold: true, color: mutedColor },
        },
        heading6: {
          run: { font: fontFamily, size: 18, bold: true, color: mutedColor },
        },
      },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: fontFamily, size: 30, bold: true, color: primary },
          paragraph: { spacing: { before: 260, after: 100 }, outlineLevel: 0, keepNext: true },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: fontFamily, size: 25, bold: true, color: secondary },
          paragraph: { spacing: { before: 200, after: 70 }, outlineLevel: 1, keepNext: true },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: fontFamily, size: 22, bold: true, color: primary },
          paragraph: { spacing: { before: 150, after: 60 }, outlineLevel: 2, keepNext: true },
        },
        {
          id: "Heading4",
          name: "Heading 4",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: fontFamily, size: 20, bold: true, color: mutedColor },
          paragraph: { spacing: { before: 120, after: 50 }, outlineLevel: 3, keepNext: true },
        },
        {
          id: "Caption",
          name: "Caption",
          basedOn: "Normal",
          next: "Normal",
          run: { font: fontFamily, size: 17, italics: true, color: mutedColor },
        },
        {
          id: "TOC1",
          name: "toc 1",
          basedOn: "Normal",
          next: "Normal",
          run: { font: fontFamily, size: 20, bold: true, color: primary },
          paragraph: { spacing: { before: 80, after: 40 } },
        },
        {
          id: "TOC2",
          name: "toc 2",
          basedOn: "Normal",
          next: "Normal",
          run: { font: fontFamily, size: 19, color: textColor },
          paragraph: { indent: { left: 280 }, spacing: { before: 30, after: 30 } },
        },
        {
          id: "TOC3",
          name: "toc 3",
          basedOn: "Normal",
          next: "Normal",
          run: { font: fontFamily, size: 18, color: mutedColor },
          paragraph: { indent: { left: 560 }, spacing: { before: 20, after: 20 } },
        },
      ],
    },
    numbering: {
      config: numberingConfigs,
    },
    sections: [
      {
        properties: {
          titlePage: !noCover,
          page: {
            size: { width: pageWidthTwip, height: pageHeightTwip },
            margin: {
              top: marginTwip,
              bottom: marginTwip,
              left: marginTwip,
              right: marginTwip,
              header: Math.round(0.42 * INCH_TO_TWIP),
              footer: Math.round(0.42 * INCH_TO_TWIP),
            },
          },
        },
        headers: {
          default: defaultHeader,
          first: noCover ? defaultHeader : emptyHeader,
        },
        footers: {
          default: defaultFooter,
          first: noCover ? defaultFooter : emptyFooter,
        },
        children,
      },
    ],
  });

  // Unused import guard for TabStopPosition in case linter checks
  void TabStopPosition;

  return await Packer.toBuffer(doc);
}
