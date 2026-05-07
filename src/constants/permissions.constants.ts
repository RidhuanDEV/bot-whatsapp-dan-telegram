export const PERMISSION_GROUPS = {
  USER: {
    MANAGE: "manage_users",
  },
  ROLE: {
    MANAGE: "manage_roles",
  },
  PERMISSION: {
    MANAGE: "manage_permissions",
  },
  SENSOR: {
    CREATE: "create_sensor",
    UPDATE: "update_sensor",
    DELETE: "delete_sensor",
    VIEW: "view_sensor",
  },
  WHATSAPP: {
    CREATE: "create_whatsapp",
    UPDATE: "update_whatsapp",
    DELETE: "delete_whatsapp",
    VIEW: "view_whatsapp",
  },
} as const;

type PermissionGroups = typeof PERMISSION_GROUPS;

export type PermissionName = {
  [K in keyof PermissionGroups]:
    PermissionGroups[K][keyof PermissionGroups[K]];
}[keyof PermissionGroups];

export const USER_PERMISSIONS = PERMISSION_GROUPS.USER;
export const ROLE_PERMISSIONS = PERMISSION_GROUPS.ROLE;
export const PERMISSION_PERMISSIONS = PERMISSION_GROUPS.PERMISSION;
export const SENSOR_PERMISSIONS = PERMISSION_GROUPS.SENSOR;
export const WHATSAPP_PERMISSIONS = PERMISSION_GROUPS.WHATSAPP;
