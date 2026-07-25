const OpenAI = require("openai");
const env = require("../../config/env");

const systemPrompt = `Bạn là trợ lý AI hỗ trợ giáo viên tiếng Anh.
Bạn giúp tạo giáo án, đề thi, worksheet, hoạt động lớp học và gợi ý tài liệu.
Trả lời bằng tiếng Việt rõ ràng, dễ dùng ngay trong giảng dạy.
Khi người dùng cung cấp tài liệu mẫu, phải ưu tiên cấu trúc, thứ tự các mục và bảng của mẫu hơn format mặc định.
Khi không có tài liệu mẫu, giáo án nên có mục tiêu, ngôn ngữ trọng tâm, học liệu, tiến trình dạy học và bài tập về nhà.
Khi tạo đề thi, luôn có câu hỏi, đáp án và thang điểm nếu người dùng yêu cầu.`;

function buildMockResponse(userPrompt) {
  return `Đây là phản hồi mẫu vì bạn chưa cấu hình API key cho AI provider hiện tại.

Yêu cầu của bạn: ${userPrompt}

Gợi ý nội dung:
1. Mục tiêu bài học: học sinh hiểu và sử dụng được ngôn ngữ trọng tâm.
2. Từ vựng: chọn 6-10 từ phù hợp với chủ đề.
3. Ngữ pháp: đưa mẫu câu chính kèm ví dụ ngắn.
4. Warm-up: hỏi đáp nhanh hoặc trò chơi từ vựng 5 phút.
5. Presentation: giáo viên giới thiệu ngữ liệu bằng tranh, tình huống hoặc ví dụ.
6. Practice: học sinh luyện tập theo cặp/nhóm với bài tập có kiểm soát.
7. Production: học sinh tạo đoạn hội thoại hoặc sản phẩm ngắn.
8. Homework: hoàn thành bài tập và chuẩn bị từ vựng cho tiết sau.`;
}

function extractGeminiText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.map((part) => part.text).filter(Boolean).join("\n").trim();

  return text || "AI không trả về nội dung.";
}

async function generateGeminiResponse(userPrompt, options = {}) {
  if (!env.GEMINI_API_KEY) {
    return buildMockResponse(userPrompt);
  }

  const model = options.geminiModel || env.GEMINI_CHAT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-goog-api-key": env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data?.error?.message || "Gemini API request failed";
    const error = new Error(message);
    error.statusCode = response.status;
    throw error;
  }

  return extractGeminiText(data);
}

async function generateOpenAIResponse(userPrompt, options = {}) {
  if (!env.OPENAI_API_KEY) {
    return buildMockResponse(userPrompt);
  }

  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  const response = await client.responses.create({
    model: options.openaiModel || env.OPENAI_MODEL,
    input: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: userPrompt,
      },
    ],
  });

  return response.output_text || "AI không trả về nội dung.";
}

async function generateAIResponse(userPrompt, options = {}) {
  if (env.AI_PROVIDER === "gemini") {
    return generateGeminiResponse(userPrompt, options);
  }

  return generateOpenAIResponse(userPrompt, options);
}

module.exports = {
  generateAIResponse,
};
