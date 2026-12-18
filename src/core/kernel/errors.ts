import type { WordingKey } from "@/core/wording/catalogue";

// The fixed error vocabulary (API §5.4, ARCHITECTURE §15.1). Every surface maps these the same way.
export type ErrorCode =
  | "validation_failed"
  | "not_found"
  | "not_permitted"
  | "second_factor_required"
  | "conflict"
  | "idempotency_conflict"
  | "client_outdated"
  | "blocked"
  | "rate_limited"
  | "provider_failed"
  | "unavailable"
  | "unauthenticated"
  | "payload_too_large"
  | "unexpected";

export interface FieldError {
  path: string;
  code: string;
}

export interface AppErrorDetails {
  fields?: FieldError[];
  retryAfterSeconds?: number;
}

const WORDING_KEYS: Record<ErrorCode, WordingKey> = {
  validation_failed: "error.validationFailed",
  not_found: "error.notFound",
  not_permitted: "error.notPermitted",
  second_factor_required: "error.secondFactorRequired",
  conflict: "error.conflict",
  idempotency_conflict: "error.idempotencyConflict",
  client_outdated: "error.clientOutdated",
  blocked: "error.blocked",
  rate_limited: "error.rateLimited",
  provider_failed: "error.providerFailed",
  unavailable: "error.unavailable",
  unauthenticated: "error.unauthenticated",
  payload_too_large: "error.payloadTooLarge",
  unexpected: "error.unexpected",
};

export class AppError extends Error {
  override name = "AppError";
  readonly code: ErrorCode;
  readonly details: AppErrorDetails;

  constructor(code: ErrorCode, details: AppErrorDetails = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }

  get wordingKey(): WordingKey {
    return WORDING_KEYS[this.code];
  }
}
