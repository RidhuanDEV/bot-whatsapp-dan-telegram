import { Worker } from 'bullmq';
import { redis } from '../../config/redis.js';
import { sendWhatsAppMessage } from './whatsapp.service.js';
import { BOT_TOWERS, BOT_TURBIDITY_THRESHOLD } from '../../constants/botCommands.js';
import { logger } from '../../core/logger/logger.js';
import { generateAIResponse } from '../../services/ai.service.js';
import {
  getLatestSensorByTower,
  getLatestSensorsForAllTowers,
  getTodaySensorSummary,
} from '../bot/sensor-bot.service.js';
import type { MessageJobData } from '../../types/whatsapp.types.js';
import type { Job } from 'bullmq';
import { env } from '../../config/env.js';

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

    const data = await getLatestSensorByTower(towerName);

    if (data) {
      const recordedAt = new Date(data.recordedAt).toLocaleString('id-ID');
      const isAbnormal = data.turbidity > BOT_TURBIDITY_THRESHOLD;
      reply =
        `📊 *${towerName}* (${recordedAt})\n` +
        `• Kekeruhan: *${data.turbidity} NTU*\n` +
        `• pH: *${data.phLevel}*\n` +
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
    const summary = await getTodaySensorSummary();

    if (summary) {
      reply =
        `📈 *Rangkuman Hari Ini* (${summary.count} data)\n` +
        `• Rata-rata pH: *${summary.avgPh}*\n` +
        `• Rata-rata Kekeruhan: *${summary.avgTurbidity} NTU*\n` +
        `• Rata-rata Suhu: *${summary.avgTemperature}°C*`;
    } else {
      reply = 'Belum ada data sensor hari ini.';
    }
  }

  // ── Rule 3: Status semua tower ────────────────────────────────────────────
  else if (text.includes('semua tower') || text.includes('status semua')) {
    const latestMap = await getLatestSensorsForAllTowers();
    const lines = BOT_TOWERS.map((t) => {
      const d = latestMap.get(t);
      return d
        ? `🏗️ *${t}*: pH ${d.phLevel} | ${d.turbidity} NTU | ${d.temperature}°C`
        : `🏗️ *${t}*: Tidak ada data`;
    });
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
