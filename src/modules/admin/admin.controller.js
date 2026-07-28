const adminService = require("./admin.service");

async function getOverview(req, res, next) {
  try {
    res.json({ success: true, overview: await adminService.getOverview() });
  } catch (error) {
    next(error);
  }
}

async function getUsers(req, res, next) {
  try {
    const result = await adminService.listUsers(req.query.search, req.query.page, req.query.limit);
    res.json({ success: true, users: result.items, pagination: result.pagination });
  } catch (error) {
    next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await adminService.updateUser(Number(req.params.id), req.body, req.user.id);
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
}

async function getDocuments(req, res, next) {
  try {
    const result = await adminService.listDocuments(req.query.search, req.query.page, req.query.limit);
    res.json({ success: true, documents: result.items, pagination: result.pagination });
  } catch (error) {
    next(error);
  }
}

async function deleteDocument(req, res, next) {
  try {
    await adminService.removeDocument(req.params.id, req.user);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

async function getChatSessions(req, res, next) {
  try {
    const result = await adminService.listChatSessions(req.query.search, req.query.page, req.query.limit);
    res.json({ success: true, sessions: result.items, pagination: result.pagination });
  } catch (error) {
    next(error);
  }
}

async function getChatSession(req, res, next) {
  try {
    res.json({ success: true, session: await adminService.getChatSession(req.params.id) });
  } catch (error) {
    next(error);
  }
}

async function deleteChatSession(req, res, next) {
  try {
    await adminService.removeChatSession(req.params.id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

module.exports = { getOverview, getUsers, updateUser, getDocuments, deleteDocument, getChatSessions, getChatSession, deleteChatSession };
