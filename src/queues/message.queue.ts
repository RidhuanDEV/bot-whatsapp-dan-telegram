import { Queue } from 'bullmq';
import { redis } from '../config/redis.js';
import type { MessageJobData } from '../types/whatsapp.types.js';

/**
 * BullMQ queue untuk memproses pesan WhatsApp secara asynchronous.
 *
 * Producer: whatsapp.controller.ts (POST /api/webhook)
 * Consumer: whatsapp.worker.ts
 */
export const messageQueue = redis
  ? new Queue<MessageJobData>('whatsapp-messages', {
      connection: redis as any,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 50 },
      },
    })
  : null;

/**
 * BullMQ queue untuk memproses pesan Telegram secara asynchronous.
 *
 * Producer: telegram.controller.ts (POST /api/telegram/webhook)
 * Consumer: telegram.worker.ts
 */
export const telegramQueue = redis
  ? new Queue<MessageJobData>('telegram-messages', {
      connection: redis as any,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 50 },
      },
    })
  : null;
