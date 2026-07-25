const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const GeneratedMaterial = sequelize.define(
  "GeneratedMaterial",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM("lesson_plan", "exam", "worksheet"),
      allowNull: false,
    },
    grade: DataTypes.STRING,
    unit: DataTypes.STRING,
    topic: DataTypes.STRING,
    content: {
      type: DataTypes.TEXT("long"),
      allowNull: false,
    },
  },
  {
    tableName: "generated_materials",
  }
);

module.exports = GeneratedMaterial;
