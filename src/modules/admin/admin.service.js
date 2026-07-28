const { Op } = require("sequelize");
const { User, Document, ChatSession, ChatMessage, GeneratedMaterial } = require("../models");
const documentService = require("../documents/document.service");

const publicAttributes = ["id", "fullName", "email", "role", "isActive", "createdAt", "updatedAt"];

function getPagination(page, limit) {
  const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  return { limit: safeLimit, page: safePage, offset: (safePage - 1) * safeLimit };
}

function toPaginatedResult(items, total, page, limit) {
  return { items, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } };
}

async function getOverview() {
  const [users, admins, activeUsers, documents, conversations, materials] = await Promise.all([
    User.count(),
    User.count({ where: { role: "admin" } }),
    User.count({ where: { isActive: true } }),
    Document.count(),
    ChatSession.count(),
    GeneratedMaterial.count(),
  ]);

  return { users, admins, activeUsers, documents, conversations, materials };
}

async function listUsers(search = "", page, limit) {
  const where = search.trim()
    ? {
        [Op.or]: [
          { fullName: { [Op.like]: `%${search.trim()}%` } },
          { email: { [Op.like]: `%${search.trim()}%` } },
        ],
      }
    : {};

  const paging = getPagination(page, limit);
  const { rows, count } = await User.findAndCountAll({ where, attributes: publicAttributes, order: [["createdAt", "DESC"]], limit: paging.limit, offset: paging.offset });
  return toPaginatedResult(rows, count, paging.page, paging.limit);
}

async function updateUser(userId, changes, actorId) {
  const user = await User.findByPk(userId);
  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  if (user.id === actorId && (changes.role !== undefined || changes.isActive === false)) {
    const error = new Error("You cannot change your own administrator access");
    error.statusCode = 400;
    throw error;
  }

  if (changes.role !== undefined) {
    if (!["admin", "user"].includes(changes.role)) {
      const error = new Error("Role must be admin or user");
      error.statusCode = 400;
      throw error;
    }
    user.role = changes.role;
  }

  if (changes.isActive !== undefined) {
    if (typeof changes.isActive !== "boolean") {
      const error = new Error("isActive must be a boolean");
      error.statusCode = 400;
      throw error;
    }
    user.isActive = changes.isActive;
  }

  await user.save();
  const plainUser = user.get({ plain: true });
  return Object.fromEntries(publicAttributes.map((field) => [field, plainUser[field]]));
}

async function listDocuments(search = "", page, limit) {
  const where = search.trim()
    ? {
        [Op.or]: [
          { title: { [Op.like]: `%${search.trim()}%` } },
          { description: { [Op.like]: `%${search.trim()}%` } },
        ],
      }
    : {};

  const paging = getPagination(page, limit);
  const [items, total] = await Promise.all([Document.findAll({
    where,
    include: [{ model: User, as: "uploader", attributes: ["id", "fullName", "email"] }],
    order: [["createdAt", "DESC"]],
    limit: paging.limit,
    offset: paging.offset,
  }), Document.count({ where })]);
  return toPaginatedResult(items, total, paging.page, paging.limit);
}

async function removeDocument(id, actor) {
  return documentService.deleteDocument(id, actor);
}

async function listChatSessions(search = "", page, limit) {
  const userWhere = search.trim()
    ? {
        [Op.or]: [
          { fullName: { [Op.like]: `%${search.trim()}%` } },
          { email: { [Op.like]: `%${search.trim()}%` } },
        ],
      }
    : undefined;

  const paging = getPagination(page, limit);
  const sessionOptions = {
    include: [
      { model: User, as: "user", attributes: ["id", "fullName", "email"], where: userWhere, required: Boolean(userWhere) },
      { model: ChatMessage, as: "messages", attributes: [] },
    ],
    attributes: ["id", "title", "userId", "createdAt", "updatedAt", [require("sequelize").fn("COUNT", require("sequelize").col("messages.id")), "messageCount"]],
    order: [["updatedAt", "DESC"]],
    limit: paging.limit,
    offset: paging.offset,
    subQuery: false,
  };
  const items = await ChatSession.findAll({ ...sessionOptions, group: ["ChatSession.id", "user.id", "user.fullName", "user.email"] });
  const total = await ChatSession.count({ include: [{ model: User, as: "user", where: userWhere, required: Boolean(userWhere) }], distinct: true });
  return toPaginatedResult(items, total, paging.page, paging.limit);
}

async function getChatSession(id) {
  const session = await ChatSession.findByPk(id, {
    include: [
      { model: User, as: "user", attributes: ["id", "fullName", "email"] },
      { model: ChatMessage, as: "messages", separate: true, order: [["createdAt", "ASC"]] },
    ],
  });
  if (!session) {
    const error = new Error("Chat session not found");
    error.statusCode = 404;
    throw error;
  }
  return session;
}

async function removeChatSession(id) {
  const session = await ChatSession.findByPk(id);
  if (!session) {
    const error = new Error("Chat session not found");
    error.statusCode = 404;
    throw error;
  }
  await ChatMessage.destroy({ where: { sessionId: session.id } });
  await session.destroy();
  return true;
}

module.exports = { getOverview, listUsers, updateUser, listDocuments, removeDocument, listChatSessions, getChatSession, removeChatSession };
