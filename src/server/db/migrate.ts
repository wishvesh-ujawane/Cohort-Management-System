import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

// The one migration runner, used for local, test and hosted databases (DATABASE §11.1).
// It imports only packages, so scripts can run it directly with Node.
export async function runMigrations(
  connectionString: string,
  migrationsFolder: string,
) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await migrate(drizzle(client), {
      migrationsFolder,
      migrationsSchema: "drizzle",
    });
  } finally {
    await client.end();
  }
}
