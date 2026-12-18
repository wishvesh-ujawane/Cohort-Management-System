import { defineConfig } from "drizzle-kit";

// Generates SQL migrations from the table definitions. Migrations are applied by
// scripts/db-migrate.ts everywhere, never by drizzle-kit (DATABASE §11.1).
export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema",
  out: "./db/migrations",
  schemaFilter: ["app"],
  strict: true,
  verbose: true,
});
