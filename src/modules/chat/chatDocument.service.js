const { parseDocument, DomUtils } = require("htmlparser2");
const {
  AlignmentType,
  BorderStyle,
  Document: WordDocument,
  HeadingLevel,
  LevelFormat,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} = require("docx");

const DOCUMENT_PATTERN = /\[\[DOCUMENT_HTML\]\]([\s\S]*?)\[\[\/DOCUMENT_HTML\]\]/i;
const TABLE_WIDTH_DXA = 9360;
const TABLE_CELL_MARGIN_DXA = 120;
const TABLE_BORDER = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: "707782",
};

function getTagName(node) {
  return `${node?.name || ""}`.toLowerCase();
}

function getElementChildren(node) {
  return (node?.children || []).filter((child) => child.type === "tag");
}

function getNodeText(node) {
  return DomUtils.textContent(node).replace(/\s+/g, " ").trim();
}

function getInlineRuns(nodes, formatting = {}) {
  return (nodes || []).flatMap((node) => {
    if (node.type === "text") {
      return node.data ? [new TextRun({ text: node.data, ...formatting })] : [];
    }

    if (node.type !== "tag") {
      return [];
    }

    const tagName = getTagName(node);

    if (tagName === "br") {
      return [new TextRun({ break: 1, ...formatting })];
    }

    return getInlineRuns(node.children, {
      ...formatting,
      bold: formatting.bold || tagName === "strong" || tagName === "b",
      italics: formatting.italics || tagName === "em" || tagName === "i",
      underline: formatting.underline || tagName === "u" ? {} : undefined,
    });
  });
}

function createParagraph(node, options = {}) {
  const children = getInlineRuns(node.children);

  return new Paragraph({
    children: children.length ? children : [new TextRun("")],
    heading: options.heading,
    alignment: options.alignment,
    spacing: options.spacing || { after: 120, line: 300 },
    keepNext: Boolean(options.keepNext),
  });
}

function getTableRows(tableNode) {
  const directRows = getElementChildren(tableNode).filter((node) => getTagName(node) === "tr");
  const sectionRows = getElementChildren(tableNode)
    .filter((node) => ["thead", "tbody", "tfoot"].includes(getTagName(node)))
    .flatMap((section) => getElementChildren(section).filter((node) => getTagName(node) === "tr"));

  return [...directRows, ...sectionRows];
}

function getRowCells(rowNode) {
  return getElementChildren(rowNode).filter((node) => ["td", "th"].includes(getTagName(node)));
}

function allocateColumnWidths(rows) {
  const columnCount = Math.max(
    1,
    ...rows.map((row) =>
      getRowCells(row).reduce((total, cell) => total + Math.max(Number.parseInt(cell.attribs?.colspan || "1", 10) || 1, 1), 0)
    )
  );
  const weights = Array.from({ length: columnCount }, () => 8);

  rows.forEach((row) => {
    let columnIndex = 0;

    getRowCells(row).forEach((cell) => {
      const columnSpan = Math.max(Number.parseInt(cell.attribs?.colspan || "1", 10) || 1, 1);
      const contentWeight = Math.min(Math.max(getNodeText(cell).length, 8), 80) / columnSpan;

      for (let offset = 0; offset < columnSpan && columnIndex + offset < columnCount; offset += 1) {
        weights[columnIndex + offset] = Math.max(weights[columnIndex + offset], contentWeight);
      }

      columnIndex += columnSpan;
    });
  });

  const minimumWidth = Math.min(920, Math.floor(TABLE_WIDTH_DXA / columnCount));
  const flexibleWidth = Math.max(TABLE_WIDTH_DXA - minimumWidth * columnCount, 0);
  const weightTotal = weights.reduce((total, weight) => total + weight, 0);
  const widths = weights.map((weight) => minimumWidth + Math.floor((flexibleWidth * weight) / weightTotal));
  widths[widths.length - 1] += TABLE_WIDTH_DXA - widths.reduce((total, width) => total + width, 0);

  return widths;
}

function getCellParagraphs(cellNode, isHeader) {
  const blockChildren = getElementChildren(cellNode).filter((node) =>
    ["p", "h1", "h2", "h3", "h4", "ul", "ol"].includes(getTagName(node))
  );

  if (!blockChildren.length) {
    return [
      new Paragraph({
        children: [new TextRun({ text: getNodeText(cellNode), bold: isHeader })],
        spacing: { after: 0, line: 276 },
      }),
    ];
  }

  return blockChildren.flatMap((block) => {
    const tagName = getTagName(block);

    if (tagName === "ul" || tagName === "ol") {
      return getElementChildren(block)
        .filter((node) => getTagName(node) === "li")
        .map(
          (item) =>
            new Paragraph({
              children: getInlineRuns(item.children, { bold: isHeader }),
              bullet: tagName === "ul" ? { level: 0 } : undefined,
              numbering: tagName === "ol" ? { reference: "lesson-numbering", level: 0 } : undefined,
              spacing: { after: 40, line: 276 },
            })
        );
    }

    return new Paragraph({
      children: getInlineRuns(block.children, { bold: isHeader }),
      spacing: { after: 40, line: 276 },
      alignment: isHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
    });
  });
}

