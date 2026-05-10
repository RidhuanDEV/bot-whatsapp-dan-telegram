import { env } from "../../config/env.js";
import { User } from "../../modules/user/user.model.js";
import { Role } from "../../modules/roles/role.model.js";
import { Permission } from "../../modules/permissions/permission.model.js";
import { MongoUser, MongoRole, MongoPermission, MongoRolePermission } from "../../database/models/mongo.index.js";
import { cacheService } from "../cache/cache.service.js";
import { HttpError } from "../errors/http-error.js";
import type { PermissionName } from "../../constants/permissions.constants.js";
import type { Request, Response, NextFunction } from "express";

async function resolvePermissionsMySQL(userId: string): Promise<string[]> {
  const user = await User.findByPk(userId, {
    include: [
      {
        model: Role,
        as: "role",
        attributes: ["id"],
        include: [
          { model: Permission, as: "permissions", attributes: ["name"] },
        ],
      },
    ],
  });
  return user?.role?.permissions?.map((p: Permission) => p.name) ?? [];
}

async function resolvePermissionsMongo(userId: string): Promise<string[]> {
  const user = await MongoUser.findOne({ id: userId }).lean();
  if (!user) return [];

  const role = await MongoRole.findOne({ id: user.roleId }).lean();
  if (!role) return [];

  const rpDocs = await MongoRolePermission.find({ roleId: role.id }).lean();
  const permIds = rpDocs.map((rp) => rp.permissionId);
  if (permIds.length === 0) return [];

  const permissions = await MongoPermission.find({ id: { $in: permIds } }).lean();
  return permissions.map((p) => p.name);
}

async function resolvePermissions(userId: string): Promise<string[]> {
  const cacheKey = `permissions:${userId}`;
  const cached = await cacheService.get<string[]>(cacheKey);
  if (cached) return cached;

  const permissions = env.USE_MYSQL
    ? await resolvePermissionsMySQL(userId)
    : await resolvePermissionsMongo(userId);

  await cacheService.set(cacheKey, permissions, 300);
  return permissions;
}

export function requirePermission(permissionName: PermissionName) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const user = req.user;

    if (!user) {
      next(HttpError.unauthorized("Authentication required"));
      return;
    }

    try {
      const permissions = await resolvePermissions(user.id);

      if (!permissions.includes(permissionName)) {
        next(HttpError.forbidden(`Missing permission: ${permissionName}`));
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
