import type { z } from "zod";
import type { Actor } from "@/core/kernel/actor";
import {
  ANY_STAFF,
  type ActionDefinition,
  type QueryDefinition,
  type StrictObject,
} from "@/core/kernel/definitions";
import { AppError, type FieldError } from "@/core/kernel/errors";
import { requestHash, type JsonValue } from "@/core/kernel/request-hash";
import type { UnitOfWork } from "@/core/ports/kernel-store";

// The one pipeline every action runs through (ARCHITECTURE §5.2):
// resolve the actor (the caller's job), validate, authorise, check idempotency, decide, commit
// the change with its audit entry, events, jobs and idempotency record in one transaction, return.
// Module switches and kill switches join the authorise step in Phase 0F and 0H.

export interface PipelineDeps<S> {
  // Opens one transaction as this actor: row security applies, and the kernel functions read
  // the organisation and actor from the transaction settings.
  runInTransaction<T>(
    actor: Actor,
    work: (unit: UnitOfWork<S>) => Promise<T>,
  ): Promise<T>;
  // Written in its own transaction, so the refusal is kept although the action rolls back.
  recordDenied(actor: Actor, actionName: string): Promise<void>;
}

export interface ActionRequest {
  actor: Actor;
  input: unknown;
  idempotencyKey: string;
}

export interface ActionResponse {
  outcome: "done";
  data: JsonValue;
  // True when a repeated idempotency key returned the stored result and nothing ran.
  replayed: boolean;
}

export async function runAction<
  Schema extends StrictObject,
  O extends JsonValue,
  S,
>(
  definition: ActionDefinition<Schema, O, S>,
  request: ActionRequest,
  deps: PipelineDeps<S>,
): Promise<ActionResponse> {
  const { actor, idempotencyKey } = request;
  const input = validate(definition.input, request.input);

  if (!isPermitted(actor, definition.permission)) {
    await deps.recordDenied(actor, definition.name);
    throw new AppError("not_permitted");
  }
  requireSecondFactorIfNeeded(actor, definition.permission);

  const hash = await requestHash(definition.name, input);

  return deps.runInTransaction(actor, async ({ kernel, store }) => {
    const claim = await kernel.idempotencyBegin(
      definition.name,
      idempotencyKey,
      hash,
    );
    if (claim.state === "replay") {
      return { outcome: "done", data: claim.result, replayed: true };
    }
    if (claim.state === "conflict") {
      throw new AppError("idempotency_conflict");
    }

    const output = await definition.handler({ input, actor, kernel, store });
    await kernel.recordAudit({
      actionName: definition.name,
      outcome: "ok",
      ...(output.subject
        ? { subjectType: output.subject.type, subjectId: output.subject.id }
        : {}),
    });
    await kernel.idempotencyFinish(
      definition.name,
      idempotencyKey,
      output.data,
    );
    return { outcome: "done", data: output.data, replayed: false };
  });
}

export interface QueryRequest {
  actor: Actor;
  params: unknown;
}

export async function runQuery<
  Schema extends StrictObject,
  O extends JsonValue,
  S,
>(
  definition: QueryDefinition<Schema, O, S>,
  request: QueryRequest,
  deps: PipelineDeps<S>,
): Promise<O> {
  const { actor } = request;
  const params = validate(definition.params, request.params);
  if (!isPermitted(actor, definition.permission)) {
    throw new AppError("not_permitted");
  }
  requireSecondFactorIfNeeded(actor, definition.permission);
  return deps.runInTransaction(actor, ({ store }) =>
    definition.handler({ params, actor, store }),
  );
}

function validate<Schema extends StrictObject>(
  schema: Schema,
  raw: unknown,
): z.output<Schema> {
  const result = schema.safeParse(raw);
  if (result.success) {
    return result.data;
  }
  const fields = result.error.issues.flatMap((issue): FieldError[] => {
    const path = issue.path.map(String).join(".");
    if (issue.code === "unrecognized_keys") {
      return issue.keys.map((key) => ({
        path: path ? `${path}.${key}` : key,
        code: issue.code,
      }));
    }
    return [{ path, code: issue.code }];
  });
  throw new AppError("validation_failed", { fields });
}

function isPermitted(actor: Actor, permission: string): boolean {
  return permission === ANY_STAFF || actor.grants.has(permission);
}

function requireSecondFactorIfNeeded(actor: Actor, permission: string): void {
  if (actor.grants.get(permission)?.requiresAal2 && actor.aal !== "aal2") {
    throw new AppError("second_factor_required");
  }
}
