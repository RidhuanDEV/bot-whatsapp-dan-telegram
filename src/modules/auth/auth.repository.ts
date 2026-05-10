import { env } from "../../config/env.js";
import { User } from "../user/user.model.js";
import { Role } from "../roles/role.model.js";
import { MongoUser, MongoRole } from "../../database/models/mongo.index.js";
import type { Transaction } from "sequelize";

export class AuthRepository {
  /**
   * Find user by email — returns ONLY the columns needed for authentication
   * to reduce memory and network overhead. Password is intentionally included.
   */
  async findByEmail(email: string): Promise<User | null> {
    if (env.USE_MYSQL) {
      return User.findOne({
        where: { email },
        attributes: ["id", "email", "password", "roleId", "createdAt", "updatedAt"],
      });
    }

    const doc = await MongoUser.findOne({ email }).lean();
    return doc as unknown as User | null;
  }

  async findById(id: string): Promise<User | null> {
    if (env.USE_MYSQL) {
      return User.findByPk(id);
    }
    const doc = await MongoUser.findOne({ id }).lean();
    return doc as unknown as User | null;
  }

  async emailExists(email: string): Promise<boolean> {
    if (env.USE_MYSQL) {
      const count = await User.count({ where: { email } });
      return count > 0;
    }
    const count = await MongoUser.countDocuments({ email });
    return count > 0;
  }

  async findRoleByName(name: string): Promise<Role | null> {
    if (env.USE_MYSQL) {
      return Role.findOne({ where: { name } });
    }
    const doc = await MongoRole.findOne({ name }).lean();
    return doc as unknown as Role | null;
  }

  async createUser(
    data: {
      email: string;
      password: string;
      roleId: string;
    },
    trx?: Transaction,
  ): Promise<User> {
    if (env.USE_MYSQL) {
      return User.create(data, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoUser.create(data);
    return doc.toObject() as unknown as User;
  }
}
