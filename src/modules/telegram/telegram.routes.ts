import { Router } from 'express';
import { receiveTelegramUpdate } from './telegram.controller.js';

const router = Router();

/**
 * @openapi
 * /telegram/webhook:
 *   post:
 *     tags: [Telegram]
 *     summary: Terima update dari Telegram Bot API
 *     description: Endpoint ini harus didaftarkan ke Telegram via setWebhook.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Update diterima
 */
router.post('/webhook', receiveTelegramUpdate);

export const path = '/telegram';
export default router;
