const dotenv = require("dotenv");

dotenv.config({ quiet: true });

function normalizeOrigin(value) {
  if (!value) {
    return "";
  }

  return value.trim().replace(/\/+$/, "");
}

module.exports = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_NAME: process.env.DB_NAME || "ai_english_teaching_assistant",
  DB_USER: process.env.DB_USER || "root",
  DB_PASSWORD: process.env.DB_PASSWORD || "",
  JWT_SECRET: process.env.JWT_SECRET || "your_super_secret_jwt_key",
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || "",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
  ADMIN_FULL_NAME: process.env.ADMIN_FULL_NAME || "System Administrator",
  FRONTEND_URL: normalizeOrigin(process.env.FRONTEND_URL || "http://localhost:5173"),
  AI_PROVIDER: process.env.AI_PROVIDER || "openai",
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || "",
  OPENAI_MODEL: process.env.OPENAI_MODEL || "gpt-5-mini",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  GEMINI_CHAT_MODEL: process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
  GEMINI_GENERATE_MODEL: process.env.GEMINI_GENERATE_MODEL || process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
  CLOUDINARY_URL: process.env.CLOUDINARY_URL || "",
  CLOUDINARY_FOLDER: process.env.CLOUDINARY_FOLDER || "ai-english-assistant/documents",
};
