import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    phone: { type: String },
    loginEmail: { type: String },
    passwordHash: { type: String, select: false },
    name: { type: String, default: "" },
    email: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    role: { type: String, enum: ["rider", "driver"], default: "rider" },
    otpVerificationSid: { type: String, default: null, select: false },
    otpHash: { type: String, default: null },
    otpRequestedAt: { type: Date, default: null },
    otpAttempts: { type: Number, default: 0 },
    otpExpiresAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

UserSchema.index({ phone: 1 }, { name: "phone_unique_sparse", unique: true, sparse: true });
UserSchema.index({ loginEmail: 1 }, { name: "login_email_unique", unique: true, sparse: true });

export default mongoose.model("User", UserSchema);
