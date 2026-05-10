import { env } from "../../config/env.js";
import { sequelize } from "../../config/database.js";
import { connectMongoDB } from "../../config/mongodb.js";
import { loadModels as loadSequelizeModels } from "../../database/models/index.js";
import { loadMongoModels } from "../../database/models/mongo.index.js";
import { logger } from "../logger/logger.js";

export async function initializeDatabases(): Promise<void> {
  // ── MySQL ───────────────────────────────────────────────────────────────
  if (env.USE_MYSQL) {
    try {
      await sequelize.authenticate();
      logger.info("MySQL connection established");
      await loadSequelizeModels();
      logger.info("Sequelize models loaded");
    } catch (error) {
      logger.error({ err: error }, "MySQL initialization failed");
      throw error;
    }
  }

  // ── MongoDB ─────────────────────────────────────────────────────────────
  if (env.USE_MONGODB) {
    try {
      await connectMongoDB();
      loadMongoModels();
      logger.info("MongoDB models loaded");
    } catch (error) {
      logger.error({ err: error }, "MongoDB initialization failed");
      throw error;
    }
  }
}

export { sequelize };
