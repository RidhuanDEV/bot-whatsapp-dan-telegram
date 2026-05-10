import { createHash } from 'node:crypto';
import OpenAI from 'openai';
import { env } from '../config/env.js';
import { logger } from '../core/logger/logger.js';
import { cacheService } from '../core/cache/cache.service.js';

// Singleton instance to prevent multiple client instantiations
let openaiClient: OpenAI | null = null;

function getClient(): OpenAI {
  if (!openaiClient) {
    if (!env.AI_API_KEY) {
      throw new Error('AI_API_KEY is not defined in environment variables');
    }
    openaiClient = new OpenAI({
      apiKey: env.AI_API_KEY,
      baseURL: env.AI_BASE_URL,
      timeout: 10000, // 10 seconds timeout protection
    });
  }
  return openaiClient;
}

/**
 * Auto-detect the best default model based on AI_BASE_URL.
 * If AI_MODEL is explicitly set in .env, that value takes priority.
 */
function resolveModel(): string {
  // User explicitly set a model → always use it
  if (env.AI_MODEL !== 'auto') {
    return env.AI_MODEL;
  }

  const url = env.AI_BASE_URL.toLowerCase();

  if (url.includes('nvidia.com')) {
    return 'meta/llama-3.1-8b-instruct';
  }
  if (url.includes('groq.com')) {
    return 'llama-3.1-8b-instant';
  }
  if (url.includes('openrouter.ai')) {
    return 'meta-llama/llama-3.1-8b-instruct:free';
  }
  if (url.includes('openai.com')) {
    return 'gpt-4o-mini';
  }

  // Unknown provider — fallback to a widely supported default
  return 'gpt-4o-mini';
}

const SYSTEM_PROMPT = `Anda adalah asisten AI profesional untuk sistem pemantauan kualitas air IoT.

Tugas Anda:
- Rangkum data teknis sensor menjadi narasi yang mudah dipahami, menggunakan bahasa Indonesia yang baik dan bersahabat.
- Berikan analisis singkat dan rekomendasi jika ada kondisi yang perlu diperhatikan.
- Pertahankan semua angka dan satuan persis seperti yang diberikan (jangan diubah).

Aturan format yang WAJIB diikuti:
- Gunakan **teks tebal** untuk nama tower, nilai penting, atau peringatan kritis.
- DILARANG menggunakan tanda pagar (#) untuk heading.
- DILARANG menggunakan tanda backtick (\`) untuk code.
- DILARANG menggunakan tanda underscore (_) sebagai bullet point atau format apapun.
- Untuk daftar/poin-poin, gunakan tanda - (strip) atau • (bullet) diikuti spasi, bukan underscore.
- Gunakan emoji agar pesan terasa hidup dan informatif.
- Gunakan pemisah baris yang bersih untuk memisahkan antar bagian.
- Tulis teks yang informatif, ringkas, dan profesional.`;

/**
 * Mengkonversi format Markdown dari output AI menjadi format WhatsApp yang valid.
 * WhatsApp menggunakan: *bold*, _italic_, ~strikethrough~
 * Markdown menggunakan:  **bold**, *italic*, ~~strikethrough~~
 */
function sanitizeResponse(text: string): string {
  return text
    // URUTAN PENTING: bold dulu sebelum italic
    .replace(/\*\*(.*?)\*\*/gs, '*$1*')    // **bold** → *bold* (WhatsApp bold)
    .replace(/__(.*?)__/gs, '*$1*')         // __bold__ → *bold* (WhatsApp bold)
    .replace(/~~(.*?)~~/gs, '~$1~')         // ~~strike~~ → ~strike~ (WhatsApp strikethrough)
    .replace(/`{1,3}[\s\S]*?`{1,3}/g, '')  // `code` dan ```block``` → hapus
    .replace(/^#{1,6}\s+/gm, '')            // # Heading → hapus tanda #, teks tetap
    .replace(/^_\s+/gm, '• ')              // _ bullet → • bullet
    .trim();
}

const AI_CACHE_PREFIX = 'ai:response';
const AI_CACHE_TTL = 3600; // 1 hour — sensor summaries rarely change for identical prompts

function hashPrompt(prompt: string): string {
  return createHash('sha256').update(prompt).digest('hex').slice(0, 32);
}

/**
 * Memproses teks respons sistem menggunakan OpenAI/LLM yang kompatibel.
 * Jika fitur dinonaktifkan (USE_AI=false) atau terjadi error, 
 * teks prompt asli (rule-based) akan dikembalikan secara aman (fallback).
 *
 * AI responses are cached by prompt hash to avoid redundant API calls
 * and reduce latency + cost for repeated sensor summaries.
 *
 * @param prompt - Teks sistem rule-based yang akan dikembangkan oleh AI
 * @returns string - Respons dari AI atau teks asli jika fallback
 */
export async function generateAIResponse(prompt: string): Promise<string> {
  if (!env.USE_AI) {
    logger.debug('AI feature is disabled (USE_AI=false). Returning original prompt.');
    return prompt;
  }

  const cacheKey = `${AI_CACHE_PREFIX}:${hashPrompt(prompt)}`;
  const cached = await cacheService.get<string>(cacheKey);
  if (cached) {
    logger.debug('AI cache hit — returning cached response');
    return cached;
  }

  try {
    const client = getClient();
    const model = resolveModel();
    logger.info({ model }, 'Generating AI response...');

    const response = await client.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const aiMessage = response.choices[0]?.message?.content;
    
    if (!aiMessage) {
      throw new Error('Received empty response from AI provider');
    }

    const sanitized = sanitizeResponse(aiMessage);
    await cacheService.set(cacheKey, sanitized, AI_CACHE_TTL);

    logger.info('AI response generated successfully');
    return sanitized;
  } catch (error) {
    // Graceful fallback logic
    logger.error({ err: error }, 'AI generation failed. Falling back to rule-based response.');
    return prompt; // Kembalikan pesan asli agar user tetap mendapatkan data
  }
}
