const env = require("../config/env");
const getCloudinary = require("../config/cloudinary");

function uploadDocument(file) {
  const cloudinary = getCloudinary();

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: "auto",
        folder: env.CLOUDINARY_FOLDER,
        use_filename: true,
        unique_filename: true,
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(result);
      }
    );

    uploadStream.end(file.buffer);
  });
}

async function deleteDocument(publicId, resourceType) {
  const cloudinary = getCloudinary();
  return cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType || "raw",
    invalidate: true,
  });
}

module.exports = {
  uploadDocument,
  deleteDocument,
};
