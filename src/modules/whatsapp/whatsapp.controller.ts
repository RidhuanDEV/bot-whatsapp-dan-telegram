import type { Request, Response, NextFunction } from 'express';
import { WebhookSchema } from './whatsapp.schema.js';
import { messageQueue } from '../../queues/message.queue.js';
import { logger } from '../../core/logger/logger.js';
import { processWhatsAppMessage } from './whatsapp.worker.js';
import { env } from '../../config/env.js';
import type { MessageJobData } from '../../types/whatsapp.types.js';

/**
 * GET /api/webhook
 * Verifikasi webhook dari Meta Dashboard.
 * Meta mengirim hub.mode, hub.verify_token, hub.challenge.
 */
export function verifyWebhook(req: Request, res: Response): void {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.META_VERIFY_TOKEN) {
    logger.info('WhatsApp webhook verified');
    res.status(200).send(challenge);
    return;
  }

  logger.warn({ mode, token }, 'WhatsApp webhook verification failed');
  res.sendStatus(403);
}

/**
 * POST /api/webhook
 * Menerima pesan masuk dari Meta Cloud API.
 * Langsung 200 OK — Meta tidak boleh menunggu lebih dari 20 detik.
 * Pesan dimasukkan ke BullMQ untuk diproses secara asynchronous.
 */
export async function receiveMessage(
  req: Request,
  res: Response,
  _next: NextFunction,
): Promise<void> {
  // Balas 200 segera agar Meta tidak timeout
  res.sendStatus(200);

  const parsed = WebhookSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn({ errors: parsed.error.flatten() }, 'Invalid webhook payload — skipped');
    return;
  }

  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      const messages = change.value.messages ?? [];
      for (const msg of messages) {
        if (msg.type === 'text' && msg.text?.body) {
          const jobData: MessageJobData = {
            senderPhone: msg.from,
            textMessage: msg.text.body,
          };
          if (env.IS_REDIS_BULLMQ && messageQueue) {
            await messageQueue.add('process-message', jobData);
            logger.info({ from: msg.from }, 'Message job queued');
          } else {
            // Process immediately in background
            processWhatsAppMessage(jobData).catch((err) => {
              logger.error({ err, from: msg.from }, 'Error processing message directly');
            });
            logger.info({ from: msg.from }, 'Message being processed directly');
          }
        }
      }
    }
  }
}
