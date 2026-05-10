import { redis } from "../../config/redis.js";
import { logger } from "../logger/logger.js";

export class CacheService {
  private readonly prefix: string;
  private readonly defaultTtl: number;

  constructor(prefix = "cache", defaultTtl = 300) {
    this.prefix = prefix;
    this.defaultTtl = defaultTtl;
  }

  private key(k: string): string {
    return `${this.prefix}:${k}`;
  }

  async get<T>(k: string): Promise<T | null> {
    if (!redis) return null;
    const raw = await redis.get(this.key(k));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      logger.warn({ key: k }, "Cache parse error");
      return null;
    }
  }

  async set(k: string, value: unknown, ttl?: number): Promise<void> {
    if (!redis) return;
    const serialized = JSON.stringify(value);
    await redis.set(this.key(k), serialized, "EX", ttl ?? this.defaultTtl);
  }

  async del(k: string): Promise<void> {
    if (!redis) return;
    await redis.del(this.key(k));
  }

  async invalidatePattern(pattern: string): Promise<void> {
    if (!redis) return;
    // Use SCAN instead of KEYS to avoid blocking the Redis server
    // on large keyspaces. Iterates in batches of 100.
    const fullPattern = this.key(pattern);
    let cursor = "0";
    let totalDeleted = 0;

    do {
      const reply = await redis.scan(cursor, "MATCH", fullPattern, "COUNT", 100);
      cursor = reply[0];
      const keys = reply[1];
      if (keys.length > 0) {
        await redis.del(...keys);
        totalDeleted += keys.length;
      }
    } while (cursor !== "0");

    if (totalDeleted > 0) {
      logger.debug({ pattern, count: totalDeleted }, "Cache invalidated");
    }
  }
}

export const cacheService = new CacheService();
