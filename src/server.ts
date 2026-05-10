import { app } from "./app.js";
import { env } from "./config/env.js";
import { sequelize } from "./config/database.js";
import { redis } from "./config/redis.js";
import { loadModels } from "./database/models/index.js";
import { closeQueues } from "./core/queue/queue.service.js";
import { logger } from "./core/logger/logger.js";

async function bootstrap(): Promise<void> {
  await loadModels();

  await sequelize.authenticate();
  logger.info("Database connected");

  // ── Conditional Worker Bootstrap ──────────────────────────────────────────
  const activeWorkers: { close: () => Promise<void> }[] = [];

  if (env.WHATSAPP_BOT) {
    const { whatsappWorker } = await import("./modules/whatsapp/whatsapp.worker.js");
    if (whatsappWorker) {
      activeWorkers.push(whatsappWorker);
      logger.info("WhatsApp Bot worker started");
    } else {
      logger.info("WhatsApp Bot running in synchronous mode (No Worker)");
    }
  }

  if (env.TELEGRAM_BOT) {
    const { telegramWorker } = await import("./modules/telegram/telegram.worker.js");
    if (telegramWorker) {
      activeWorkers.push(telegramWorker);
      logger.info("Telegram Bot worker started");
    } else {
      logger.info("Telegram Bot running in synchronous mode (No Worker)");
    }
  }

  if (!env.WHATSAPP_BOT && !env.TELEGRAM_BOT) {
    logger.warn("No bot is enabled. Set WHATSAPP_BOT=true or TELEGRAM_BOT=true in .env");
  }

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "Server started");
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Graceful shutdown initiated");

    server.close(async () => {
      await Promise.all(activeWorkers.map((w) => w.close()));
      await closeQueues();
      await sequelize.close();
      if (redis) {
        redis.disconnect();
      }
      logger.info("Server shut down");
      process.exit(0);
    });

    setTimeout(() => {
      logger.error("Forced shutdown — timeout exceeded");
      process.exit(1);
    }, 10_000);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, "Failed to start server");
  process.exit(1);
});

