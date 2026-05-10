import { config } from "dotenv";
import { z } from "zod";

config();

const booleanString = z.string().optional().transform((val) => val === 'true');

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  IS_REDIS_BULLMQ: booleanString,
  REDIS_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  // ── Database Toggle ───────────────────────────────────────────────────
  USE_MONGODB: booleanString,
  USE_MYSQL: booleanString,
  MONGODB_URI: z.string().optional(),

  // ── Bot Toggles (default: off) ──────────────────────────────────────────
  WHATSAPP_BOT: booleanString,
  TELEGRAM_BOT: booleanString,

  // ── Meta WhatsApp Cloud API (wajib jika WHATSAPP_BOT=true) ──────────────
  META_VERIFY_TOKEN: z.string().optional(),
  META_ACCESS_TOKEN: z.string().optional(),
  META_PHONE_NUMBER_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),

  // ── Telegram Bot API (wajib jika TELEGRAM_BOT=true) ─────────────────────
  TELEGRAM_BOT_TOKEN: z.string().optional(),

  // ── AI Integration (Vendor Agnostic) ────────────────────────────────────
  USE_AI: booleanString,
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('auto'),
  AI_BASE_URL: z.string().default("https://api.openai.com/v1"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment variables:");
  console.error(JSON.stringify(result.error.format(), null, 2));
  process.exit(1);
}

const env = result.data;

// ── Runtime conditional validation ──────────────────────────────────────────
if (env.WHATSAPP_BOT) {
  const missing = (
    ['META_VERIFY_TOKEN', 'META_ACCESS_TOKEN', 'META_PHONE_NUMBER_ID', 'META_APP_SECRET'] as const
  ).filter((key) => !env[key]);
  if (missing.length > 0) {
    console.error(`[env] WHATSAPP_BOT=true but missing required variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

if (env.TELEGRAM_BOT) {
  if (!env.TELEGRAM_BOT_TOKEN) {
    console.error('[env] TELEGRAM_BOT=true but missing required variable: TELEGRAM_BOT_TOKEN');
    process.exit(1);
  }
}

if (env.IS_REDIS_BULLMQ) {
  if (!env.REDIS_URL) {
    console.error('[env] IS_REDIS_BULLMQ=true but missing required variable: REDIS_URL');
    process.exit(1);
  }
}

if (env.USE_MONGODB) {
  if (!env.MONGODB_URI) {
    console.error('[env] USE_MONGODB=true but missing required variable: MONGODB_URI');
    process.exit(1);
  }
}

if (!env.USE_MONGODB && !env.USE_MYSQL) {
  console.error('[env] At least one database must be enabled. Set USE_MONGODB=true or USE_MYSQL=true');
  process.exit(1);
}

export { env };
export type Env = z.infer<typeof envSchema>;

