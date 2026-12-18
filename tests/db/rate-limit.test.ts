import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RateLimit } from "@/core/kernel/rate-limit";
import { enforceRateLimit } from "@/server/rate-limiter";
import {
  closeTestDatabase,
  createOrganisation,
  superuser,
  testDatabase,
} from "./helpers";

afterAll(closeTestDatabase);

const SMALL: RateLimit = { name: "test_small", limit: 3, windowSeconds: 60 };

describe("rate limiter", () => {
  let orgId: string;
  const context = () => ({
    orgId,
    interface: "screen" as const,
    requestId: "rate-test",
  });
  // Early in a window, so the previous window barely counts.
  const now = new Date(Date.UTC(2026, 11, 18, 10, 0, 1));

  beforeAll(async () => {
    orgId = await createOrganisation();
  });

  it("allows up to the limit, then refuses with a retry time", async () => {
    for (let hit = 0; hit < 3; hit += 1) {
      await enforceRateLimit(testDatabase(), SMALL, "caller-a", context(), now);
    }
    // The 4 hits fade from the next window; by 30 seconds into it they count as 2, leaving room
    // for the retry: 89 seconds from 10:00:01.
    await expect(
      enforceRateLimit(testDatabase(), SMALL, "caller-a", context(), now),
    ).rejects.toMatchObject({
      code: "rate_limited",
      details: { retryAfterSeconds: 89 },
    });
  });

  it("counts each caller separately and stores no raw caller key", async () => {
    await enforceRateLimit(testDatabase(), SMALL, "caller-b", context(), now);
    const buckets = await superuser<{ bucket: string }>(
      `SELECT bucket FROM app.rate_limit_counter WHERE bucket LIKE 'test_small:%'`,
    );
    expect(buckets).toHaveLength(2);
    expect(buckets.some((row) => row.bucket.includes("caller"))).toBe(false);
  });

  it("counts the previous window while it still overlaps", async () => {
    const later = new Date(now.getTime() + 60_000);
    // 4 hits in the previous window, weighted at about 98%, leave no room.
    await expect(
      enforceRateLimit(testDatabase(), SMALL, "caller-a", context(), later),
    ).rejects.toMatchObject({
      code: "rate_limited",
    });
  });
});
