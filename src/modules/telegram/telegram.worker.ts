import { Worker } from 'bullmq';
import { Op } from 'sequelize';
import { redis } from '../../config/redis.js';
import { SensorData } from '../sensor/sensor.model.js';
import { sendTelegramMessage } from './telegram.service.js';
import { BOT_TOWERS, BOT_TURBIDITY_THRESHOLD } from '../../constants/botCommands.js';
import { logger } from '../../core/logger/logger.js';
import { generateAIResponse } from '../../services/ai.service.js';
import type { MessageJobData } from '../../types/whatsapp.types.js';
import type { Job } from 'bullmq';
import { env } from '../../config/env.js';

const QUEUE_NAME = 'telegram-messages';

const HELP_TEXT =
  'Maaf, perintah tidak dikenali.\n\nPerintah yang tersedia:\n' +
  '• cek kepadatan tower [nomor] (contoh: tower 1, tower 2)\n' +
  '• rangkuman hari ini\n' +
  '• status semua tower';

/**
 * Konversi format teks ke HTML Telegram.
 * Telegram mendukung: <b>bold</b>, <i>italic</i>, <s>strike</s>
 * WhatsApp menggunakan: *bold*, _italic_, ~strike~
 */
function toTelegramHtml(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/gs, '<b>$1</b>')   // **bold** → <b>bold</b>
    .replace(/\*(.*?)\*/gs, '<b>$1</b>')        // *bold* → <b>bold</b>
    .replace(/__(.*?)__/gs, '<b>$1</b>')        // __bold__ → <b>bold</b>
    .replace(/_(.*?)_/gs, '<i>$1</i>')          // _italic_ → <i>italic</i>
    .replace(/~(.*?)~/gs, '<s>$1</s>')          // ~strike~ → <s>strike</s>
    .replace(/`(.*?)`/gs, '<code>$1</code>');   // `code` → <code>code</code>
}

export async function processTelegramMessage(jobData: MessageJobData): Promise<void> {
  const { senderPhone, textMessage } = jobData;
  const chatId = parseInt(senderPhone, 10);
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
        `📊 <b>${towerName}</b> (${recordedAt})\n` +
        `• Kekeruhan: <b>${data.turbidity} NTU</b>\n` +
        `• pH: <b>${data.ph_level}</b>\n` +
        `• Suhu: <b>${data.temperature}°C</b>\n` +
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
        `📈 <b>Rangkuman Hari Ini</b> (${rows.length} data)\n` +
        `• Rata-rata pH: <b>${avgValue('ph_level')}</b>\n` +
        `• Rata-rata Kekeruhan: <b>${avgValue('turbidity')} NTU</b>\n` +
        `• Rata-rata Suhu: <b>${avgValue('temperature')}°C</b>`;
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
          ? `🏗️ <b>${t}</b>: pH ${d.ph_level} | ${d.turbidity} NTU | ${d.temperature}°C`
          : `🏗️ <b>${t}</b>: Tidak ada data`;
      }),
    );
    reply = `📊 <b>Status Semua Tower</b>\n\n` + lines.join('\n');
  }

  let finalReply = reply;
  if (reply !== HELP_TEXT) {
    const aiResponse = await generateAIResponse(reply);
    // Konversi output AI ke HTML Telegram
    finalReply = toTelegramHtml(aiResponse);
  }

  await sendTelegramMessage(chatId, finalReply);
  logger.info({ chatId, intent: text.slice(0, 50) }, 'Telegram reply sent');
}

export const telegramWorker = env.IS_REDIS_BULLMQ && redis
  ? new Worker<MessageJobData>(QUEUE_NAME, async (job) => processTelegramMessage(job.data), {
      connection: redis as any,
      concurrency: 5,
    })
  : null;

if (telegramWorker) {
  telegramWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Telegram worker job failed');
  });

  telegramWorker.on('completed', (job) => {
    logger.info({ jobId: job.id }, 'Telegram worker job completed');
  });
}
