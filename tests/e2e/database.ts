import { randomUUID } from "node:crypto";
import pg from "pg";

// The end-to-end database: in memory, started fresh for each run by the Playwright config.
export const E2E_DATABASE_PORT = 55440;
export const E2E_DATABASE_URL = `postgres://postgres@127.0.0.1:${E2E_DATABASE_PORT}/postgres?sslmode=disable`;

// Fixtures are written as the superuser over a short-lived connection, so the application's own
// connections are never kept waiting. Only fictional data.
export async function superuser<Row extends Record<string, unknown>>(
  text: string,
  values: unknown[] = [],
): Promise<Row[]> {
  const client = new pg.Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<Row>(text, values)).rows;
  } finally {
    await client.end();
  }
}

export interface SeededStaff {
  staffId: string;
  email: string;
  displayName: string;
}

export async function seedActiveStaff(): Promise<SeededStaff> {
  const [org] = await superuser<{ id: string }>(
    `INSERT INTO app.organisation (legal_name, display_name, regional_profile, status)
     VALUES ('Fictional Institute Pvt Ltd', 'Fictional Institute', 'IN', 'setting_up') RETURNING id`,
  );
  const email = `staff.${randomUUID()}@example.test`;
  const displayName = "Fictional Counsellor";
  const [staff] = await superuser<{ id: string }>(
    `INSERT INTO app.staff_user (org_id, email, display_name, status)
     VALUES ($1, $2, $3, 'active') RETURNING id`,
    [org?.id, email, displayName],
  );
  if (!staff) {
    throw new Error("fixture insert returned no row");
  }
  return { staffId: staff.id, email, displayName };
}
