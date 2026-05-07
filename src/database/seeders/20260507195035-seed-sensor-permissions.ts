import type { QueryInterface, QueryOptions } from 'sequelize';
import * as crypto from 'node:crypto';
interface BulkInsertOptions extends QueryOptions {
  ignoreDuplicates?: boolean;
}

const PERMISSIONS: string[] = ['view_sensor', 'create_sensor', 'update_sensor', 'delete_sensor'];

export async function up(queryInterface: QueryInterface): Promise<void> {
  const now = new Date();

  // 1. Insert permissions (skip duplicates)
  const permissionRows = PERMISSIONS.map((pname) => ({
    id: crypto.randomUUID(),
    name: pname,
    created_at: now,
    updated_at: now,
  }));

  const insertOpts: BulkInsertOptions = { ignoreDuplicates: true };
  await queryInterface.bulkInsert('permissions', permissionRows, insertOpts);

  // 2. Find admin role
  const [adminRoles] = await queryInterface.sequelize.query(
    `SELECT id FROM roles WHERE name = 'admin' LIMIT 1`,
  );
  const adminRole = (adminRoles as Array<{ id: string }>)[0];
  if (!adminRole) {
    console.warn('Seeder: admin role not found — skipping role_permissions insert');
    return;
  }

  // 3. Re-fetch inserted permission ids (handles pre-existing rows)
  const placeholders = PERMISSIONS.map(() => '?').join(', ');
  const [rows] = await queryInterface.sequelize.query(
    `SELECT id FROM permissions WHERE name IN (${placeholders})`,
    { replacements: PERMISSIONS },
  );

  const rolePermRows = (rows as Array<{ id: string }>).map((p) => ({
    role_id: adminRole.id,
    permission_id: p.id,
  }));

  await queryInterface.bulkInsert('role_permissions', rolePermRows, insertOpts);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  const placeholders = PERMISSIONS.map(() => '?').join(', ');
  await queryInterface.sequelize.query(
    `DELETE FROM permissions WHERE name IN (${placeholders})`,
    { replacements: PERMISSIONS },
  );
}
