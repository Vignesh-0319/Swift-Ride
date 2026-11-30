import { randomInt } from "node:crypto";
import { env } from "../env.js";

export function mockOtpEnabled() {
  return env.OTP_PROVIDER === "mock" && process.env.NODE_ENV !== "production";
}

export function generateOtp() {
  return String(randomInt(100000, 1000000));
}

export async function sendOtp(phone, code) {
  if (mockOtpEnabled()) return;

  const { OTP_PROVIDER, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM } = env;
  if (OTP_PROVIDER !== "twilio" || !TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM) {
    throw Object.assign(new Error("SMS verification is unavailable"), { status: 503 });
  }

  const to = phone.startsWith("+") ? phone : `+${phone}`;
  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64")}`,
        },
        body: new URLSearchParams({ To: to, From: TWILIO_FROM, Body: `Your SwiftRide code is ${code}.` }),
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (response.ok) return;
  } catch {
    // Return the same delivery error for network failures and provider rejections.
  }
  throw Object.assign(new Error("Could not send the verification code. Try again."), { status: 502 });
}
