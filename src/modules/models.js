const User = require("./users/user.model");
const Document = require("./documents/document.model");
const ChatSession = require("./chat/chatSession.model");
const ChatMessage = require("./chat/chatMessage.model");
const GeneratedMaterial = require("./generatedMaterials/generatedMaterial.model");

User.hasMany(Document, { foreignKey: "uploadedBy", as: "documents" });
Document.belongsTo(User, { foreignKey: "uploadedBy", as: "uploader" });

User.hasMany(ChatSession, { foreignKey: "userId", as: "chatSessions" });
ChatSession.belongsTo(User, { foreignKey: "userId", as: "user" });

ChatSession.hasMany(ChatMessage, { foreignKey: "sessionId", as: "messages" });
ChatMessage.belongsTo(ChatSession, { foreignKey: "sessionId", as: "session" });

User.hasMany(GeneratedMaterial, { foreignKey: "userId", as: "generatedMaterials" });
GeneratedMaterial.belongsTo(User, { foreignKey: "userId", as: "user" });

module.exports = {
  User,
  Document,
  ChatSession,
  ChatMessage,
  GeneratedMaterial,
};
