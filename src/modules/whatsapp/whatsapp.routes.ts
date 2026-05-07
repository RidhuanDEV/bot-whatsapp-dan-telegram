import { Router } from 'express';
import { verifyWebhook, receiveMessage } from './whatsapp.controller.js';
import { validateSignature } from '../../core/middleware/signature.middleware.js';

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

/**
 * @openapi
 * /webhook:
 *   post:
 *     tags: [Webhook]
 *     summary: Terima pesan masuk dari Meta Cloud API
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Diterima
 *       401:
 *         description: Signature tidak valid
 */
router.post('/', validateSignature, receiveMessage);

export const path = '/webhook';
export default router;
