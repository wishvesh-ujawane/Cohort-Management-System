import { parseArgs } from "node:util";
import { runMigrations } from "../src/server/db/migrate.ts";
import { startLocalDatabase } from "./local-db.ts";

// Starts the local database. Data persists in .local/pgdata unless --memory is given.
//   node --env-file-if-exists=.env.local scripts/db-server.ts [--port 55432] [--memory] [--migrate]
const { values } = parseArgs({
  options: {
    port: { type: "string" },
    memory: { type: "boolean", default: false },
    migrate: { type: "boolean", default: false },
  },
});

const port = Number(
  values.port ?? portFromUrl(process.env.DATABASE_URL) ?? 55432,
);
const database = await startLocalDatabase({
  port,
  ...(values.memory ? {} : { dataDir: ".local/pgdata" }),
});

if (values.migrate) {
  await runMigrations(database.url, "db/migrations");
}

console.log(
  `Local database ready on 127.0.0.1:${port}${values.memory ? " (in memory)" : ""}`,
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void database.stop().then(() => process.exit(0));
  });
}

function portFromUrl(url: string | undefined): string | undefined {
  if (!url) {
    return undefined;
  }
  return new URL(url).port || undefined;
}
