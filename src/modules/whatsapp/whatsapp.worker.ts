import { Worker } from 'bullmq';
import { Op } from 'sequelize';
import { redis } from '../../config/redis.js';
import { SensorData } from '../sensor/sensor.model.js';
import { sendWhatsAppMessage } from './whatsapp.service.js';
import { BOT_TOWERS, BOT_TURBIDITY_THRESHOLD } from '../../constants/botCommands.js';
import { logger } from '../../core/logger/logger.js';
import type { MessageJobData } from '../../types/whatsapp.types.js';
import type { Job } from 'bullmq';
import { env } from '../../config/env.js';

import { generateAIResponse } from '../../services/ai.service.js';

const QUEUE_NAME = 'whatsapp-messages';

const HELP_TEXT =
  'Maaf, perintah tidak dikenali.\n\nPerintah yang tersedia:\n' +
  '• *cek kepadatan tower [nomor]* (contoh: tower 1, tower 2)\n' +
  '• *rangkuman hari ini*\n' +
  '• *status semua tower*';

export async function processWhatsAppMessage(jobData: MessageJobData): Promise<void> {
  const { senderPhone, textMessage } = jobData;
  const text = textMessage.toLowerCase().trim();

  let reply = HELP_TEXT;

  // ── Rule 1: Cek turbidity per tower ──────────────────────────────────────
  const towerMatch = /kepadatan\s+(tower\s+\d+)/i.exec(text);
  if (towerMatch) {
    const rawTower = towerMatch[1] ?? '';
    const towerName = rawTower
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    const data = await SensorData.findOne({
      where: { tower_name: towerName },
      order: [['recorded_at', 'DESC']],
    });

    if (data) {
      const recordedAt = new Date(data.recorded_at).toLocaleString('id-ID');
      const isAbnormal = data.turbidity > BOT_TURBIDITY_THRESHOLD;
      reply =
        `📊 *${towerName}* (${recordedAt})\n` +
        `• Kekeruhan: *${data.turbidity} NTU*\n` +
        `• pH: *${data.ph_level}*\n` +
        `• Suhu: *${data.temperature}°C*\n` +
        (isAbnormal
          ? `⚠️ Kekeruhan melebihi batas normal (>${BOT_TURBIDITY_THRESHOLD} NTU)!`
          : '✅ Kondisi normal');
    } else {
      reply = `Data untuk ${towerName} tidak ditemukan.`;
    }
  }

  // ── Rule 2: Rangkuman hari ini ────────────────────────────────────────────
  else if (text.includes('rangkuman') && text.includes('hari ini')) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const rows = await SensorData.findAll({
      where: { recorded_at: { [Op.gte]: today } },
    });

    if (rows.length > 0) {
      const avgValue = (key: 'ph_level' | 'turbidity' | 'temperature'): string =>
        (rows.reduce((sum, r) => sum + r[key], 0) / rows.length).toFixed(2);

      reply =
        `📈 *Rangkuman Hari Ini* (${rows.length} data)\n` +
        `• Rata-rata pH: *${avgValue('ph_level')}*\n` +
        `• Rata-rata Kekeruhan: *${avgValue('turbidity')} NTU*\n` +
        `• Rata-rata Suhu: *${avgValue('temperature')}°C*`;
    } else {
      reply = 'Belum ada data sensor hari ini.';
    }
  }

  // ── Rule 3: Status semua tower ────────────────────────────────────────────
  else if (text.includes('semua tower') || text.includes('status semua')) {
    const lines = await Promise.all(
      BOT_TOWERS.map(async (t) => {
        const d = await SensorData.findOne({
          where: { tower_name: t },
          order: [['recorded_at', 'DESC']],
        });
        return d
          ? `🏗️ *${t}*: pH ${d.ph_level} | ${d.turbidity} NTU | ${d.temperature}°C`
          : `🏗️ *${t}*: Tidak ada data`;
      }),
    );
    reply = `📊 *Status Semua Tower*\n\n` + lines.join('\n');
  }

  // Jika pesan yang dikenali bukan HELP_TEXT, coba di-enhance menggunakan AI
  // Jika AI gagal atau disabled, fungsi akan mengembalikan `reply` asli secara aman.
  let finalReply = reply;
  if (reply !== HELP_TEXT) {
    finalReply = await generateAIResponse(reply);
  }

  await sendWhatsAppMessage(senderPhone, finalReply);
  logger.info({ senderPhone, intent: text.slice(0, 50) }, 'WhatsApp reply sent');
}

export const whatsappWorker = env.IS_REDIS_BULLMQ && redis
  ? new Worker<MessageJobData>(QUEUE_NAME, async (job) => processWhatsAppMessage(job.data), {
      connection: redis as any,
      concurrency: 5,
    })
  : null;

if (whatsappWorker) {
  whatsappWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'WhatsApp worker job failed');
  });

  whatsappWorker.on('completed', (job) => {
    logger.info({ jobId: job.id }, 'WhatsApp worker job completed');
  });
}
