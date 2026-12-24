import assert from "node:assert/strict";
import test from "node:test";
import { credentialsSchema, registrationSchema, hashPassword, checkPassword } from "../src/lib/emailAuth.js";

test("normalizes email; rejects weak and bcrypt-truncating passwords", () => {
  assert.equal(credentialsSchema.parse({ email: "  Alice@Example.COM ", password: "correct horse battery staple" }).email, "alice@example.com");
  for (const password of ["too short", "🔥".repeat(20)]) {
    assert.equal(credentialsSchema.safeParse({ email: "alice@example.com", password }).success, false);
  }
  assert.equal(registrationSchema.safeParse({ email: "not-email", password: "correct horse battery staple", name: "Alice" }).success, false);
});

test("passwords are salted and cannot be guessed by matching the stored string", async () => {
  const password = "correct horse battery staple";
  const a = await hashPassword(password);
  const b = await hashPassword(password);
  assert.notEqual(a, password);
  assert.notEqual(a, b);
  assert.equal(await checkPassword(password, a), true);
  assert.equal(await checkPassword("different password", a), false);
  assert.equal(await checkPassword(password, undefined), false);
});

test("signup, login, legacy migration and uniqueness in an isolated Mongo database", {
  skip: !process.env.SWIFTRIDE_TEST_MONGO_URI,
  timeout: 60_000,
}, async () => {
  const uri = new URL(process.env.SWIFTRIDE_TEST_MONGO_URI);
  assert.equal(uri.protocol, "mongodb:");
  assert.ok(["127.0.0.1", "localhost"].includes(uri.hostname), "use only a local MongoDB test server");
  uri.pathname = "/swiftride_email_test_" + Date.now();
  process.env.MONGO_URI = uri.toString();
  process.env.JWT_SECRET = "only-for-local-email-auth-regression-tests";
  process.env.OTP_PROVIDER = "mock";
  process.env.NODE_ENV = "test";
  const { default: mongoose } = await import("mongoose");
  const { connectDB } = await import("../src/db.js");
  const { default: User } = await import("../src/models/User.js");
  const { default: Wallet } = await import("../src/models/Wallet.js");
  const { default: app } = await import("../src/index.js");
  await connectDB();
  // Recreate the old deployment's index before the two email-only registrations.
  await User.collection.createIndex({ phone: 1 }, { unique: true, name: "phone_1" });
  const legacy = await User.create({ phone: "+15550000301", name: "Driver", email: "alice@example.com", role: "driver" });
  const server = app.listen(0);
  try {
    if (!server.listening) await new Promise(resolve => server.once("listening", resolve));
    const base = "http://127.0.0.1:" + server.address().port;
    const send = async (path, data, token) => {
      const response = await fetch(base + path, {
        method: data ? "POST" : "GET",
        headers: { ...(data && { "Content-Type": "application/json" }), ...(token && { Authorization: "Bearer " + token }) },
        ...(data && { body: JSON.stringify(data) }),
      });
      return { status: response.status, body: await response.json() };
    };
    const password = "correct horse battery staple";
    const first = await send("/api/auth/register", { name: "Alice", email: " Alice@Example.COM ", password, role: "driver" });
    assert.equal(first.status, 201);
    assert.equal(first.body.user.role, "rider");
    assert.notEqual(first.body.user.id, legacy.id);
    assert.equal(first.body.user.loginEmail, "alice@example.com");
    assert.equal(first.body.user.passwordHash, undefined);
    const second = await send("/api/auth/register", { name: "Bob", email: "bob@example.com", password });
    assert.equal(second.status, 201);
    assert.notEqual(second.body.user.id, first.body.user.id);
    assert.equal((await send("/api/auth/register", { name: "Duplicate", email: "ALICE@example.com", password })).status, 409);
    assert.equal((await send("/api/auth/login", { email: "alice@example.com", password: "not the right password" })).status, 401);
    const logged = await send("/api/auth/login", { email: "ALICE@example.com", password });
    assert.equal(logged.status, 200);
    assert.equal(logged.body.user.id, first.body.user.id);
    assert.equal((await send("/api/auth/me", null, logged.body.token)).body.user.id, first.body.user.id);
    assert.equal((await send("/api/profile", null, logged.body.token)).body.user.passwordHash, undefined);
    assert.equal((await send("/api/auth/link-email", { email: "other@example.com", password })).status, 401);
    const otp = await send("/api/auth/request-otp", { phone: legacy.phone });
    assert.equal(otp.status, 200);
    assert.match(otp.body.devCode, /^\d{6}$/);
    const oldLogin = await send("/api/auth/verify-otp", { phone: legacy.phone, code: otp.body.devCode });
    assert.equal(oldLogin.status, 200);
    assert.equal(oldLogin.body.user.id, legacy.id);
    const oldToken = oldLogin.body.token;
    await Wallet.updateOne({ userId: legacy._id }, { balance: 150 });
    const linked = await send("/api/auth/link-email", { email: "driver@example.com", password }, oldToken);
    assert.equal(linked.status, 200);
    assert.equal(linked.body.user.id, legacy.id);
    assert.equal(linked.body.user.role, "driver");
    assert.equal((await Wallet.findOne({ userId: legacy._id })).balance, 150);
    assert.equal(await Wallet.countDocuments({ userId: legacy._id }), 1);
    assert.equal((await send("/api/auth/login", { email: "driver@example.com", password })).body.user.id, legacy.id);
    assert.equal((await send("/api/auth/link-email", { email: "other@example.com", password }, oldToken)).status, 409);
    assert.equal((await send("/api/auth/request-otp", { phone: legacy.phone })).status, 400);
    assert.equal((await send("/api/auth/request-otp", { phone: "+15550000302" })).status, 400);
    const indexes = await User.collection.indexes();
    assert.ok(indexes.find(index => index.name === "phone_unique_sparse" && index.unique && index.sparse));
    assert.ok(!indexes.some(index => index.name === "phone_1"));
    await assert.rejects(User.create({ phone: legacy.phone }), error => error.code === 11000);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
