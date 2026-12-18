import { runMigrations } from "../src/server/db/migrate.ts";

// Applies pending migrations. Hosted databases are migrated only by CI (ARCHITECTURE AD-5).
//   node --env-file-if-exists=.env.local scripts/db-migrate.ts
const url = process.env.DATABASE_MIGRATION_URL;
if (!url) {
  console.error("DATABASE_MIGRATION_URL is not set.");
  process.exit(1);
}

await runMigrations(url, "db/migrations");
console.log("Migrations applied.");
