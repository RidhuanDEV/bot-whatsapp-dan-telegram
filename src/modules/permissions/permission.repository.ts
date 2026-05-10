import { env } from "../../config/env.js";
import { Permission } from "./permission.model.js";
import { MongoPermission } from "../../database/models/mongo.index.js";
import type { InferAttributes, Transaction } from "sequelize";
import type {
  CreatePermissionDto,
  UpdatePermissionDto,
} from "./permission.schema.js";

export class PermissionRepository {
  async findAll(): Promise<Permission[]> {
    if (env.USE_MYSQL) {
      return Permission.findAll();
    }
    const docs = await MongoPermission.find().lean();
    return docs as unknown as Permission[];
  }

  async findById(id: string, trx?: Transaction): Promise<Permission | null> {
    if (env.USE_MYSQL) {
      return Permission.findByPk(id, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoPermission.findOne({ id }).lean();
    return doc as unknown as Permission | null;
  }

  async findByName(name: string): Promise<Permission | null> {
    if (env.USE_MYSQL) {
      return Permission.findOne({ where: { name } });
    }
    const doc = await MongoPermission.findOne({ name }).lean();
    return doc as unknown as Permission | null;
  }

  async create(
    data: CreatePermissionDto,
    trx?: Transaction,
  ): Promise<Permission> {
    if (env.USE_MYSQL) {
      return Permission.create(data, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoPermission.create(data);
    return doc.toObject() as unknown as Permission;
  }

  async update(
    id: string,
    data: UpdatePermissionDto,
    trx?: Transaction,
  ): Promise<Permission | null> {
    if (env.USE_MYSQL) {
      const record = await Permission.findByPk(
        id,
        trx ? { transaction: trx } : undefined,
      );
      if (!record) return null;
      const fields: Partial<InferAttributes<Permission>> = {};
      if (data.name !== undefined) fields.name = data.name;
      return record.update(fields, trx ? { transaction: trx } : undefined);
    }

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) updateData.name = data.name;
    const updated = await MongoPermission.findOneAndUpdate(
      { id },
      { $set: updateData },
      { new: true },
    ).lean();
    return updated as unknown as Permission | null;
  }

  async delete(id: string, trx?: Transaction): Promise<boolean> {
    if (env.USE_MYSQL) {
      const count = await Permission.destroy({
        where: { id },
        ...(trx ? { transaction: trx } : {}),
      });
      return count > 0;
    }

    const result = await MongoPermission.deleteOne({ id });
    return result.deletedCount > 0;
  }
}
