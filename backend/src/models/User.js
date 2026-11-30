import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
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

export default mongoose.model("User", UserSchema);
