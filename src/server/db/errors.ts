import { AppError } from "@/core/kernel/errors";
import { logEvent } from "@/server/log";

// Turns database failures into the core's error types (ARCHITECTURE §15.1).
// Row security and missing table rights answer exactly like "not found" (API §5.4).
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  const code = postgresCode(error);
  switch (code) {
    case "23505":
      return new AppError("conflict");
    case "42501":
      return new AppError("not_found");
    case "40001":
    case "40P01":
    case "57014":
      return new AppError("unavailable");
  }
  if (isUnreachable(error, code)) {
    logEvent("warn", "database_unreachable", {
      postgresCode: code ?? null,
      errorName: error instanceof Error ? error.name : typeof error,
    });
    return new AppError("unavailable");
  }
  logEvent("error", "database_error", {
    postgresCode: code ?? null,
    errorName: error instanceof Error ? error.name : typeof error,
  });
  return new AppError("unexpected");
}

// The database is down, refusing connections or dropped the connection: a dependency is down,
// not a defect (API §5.4). node-postgres raises some of these with no code, only a fixed message.
const NETWORK_CODES: ReadonlySet<string> = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
]);
const SERVER_UNAVAILABLE_CODES: ReadonlySet<string> = new Set([
  "53300",
  "57P01",
  "57P02",
  "57P03",
]);
const CONNECTION_MESSAGES: ReadonlySet<string> = new Set([
  "timeout exceeded when trying to connect",
  "Connection terminated unexpectedly",
  "Connection terminated due to connection timeout",
]);

function isUnreachable(error: unknown, code: string | undefined): boolean {
  if (code && (code.startsWith("08") || SERVER_UNAVAILABLE_CODES.has(code))) {
    return true;
  }
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth += 1) {
    const networkCode: unknown = Reflect.get(current, "code");
    if (
      (typeof networkCode === "string" && NETWORK_CODES.has(networkCode)) ||
      CONNECTION_MESSAGES.has(current.message)
    ) {
      return true;
    }
    current = current.cause;
  }
  return false;
}

// Drizzle wraps the driver's error; the Postgres code sits on the cause.
function postgresCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth += 1) {
    const code: unknown = Reflect.get(current, "code");
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) {
      return code;
    }
    current = current.cause;
  }
  return undefined;
}
