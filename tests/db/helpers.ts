import type { Aal, StaffActor } from "@/core/kernel/actor";
import { createDatabase, type Database } from "@/server/db/client";
import { loadStaffActor } from "@/server/db/staff-actor";
import { TEST_DATABASE_URL } from "./test-database";

// Fixtures are written as the superuser, which row security does not apply to. Tests then act
// through the application's own entry points.

let database: Database | undefined;

export function testDatabase(): Database {
  database ??= createDatabase(TEST_DATABASE_URL);
  return database;
}

export async function closeTestDatabase(): Promise<void> {
  await database?.pool.end();
  database = undefined;
}

export async function superuser<Row extends Record<string, unknown>>(
  text: string,
  values: unknown[] = [],
): Promise<Row[]> {
  const result = await testDatabase().pool.query<Row>(text, values);
  return result.rows;
}

async function insertReturningId(
  text: string,
  values: unknown[],
): Promise<string> {
  const [row] = await superuser<{ id: string }>(text, values);
  if (!row) {
    throw new Error("fixture insert returned no row");
  }
  return row.id;
}

export function createOrganisation(): Promise<string> {
  return insertReturningId(
    `INSERT INTO app.organisation (legal_name, display_name, regional_profile, status)
     VALUES ('Fictional Institute Pvt Ltd', 'Fictional Institute', 'IN', 'setting_up') RETURNING id`,
    [],
  );
}

export function createTeam(orgId: string, name: string): Promise<string> {
  return insertReturningId(
    `INSERT INTO app.team (org_id, name) VALUES ($1, $2) RETURNING id`,
    [orgId, name],
  );
}

let staffCounter = 0;

export function createStaff(
  orgId: string,
  options: { status?: string; teamId?: string; accessExpiresAt?: Date } = {},
): Promise<string> {
  staffCounter += 1;
  return insertReturningId(
    `INSERT INTO app.staff_user (org_id, email, display_name, status, team_id, access_expires_at)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [
      orgId,
      `staff${staffCounter}.${Date.now()}@example.test`,
      `Staff ${staffCounter}`,
      options.status ?? "active",
      options.teamId ?? null,
      options.accessExpiresAt ?? null,
    ],
  );
}

export async function createRole(
  orgId: string,
  key: string,
  grants: Array<[permission: string, scope: string | null]>,
  options: { archived?: boolean } = {},
): Promise<string> {
  const roleId = await insertReturningId(
    `INSERT INTO app.role (org_id, key, name, is_preset, archived_at)
     VALUES ($1, $2, $2, false, $3) RETURNING id`,
    [orgId, key, options.archived ? new Date() : null],
  );
  for (const [permission, scope] of grants) {
    await superuser(
      `INSERT INTO app.role_permission (role_id, permission_key, scope) VALUES ($1, $2, $3)`,
      [roleId, permission, scope],
    );
  }
  return roleId;
}

export async function grantRole(
  orgId: string,
  staffId: string,
  roleId: string,
): Promise<void> {
  await superuser(
    `INSERT INTO app.staff_role (org_id, staff_user_id, role_id) VALUES ($1, $2, $3)`,
    [orgId, staffId, roleId],
  );
}

export async function actorFor(
  orgId: string,
  staffId: string,
  aal: Aal = "aal1",
): Promise<StaffActor> {
  const actor = await loadStaffActor(testDatabase(), {
    orgId,
    staffId,
    aal,
    requestId: `test-${staffId}`,
  });
  if (!actor) {
    throw new Error("fixture staff member is not active");
  }
  return actor;
}

export async function count(
  table: string,
  where: string,
  values: unknown[],
): Promise<number> {
  const [row] = await superuser<{ n: number }>(
    `SELECT count(*)::integer AS n FROM app.${table} WHERE ${where}`,
    values,
  );
  return row?.n ?? 0;
}
