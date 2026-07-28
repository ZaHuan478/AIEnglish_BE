const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { User } = require("../modules/models");

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findByPk(payload.id, {
      attributes: ["id", "email", "role", "isActive"],
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: "Account is unavailable" });
    }

    req.user = user.get({ plain: true });
    return next();
  } catch (error) {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
}

module.exports = authMiddleware;
