const { Document, GeneratedMaterial } = require("../models");
const aiService = require("../ai/ai.service");
const env = require("../../config/env");
const documentTextService = require("../documents/documentText.service");

async function saveMaterial(userId, title, type, data, content) {
  return GeneratedMaterial.create({
    userId,
    title,
    type,
    grade: data.grade,
    unit: data.unit,
    topic: data.topic,
    content,
  });
}

async function getReferenceDocument(userId, referenceDocumentId) {
  if (!referenceDocumentId) {
    return null;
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

  return document;
}

async function buildLessonReferencePrompt(userId, referenceDocumentId) {
  const referenceDocument = await getReferenceDocument(userId, referenceDocumentId);

  if (!referenceDocument) {
    return "";
  }

  const referenceText = await documentTextService.extractReferenceText(referenceDocument);

  return `
Tài liệu mẫu giáo viên đã chọn: ${referenceDocument.title}
Hãy học FORMAT, cách chia mục, cách viết mục tiêu, cách tổ chức hoạt động và phong cách trình bày từ tài liệu mẫu.
Không sao chép nguyên văn nếu không cần. Hãy tạo giáo án mới đúng thông tin giáo viên nhập, nhưng giữ cấu trúc gần giống mẫu.

Nội dung tài liệu mẫu:
"""${referenceText}"""
`;
}

async function generateLessonPlan(userId, data) {
  const referencePrompt = await buildLessonReferencePrompt(userId, data.referenceDocumentId);
  const prompt = `Tạo giáo án tiếng Anh chi tiết bằng tiếng Việt cho giáo viên.
Người dùng là giáo viên, không rành về AI, nên kết quả phải rõ ràng, dùng được ngay.

Thông tin giáo án cần tạo:
- Khối lớp: ${data.grade || ""}
- Unit: ${data.unit || ""}
- Chủ đề: ${data.topic || ""}
- Thời lượng: ${data.duration || ""}
- Kỹ năng: ${data.skill || ""}
- Trình độ học sinh: ${data.studentLevel || ""}

${referencePrompt}
Yêu cầu đầu ra:
- Nếu có tài liệu mẫu, ưu tiên bám theo format của tài liệu mẫu.
- Trình bày thành giáo án hoàn chỉnh, có các mục rõ ràng.
- Có mục tiêu bài học, ngôn ngữ trọng tâm, học liệu, tiến trình dạy học, hoạt động của giáo viên, hoạt động của học sinh và phần kết thúc.
- Hoạt động phải cụ thể, phù hợp lớp học tiểu học, dễ áp dụng.
- Không nhắc lại rằng bạn là AI.`;

  const content = await aiService.generateAIResponse(prompt, { geminiModel: env.GEMINI_GENERATE_MODEL });
  const material = await saveMaterial(userId, `Lesson Plan - ${data.topic || data.unit || "Untitled"}`, "lesson_plan", data, content);

  return { content, material };
}

async function generateExam(userId, data) {
  const prompt = `Tạo đề thi tiếng Anh bằng tiếng Việt.
Khối lớp: ${data.grade || ""}
Chủ đề: ${data.topic || ""}
Loại đề: ${data.examType || ""}
Số câu hỏi: ${data.numberOfQuestions || ""}
Mức độ: ${data.level || ""}
Bao gồm đáp án: ${data.includeAnswer ? "Có" : "Không"}
Nếu có đáp án, trình bày đáp án và thang điểm rõ ràng.`;

  const content = await aiService.generateAIResponse(prompt, { geminiModel: env.GEMINI_GENERATE_MODEL });
  const material = await saveMaterial(userId, `Exam - ${data.topic || "Untitled"}`, "exam", data, content);

  return { content, material };
}

async function generateWorksheet(userId, data) {
  const prompt = `Tạo worksheet tiếng Anh bằng tiếng Việt.
Khối lớp: ${data.grade || ""}
Chủ đề: ${data.topic || ""}
Số bài tập: ${data.numberOfExercises || ""}
Mức độ: ${data.level || ""}
Yêu cầu có hướng dẫn làm bài, bài tập rõ ràng và đáp án nếu phù hợp.`;

  const content = await aiService.generateAIResponse(prompt, { geminiModel: env.GEMINI_GENERATE_MODEL });
  const material = await saveMaterial(userId, `Worksheet - ${data.topic || "Untitled"}`, "worksheet", data, content);

  return { content, material };
}

module.exports = {
  generateLessonPlan,
  generateExam,
  generateWorksheet,
};
