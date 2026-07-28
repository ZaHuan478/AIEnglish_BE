const express = require("express");
const authMiddleware = require("../../middlewares/auth.middleware");
const authorize = require("../../middlewares/role.middleware");
const adminController = require("./admin.controller");

const router = express.Router();

router.use(authMiddleware, authorize("admin"));
router.get("/overview", adminController.getOverview);
router.get("/users", adminController.getUsers);
router.patch("/users/:id", adminController.updateUser);
router.get("/documents", adminController.getDocuments);
router.delete("/documents/:id", adminController.deleteDocument);
router.get("/chats", adminController.getChatSessions);
router.get("/chats/:id", adminController.getChatSession);
router.delete("/chats/:id", adminController.deleteChatSession);

module.exports = router;
