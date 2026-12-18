import {
  startLocalDatabase,
  type LocalDatabase,
} from "../../scripts/local-db.ts";
import { runMigrations } from "../../src/server/db/migrate.ts";
import { TEST_DATABASE_PORT } from "./test-database.ts";

let database: LocalDatabase | undefined;

// A fresh in-memory database for every run, migrated with the same runner as every other
// environment. Migrations applying cleanly to an empty database is itself a test (DATABASE §11.1).
export async function setup(): Promise<void> {
  database = await startLocalDatabase({ port: TEST_DATABASE_PORT });
  await runMigrations(database.url, "db/migrations");
}

export async function teardown(): Promise<void> {
  await database?.stop();
}
