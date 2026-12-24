import bcrypt from "bcryptjs";
import { z } from "zod";

export const emailSchema = z.string().trim().max(200).email().transform(value => value.toLowerCase());
const validPassword = z.string().min(12).refine(value => Buffer.byteLength(value, "utf8") <= 72, {
  message: "Password must be at most 72 bytes.",
});
export const credentialsSchema = z.object({ email: emailSchema, password: validPassword });
export const registrationSchema = credentialsSchema.extend({ name: z.string().trim().min(1).max(80) });
const rounds = 12;
// A dummy hash makes unknown-account login attempts do the same expensive work.
const dummyHash = "$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxxW7NAw3iC3C6b2CE4HuYJKcOO";

export const hashPassword = password => bcrypt.hash(password, rounds);
export async function checkPassword(password, hash) {
  const matches = await bcrypt.compare(password, hash || dummyHash);
  return Boolean(hash && matches);
}
