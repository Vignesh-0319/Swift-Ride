import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { asyncHandler } from "./error.js";
import { env } from "../env.js";

export function signToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    req.user = jwt.verify(token, env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

export const requireDriver = asyncHandler(async (req, res, next) => {
  if (!await User.exists({ _id: req.user.sub, role: "driver" })) {
    return res.status(403).json({ error: "A driver account is required." });
  }
  next();
});
