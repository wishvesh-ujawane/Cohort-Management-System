import { describe, expect, it } from "vitest";
import {
  decide,
  RATE_LIMITS,
  windowStartFor,
  type RateLimit,
  type WindowCounts,
} from "@/core/kernel/rate-limit";

const LIMIT: RateLimit = { name: "test", limit: 3, windowSeconds: 60 };
const WINDOW_START = new Date(Date.UTC(2026, 11, 18, 10, 0, 0));

function at(secondsIntoWindow: number): Date {
  return new Date(WINDOW_START.getTime() + secondsIntoWindow * 1000);
}

describe("rate limit window", () => {
  it("starts each window on a whole multiple of its length", () => {
    const signIn = RATE_LIMITS.signIn.windowSeconds;
    expect(
      windowStartFor(new Date("2026-12-18T10:07:30.500Z"), signIn),
    ).toEqual(new Date("2026-12-18T10:00:00.000Z"));
    expect(
      windowStartFor(new Date("2026-12-18T10:15:00.000Z"), signIn),
    ).toEqual(new Date("2026-12-18T10:15:00.000Z"));
  });
});

describe("rate limit decision", () => {
  it("allows a caller exactly at the limit and refuses the next request", () => {
    expect(decide(LIMIT, { currentHits: 3, previousHits: 0 }, at(0))).toEqual({
      allowed: true,
    });
    expect(
      decide(LIMIT, { currentHits: 4, previousHits: 0 }, at(0)),
    ).toMatchObject({ allowed: false });
  });

  it("weights the previous window by how much of it still overlaps", () => {
    // Half-way through: 4 earlier hits count as 2.
    expect(decide(LIMIT, { currentHits: 1, previousHits: 4 }, at(30))).toEqual({
      allowed: true,
    });
    expect(
      decide(LIMIT, { currentHits: 2, previousHits: 4 }, at(30)),
    ).toMatchObject({ allowed: false });
  });
});

// Retry-After is a promise (API §5.4): a caller who waits that long is let in, and one who comes
// back a second sooner is not. Refused requests count (ARCHITECTURE §10.1), and the retry is the
// caller's only request after the refusal.
describe("the advised retry time", () => {
  function countsAt(
    time: Date,
    refusedAt: Date,
    refused: WindowCounts,
  ): WindowCounts {
    const windowMs = LIMIT.windowSeconds * 1000;
    const refusedWindow = windowStartFor(refusedAt, LIMIT.windowSeconds);
    const window = windowStartFor(time, LIMIT.windowSeconds);
    const windowsLater =
      (window.getTime() - refusedWindow.getTime()) / windowMs;
    if (windowsLater === 0) {
      return { ...refused, currentHits: refused.currentHits + 1 };
    }
    if (windowsLater === 1) {
      return { currentHits: 1, previousHits: refused.currentHits };
    }
    return { currentHits: 1, previousHits: 0 };
  }

  const CASES: ReadonlyArray<[string, number, WindowCounts]> = [
    ["a burst early in the window", 0, { currentHits: 4, previousHits: 0 }],
    ["a burst late in the window", 59.5, { currentHits: 9, previousHits: 0 }],
    [
      "a burst carried over from the last window",
      15,
      { currentHits: 1, previousHits: 6 },
    ],
    [
      "a long run of refused requests",
      42.25,
      { currentHits: 50, previousHits: 50 },
    ],
  ];

  for (const [name, seconds, refused] of CASES) {
    it(`is exact after ${name}`, () => {
      const refusedAt = at(seconds);
      const refusal = decide(LIMIT, refused, refusedAt);
      if (refusal.allowed) {
        throw new Error("expected a refusal");
      }
      const retryAt = new Date(
        refusedAt.getTime() + refusal.retryAfterSeconds * 1000,
      );
      const secondSooner = new Date(retryAt.getTime() - 1000);

      expect(
        decide(LIMIT, countsAt(retryAt, refusedAt, refused), retryAt),
      ).toEqual({ allowed: true });
      if (secondSooner > refusedAt) {
        expect(
          decide(
            LIMIT,
            countsAt(secondSooner, refusedAt, refused),
            secondSooner,
          ),
        ).toMatchObject({ allowed: false });
      }
    });
  }
});
