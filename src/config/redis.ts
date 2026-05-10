import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "../core/logger/logger.js";

// Hanya inisialisasi koneksi Redis jika IS_REDIS_BULLMQ diaktifkan.
// Casting ke `any` diperlukan untuk type compatibility jika nilainya null.
export const redis: Redis | null = env.IS_REDIS_BULLMQ && env.REDIS_URL
  ? new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      retryStrategy(times: number) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    })
  : null;

if (redis) {
  redis.on("connect", () => logger.info("Redis connected"));
  redis.on("error", (err: Error) =>
    logger.error({ err }, "Redis connection error"),
  );
}
