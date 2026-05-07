import type { Request, Response, NextFunction } from 'express';
import { TelegramUpdateSchema } from './telegram.schema.js';
import { telegramQueue } from '../../queues/message.queue.js';
import { logger } from '../../core/logger/logger.js';
import type { MessageJobData } from '../../types/whatsapp.types.js';

/**
 * POST /api/telegram/webhook
 * Menerima update dari Telegram (pesan masuk).
 * Segera balas 200 OK agar Telegram tidak retry.
 * Pesan dimasukkan ke BullMQ queue untuk diproses asynchronously.
 */
export async function receiveTelegramUpdate(
  req: Request,
  res: Response,
  _next: NextFunction,
): Promise<void> {
  // Balas 200 segera agar Telegram tidak mengirim ulang update
  res.sendStatus(200);

  const parsed = TelegramUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn({ errors: parsed.error.flatten() }, 'Invalid Telegram payload — skipped');
    return;
  }

  const { message } = parsed.data;
  if (!message?.text || message.from.is_bot) {
    return; // Abaikan update tanpa teks atau dari bot lain
  }

  const jobData: MessageJobData = {
    senderPhone: String(message.chat.id), // chat_id dipakai sebagai "senderPhone" agar reusable
    textMessage: message.text,
  };

  await telegramQueue.add('process-message', jobData);
  logger.info({ chatId: message.chat.id, from: message.from.username }, 'Telegram message job queued');
}
