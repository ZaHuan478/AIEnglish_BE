const fs = require("fs/promises");
const path = require("path");
const mammoth = require("mammoth");

const MAX_REFERENCE_TEXT_CHARS = 12000;
const MAX_REFERENCE_HTML_CHARS = 24000;

function getFileExtension(document) {
  const source = `${document.fileName || document.fileUrl || ""}`.toLowerCase();
  return path.extname(source.split("?")[0]);
}

function normalizeText(text) {
  return text.replace(/\r/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
}

function normalizeHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><")
    .trim();
}

function describeStructure(html) {
  const count = (pattern) => (html.match(pattern) || []).length;
  const tableRows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  const maximumColumns = tableRows.reduce((maximum, row) => {
    const columns = (row[1].match(/<(?:td|th)\b/gi) || []).length;
    return Math.max(maximum, columns);
  }, 0);

  return [
    `${count(/<h[1-6]\b/gi)} tiêu đề`,
    `${count(/<table\b/gi)} bảng`,
    `${tableRows.length} hàng trong bảng`,
    `${maximumColumns} cột tối đa`,
    `${count(/<(?:ul|ol)\b/gi)} danh sách`,
  ].join(", ");
}

async function readDocumentBuffer(document) {
  if (document.storageProvider === "local" || document.fileUrl?.startsWith("/uploads/")) {
    const fileName = document.fileName || decodeURIComponent(path.basename(document.fileUrl));
    return fs.readFile(path.join(process.cwd(), "src", "uploads", fileName));
  }

  if (document.fileUrl?.startsWith("http")) {
    const response = await fetch(document.fileUrl);

    if (!response.ok) {
      throw new Error("Could not download reference document");
    }

    return Buffer.from(await response.arrayBuffer());
  }

  const error = new Error("Reference document file is not available");
  error.statusCode = 400;
  throw error;
}

async function extractReferenceDocument(document) {
  const extension = getFileExtension(document);

  if (extension !== ".docx") {
    const error = new Error("Tài liệu mẫu hiện chỉ hỗ trợ file DOCX. Vui lòng chuyển file sang DOCX rồi thử lại.");
    error.statusCode = 400;
    throw error;
  }

  const buffer = await readDocumentBuffer(document);
  const [textResult, htmlResult] = await Promise.all([
    mammoth.extractRawText({ buffer }),
    mammoth.convertToHtml({ buffer }),
  ]);
  const text = normalizeText(textResult.value || "");
  const html = normalizeHtml(htmlResult.value || "");

  if (!text) {
    const error = new Error("Không đọc được nội dung từ tài liệu mẫu.");
    error.statusCode = 400;
    throw error;
  }

  return {
    text: text.slice(0, MAX_REFERENCE_TEXT_CHARS),
    html: html.slice(0, MAX_REFERENCE_HTML_CHARS),
    structure: describeStructure(html),
  };
}

async function extractReferenceText(document) {
  const reference = await extractReferenceDocument(document);
  return reference.text;
}

module.exports = {
  extractReferenceDocument,
  extractReferenceText,
};
