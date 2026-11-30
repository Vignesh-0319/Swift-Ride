import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);

let connection;

export async function connectDB() {
  if (!env.MONGO_URI || !env.JWT_SECRET) {
    throw new Error("MONGO_URI and JWT_SECRET are required");
  }
  connection ??= mongoose.connect(env.MONGO_URI, {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
  }).catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}
