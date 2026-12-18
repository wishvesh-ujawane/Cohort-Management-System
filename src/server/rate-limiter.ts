import { AppError } from "@/core/kernel/errors";
import {
  decide,
  windowStartFor,
  type RateLimit,
} from "@/core/kernel/rate-limit";
import { asSystem, type SystemContext } from "@/server/db/access";
import type { Database } from "@/server/db/client";
import { countHit } from "@/server/db/rate-limit-store";
import { lookupHash } from "@/server/lookup-hash";

// Counts the request before any work starts, whether or not it later succeeds. If the count
// itself fails, the request fails as unavailable: the limiter never fails open (ARCHITECTURE §10.1).
export async function enforceRateLimit(
  database: Database,
  rateLimit: RateLimit,
  callerKey: string,
  context: SystemContext,
  now: Date = new Date(),
): Promise<void> {
  const windowStart = windowStartFor(now, rateLimit.windowSeconds);
  const previousWindowStart = new Date(
    windowStart.getTime() - rateLimit.windowSeconds * 1000,
  );
  const bucket = `${rateLimit.name}:${lookupHash(callerKey)}`;

  let counts;
  try {
    counts = await asSystem(database, "rate_limit", context, (tx) =>
      countHit(tx, bucket, windowStart, previousWindowStart),
    );
  } catch {
    throw new AppError("unavailable");
  }

  const decision = decide(rateLimit, counts, now);
  if (!decision.allowed) {
    throw new AppError("rate_limited", {
      retryAfterSeconds: decision.retryAfterSeconds,
    });
  }
}
