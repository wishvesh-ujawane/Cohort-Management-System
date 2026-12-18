import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { StaffActor } from "@/core/kernel/actor";
import { AppError } from "@/core/kernel/errors";
import { RATE_LIMITS } from "@/core/kernel/rate-limit";
import { getDatabase, type Database } from "@/server/db/client";
import { getEnv } from "@/server/env";
import { errorResponse, successResponse } from "@/server/http/envelope";
import { logEvent } from "@/server/log";
import { createPipelineDeps } from "@/server/pipeline-deps";
import { enforceRateLimit } from "@/server/rate-limiter";
import { findAction, findQuery } from "@/server/registry";
import { resolveStaffActor } from "@/server/session";

// The two internal endpoints (API §2, §3.2, §5). Each request: forgery checks, size limit,
// session, lookup by name, then the action or query pipeline. Routes only call this.

const MAX_BODY_BYTES = 64 * 1024; // API-1
const REQUEST_ID = /^[A-Za-z0-9_-]{1,100}$/;
const IDEMPOTENCY_KEY = z.uuid();

const actionBody = z.strictObject({ input: z.record(z.string(), z.unknown()) });
const queryBody = z.strictObject({
  params: z.record(z.string(), z.unknown()).default({}),
});

export interface InternalApiOptions {
  database: Database;
  appBaseUrl: string;
  resolveActor: (
    request: Request,
    requestId: string,
  ) => Promise<StaffActor | null>;
}

function defaultOptions(): InternalApiOptions {
  return {
    database: getDatabase(),
    appBaseUrl: getEnv().APP_BASE_URL,
    resolveActor: resolveStaffActor,
  };
}

export async function handleInternalRequest(
  request: Request,
  kind: "action" | "query",
  name: string,
  options: InternalApiOptions = defaultOptions(),
): Promise<Response> {
  const requestId = readRequestId(request);
  try {
    checkRequestForgery(request, options.appBaseUrl);
    const text = await readBodyWithinLimit(request);
    const actor = await options.resolveActor(request, requestId);
    if (!actor) {
      throw new AppError("unauthenticated");
    }
    const deps = createPipelineDeps(options.database);

    if (kind === "action") {
      const run = findAction(name);
      if (!run) {
        throw new AppError("not_found");
      }
      const idempotencyKey = readIdempotencyKey(request);
      await enforceRateLimit(
        options.database,
        RATE_LIMITS.internalAction,
        `staff:${actor.staffId}`,
        {
          orgId: actor.orgId,
          interface: actor.interface,
          requestId,
        },
      );
      const body = parseBody(actionBody, text);
      const result = await run(
        { actor, input: body.input, idempotencyKey },
        deps,
      );
      return successResponse(result.data, requestId);
    }

    const run = findQuery(name);
    if (!run) {
      throw new AppError("not_found");
    }
    const body = parseBody(queryBody, text);
    return successResponse(
      await run({ actor, params: body.params }, deps),
      requestId,
    );
  } catch (error) {
    if (error instanceof AppError) {
      return errorResponse(error, requestId);
    }
    logEvent("error", "internal_api_unexpected", {
      requestId,
      kind,
      name,
      errorName: error instanceof Error ? error.name : typeof error,
    });
    return errorResponse(new AppError("unexpected"), requestId);
  }
}

function readRequestId(request: Request): string {
  const given = request.headers.get("X-Request-Id");
  return given && REQUEST_ID.test(given) ? given : randomUUID();
}

// A browser cannot send JSON cross-origin without a preflight, which is refused; the Origin
// must be the admin host itself (API §3.2).
function checkRequestForgery(request: Request, appBaseUrl: string): void {
  const contentType = request.headers
    .get("Content-Type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  const origin = request.headers.get("Origin");
  if (
    contentType !== "application/json" ||
    origin !== new URL(appBaseUrl).origin
  ) {
    throw new AppError("not_permitted");
  }
}

async function readBodyWithinLimit(request: Request): Promise<string> {
  const declared = Number(request.headers.get("Content-Length") ?? "0");
  if (declared > MAX_BODY_BYTES) {
    throw new AppError("payload_too_large");
  }
  if (!request.body) {
    return "";
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new AppError("payload_too_large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function readIdempotencyKey(request: Request): string {
  const key = IDEMPOTENCY_KEY.safeParse(request.headers.get("Idempotency-Key"));
  if (!key.success) {
    throw new AppError("validation_failed", {
      fields: [{ path: "Idempotency-Key", code: "invalid_idempotency_key" }],
    });
  }
  return key.data;
}

function parseBody<Schema extends z.ZodType>(
  schema: Schema,
  text: string,
): z.output<Schema> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new AppError("validation_failed", {
      fields: [{ path: "", code: "invalid_json" }],
    });
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new AppError("validation_failed", {
      fields: result.error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        code: issue.code,
      })),
    });
  }
  return result.data;
}
