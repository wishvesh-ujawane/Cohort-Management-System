import { pingDatabase } from "@/server/db/access";
import { getDatabase, type Database } from "@/server/db/client";
import { appVersion } from "@/server/release";

// For the uptime monitor (API §10): the version and whether the database answers. No details.
export async function healthResponse(
  database: Database = getDatabase(),
): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (await pingDatabase(database)) {
    return Response.json(
      { ok: true, version: appVersion() },
      { status: 200, headers },
    );
  }
  return Response.json(
    {
      ok: false,
      error: { code: "unavailable", wordingKey: "error.unavailable" },
    },
    { status: 503, headers },
  );
}
