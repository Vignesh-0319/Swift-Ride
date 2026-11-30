import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import User from "../models/User.js";
import Wallet from "../models/Wallet.js";
import { generateOtp, mockOtpEnabled, sendOtp } from "../lib/otp.js";
import { signToken, requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const phoneSchema = z.object({ phone: z.string().trim().regex(/^\+?[0-9]{8,15}$/) });
const verifySchema = phoneSchema.extend({ code: z.string().regex(/^\d{6}$/) });
const otpLifetimeMs = 5 * 60 * 1000;
const otpCooldownMs = 60 * 1000;
const maxOtpAttempts = 5;
const limitOtpRequests = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  message: { error: "Too many code requests. Try again later." },
});

function publicUser(user) {
  const { _id, phone, name, email, avatarUrl, role } = user;
  return { id: _id, phone, name, email, avatarUrl, role };
}

const requestOtpHandler = asyncHandler(async (req, res) => {
  const { phone } = req.body;
  const code = generateOtp();
  const otpHash = await bcrypt.hash(code, 8);
  const now = Date.now();
  try {
    await User.findOneAndUpdate(
      { phone, otpRequestedAt: { $not: { $gt: new Date(now - otpCooldownMs) } } },
      { phone, otpHash, otpExpiresAt: new Date(now + otpLifetimeMs), otpRequestedAt: new Date(now), otpAttempts: 0 },
      { upsert: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
    return res.status(429).json({ error: "Wait a minute before requesting another code." });
  }

  try {
    await sendOtp(phone, code);
  } catch (err) {
    await User.updateOne({ phone, otpHash }, { otpHash: null, otpExpiresAt: null, otpRequestedAt: null });
    throw err;
  }
  res.json({ ok: true, ...(mockOtpEnabled() && { devCode: code }) });
});

const verifyOtpHandler = asyncHandler(async (req, res) => {
  const { phone, code } = req.body;
  const user = await User.findOneAndUpdate(
    {
      phone,
      otpHash: { $ne: null },
      otpExpiresAt: { $gt: new Date() },
      otpRequestedAt: { $type: "date" },
      otpAttempts: { $lt: maxOtpAttempts },
    },
    { $inc: { otpAttempts: 1 } },
    { new: true }
  );
  if (!user) return res.status(400).json({ error: "Request a new code." });
  if (!(await bcrypt.compare(code, user.otpHash))) {
    return res.status(400).json({ error: "Invalid code." });
  }

  const consumed = await User.findOneAndUpdate(
    { _id: user._id, otpHash: user.otpHash, otpExpiresAt: { $gt: new Date() } },
    { otpHash: null, otpExpiresAt: null, lastLoginAt: new Date() },
    { new: true }
  );
  if (!consumed) return res.status(400).json({ error: "Request a new code." });

  await Wallet.findOneAndUpdate(
    { userId: user._id },
    { $setOnInsert: { balance: 0, transactions: [] } },
    { upsert: true }
  );
  const token = signToken({ sub: user._id.toString(), phone: user.phone });
  res.json({ token, user: publicUser(consumed) });
});

router.post(["/request-otp", "/register"], limitOtpRequests, validate(phoneSchema), requestOtpHandler);
router.post(["/verify-otp", "/login"], validate(verifySchema), verifyOtpHandler);

router.get("/me", requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.sub);
  if (!user) return res.status(401).json({ error: "Session expired." });
  res.json({ user: publicUser(user) });
}));

export default router;
