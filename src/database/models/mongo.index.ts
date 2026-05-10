import mongoose, { Schema, type Document } from "mongoose";
import { v4 as uuidv4 } from "uuid";

// ── User ────────────────────────────────────────────────────────────────────
export interface IUser extends Document {
  id: string;
  email: string;
  password: string;
  roleId: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    id: { type: String, default: () => uuidv4(), unique: true, index: true },
    email: { type: String, required: true, unique: true, index: true },
    password: { type: String, required: true },
    roleId: { type: String, required: true, index: true },
  },
  { timestamps: true, collection: "users" }
);

// ── Role ────────────────────────────────────────────────────────────────────
export interface IRole extends Document {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const RoleSchema = new Schema<IRole>(
  {
    id: { type: String, default: () => uuidv4(), unique: true, index: true },
    name: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: "roles" }
);

// ── Permission ──────────────────────────────────────────────────────────────
export interface IPermission extends Document {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const PermissionSchema = new Schema<IPermission>(
  {
    id: { type: String, default: () => uuidv4(), unique: true, index: true },
    name: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: "permissions" }
);

// ── RolePermission (junction) ────────────────────────────────────────────────
export interface IRolePermission extends Document {
  roleId: string;
  permissionId: string;
}

const RolePermissionSchema = new Schema<IRolePermission>(
  {
    roleId: { type: String, required: true, index: true },
    permissionId: { type: String, required: true, index: true },
  },
  { timestamps: false, collection: "role_permissions" }
);

RolePermissionSchema.index({ roleId: 1, permissionId: 1 }, { unique: true });

// ── SensorData ───────────────────────────────────────────────────────────────
export interface ISensorData extends Document {
  id: string;
  tower_name: string;
  ph_level: number;
  turbidity: number;
  temperature: number;
  recorded_at: Date;
}

const SensorDataSchema = new Schema<ISensorData>(
  {
    id: { type: String, default: () => uuidv4(), unique: true, index: true },
    tower_name: { type: String, required: true, index: true },
    ph_level: { type: Number, required: true },
    turbidity: { type: Number, required: true },
    temperature: { type: Number, required: true },
    recorded_at: { type: Date, required: true, index: true },
  },
  { timestamps: false, collection: "sensor_data" }
);

SensorDataSchema.index({ tower_name: 1, recorded_at: -1 });

// ── AuditLog ─────────────────────────────────────────────────────────────────
export interface IAuditLog extends Document {
  id: string;
  action: string;
  module: string;
  entityId: string;
  userId: string;
  before: string | null;
  after: string | null;
  requestId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    id: { type: String, default: () => uuidv4(), unique: true, index: true },
    action: { type: String, required: true },
    module: { type: String, required: true },
    entityId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    before: { type: String, default: null },
    after: { type: String, default: null },
    requestId: { type: String, default: null },
  },
  { timestamps: true, collection: "audit_logs" }
);

AuditLogSchema.index({ module: 1, entityId: 1 });
AuditLogSchema.index({ userId: 1 });
AuditLogSchema.index({ createdAt: -1 });

// ── Model registry ─────────────────────────────────────────────────────────
export const MongoUser = mongoose.model<IUser>("User", UserSchema);
export const MongoRole = mongoose.model<IRole>("Role", RoleSchema);
export const MongoPermission = mongoose.model<IPermission>("Permission", PermissionSchema);
export const MongoRolePermission = mongoose.model<IRolePermission>("RolePermission", RolePermissionSchema);
export const MongoSensorData = mongoose.model<ISensorData>("SensorData", SensorDataSchema);
export const MongoAuditLog = mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);

export function loadMongoModels(): void {
  // Models are already registered when imported; this function exists
  // so the database manager has an explicit hook to call.
  logger.info("MongoDB models registered");
}

import { logger } from "../../core/logger/logger.js";
