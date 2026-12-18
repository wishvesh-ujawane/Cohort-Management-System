import { sql } from "drizzle-orm";
import { z } from "zod";
import type { WindowCounts } from "@/core/kernel/rate-limit";
import type { Transaction } from "@/server/db/access";

const countsRow = z.object({
  current_hits: z.number(),
  previous_hits: z.number(),
});

// One atomic statement counts this request and reads the previous window, so simultaneous
// requests never lose a count (ARCHITECTURE §10.1).
export async function countHit(
  tx: Transaction,
  bucket: string,
  windowStart: Date,
  previousWindowStart: Date,
): Promise<WindowCounts> {
  const result = await tx.execute(sql`
    WITH hit AS (
      INSERT INTO app.rate_limit_counter AS c (bucket, window_start, hits)
      VALUES (${bucket}, ${windowStart.toISOString()}::timestamptz, 1)
      ON CONFLICT (bucket, window_start) DO UPDATE SET hits = c.hits + 1
      RETURNING hits
    )
    SELECT
      (SELECT hits FROM hit)::integer AS current_hits,
      coalesce((
        SELECT hits FROM app.rate_limit_counter
        WHERE bucket = ${bucket} AND window_start = ${previousWindowStart.toISOString()}::timestamptz
      ), 0)::integer AS previous_hits
  `);
  const row = countsRow.parse(result.rows[0]);
  return { currentHits: row.current_hits, previousHits: row.previous_hits };
}
