const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("../models");
const env = require("../../config/env");

function sanitizeUser(user) {
  const plainUser = user.toJSON ? user.toJSON() : user;
  delete plainUser.password;
  return plainUser;
}

async function register({ fullName, email, password }) {
  const existingUser = await User.findOne({ where: { email } });

  if (existingUser) {
    const error = new Error("Email already exists");
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({ fullName, email, password: hashedPassword, role: "user" });

  return sanitizeUser(user);
}

async function login({ email, password }) {
  const user = await User.findOne({ where: { email } });

  if (!user) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return {
    token,
    user: sanitizeUser(user),
  };
}

async function getMe(userId) {
  const user = await User.findByPk(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  return sanitizeUser(user);
}

async function ensureInitialAdmin() {
  if (!env.ADMIN_EMAIL) {
    return false;
  }

  let user = await User.findOne({ where: { email: env.ADMIN_EMAIL } });
  if (!user) {
    if (!env.ADMIN_PASSWORD) {
      console.warn("ADMIN_EMAIL is set but ADMIN_PASSWORD is missing; initial admin was not created.");
      return false;
    }

    user = await User.create({
      fullName: env.ADMIN_FULL_NAME,
      email: env.ADMIN_EMAIL,
      password: await bcrypt.hash(env.ADMIN_PASSWORD, 10),
      role: "admin",
    });
    return true;
  }

  if (user.role !== "admin" || !user.isActive) {
    user.role = "admin";
    user.isActive = true;
    await user.save();
  }

  return true;
}

module.exports = {
  register,
  login,
  getMe,
  ensureInitialAdmin,
};
