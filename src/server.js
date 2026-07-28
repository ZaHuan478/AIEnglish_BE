const app = require("./app");
const sequelize = require("./config/database");
const env = require("./config/env");
const { User } = require("./modules/models");
const { ensureInitialAdmin } = require("./modules/auth/auth.service");

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", error);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
});

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("Database connected successfully");

    await sequelize.sync({ alter: true });
    await User.update({ role: "user" }, { where: { role: "teacher" } });
    await ensureInitialAdmin();
    console.log("Database synchronized successfully");
  } catch (error) {
    console.warn("Database is not ready:", error.message || error.original?.code || "Connection failed");
    console.warn("Backend will still start. Database APIs require MySQL to be running.");
  }

  const server = app.listen(env.PORT, () => {
    console.log(`Backend running at http://localhost:${env.PORT}`);
    console.log(`Health check: http://localhost:${env.PORT}/api/health`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${env.PORT} is already in use. Stop the old backend process or change PORT in .env.`);
      process.exit(1);
    }

    console.error("Server error:", error);
    process.exit(1);
  });
}

startServer();
