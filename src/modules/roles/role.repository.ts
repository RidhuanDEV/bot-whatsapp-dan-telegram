import { env } from "../../config/env.js";
import { Role } from "./role.model.js";
import { Permission } from "../permissions/permission.model.js";
import { MongoRole, MongoPermission, MongoRolePermission } from "../../database/models/mongo.index.js";
import type { InferAttributes, Transaction } from "sequelize";
import type { CreateRoleDto, UpdateRoleDto } from "./role.schema.js";

export class RoleRepository {
  async findAll(): Promise<Role[]> {
    if (env.USE_MYSQL) {
      return Role.findAll({
        include: [{ model: Permission, as: "permissions" }],
      });
    }

    const roles = await MongoRole.find().lean();
    const permissions = await MongoPermission.find().lean();
    const rolePermissions = await MongoRolePermission.find().lean();

    const permissionMap = new Map(permissions.map((p) => [p.id, p]));
    const rpMap = new Map<string, string[]>();
    for (const rp of rolePermissions) {
      const list = rpMap.get(rp.roleId) ?? [];
      list.push(rp.permissionId);
      rpMap.set(rp.roleId, list);
    }

    return roles.map((r) => ({
      ...r,
      permissions: (rpMap.get(r.id) ?? []).map((pid) => permissionMap.get(pid)).filter(Boolean),
    })) as unknown as Role[];
  }

  async findById(id: string, trx?: Transaction): Promise<Role | null> {
    if (env.USE_MYSQL) {
      return Role.findByPk(id, {
        ...(trx ? { transaction: trx } : {}),
        include: [{ model: Permission, as: "permissions" }],
      });
    }

    const role = await MongoRole.findOne({ id }).lean();
    if (!role) return null;

    const rpDocs = await MongoRolePermission.find({ roleId: id }).lean();
    const permIds = rpDocs.map((rp) => rp.permissionId);
    const permissions = await MongoPermission.find({ id: { $in: permIds } }).lean();

    return { ...role, permissions } as unknown as Role;
  }

  async findByName(name: string): Promise<Role | null> {
    if (env.USE_MYSQL) {
      return Role.findOne({ where: { name } });
    }
    const doc = await MongoRole.findOne({ name }).lean();
    return doc as unknown as Role | null;
  }

  async create(data: CreateRoleDto, trx?: Transaction): Promise<Role> {
    if (env.USE_MYSQL) {
      return Role.create(data, trx ? { transaction: trx } : undefined);
    }
    const doc = await MongoRole.create(data);
    return doc.toObject() as unknown as Role;
  }

  async update(
    id: string,
    data: UpdateRoleDto,
    trx?: Transaction,
  ): Promise<Role | null> {
    if (env.USE_MYSQL) {
      const record = await Role.findByPk(
        id,
        trx ? { transaction: trx } : undefined,
      );
      if (!record) return null;
      const fields: Partial<InferAttributes<Role>> = {};
      if (data.name !== undefined) fields.name = data.name;
      return record.update(fields, trx ? { transaction: trx } : undefined);
    }

    const updateData: Record<string, unknown> = {};
    if (data.name !== undefined) updateData.name = data.name;
    const updated = await MongoRole.findOneAndUpdate(
      { id },
      { $set: updateData },
      { new: true },
    ).lean();
    return updated as unknown as Role | null;
  }

  async delete(id: string, trx?: Transaction): Promise<boolean> {
    if (env.USE_MYSQL) {
      const count = await Role.destroy({
        where: { id },
        ...(trx ? { transaction: trx } : {}),
      });
      return count > 0;
    }

    await MongoRolePermission.deleteMany({ roleId: id });
    const result = await MongoRole.deleteOne({ id });
    return result.deletedCount > 0;
  }

  async setPermissions(
    roleId: string,
    permissionIds: string[],
    trx?: Transaction,
  ): Promise<void> {
    if (env.USE_MYSQL) {
      const role = await Role.findByPk(
        roleId,
        trx ? { transaction: trx } : undefined,
      );
      if (!role) return;
      // @ts-expect-error — setPermissions is added by Sequelize BelongsToMany
      await role.setPermissions(
        permissionIds,
        trx ? { transaction: trx } : undefined,
      );
      return;
    }

    await MongoRolePermission.deleteMany({ roleId });
    if (permissionIds.length > 0) {
      await MongoRolePermission.insertMany(
        permissionIds.map((permissionId) => ({ roleId, permissionId })),
      );
    }
  }
}
