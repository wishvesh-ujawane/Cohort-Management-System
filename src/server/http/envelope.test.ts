import { describe, expect, it } from "vitest";
import { AppError } from "@/core/kernel/errors";
import { errorResponse } from "@/server/http/envelope";

describe("error envelope", () => {
  it("tells a rate-limited caller when to try again, in the body and the header", async () => {
    const response = errorResponse(
      new AppError("rate_limited", { retryAfterSeconds: 42 }),
      "req-rate",
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(response.headers.get("X-Request-Id")).toBe("req-rate");
    expect(await response.json()).toEqual({
      ok: false,
      error: {
        code: "rate_limited",
        wordingKey: "error.rateLimited",
        retryAfterSeconds: 42,
      },
      meta: { requestId: "req-rate" },
    });
  });

  it("gives a defect a reference to quote, and nothing else", async () => {
    const response = errorResponse(new AppError("unexpected"), "req-defect");
    expect(response.status).toBe(500);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Retry-After")).toBeNull();
    expect(await response.json()).toEqual({
      ok: false,
      error: {
        code: "unexpected",
        wordingKey: "error.unexpected",
        reference: "req-defect",
      },
      meta: { requestId: "req-defect" },
    });
  });
});
