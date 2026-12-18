import type { AppError, ErrorCode } from "@/core/kernel/errors";
import type { JsonValue } from "@/core/kernel/request-hash";

// One envelope and one error vocabulary on every surface (API §5.3, §5.4).

const STATUS: Record<ErrorCode, number> = {
  validation_failed: 422,
  not_found: 404,
  not_permitted: 403,
  second_factor_required: 403,
  conflict: 409,
  idempotency_conflict: 409,
  client_outdated: 409,
  blocked: 422,
  rate_limited: 429,
  provider_failed: 502,
  unavailable: 503,
  unauthenticated: 401,
  payload_too_large: 413,
  unexpected: 500,
};

const NO_STORE = { "Cache-Control": "no-store" };

export function successResponse(data: JsonValue, requestId: string): Response {
  return Response.json(
    { ok: true, outcome: "done", data, meta: { requestId } },
    { status: 200, headers: { ...NO_STORE, "X-Request-Id": requestId } },
  );
}

// Never carries stack traces, SQL or internal detail. Unexpected errors carry the request
// identifier as the reference the user can quote.
export function errorResponse(error: AppError, requestId: string): Response {
  const { fields, retryAfterSeconds } = error.details;
  const body = {
    ok: false,
    error: {
      code: error.code,
      wordingKey: error.wordingKey,
      ...(fields ? { fields } : {}),
      ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
      ...(error.code === "unexpected" ? { reference: requestId } : {}),
    },
    meta: { requestId },
  };
  const headers: Record<string, string> = {
    ...NO_STORE,
    "X-Request-Id": requestId,
  };
  if (retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(retryAfterSeconds);
  }
  return Response.json(body, { status: STATUS[error.code], headers });
}
