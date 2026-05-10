import { Router } from 'express';
import { verifyWebhook, receiveMessage } from './whatsapp.controller.js';
import { validateSignature } from '../../core/middleware/signature.middleware.js';
import { webhookRateLimitMiddleware } from '../../core/middleware/rate-limit.middleware.js';

const router = Router();

/**
 * @openapi
 * /webhook:
 *   get:
 *     tags: [Webhook]
 *     summary: Verifikasi webhook Meta
 *     parameters:
 *       - in: query
 *         name: hub.mode
 *         schema: { type: string }
 *       - in: query
 *         name: hub.verify_token
 *         schema: { type: string }
 *       - in: query
 *         name: hub.challenge
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Challenge berhasil
 *       403:
 *         description: Token tidak valid
 */
router.get('/', verifyWebhook);

router.post('/', webhookRateLimitMiddleware, validateSignature, receiveMessage);

export const path = '/webhook';
export default router;
