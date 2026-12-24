import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import User from "../models/User.js";
import Wallet from "../models/Wallet.js";
import {
  checkTwilioVerification, generateOtp, mockOtpEnabled, sendOtp, startTwilioVerification, usesTwilioVerify,
} from "../lib/otp.js";
import { signToken, requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { validate } from "../middleware/validate.js";
import { credentialsSchema, registrationSchema, hashPassword, checkPassword } from "../lib/emailAuth.js";
import { ensureEmailIndexes } from "../lib/emailIndexes.js";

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
  const { _id, phone, name, email, avatarUrl, role, loginEmail } = user;
  return { id: _id, phone: phone || "", name, email, avatarUrl, role, loginEmail: loginEmail || "" };
}

const requestOtpHandler = asyncHandler(async (req, res) => {
  const { phone } = req.body;
  const managed = usesTwilioVerify();
  const code = managed ? null : generateOtp();
  const otpHash = code ? await bcrypt.hash(code, 8) : null;
  const now = Date.now();
  const requestedAt = new Date(now);
  try {
    const existing = await User.findOneAndUpdate(
      { phone, loginEmail: { $exists: false }, otpRequestedAt: { $not: { $gt: new Date(now - otpCooldownMs) } } },
      {
        phone, otpHash, otpVerificationSid: null, otpExpiresAt: new Date(now + otpLifetimeMs),
        otpRequestedAt: requestedAt, otpAttempts: 0,
      },
      { new: true }
    );
    if (!existing) return res.status(400).json({ error: "Use email sign-in or wait before requesting another code." });
  } catch (err) {
    if (err.code !== 11000) throw err;
    return res.status(429).json({ error: "Wait a minute before requesting another code." });
  }

  try {
    if (managed) {
      const otpVerificationSid = await startTwilioVerification(phone);
      await User.updateOne({ phone, otpRequestedAt: requestedAt }, { otpVerificationSid });
    } else {
      await sendOtp(phone, code);
    }
  } catch (err) {
    await User.updateOne(
      { phone, otpRequestedAt: requestedAt },
      { otpHash: null, otpVerificationSid: null, otpExpiresAt: null, otpRequestedAt: null }
    );
    throw err;
  }
  res.json({ ok: true, ...(mockOtpEnabled() && { devCode: code }) });
});

const verifyOtpHandler = asyncHandler(async (req, res) => {
  const { phone, code } = req.body;
  const managed = usesTwilioVerify();
  const user = await User.findOneAndUpdate(
    {
      phone,
      loginEmail: { $exists: false },
      ...(managed ? { otpVerificationSid: { $ne: null } } : { otpHash: { $ne: null } }),
      otpExpiresAt: { $gt: new Date() },
      otpRequestedAt: { $type: "date" },
      otpAttempts: { $lt: maxOtpAttempts },
    },
    { $inc: { otpAttempts: 1 } },
    { new: true }
  );
  if (!user) return res.status(400).json({ error: "Request a new code." });
  const codeIsValid = managed
    ? await checkTwilioVerification(phone, code)
    : await bcrypt.compare(code, user.otpHash);
  if (!codeIsValid) {
    return res.status(400).json({ error: "Invalid code." });
  }

  const consumed = await User.findOneAndUpdate(
    { _id: user._id, loginEmail: { $exists: false }, otpRequestedAt: user.otpRequestedAt, otpExpiresAt: { $gt: new Date() } },
    { otpHash: null, otpVerificationSid: null, otpExpiresAt: null, lastLoginAt: new Date() },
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

// Default sign-in uses email as the account identifier and a password.
// A legacy phone account's optional profile email is NOT proof of ownership.
const limitCredentials = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  message: { error: "Too many sign-in attempts. Try again later." },
});

async function prepareEmailSignup() {
  try {
    await ensureEmailIndexes(User.collection);
  } catch (error) {
    console.error("[auth] Email account indexes unavailable", error.codeName || error.code);
    throw Object.assign(new Error("Email account setup is temporarily unavailable."), { status: 503 });
  }
}

async function emailSession(res, user, status = 200) {
  await Wallet.findOneAndUpdate(
    { userId: user._id },
    { $setOnInsert: { balance: 0, transactions: [] } },
    { upsert: true }
  );
  const token = signToken({ sub: user._id.toString() });
  return res.status(status).json({ token, user: publicUser(user) });
}

router.post("/register", limitCredentials, validate(registrationSchema), asyncHandler(async (req, res) => {
  const { email, name, password } = req.body;
  await prepareEmailSignup();
  const passwordHash = await hashPassword(password);
  let user;
  try {
    user = await User.create({ name, email, loginEmail: email, passwordHash, lastLoginAt: new Date() });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "Unable to create account with that email. Try signing in." });
    }
    throw error;
  }
  return emailSession(res, user, 201);
}));

router.post("/login", limitCredentials, validate(credentialsSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ loginEmail: email }).select("+passwordHash");
  if (!await checkPassword(password, user?.passwordHash) || !user) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  await User.updateOne({ _id: user._id }, { lastLoginAt: new Date() });
  return emailSession(res, user);
}));

// Only an already authenticated legacy account may add its own credentials.
// Never link by the old editable profile email or allow reassigning a login.
router.post("/link-email", requireAuth, limitCredentials, validate(credentialsSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  await prepareEmailSignup();
  const passwordHash = await hashPassword(password);
  let user;
  try {
    user = await User.findOneAndUpdate(
      { _id: req.user.sub, loginEmail: { $exists: false }, passwordHash: { $exists: false } },
      { $set: { loginEmail: email, email, passwordHash } },
      { new: true, runValidators: true }
    );
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "That email cannot be linked." });
    }
    throw error;
  }
  if (!user) return res.status(409).json({ error: "Email sign-in is already configured or the account is unavailable." });
  return emailSession(res, user);
}));

// Legacy endpoints remain temporarily available for migration of phone users.
router.post("/request-otp", limitOtpRequests, validate(phoneSchema), requestOtpHandler);
router.post("/verify-otp", limitOtpRequests, validate(verifySchema), verifyOtpHandler);

router.get("/me", requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.sub);
  if (!user) return res.status(401).json({ error: "Session expired." });
  res.json({ user: publicUser(user) });
}));

export default router;
