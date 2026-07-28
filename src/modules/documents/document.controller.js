const documentService = require("./document.service");

async function uploadDocument(req, res, next) {
  try {
    const document = await documentService.createDocument(req.user.id, req.body, req.file);
    res.status(201).json({ success: true, document });
  } catch (error) {
    next(error);
  }
}

async function getDocuments(req, res, next) {
  try {
    const documents = await documentService.getDocuments(req.query, req.user);
    res.json({ success: true, documents });
  } catch (error) {
    next(error);
  }
}

async function getDocumentById(req, res, next) {
  try {
    const document = await documentService.getDocumentById(req.params.id, req.user);
    res.json({ success: true, document });
  } catch (error) {
    next(error);
  }
}

async function updateDocument(req, res, next) {
  try {
    const document = await documentService.updateDocument(req.params.id, req.body, req.user);
    res.json({ success: true, document });
  } catch (error) {
    next(error);
  }
}

async function deleteDocument(req, res, next) {
  try {
    await documentService.deleteDocument(req.params.id, req.user);
    res.json({ success: true, message: "Document deleted successfully" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  uploadDocument,
  getDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
};
