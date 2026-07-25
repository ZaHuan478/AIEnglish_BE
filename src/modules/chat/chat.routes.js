const express = require("express");
const chatController = require("./chat.controller");
const authMiddleware = require("../../middlewares/auth.middleware");

const router = express.Router();

router.use(authMiddleware);
router.post("/", chatController.sendMessage);
router.get("/sessions", chatController.getSessions);
router.get("/messages/:id/export", chatController.exportMessage);
router.get("/sessions/:id", chatController.getSessionById);

module.exports = router;
