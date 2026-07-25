const { ChatSession, ChatMessage, Document } = require("../models");
const aiService = require("../ai/ai.service");
const documentTextService = require("../documents/documentText.service");
const chatDocumentService = require("./chatDocument.service");

const HISTORY_LIMIT = 8;
const DOCUMENT_START = "[[DOCUMENT_HTML]]";
const DOCUMENT_END = "[[/DOCUMENT_HTML]]";

async function getOrCreateSession(userId, sessionId, message) {
  let session = null;

  if (sessionId) {
    session = await ChatSession.findOne({ where: { id: sessionId, userId } });
  }

  if (!session) {
    session = await ChatSession.create({
      userId,
      title: message ? message.slice(0, 80) : "Cuộc trò chuyện mới",
    });
  }

  return session;
}

async function getReferencePrompt(userId, referenceDocumentId) {
  if (!referenceDocumentId) {
    return "";
  }

  const document = await Document.findOne({
    where: {
      id: referenceDocumentId,
      uploadedBy: userId,
    },
  });

  if (!document) {
    const error = new Error("Không tìm thấy tài liệu mẫu đã chọn.");
    error.statusCode = 404;
    throw error;
  }

  const reference = await documentTextService.extractReferenceDocument(document);

  return `
Tài liệu mẫu giáo viên đang dùng: ${document.title}
Đặc điểm cấu trúc: ${reference.structure}

CẤU TRÚC HTML ĐƯỢC TRÍCH TỪ FILE WORD:
"""${reference.html}"""

NỘI DUNG THAM KHẢO:
"""${reference.text}"""

Khi tạo giáo án mới:
- Giữ thứ tự các phần, cấp tiêu đề, danh sách và cấu trúc bảng giống mẫu.
- Nếu mẫu dùng bảng, đầu ra cũng phải dùng bảng với các cột tương ứng.
- Thay nội dung cũ bằng nội dung bài mới, không sao chép máy móc.
- Không tự thêm một format khác khi mẫu đã có cấu trúc rõ ràng.
`;
}

function toPlainHistory(content) {
  return `${content || ""}`
    .replace(DOCUMENT_START, "")
    .replace(DOCUMENT_END, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1800);
}

async function getRecentHistory(sessionId) {
  const messages = await ChatMessage.findAll({
    where: { sessionId },
    order: [["createdAt", "DESC"]],
    limit: HISTORY_LIMIT,
  });

  return messages
    .reverse()
    .map((item) => `${item.role === "user" ? "Giáo viên" : "AI"}: ${toPlainHistory(item.content)}`)
    .join("\n\n");
}

function isLessonPlanRequest(message) {
  const normalizedMessage = `${message || ""}`.toLocaleLowerCase("vi");
  return /(giáo án|giao an|kế hoạch bài dạy|ke hoach bai day|soạn bài|soan bai|lesson plan)/i.test(normalizedMessage);
}

function buildPrompt({ message, grade, topic, category, referencePrompt, historyPrompt, documentMode }) {
  const outputRequirement = documentMode
    ? `Đây là yêu cầu tạo giáo án. Hãy trả về DUY NHẤT một đoạn HTML nằm giữa hai dòng:
${DOCUMENT_START}
...HTML giáo án...
${DOCUMENT_END}

Quy tắc HTML:
- Chỉ dùng các thẻ: h1, h2, h3, h4, p, strong, em, u, ul, ol, li, table, thead, tbody, tr, th, td, blockquote, br, hr.
- Không dùng Markdown, không dùng ký hiệu ** hoặc dấu # làm tiêu đề.
- Không thêm style, class, script, iframe hoặc JavaScript.
- Nội dung phải đầy đủ và dùng được ngay, không giải thích thêm bên ngoài tài liệu.`
    : `Trả lời bằng tiếng Việt rõ ràng, trực tiếp và dễ áp dụng.
Không nhắc rằng bạn là AI trừ khi giáo viên hỏi.`;

  return `Bạn là trợ lý AI hỗ trợ giáo viên tiếng Anh.
Giáo viên có thể không rành về AI, nên hãy trả lời rõ ràng, trực tiếp và dùng được ngay trong lớp học.
Khi có tài liệu mẫu, cấu trúc của tài liệu mẫu được ưu tiên hơn format mặc định của bạn.

${referencePrompt}
${historyPrompt ? `Lịch sử trò chuyện gần đây:\n${historyPrompt}\n` : ""}
Thông tin giáo viên cung cấp:
${grade ? `- Khối lớp: ${grade}` : ""}
${topic ? `- Chủ đề/Unit: ${topic}` : ""}
${category ? `- Loại nội dung: ${category}` : ""}

Yêu cầu hiện tại của giáo viên:
${message}

Yêu cầu đầu ra:
${outputRequirement}`;
}

function normalizeDocumentResponse(content, documentMode) {
  if (!documentMode) {
    return content;
  }

  const markerMatch = content.match(/\[\[DOCUMENT_HTML\]\]([\s\S]*?)\[\[\/DOCUMENT_HTML\]\]/i);
  let html = markerMatch?.[1]?.trim() || content.trim();

  html = html.replace(/^```(?:html)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (!/<(?:h[1-4]|p|table|ul|ol)\b/i.test(html)) {
    return content;
  }

  return `${DOCUMENT_START}\n${html}\n${DOCUMENT_END}`;
}

async function sendMessage(userId, data) {
  const { message, sessionId, grade, topic, category, referenceDocumentId } = data;
  const session = await getOrCreateSession(userId, sessionId, message);

  await ChatMessage.create({
    sessionId: session.id,
    role: "user",
    content: message,
  });

  const documentMode = isLessonPlanRequest(message);
  const referencePrompt = await getReferencePrompt(userId, referenceDocumentId);
  const historyPrompt = await getRecentHistory(session.id);
  const prompt = buildPrompt({
    message,
    grade,
    topic,
    category,
    referencePrompt,
    historyPrompt,
    documentMode,
  });

  const assistantMessage = normalizeDocumentResponse(
    await aiService.generateAIResponse(prompt),
    documentMode
  );

  const savedAssistantMessage = await ChatMessage.create({
    sessionId: session.id,
    role: "assistant",
    content: assistantMessage,
  });

  session.updatedAt = new Date();
  await session.save();

  return {
    sessionId: session.id,
    assistantMessage,
    assistantMessageId: savedAssistantMessage.id,
  };
}

async function getSessions(userId) {
  return ChatSession.findAll({
    where: { userId },
    order: [["updatedAt", "DESC"]],
  });
}

async function getSessionById(userId, id) {
  const session = await ChatSession.findOne({
    where: { id, userId },
    include: [{ model: ChatMessage, as: "messages" }],
    order: [[{ model: ChatMessage, as: "messages" }, "createdAt", "ASC"]],
  });

  if (!session) {
    const error = new Error("Không tìm thấy lịch sử trò chuyện.");
    error.statusCode = 404;
    throw error;
  }

  return session;
}

async function exportMessage(userId, messageId) {
  const message = await ChatMessage.findOne({
    where: {
      id: messageId,
      role: "assistant",
    },
    include: [
      {
        model: ChatSession,
        as: "session",
        where: { userId },
        attributes: ["id", "title"],
      },
    ],
  });

  if (!message) {
    const error = new Error("Không tìm thấy giáo án cần xuất.");
    error.statusCode = 404;
    throw error;
  }

  return {
    buffer: await chatDocumentService.createChatMessageDocx(message.content),
    title: message.session?.title || "giao-an",
  };
}

module.exports = {
  sendMessage,
  getSessions,
  getSessionById,
  exportMessage,
};
