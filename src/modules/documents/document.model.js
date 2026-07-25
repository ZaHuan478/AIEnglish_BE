const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const Document = sequelize.define(
  "Document",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    fileUrl: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    fileName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    fileType: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    storageProvider: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "local",
    },
    cloudinaryPublicId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    cloudinaryResourceType: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    grade: DataTypes.STRING,
    semester: DataTypes.STRING,
    category: DataTypes.STRING,
    topic: DataTypes.STRING,
    unit: DataTypes.STRING,
    level: DataTypes.STRING,
    uploadedBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "documents",
  }
);

module.exports = Document;
