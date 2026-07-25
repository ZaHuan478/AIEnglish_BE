const chatService = require("./chat.service");

async function sendMessage(req, res, next) {
  try {
    const result = await chatService.sendMessage(req.user.id, req.body);
    res.json({
      success: true,
      sessionId: result.sessionId,
      assistantMessage: result.assistantMessage,
      assistantMessageId: result.assistantMessageId,
    });
  } catch (error) {
    next(error);
  }
}

async function getSessions(req, res, next) {
  try {
    const sessions = await chatService.getSessions(req.user.id);
    res.json({ success: true, sessions });
  } catch (error) {
    next(error);
  }
}

async function getSessionById(req, res, next) {
  try {
    const session = await chatService.getSessionById(req.user.id, req.params.id);
    res.json({ success: true, session });
  } catch (error) {
    next(error);
  }
}

function getDownloadFileName(title) {
  const normalizedTitle = `${title || "giao-an"}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return `${normalizedTitle || "giao-an"}.docx`;
}

async function exportMessage(req, res, next) {
  try {
    const result = await chatService.exportMessage(req.user.id, req.params.id);
    const fileName = getDownloadFileName(result.title);

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", result.buffer.length);
    res.send(result.buffer);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  sendMessage,
  getSessions,
  getSessionById,
  exportMessage,
};
