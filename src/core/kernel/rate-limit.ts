// The rate limiter's counting rule (ARCHITECTURE §10.1): a sliding window built from the count
// of the current fixed window and the previous one, weighted by how much of the previous window
// still overlaps. This avoids letting a double burst through at a window edge.

export interface RateLimit {
  name: string;
  limit: number;
  windowSeconds: number;
}

// Starting limits (ARCHITECTURE §10.1). They become settings with history in Phase 0F, which
// may tighten them, or loosen them up to a ceiling set in code. Each entry point adds its own.
export const RATE_LIMITS = {
  internalAction: { name: "internal_action", limit: 120, windowSeconds: 60 },
  // Keyed by network address, counted before any organisation is known (API §13).
  signIn: { name: "sign_in", limit: 10, windowSeconds: 15 * 60 },
} as const satisfies Record<string, RateLimit>;

export function windowStartFor(now: Date, windowSeconds: number): Date {
  const windowMs = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

export interface WindowCounts {
  currentHits: number;
  previousHits: number;
}

export type RateDecision =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

export function decide(
  rateLimit: RateLimit,
  counts: WindowCounts,
  now: Date,
): RateDecision {
  const windowMs = rateLimit.windowSeconds * 1000;
  const windowStart = windowStartFor(now, rateLimit.windowSeconds).getTime();
  const remainingMs = windowStart + windowMs - now.getTime();
  // previous × remaining / window + current ≤ limit, in whole milliseconds so the decision at
  // the advised retry time is exact.
  if (
    counts.previousHits * remainingMs + counts.currentHits * windowMs <=
    rateLimit.limit * windowMs
  ) {
    return { allowed: true };
  }
  return {
    allowed: false,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil(
        (windowStart + allowedFromMs(rateLimit, counts) - now.getTime()) / 1000,
      ),
    ),
  };
}

// How far into the current window the next request would first be allowed. Refused requests
// count, and so does the retry itself: it fits in this window once enough of the previous one
// has faded, or else in the next window once enough of this one has.
function allowedFromMs(rateLimit: RateLimit, counts: WindowCounts): number {
  const windowMs = rateLimit.windowSeconds * 1000;
  const roomNow = rateLimit.limit - counts.currentHits - 1;
  if (roomNow >= 0 && counts.previousHits > 0) {
    return windowMs - Math.floor((roomNow * windowMs) / counts.previousHits);
  }
  const roomNext = rateLimit.limit - 1;
  return (
    windowMs +
    Math.max(
      0,
      windowMs -
        Math.floor((roomNext * windowMs) / Math.max(1, counts.currentHits)),
    )
  );
}
