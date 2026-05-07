import TelegramBot from 'node-telegram-bot-api';
import { env } from '../../config/env.js';
import { logger } from '../../core/logger/logger.js';

let botInstance: TelegramBot | null = null;

export function getTelegramBot(): TelegramBot {
  if (!botInstance) {
    if (!env.TELEGRAM_BOT_TOKEN) {
      throw new Error('TELEGRAM_BOT_TOKEN is not defined in environment variables');
    }
    // Mode webhook — polling is disabled, Telegram will push updates to our endpoint
    botInstance = new TelegramBot(env.TELEGRAM_BOT_TOKEN, { polling: false });
  }
  return botInstance;
}

/**
 * Mengirim pesan teks ke chat Telegram.
 * @param chatId - Telegram chat ID (numeric)
 * @param text   - Teks yang akan dikirim (mendukung HTML parse_mode)
 */
export async function sendTelegramMessage(chatId: number, text: string): Promise<void> {
  const bot = getTelegramBot();
  await bot.sendMessage(chatId, text, { parse_mode: 'HTML' });
  logger.info({ chatId }, 'Telegram message sent');
}
