import fs from "node:fs";
import path from "node:path";

export async function createSampleTemplateBuffer({ docx }) {
  const {
    AlignmentType,
    Bookmark,
    BorderStyle,
    Document,
    Footer,
    Header,
    HeadingLevel,
    HeightRule,
    Packer,
    PageBreak,
    PageNumber,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableOfContents,
    TableRow,
    TabStopType,
    TextRun,
    UnderlineType,
    VerticalAlign,
    WidthType,
  } = docx;

  const primary = "111111";
  const secondary = "333333";
  const accent = "333333";
  const textColor = "1A1A1A";
  const muted = "666666";
  const font = "Calibri";

  const pageWidthTwip = 11906;
  const pageHeightTwip = 16838;
  const marginTwip = 1224; // 0.85 in
  const contentWidthTwip = pageWidthTwip - marginTwip * 2;
  const contentHeightTwip = pageHeightTwip - marginTwip * 2;
  const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" };
  const frameBorder = { style: BorderStyle.SINGLE, size: 6, color: "333333" };
  const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };

  const metaRows = [
    ["Document ID", "{{DOC_ID}}"],
    ["Version", "{{VERSION}}"],
    ["Status", "{{STATUS}}"],
    ["Date", "{{DATE}}"],
    ["Classification", "{{CLASSIFICATION}}"],
    ["Organization", "{{ORGANIZATION}}"],
    ["Client", "{{CLIENT}}"],
    ["Project", "{{PROJECT}}"],
    ["Author", "{{AUTHOR}}"],
    ["Reviewer", "{{REVIEWER}}"],
    ["Approver", "{{APPROVER}}"],
  ];

  const verColW = [
    Math.round(contentWidthTwip * 0.15),
    Math.round(contentWidthTwip * 0.18),
    Math.round(contentWidthTwip * 0.24),
    contentWidthTwip -
      Math.round(contentWidthTwip * 0.15) -
      Math.round(contentWidthTwip * 0.18) -
      Math.round(contentWidthTwip * 0.24),
  ];

  const doc = new Document({
    title: "{{TITLE}}",
    subject: "{{SUBTITLE}}",
    creator: "{{AUTHOR}}",
    features: { updateFields: true },
    styles: {
      default: {
        document: {
          run: { font, size: 19, color: textColor },
          paragraph: { spacing: { line: 260, after: 80 } },
        },
        hyperlink: {
          run: { color: secondary, underline: { type: UnderlineType.SINGLE } },
        },
        heading5: {
          run: { font, size: 19, bold: true, color: muted },
        },
        heading6: {
          run: { font, size: 18, bold: true, color: muted },
        },
      },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font, size: 30, bold: true, color: primary },
          paragraph: { spacing: { before: 260, after: 100 }, outlineLevel: 0, keepNext: true },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font, size: 25, bold: true, color: secondary },
          paragraph: { spacing: { before: 200, after: 70 }, outlineLevel: 1, keepNext: true },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font, size: 22, bold: true, color: primary },
          paragraph: { spacing: { before: 150, after: 60 }, outlineLevel: 2, keepNext: true },
        },
        {
          id: "Heading4",
          name: "Heading 4",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font, size: 20, bold: true, color: muted },
          paragraph: { spacing: { before: 120, after: 50 }, outlineLevel: 3, keepNext: true },
        },
        {
          id: "Caption",
          name: "Caption",
          basedOn: "Normal",
          next: "Normal",
          run: { font, size: 17, italics: true, color: muted },
        },
        {
          id: "TOC1",
          name: "toc 1",
          basedOn: "Normal",
          next: "Normal",
          run: { font, size: 20, bold: true, color: primary },
          paragraph: { spacing: { before: 80, after: 40 } },
        },
        {
          id: "TOC2",
          name: "toc 2",
          basedOn: "Normal",
          next: "Normal",
          run: { font, size: 19, color: textColor },
          paragraph: { indent: { left: 280 }, spacing: { before: 30, after: 30 } },
        },
        {
          id: "TOC3",
          name: "toc 3",
          basedOn: "Normal",
          next: "Normal",
          run: { font, size: 18, color: muted },
          paragraph: { indent: { left: 560 }, spacing: { before: 20, after: 20 } },
        },
      ],
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: { width: pageWidthTwip, height: pageHeightTwip },
            margin: {
              top: marginTwip,
              bottom: marginTwip,
              left: marginTwip,
              right: marginTwip,
              header: 600,
              footer: 600,
            },
          },
        },
        headers: {
          first: new Header({ children: [new Paragraph({ children: [] })] }),
          default: new Header({
            children: [
              new Paragraph({
                tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
                border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC" } },
                spacing: { before: 0, after: 80 },
                children: [
                  new TextRun({ text: "{{TITLE}}", font, size: 16, bold: true, color: primary }),
                  new TextRun({ text: "\t{{DOC_ID}}  |  v{{VERSION}}", font, size: 16, color: muted }),
                ],
              }),
            ],
          }),
        },
        footers: {
          first: new Footer({ children: [new Paragraph({ children: [] })] }),
          default: new Footer({
            children: [
              new Paragraph({
                tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
                border: { top: { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC" } },
                spacing: { before: 80, after: 0 },
                children: [
                  new TextRun({
                    text: "{{ORGANIZATION}}  —  {{CLASSIFICATION}}",
                    font,
                    size: 16,
                    color: muted,
                  }),
                  new TextRun({ text: "\tPage ", font, size: 16, color: muted }),
                  new TextRun({ children: [PageNumber.CURRENT], font, size: 16, bold: true, color: muted }),
                  new TextRun({ text: " of ", font, size: 16, color: muted }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font, size: 16, bold: true, color: muted }),
                ],
              }),
            ],
          }),
        },
        children: [
          // Page 1: Framed Executive Monochrome Cover
          new Table({
            width: { size: contentWidthTwip, type: WidthType.DXA },
            columnWidths: [contentWidthTwip],
            rows: [
              // Row 1: Top-right brand/logo slot
              new TableRow({
                cantSplit: true,
                height: { value: Math.round(contentHeightTwip * 0.14), rule: HeightRule.ATLEAST },
                children: [
                  new TableCell({
                    width: { size: contentWidthTwip, type: WidthType.DXA },
                    verticalAlign: VerticalAlign.TOP,
                    borders: { top: frameBorder, left: frameBorder, right: frameBorder, bottom: noBorder },
                    margins: { top: 260, bottom: 120, left: 420, right: 420 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.RIGHT,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: "{{ORGANIZATION}}",
                            font,
                            size: 22,
                            bold: true,
                            color: primary,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              // Row 2: Centered hero title + attribution
              new TableRow({
                cantSplit: true,
                height: { value: Math.round(contentHeightTwip * 0.70), rule: HeightRule.ATLEAST },
                children: [
                  new TableCell({
                    width: { size: contentWidthTwip, type: WidthType.DXA },
                    verticalAlign: VerticalAlign.CENTER,
                    borders: { top: noBorder, left: frameBorder, right: frameBorder, bottom: noBorder },
                    margins: { top: 120, bottom: 120, left: 520, right: 520 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 140 },
                        children: [
                          new TextRun({
                            text: "{{TITLE}}",
                            font,
                            size: 52,
                            bold: true,
                            smallCaps: true,
                            color: primary,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 120 },
                        children: [
                          new TextRun({
                            text: "{{DOC_TYPE}}",
                            font,
                            size: 28,
                            bold: true,
                            smallCaps: true,
                            color: secondary,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 760 },
                        children: [
                          new TextRun({
                            text: "{{SUBTITLE}}",
                            font,
                            size: 21,
                            color: muted,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 40 },
                        children: [
                          new TextRun({ text: "Prepared by:", font, size: 18, color: muted }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: "{{ORGANIZATION}}",
                            font,
                            size: 21,
                            bold: true,
                            color: primary,
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 260, after: 260 },
                        children: [
                          new TextRun({ text: "|", font, size: 24, color: "888888" }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 40 },
                        children: [
                          new TextRun({ text: "Prepared for:", font, size: 18, color: muted }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: "{{CLIENT}}",
                            font,
                            size: 21,
                            bold: true,
                            color: primary,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              // Row 3: Bottom minimal document strip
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
                            text: "{{DOC_ID}}   ·   v{{VERSION}}   ·   {{DATE}}   ·   {{CLASSIFICATION}}",
                            font,
                            size: 17,
                            color: muted,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 0, after: 0, line: 20 }, children: [new PageBreak()] }),
          // Page 2: Table of Contents
          new Paragraph({
            spacing: { before: 60, after: 110 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent } },
            children: [
              new TextRun({
                text: "Table of Contents",
                font,
                size: 28,
                bold: true,
                color: primary,
              }),
            ],
          }),
          new TableOfContents("Table of Contents", {
            hyperlink: true,
            headingStyleRange: "1-3",
          }),
          new Paragraph({
            spacing: { before: 120, after: 0 },
            children: [
              new TextRun({
                text: "Right-click -> Update Field in Word to refresh table of contents.",
                font,
                size: 16,
                italics: true,
                color: muted,
              }),
            ],
          }),
          new Paragraph({ alignment: AlignmentType.LEFT, children: [new PageBreak()] }),
          // Page 3: Dedicated Document Control & Version History
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            keepNext: true,
            spacing: { before: 60, after: 110 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent } },
            children: [
              new Bookmark({
                id: "_TplDocCtrl",
                children: [
                  new TextRun({
                    text: "Document Control",
                    font,
                    size: 28,
                    bold: true,
                    color: primary,
                  }),
                ],
              }),
            ],
          }),
          new Table({
            width: { size: contentWidthTwip, type: WidthType.DXA },
            columnWidths: [Math.round(contentWidthTwip * 0.32), Math.round(contentWidthTwip * 0.68)],
            rows: metaRows.map(([k, v], idx) =>
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: Math.round(contentWidthTwip * 0.32), type: WidthType.DXA },
                    shading: { type: ShadingType.CLEAR, fill: "F2F2F2" },
                    borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
                    margins: { top: 80, bottom: 80, left: 110, right: 110 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0 },
                        children: [new TextRun({ text: k, font, size: 18, bold: true, color: primary })],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: Math.round(contentWidthTwip * 0.68), type: WidthType.DXA },
                    shading: { type: ShadingType.CLEAR, fill: idx % 2 === 1 ? "FAFAFA" : "FFFFFF" },
                    borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
                    margins: { top: 80, bottom: 80, left: 110, right: 110 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0 },
                        children: [new TextRun({ text: v, font, size: 18, color: textColor })],
                      }),
                    ],
                  }),
                ],
              })
            ),
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            keepNext: true,
            spacing: { before: 280, after: 100 },
            children: [
              new Bookmark({
                id: "_TplVerHist",
                children: [
                  new TextRun({
                    text: "Version History",
                    font,
                    size: 24,
                    bold: true,
                    color: secondary,
                  }),
                ],
              }),
            ],
          }),
          new Table({
            width: { size: contentWidthTwip, type: WidthType.DXA },
            columnWidths: verColW,
            rows: [
              new TableRow({
                tableHeader: true,
                cantSplit: true,
                children: ["Version", "Date", "Author", "Description"].map((hdr, idx) =>
                  new TableCell({
                    width: { size: verColW[idx], type: WidthType.DXA },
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
                          new TextRun({ text: hdr, font, size: 18, bold: true, color: "FFFFFF" }),
                        ],
                      }),
                    ],
                  })
                ),
              }),
              new TableRow({
                cantSplit: true,
                children: ["{{REV_VERSION}}", "{{REV_DATE}}", "{{REV_AUTHOR}}", "{{REV_DESCRIPTION}}"].map(
                  (val, idx) =>
                    new TableCell({
                      width: { size: verColW[idx], type: WidthType.DXA },
                      shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
                      borders: { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder },
                      margins: { top: 75, bottom: 75, left: 100, right: 100 },
                      children: [
                        new Paragraph({
                          spacing: { before: 0, after: 0 },
                          children: [new TextRun({ text: val, font, size: 17, color: textColor })],
                        }),
                      ],
                    })
                ),
              }),
            ],
          }),
          new Paragraph({ alignment: AlignmentType.LEFT, children: [new PageBreak()] }),
          // Page 4: Content Injection Point
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [new TextRun({ text: "{{CONTENT}}", font, size: 19, color: textColor })],
          }),
        ],
      },
    ],
  });

  return await Packer.toBuffer(doc);
}

export async function writeSampleTemplate(outPath, { docx }) {
  const abs = path.resolve(outPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const buf = await createSampleTemplateBuffer({ docx });
  fs.writeFileSync(abs, buf);
  return abs;
}
