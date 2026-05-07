import axios from 'axios';
import { env } from '../../config/env.js';
import { logger } from '../../core/logger/logger.js';

/**
 * Mengirim pesan teks ke pengguna WhatsApp via Meta Cloud API.
 *
 * @param to   - Nomor telepon tujuan (format E.164 tanpa '+', contoh: 628123456789)
 * @param body - Teks pesan yang akan dikirim
 */
export async function sendWhatsAppMessage(to: string, body: string): Promise<void> {
  const url = `https://graph.facebook.com/v25.0/${env.META_PHONE_NUMBER_ID}/messages`;

  await axios.post(
    url,
    {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body },
    },
    {
      headers: {
        Authorization: `Bearer ${env.META_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    },
  );

  logger.info({ to }, 'WhatsApp message sent');
}
