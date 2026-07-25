const express = require("express");
const generateController = require("./generate.controller");
const authMiddleware = require("../../middlewares/auth.middleware");

const router = express.Router();

router.use(authMiddleware);
router.post("/lesson-plan", generateController.generateLessonPlan);
router.post("/exam", generateController.generateExam);
router.post("/worksheet", generateController.generateWorksheet);

module.exports = router;
