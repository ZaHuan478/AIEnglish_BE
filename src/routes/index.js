const express = require("express");
const authRoutes = require("../modules/auth/auth.routes");
const documentRoutes = require("../modules/documents/document.routes");
const chatRoutes = require("../modules/chat/chat.routes");
const generateRoutes = require("../modules/generate/generate.routes");
const adminRoutes = require("../modules/admin/admin.routes");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Backend is running",
  });
});

router.use("/auth", authRoutes);
router.use("/documents", documentRoutes);
router.use("/chat", chatRoutes);
router.use("/generate", generateRoutes);
router.use("/admin", adminRoutes);

module.exports = router;
