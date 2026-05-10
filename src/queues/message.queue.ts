import { getQueue } from '../core/queue/queue.service.js';
import type { MessageJobData } from '../types/whatsapp.types.js';

/**
 * BullMQ queue untuk memproses pesan WhatsApp secara asynchronous.
 *
 * Producer: whatsapp.controller.ts (POST /api/webhook)
 * Consumer: whatsapp.worker.ts
 *
 * Uses the centralized queue service for connection management and
 * consistent job options (retries, backoff, cleanup).
 */
export const messageQueue = getQueue('whatsapp-messages');

/**
 * BullMQ queue untuk memproses pesan Telegram secara asynchronous.
 *
 * Producer: telegram.controller.ts (POST /api/telegram/webhook)
 * Consumer: telegram.worker.ts
 *
 * Uses the centralized queue service for connection management and
 * consistent job options (retries, backoff, cleanup).
 */
export const telegramQueue = getQueue('telegram-messages');

/**
 * Enqueue a WhatsApp message job. Falls back to null if Redis is disabled.
 */
export async function enqueueWhatsAppMessage(data: MessageJobData) {
  const queue = getQueue('whatsapp-messages');
  if (!queue) return null;
  return queue.add('process-message', data);
}

/**
 * Enqueue a Telegram message job. Falls back to null if Redis is disabled.
 */
export async function enqueueTelegramMessage(data: MessageJobData) {
  const queue = getQueue('telegram-messages');
  if (!queue) return null;
  return queue.add('process-message', data);
}
