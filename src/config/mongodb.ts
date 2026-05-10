import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../core/logger/logger.js";

export async function connectMongoDB(): Promise<typeof mongoose> {
  if (!env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not defined");
  }

  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    logger.info(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    logger.error({ err: error }, "MongoDB connection error");
    throw error;
  }
}

export async function disconnectMongoDB(): Promise<void> {
  await mongoose.disconnect();
  logger.info("MongoDB disconnected");
}