function createTable(tableNode) {
  const rowNodes = getTableRows(tableNode);
  const columnWidths = allocateColumnWidths(rowNodes);

  const rows = rowNodes.map((rowNode, rowIndex) => {
    let columnIndex = 0;
    const cells = getRowCells(rowNode).map((cellNode) => {
      const isHeader = getTagName(cellNode) === "th" || (rowIndex === 0 && getNodeText(cellNode).length < 90);
      const columnSpan = Math.max(Number.parseInt(cellNode.attribs?.colspan || "1", 10) || 1, 1);
      const cellWidth = columnWidths.slice(columnIndex, columnIndex + columnSpan).reduce((total, width) => total + width, 0);
      columnIndex += columnSpan;

      return new TableCell({
        children: getCellParagraphs(cellNode, isHeader),
        columnSpan: columnSpan > 1 ? columnSpan : undefined,
        width: { size: cellWidth, type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        margins: {
          top: 100,
          bottom: 100,
          left: TABLE_CELL_MARGIN_DXA,
          right: TABLE_CELL_MARGIN_DXA,
        },
        shading: isHeader
          ? {
              fill: "E8EEF5",
              type: ShadingType.CLEAR,
              color: "auto",
            }
          : undefined,
        borders: {
          top: TABLE_BORDER,
          bottom: TABLE_BORDER,
          left: TABLE_BORDER,
          right: TABLE_BORDER,
        },
      });
    });

    return new TableRow({
      children: cells,
      tableHeader: rowIndex === 0,
      cantSplit: true,
    });
  });

  return new Table({
    rows,
    width: { size: TABLE_WIDTH_DXA, type: WidthType.DXA },
    columnWidths,
    layout: TableLayoutType.FIXED,
    margins: {
      top: 100,
      bottom: 100,
      left: TABLE_CELL_MARGIN_DXA,
      right: TABLE_CELL_MARGIN_DXA,
    },
  });
}

function createListParagraphs(listNode, ordered) {
  return getElementChildren(listNode)
    .filter((node) => getTagName(node) === "li")
    .map(
      (item) =>
        new Paragraph({
          children: getInlineRuns(item.children),
          bullet: ordered ? undefined : { level: 0 },
          numbering: ordered ? { reference: "lesson-numbering", level: 0 } : undefined,
          spacing: { after: 80, line: 300 },
        })
    );
}

function createBlocksFromHtml(html) {
  const parsedDocument = parseDocument(`<main>${html}</main>`, { decodeEntities: true });
  const root = DomUtils.findOne((node) => getTagName(node) === "main", parsedDocument.children, true);
  const blocks = [];

  getElementChildren(root).forEach((node) => {
    const tagName = getTagName(node);

    if (tagName === "h1") {
      blocks.push(createParagraph(node, { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacing: { before: 0, after: 180 }, keepNext: true }));
    } else if (tagName === "h2") {
      blocks.push(createParagraph(node, { heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 100 }, keepNext: true }));
    } else if (tagName === "h3") {
      blocks.push(createParagraph(node, { heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 80 }, keepNext: true }));
    } else if (tagName === "h4") {
      blocks.push(createParagraph(node, { heading: HeadingLevel.HEADING_3, spacing: { before: 160, after: 60 }, keepNext: true }));
    } else if (tagName === "p" || tagName === "blockquote") {
      blocks.push(createParagraph(node));
    } else if (tagName === "ul" || tagName === "ol") {
      blocks.push(...createListParagraphs(node, tagName === "ol"));
    } else if (tagName === "table") {
      blocks.push(createTable(node));
      blocks.push(new Paragraph({ spacing: { after: 80 } }));
    } else if (tagName === "hr") {
      blocks.push(new Paragraph({ spacing: { after: 100 } }));
    }
  });

  return blocks;
}

function plainTextToHtml(content) {
  return `${content || ""}`
    .split("\n")
    .map((line) => {
      const trimmedLine = line.trim();

      if (!trimmedLine) {
        return "<p></p>";
      }

      const heading = trimmedLine.match(/^(#{1,4})\s+(.+)/);
      const bullet = trimmedLine.match(/^[*-]\s+(.+)/);

      if (heading) {
        const level = Math.min(heading[1].length + 1, 4);
        return `<h${level}>${heading[2]}</h${level}>`;
      }

      if (bullet) {
        return `<ul><li>${bullet[1]}</li></ul>`;
      }

      return `<p>${trimmedLine}</p>`;
    })
    .join("");
}

function getDocumentHtml(content) {
  const markerMatch = `${content || ""}`.match(DOCUMENT_PATTERN);
  return markerMatch?.[1]?.trim() || plainTextToHtml(content);
}

function createWordDocument(content) {
  const blocks = createBlocksFromHtml(getDocumentHtml(content));

  return new WordDocument({
    creator: "AI English Teaching Assistant",
    title: "Giáo án",
    description: "Giáo án được xuất từ Chatbox AI",
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",
            size: 24,
            color: "172033",
          },
          paragraph: {
            spacing: { after: 120, line: 300 },
          },
        },
      },
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Times New Roman", size: 32, bold: true, color: "111827" },
          paragraph: { alignment: AlignmentType.CENTER, spacing: { after: 180 } },
        },
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Times New Roman", size: 28, bold: true, color: "1F3A5F" },
          paragraph: { spacing: { before: 240, after: 100 }, keepNext: true },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Times New Roman", size: 26, bold: true, color: "1F3A5F" },
          paragraph: { spacing: { before: 200, after: 80 }, keepNext: true },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Times New Roman", size: 24, bold: true, color: "172033" },
          paragraph: { spacing: { before: 160, after: 60 }, keepNext: true },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "lesson-numbering",
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: "%1.",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 360 },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
              orientation: PageOrientation.PORTRAIT,
            },
            margin: {
              top: 1134,
              right: 1134,
              bottom: 1134,
              left: 1134,
              header: 708,
              footer: 708,
            },
          },
        },
        children: blocks.length ? blocks : [new Paragraph("Không có nội dung giáo án.")],
      },
    ],
  });
}

async function createChatMessageDocx(content) {
  return Packer.toBuffer(createWordDocument(content));
}

module.exports = {
  createChatMessageDocx,
};
