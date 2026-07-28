const fs = require("fs/promises");
const path = require("path");
const { Op } = require("sequelize");
const { Document } = require("../models");
const cloudinaryService = require("../../services/cloudinary.service");

function getSafeFileName(originalName) {
  const extension = path.extname(originalName || "");
  const baseName = path
    .basename(originalName || "document", extension)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

  return `${baseName || "document"}-${Date.now()}${extension || ""}`;
}

async function saveLocalDocument(file) {
  const uploadsDir = path.join(process.cwd(), "src", "uploads");
  const fileName = getSafeFileName(file.originalname);

  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, fileName), file.buffer);

  return {
    fileName,
    fileUrl: `/uploads/${encodeURIComponent(fileName)}`,
    storageProvider: "local",
  };
}

async function createDocument(userId, data, file) {
  if (!file) {
    const error = new Error("File is required");
    error.statusCode = 400;
    throw error;
  }

  let uploadedAsset = null;
  let localAsset = null;

  try {
    uploadedAsset = await cloudinaryService.uploadDocument(file);
  } catch (error) {
    console.warn("Cloudinary upload failed, saving document locally:", error.message || error.http_code || error.code);
    localAsset = await saveLocalDocument(file);
  }

  try {
    return await Document.create({
      title: data.title,
      description: data.description,
      grade: data.grade,
      semester: data.semester,
      category: data.category,
      topic: data.topic,
      unit: data.unit,
      level: data.level,
      fileUrl: uploadedAsset?.secure_url || localAsset.fileUrl,
      fileName: uploadedAsset ? file.originalname : localAsset.fileName,
      fileType: file.mimetype,
      storageProvider: uploadedAsset ? "cloudinary" : localAsset.storageProvider,
      cloudinaryPublicId: uploadedAsset?.public_id || null,
      cloudinaryResourceType: uploadedAsset?.resource_type || null,
      uploadedBy: userId,
    });
  } catch (error) {
    if (uploadedAsset) {
      await cloudinaryService
        .deleteDocument(uploadedAsset.public_id, uploadedAsset.resource_type)
        .catch((cleanupError) => console.warn("Could not clean up Cloudinary asset:", cleanupError.message));
    }

    if (localAsset) {
      await fs.unlink(path.join(process.cwd(), "src", "uploads", localAsset.fileName)).catch(() => {});
    }

    throw error;
  }
}

function buildOwnerScope(actor) {
  return actor.role === "admin" ? {} : { uploadedBy: actor.id };
}

async function getDocuments(filters, actor) {
  const where = {};
  const filterFields = ["grade", "semester", "category", "topic", "unit", "level"];

  filterFields.forEach((field) => {
    if (filters[field]) {
      where[field] = filters[field];
    }
  });

  if (filters.keyword) {
    where[Op.or] = [
      { title: { [Op.like]: `%${filters.keyword}%` } },
      { description: { [Op.like]: `%${filters.keyword}%` } },
      { topic: { [Op.like]: `%${filters.keyword}%` } },
      { unit: { [Op.like]: `%${filters.keyword}%` } },
    ];
  }

  Object.assign(where, buildOwnerScope(actor));

  return Document.findAll({
    where,
    order: [["createdAt", "DESC"]],
  });
}

async function getDocumentById(id, actor) {
  const document = await Document.findOne({ where: { id, ...buildOwnerScope(actor) } });

  if (!document) {
    const error = new Error("Document not found");
    error.statusCode = 404;
    throw error;
  }

  return document;
}

async function updateDocument(id, data, actor) {
  const document = await getDocumentById(id, actor);
  const allowedFields = ["title", "description", "grade", "semester", "category", "topic", "unit", "level"];

  allowedFields.forEach((field) => {
    if (data[field] !== undefined) {
      document[field] = data[field];
    }
  });

  await document.save();
  return document;
}

async function deleteDocument(id, actor) {
  const document = await getDocumentById(id, actor);

  if (document.storageProvider === "cloudinary" && document.cloudinaryPublicId) {
    await cloudinaryService.deleteDocument(document.cloudinaryPublicId, document.cloudinaryResourceType);
  } else {
    const filePath = path.join(process.cwd(), "src", "uploads", document.fileName);

    try {
      await fs.unlink(filePath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.warn("Could not delete uploaded file:", error.message);
      }
    }
  }

  await document.destroy();
  return true;
}

module.exports = {
  createDocument,
  getDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
};
