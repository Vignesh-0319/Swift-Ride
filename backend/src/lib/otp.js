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

export function usesTwilioVerify() {
  return env.OTP_PROVIDER === "twilio-verify";
}

async function postVerify(endpoint, params) {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } = env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !/^VA[a-f0-9]{32}$/i.test(TWILIO_VERIFY_SERVICE_SID)) {
    throw Object.assign(new Error("SMS verification is unavailable"), { status: 503 });
  }

  try {
    return await fetch(`https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64")}`,
      },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw Object.assign(new Error("Could not reach SMS verification. Try again."), { status: 502 });
  }
}

const internationalPhone = (phone) => phone.startsWith("+") ? phone : `+${phone}`;

export async function startTwilioVerification(phone) {
  const response = await postVerify("Verifications", { To: internationalPhone(phone), Channel: "sms" });
  if (response.ok) {
    const result = await response.json();
    if (/^VE[a-f0-9]{32}$/i.test(result.sid)) return result.sid;
  }
  throw Object.assign(new Error("Could not send a verification code to that number."), { status: 502 });
}

export async function checkTwilioVerification(phone, code) {
  const response = await postVerify("VerificationCheck", { To: internationalPhone(phone), Code: code });
  if (response.status === 400 || response.status === 404) return false;
  if (!response.ok) {
    throw Object.assign(new Error("Could not check the verification code. Try again."), { status: 502 });
  }
  return (await response.json()).status === "approved";
}
