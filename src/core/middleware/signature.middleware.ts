import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../../config/env.js';
import { logger } from '../logger/logger.js';

/**
 * Middleware untuk memvalidasi X-Hub-Signature-256 dari Meta Cloud API.
 *
 * Meta menghitung HMAC-SHA256 dari raw request body menggunakan APP_SECRET,
 * lalu menyertakannya di header `X-Hub-Signature-256: sha256=<hex>`.
 *
 * Di lingkungan development, validasi signature dilewati untuk kemudahan testing lokal.
 */
export function validateSignature(req: Request, res: Response, next: NextFunction): void {
  if (env.NODE_ENV === 'development') {
    next();
    return;
  }

  const signature = req.headers['x-hub-signature-256'];

  if (typeof signature !== 'string') {
    logger.warn('Missing X-Hub-Signature-256 header');
    res.sendStatus(401);
    return;
  }

  const rawBody = JSON.stringify(req.body);

  if (!env.META_APP_SECRET) {
    logger.error('META_APP_SECRET is not set — cannot validate signature');
    res.sendStatus(500);
    return;
  }

  const expected = crypto
    .createHmac('sha256', env.META_APP_SECRET)
    .update(rawBody)
    .digest('hex');

  if (signature !== `sha256=${expected}`) {
    logger.warn('Invalid X-Hub-Signature-256 — potential spoofed request');
    res.sendStatus(401);
    return;
  }

  next();
}
