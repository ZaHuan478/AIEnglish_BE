const generateService = require("./generate.service");

async function generateLessonPlan(req, res, next) {
  try {
    const result = await generateService.generateLessonPlan(req.user.id, req.body);
    res.status(201).json({ success: true, content: result.content, material: result.material });
  } catch (error) {
    next(error);
  }
}

async function generateExam(req, res, next) {
  try {
    const result = await generateService.generateExam(req.user.id, req.body);
    res.status(201).json({ success: true, content: result.content, material: result.material });
  } catch (error) {
    next(error);
  }
}

async function generateWorksheet(req, res, next) {
  try {
    const result = await generateService.generateWorksheet(req.user.id, req.body);
    res.status(201).json({ success: true, content: result.content, material: result.material });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generateLessonPlan,
  generateExam,
  generateWorksheet,
};
