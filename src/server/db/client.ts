import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { getEnv } from "@/server/env";
import { logEvent } from "@/server/log";

export interface Database {
  pool: pg.Pool;
  db: NodePgDatabase;
}

// Hosted deployments connect through the transaction-mode pooler; node-postgres sends unnamed
// statements, which that mode requires (ARCHITECTURE §8.1). Locally the same driver talks to
// the PGlite socket server.
export function createDatabase(connectionString: string): Database {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 5000,
  });
  pool.on("error", (error) => {
    logEvent("error", "database_pool_error", { errorName: error.name });
  });
  return { pool, db: drizzle(pool) };
}

let shared: Database | undefined;

export function getDatabase(): Database {
  shared ??= createDatabase(getEnv().DATABASE_URL);
  return shared;
}
