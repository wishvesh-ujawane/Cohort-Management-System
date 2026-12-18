import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

export interface LocalDatabase {
  url: string;
  stop(): Promise<void>;
}

// Local Postgres without containers: PGlite behind its socket server (ARCHITECTURE §14.4).
// Every connection is the superuser; row security still applies because each transaction
// switches to app_user or app_system (DATABASE §2.2).
export async function startLocalDatabase(options: {
  port: number;
  dataDir?: string;
}): Promise<LocalDatabase> {
  if (options.dataDir) {
    mkdirSync(options.dataDir, { recursive: true });
  }
  const db = await PGlite.create(
    options.dataDir ? { dataDir: options.dataDir } : {},
  );
  const server = new PGLiteSocketServer({
    db,
    port: options.port,
    host: "127.0.0.1",
    maxConnections: 20,
  });
  await server.start();
  return {
    url: `postgres://postgres@127.0.0.1:${options.port}/postgres?sslmode=disable`,
    async stop() {
      await server.stop();
      await db.close();
    },
  };
}
