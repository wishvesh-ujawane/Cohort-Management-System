import { customType, pgSchema } from "drizzle-orm/pg-core";

// Every application table lives in the "app" schema, which Supabase's data API does not expose
// (DATABASE §2.1, ARCHITECTURE AD-2).
export const app = pgSchema("app");

// Keyed hashes and encrypted values (DATABASE §3.2). Drizzle has no built-in bytea column.
export const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});
