const env = require("./env");
const cloudinary = require("cloudinary").v2;

function getCloudinary() {
  if (!env.CLOUDINARY_URL) {
    const error = new Error("CLOUDINARY_URL is not configured");
    error.statusCode = 500;
    throw error;
  }

  if (/[<>]/.test(env.CLOUDINARY_URL)) {
    const error = new Error("CLOUDINARY_URL must not contain angle brackets");
    error.statusCode = 500;
    throw error;
  }

  const config = cloudinary.config();

  if (!config.cloud_name || !config.api_key || !config.api_secret) {
    const error = new Error("CLOUDINARY_URL is invalid");
    error.statusCode = 500;
    throw error;
  }

  return cloudinary;
}

module.exports = getCloudinary;
