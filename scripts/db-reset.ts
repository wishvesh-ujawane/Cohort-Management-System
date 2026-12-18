import pg from "pg";
import { runMigrations } from "../src/server/db/migrate.ts";

// Drops every application object in the local database and migrates it again. Refuses anything
// but a development or test database on this machine (AGENTS §12).
//   node --env-file-if-exists=.env.local scripts/db-reset.ts
const url = process.env.DATABASE_MIGRATION_URL;
const appEnv = process.env.APP_ENV;
if (!url) {
  console.error("DATABASE_MIGRATION_URL is not set.");
  process.exit(1);
}
const host = new URL(url).hostname;
if (
  (appEnv !== "development" && appEnv !== "test") ||
  !["127.0.0.1", "localhost"].includes(host)
) {
  console.error(
    "Reset runs only against a local database with APP_ENV development or test.",
  );
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query(
    "DROP SCHEMA IF EXISTS app CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE;",
  );
} finally {
  await client.end();
}

await runMigrations(url, "db/migrations");
console.log("Local database reset and migrated.");
