import { env } from "../../config/env.js";
import { User, type UserCreateInput } from "../../modules/user/user.model.js";
import { Role } from "../../modules/roles/role.model.js";
import { MongoUser, MongoRole } from "../../database/models/mongo.index.js";
import type { FindOptions, WhereOptions, Transaction } from "sequelize";
import type { CreateUserDto } from "../../modules/user/dto/create-user.dto.js";
import type { UpdateUserDto } from "../../modules/user/dto/update-user.dto.js";

export class UserRepository {
  async findAll(
    options: FindOptions = {},
  ): Promise<{ rows: User[]; count: number }> {
    if (env.USE_MYSQL) {
      return User.findAndCountAll(options);
    }

    // MongoDB fallback
    const filter = (options.where as Record<string, unknown>) ?? {};
    const page = options.offset != null ? Math.floor(options.offset / (options.limit ?? 10)) + 1 : 1;
    const limit = options.limit ?? 10;
    const skip = (page - 1) * limit;

    const [docs, count] = await Promise.all([
      MongoUser.find(filter)
        .skip(skip)
        .limit(limit)
        .sort(options.order ? this.buildSort(options.order) : { createdAt: -1 })
        .lean(),
      MongoUser.countDocuments(filter),
    ]);

    return { rows: docs as unknown as User[], count };
  }

  async findById(id: string, trx?: Transaction): Promise<User | null> {
    if (env.USE_MYSQL) {
      return User.findByPk(id, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoUser.findOne({ id }).lean();
    return doc as unknown as User | null;
  }

  async create(data: CreateUserDto, trx?: Transaction): Promise<User> {
    if (env.USE_MYSQL) {
      return User.create(data, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoUser.create(data);
    return doc.toObject() as unknown as User;
  }

  async update(
    id: string,
    data: UpdateUserDto,
    trx?: Transaction,
  ): Promise<User | null> {
    if (env.USE_MYSQL) {
      const record = await User.findByPk(
        id,
        trx ? { transaction: trx } : undefined,
      );
      if (!record) return null;
      return record.update(data as any, trx ? { transaction: trx } : undefined);
    }

    const updated = await MongoUser.findOneAndUpdate(
      { id },
      { $set: data },
      { new: true },
    ).lean();
    return updated as unknown as User | null;
  }

  async delete(id: string, trx?: Transaction): Promise<boolean> {
    if (env.USE_MYSQL) {
      const count = await User.destroy({
        where: { id } as WhereOptions,
        ...(trx ? { transaction: trx } : {}),
      });
      return count > 0;
    }

    const result = await MongoUser.deleteOne({ id });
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
