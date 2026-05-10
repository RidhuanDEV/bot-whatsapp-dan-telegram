import { env } from "../../config/env.js";
import { SensorData } from "./sensor.model.js";
import { MongoSensorData } from "../../database/models/mongo.index.js";
import type { FindOptions, WhereOptions, Transaction } from "sequelize";
import type { CreateSensorDto } from "./dto/create-sensor.dto.js";
import type { UpdateSensorDto } from "./dto/update-sensor.dto.js";

export class SensorRepository {
  async findAll(options: FindOptions = {}): Promise<{ rows: SensorData[]; count: number }> {
    if (env.USE_MYSQL) {
      return SensorData.findAndCountAll(options);
    }

    const filter = (options.where as Record<string, unknown>) ?? {};
    const page = options.offset != null ? Math.floor(options.offset / (options.limit ?? 10)) + 1 : 1;
    const limit = options.limit ?? 10;
    const skip = (page - 1) * limit;

    const [docs, count] = await Promise.all([
      MongoSensorData.find(filter)
        .skip(skip)
        .limit(limit)
        .sort(options.order ? this.buildSort(options.order) : { recorded_at: -1 })
        .lean(),
      MongoSensorData.countDocuments(filter),
    ]);

    return { rows: docs as unknown as SensorData[], count };
  }

  async findById(id: string, trx?: Transaction): Promise<SensorData | null> {
    if (env.USE_MYSQL) {
      return SensorData.findByPk(id, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoSensorData.findOne({ id }).lean();
    return doc as unknown as SensorData | null;
  }

  async create(data: CreateSensorDto, trx?: Transaction): Promise<SensorData> {
    if (env.USE_MYSQL) {
      return SensorData.create(data, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoSensorData.create(data);
    return doc.toObject() as unknown as SensorData;
  }

  async update(id: string, data: UpdateSensorDto, trx?: Transaction): Promise<SensorData | null> {
    if (env.USE_MYSQL) {
      const record = await SensorData.findByPk(id, trx ? { transaction: trx } : undefined);
      if (!record) return null;
      const defined = Object.fromEntries(
        Object.entries(data).filter(([, v]) => v !== undefined),
      ) as Parameters<typeof record.update>[0];
      return record.update(defined, trx ? { transaction: trx } : undefined);
    }

    const defined = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined),
    );
    const updated = await MongoSensorData.findOneAndUpdate(
      { id },
      { $set: defined },
      { new: true },
    ).lean();
    return updated as unknown as SensorData | null;
  }

  async delete(id: string, trx?: Transaction): Promise<boolean> {
    if (env.USE_MYSQL) {
      const count = await SensorData.destroy({
        where: { id } as WhereOptions,
        ...(trx ? { transaction: trx } : {}),
      });
      return count > 0;
    }

    const result = await MongoSensorData.deleteOne({ id });
    return result.deletedCount > 0;
  }

  private buildSort(order: FindOptions["order"]): Record<string, 1 | -1> {
    const sort: Record<string, 1 | -1> = {};
    if (Array.isArray(order)) {
      for (const item of order) {
        if (Array.isArray(item) && item.length >= 2) {
          const [field, dir] = item as [string, string];
          sort[field] = dir === "DESC" ? -1 : 1;
        }
      }
    }
    return sort;
  }
}
