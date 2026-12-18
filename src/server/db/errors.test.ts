import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/core/kernel/errors";
import { toAppError } from "@/server/db/errors";

function postgresError(code: string, message = "database said no"): Error {
  return Object.assign(new Error(message), { code });
}

// Drizzle wraps the driver's error and keeps the original as the cause.
function wrapped(cause: Error): Error {
  return new Error("Failed query: SELECT ...", { cause });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("database failures as core errors", () => {
  it("maps a duplicate to conflict and a row-security refusal to not found", () => {
    expect(toAppError(wrapped(postgresError("23505"))).code).toBe("conflict");
    expect(toAppError(wrapped(postgresError("42501"))).code).toBe("not_found");
  });

  it("maps serialisation failures, deadlocks and cancelled statements to unavailable", () => {
    for (const code of ["40001", "40P01", "57014"]) {
      expect(toAppError(wrapped(postgresError(code))).code).toBe("unavailable");
    }
  });

  it("keeps an error the core already raised", () => {
    const original = new AppError("rate_limited", { retryAfterSeconds: 5 });
    expect(toAppError(original)).toBe(original);
  });

  it("treats anything else as a defect, and logs no database message", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = toAppError(
      wrapped(
        postgresError(
          "23514",
          'new row violates check constraint: email "person@example.test"',
        ),
      ),
    );
    expect(result.code).toBe("unexpected");
    const logged = errors.mock.calls.flat().join("\n");
    expect(logged).toContain("23514");
    expect(logged).not.toContain("person@example.test");
  });

  // API §5.4: "unavailable: a dependency is down". A refused or timed-out connection is the
  // database being down, not a defect in the application.
  it("maps a database that cannot be reached to unavailable", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const refused = Object.assign(new Error("connect ECONNREFUSED"), {
      code: "ECONNREFUSED",
    });
    const timedOut = new Error("timeout exceeded when trying to connect");
    expect(toAppError(wrapped(refused)).code).toBe("unavailable");
    expect(toAppError(timedOut).code).toBe("unavailable");
    // Connection lost, server shutting down or starting up, too many connections.
    for (const code of ["08006", "57P01", "57P03", "53300"]) {
      expect(toAppError(wrapped(postgresError(code))).code).toBe("unavailable");
    }
  });
});
