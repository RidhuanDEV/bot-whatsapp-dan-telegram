import { env } from "../../config/env.js";
import { SensorData } from "../sensor/sensor.model.js";
import { MongoSensorData } from "../../database/models/mongo.index.js";
import { cacheService } from "../../core/cache/cache.service.js";
import { logger } from "../../core/logger/logger.js";
import { BOT_TOWERS } from "../../constants/botCommands.js";

const CACHE_PREFIX = "bot:sensor";
const LATEST_TTL = 30;
const SUMMARY_TTL = 60;

interface LatestSensorResult {
  towerName: string;
  phLevel: number;
  turbidity: number;
  temperature: number;
  recordedAt: Date;
}

interface DailySummaryResult {
  count: number;
  avgPh: string;
  avgTurbidity: string;
  avgTemperature: string;
}

export async function getLatestSensorByTower(towerName: string): Promise<LatestSensorResult | null> {
  const cacheKey = `${CACHE_PREFIX}:latest:${towerName}`;
  const cached = await cacheService.get<LatestSensorResult>(cacheKey);
  if (cached) return cached;

  let data: { tower_name: string; ph_level: number; turbidity: number; temperature: number; recorded_at: Date } | null = null;

  if (env.USE_MYSQL) {
    const row = await SensorData.findOne({
      where: { tower_name: towerName },
      order: [["recorded_at", "DESC"]],
      attributes: ["tower_name", "ph_level", "turbidity", "temperature", "recorded_at"],
    });
    if (row) data = row as unknown as typeof data;
  } else {
    const doc = await MongoSensorData.findOne({ tower_name: towerName })
      .sort({ recorded_at: -1 })
      .lean();
    if (doc) {
      data = doc as unknown as { tower_name: string; ph_level: number; turbidity: number; temperature: number; recorded_at: Date };
    }
  }

  if (!data) return null;

  const result: LatestSensorResult = {
    towerName: data.tower_name,
    phLevel: data.ph_level,
    turbidity: data.turbidity,
    temperature: data.temperature,
    recordedAt: data.recorded_at,
  };

  await cacheService.set(cacheKey, result, LATEST_TTL);
  return result;
}

export async function getLatestSensorsForAllTowers(): Promise<Map<string, LatestSensorResult>> {
  const cacheKey = `${CACHE_PREFIX}:all-latest`;
  const cached = await cacheService.get<Record<string, LatestSensorResult>>(cacheKey);
  if (cached) {
    const map = new Map<string, LatestSensorResult>();
    for (const [k, v] of Object.entries(cached)) map.set(k, v);
    return map;
  }

  let rows: Array<{ tower_name: string; ph_level: number; turbidity: number; temperature: number; recorded_at: Date }> = [];

  if (env.USE_MYSQL) {
    rows = await SensorData.sequelize!.query(
      `
      SELECT sd.tower_name, sd.ph_level, sd.turbidity, sd.temperature, sd.recorded_at
      FROM sensor_data sd
      INNER JOIN (
        SELECT tower_name, MAX(recorded_at) AS max_recorded_at
        FROM sensor_data
        WHERE tower_name IN (:towerNames)
        GROUP BY tower_name
      ) latest ON sd.tower_name = latest.tower_name AND sd.recorded_at = latest.max_recorded_at
      `,
      { replacements: { towerNames: BOT_TOWERS }, type: "SELECT" },
    ) as typeof rows;
  } else {
    const docs = await MongoSensorData.aggregate([
      { $match: { tower_name: { $in: BOT_TOWERS } } },
      { $sort: { recorded_at: -1 } },
      { $group: {
        _id: "$tower_name",
        doc: { $first: "$$ROOT" },
      }},
      { $replaceRoot: { newRoot: "$doc" } },
    ]);
    rows = docs as unknown as typeof rows;
  }

  const map = new Map<string, LatestSensorResult>();
  for (const row of rows) {
    map.set(row.tower_name, {
      towerName: row.tower_name,
      phLevel: row.ph_level,
      turbidity: row.turbidity,
      temperature: row.temperature,
      recordedAt: row.recorded_at,
    });
  }

  const plainObject: Record<string, LatestSensorResult> = {};
  for (const [k, v] of map) plainObject[k] = v;
  await cacheService.set(cacheKey, plainObject, LATEST_TTL);

  return map;
}

export async function getTodaySensorSummary(): Promise<DailySummaryResult | null> {
  const cacheKey = `${CACHE_PREFIX}:summary:today`;
  const cached = await cacheService.get<DailySummaryResult>(cacheKey);
  if (cached) return cached;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let result: { count: string | number; avgPh: string | number; avgTurbidity: string | number; avgTemperature: string | number } | null = null;

  if (env.USE_MYSQL) {
    const { Sequelize, Op } = await import("sequelize");
    result = await SensorData.findOne({
      where: { recorded_at: { [Op.gte]: today } },
      attributes: [
        [Sequelize.fn("COUNT", Sequelize.col("id")), "count"],
        [Sequelize.fn("AVG", Sequelize.col("ph_level")), "avgPh"],
        [Sequelize.fn("AVG", Sequelize.col("turbidity")), "avgTurbidity"],
        [Sequelize.fn("AVG", Sequelize.col("temperature")), "avgTemperature"],
      ],
      raw: true,
    }) as unknown as typeof result;
  } else {
    const agg = await MongoSensorData.aggregate([
      { $match: { recorded_at: { $gte: today } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          avgPh: { $avg: "$ph_level" },
          avgTurbidity: { $avg: "$turbidity" },
          avgTemperature: { $avg: "$temperature" },
        },
      },
    ]);
    if (agg.length > 0) {
      const [first] = agg;
      result = {
        count: first.count,
        avgPh: first.avgPh,
        avgTurbidity: first.avgTurbidity,
        avgTemperature: first.avgTemperature,
      };
    }
  }

  if (!result || Number(result.count) === 0) {
    return null;
  }

  const summary: DailySummaryResult = {
    count: Number(result.count),
    avgPh: Number(result.avgPh).toFixed(2),
    avgTurbidity: Number(result.avgTurbidity).toFixed(2),
    avgTemperature: Number(result.avgTemperature).toFixed(2),
  };

  await cacheService.set(cacheKey, summary, SUMMARY_TTL);
  return summary;
}

export async function invalidateSensorBotCaches(): Promise<void> {
  try {
    await cacheService.invalidatePattern(`${CACHE_PREFIX}:*`);
    logger.debug("Bot sensor caches invalidated");
  } catch (err) {
    logger.error({ err }, "Failed to invalidate bot sensor caches");
  }
}
