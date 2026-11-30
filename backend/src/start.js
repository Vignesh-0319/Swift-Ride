import app from "./index.js";
import { connectDB } from "./db.js";
import { env } from "./env.js";

connectDB().then(() => {
  app.listen(env.PORT, () => console.log(`[server] running on port ${env.PORT}`));
}).catch((error) => {
  console.error("[server] Database connection failed", error.name);
  process.exitCode = 1;
});
