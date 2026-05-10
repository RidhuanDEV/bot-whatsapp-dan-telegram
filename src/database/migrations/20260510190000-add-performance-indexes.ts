import type { QueryInterface } from "sequelize";

/**
 * Performance optimization migration.
 *
 * Adds missing indexes that were identified during performance review:
 * 1. sensor_data — composite index on (tower_name, recorded_at) for bot queries
 * 2. users — index on email (explicit, even though unique constraint usually creates one)
 * 3. users — index on role_id for RBAC joins
 * 4. role_permissions — index on role_id for permission resolution
 * 5. role_permissions — index on permission_id for reverse lookups
 */
export async function up(queryInterface: QueryInterface): Promise<void> {
  // 1. sensor_data composite index — critical for WhatsApp/Telegram bot queries
  // that always filter by tower_name and order by recorded_at DESC.
  await queryInterface.addIndex("sensor_data", ["tower_name", "recorded_at"], {
    name: "idx_sensor_data_tower_recorded",
  });

  // 2. users.email — speeds up login and registration lookups
  await queryInterface.addIndex("users", ["email"], {
    name: "idx_users_email",
  });

  // 3. users.role_id — speeds up RBAC permission resolution joins
  await queryInterface.addIndex("users", ["role_id"], {
    name: "idx_users_role_id",
  });

  // 4. role_permissions.role_id — speeds up permission resolution
  await queryInterface.addIndex("role_permissions", ["role_id"], {
    name: "idx_role_permissions_role_id",
  });

  // 5. role_permissions.permission_id — speeds up reverse permission lookups
  await queryInterface.addIndex("role_permissions", ["permission_id"], {
    name: "idx_role_permissions_permission_id",
  });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.removeIndex("sensor_data", "idx_sensor_data_tower_recorded");
  await queryInterface.removeIndex("users", "idx_users_email");
  await queryInterface.removeIndex("users", "idx_users_role_id");
  await queryInterface.removeIndex("role_permissions", "idx_role_permissions_role_id");
  await queryInterface.removeIndex("role_permissions", "idx_role_permissions_permission_id");
}
