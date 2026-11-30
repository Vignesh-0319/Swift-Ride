import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import { env } from "./env.js";
import { connectDB } from "./db.js";
import { notFound, errorHandler } from "./middleware/error.js";

import authRoutes from "./routes/auth.js";
import profileRoutes from "./routes/profile.js";
import rideRoutes from "./routes/rides.js";
import driverRoutes from "./routes/drivers.js";
import walletRoutes from "./routes/wallet.js";
import supportRoutes from "./routes/support.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_ORIGIN === "*" ? true : env.CLIENT_ORIGIN.split(","),
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.use(rateLimit({ windowMs: 60000, max: 120 }));

app.get(["/health", "/api/health"], (_req, res) =>
  res.json({ ok: true, service: "swiftride-api" })
);

app.use(["/auth", "/api/auth"], authRoutes);
app.use(["/profile", "/api/profile"], profileRoutes);
app.use(["/rides", "/api/rides"], rideRoutes);
app.use(["/drivers", "/api/drivers"], driverRoutes);
app.use(["/wallet", "/api/wallet"], walletRoutes);
app.use(["/support", "/api/support"], supportRoutes);

app.use(notFound);
app.use(errorHandler);

connectDB().then(() => {
  app.listen(env.PORT, () => console.log(`[server] running on port ${env.PORT}`));
}).catch((err) => {
  console.error("[server] Database connection failed", err.message);
  process.exitCode = 1;
});
