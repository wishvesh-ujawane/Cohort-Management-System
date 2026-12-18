import type { JsonValue } from "@/core/kernel/request-hash";

// What the pipeline needs from the database inside one transaction (DATABASE §8.5). The server
// implements it with the kernel functions, which take the organisation and actor from the
// transaction settings, never from these arguments.

export interface AuditInput {
  actionName: string;
  outcome: "ok" | "denied" | "failed";
  subjectType?: string;
  subjectId?: string;
  reason?: string;
}

export interface EventInput {
  type: string;
  subjectType: string;
  subjectId: string;
  // Identifiers and changed field names only; never personal data (DATABASE §10.2).
  data?: { [key: string]: JsonValue };
  isSilent?: boolean;
}

export interface JobInput {
  kind: string;
  payload: { [key: string]: JsonValue };
  idempotencyKey: string;
  dueAt: Date;
  maxAttempts: number;
  causeEventId?: bigint;
}

export type IdempotencyClaim =
  | { state: "claimed" }
  | { state: "replay"; result: JsonValue }
  | { state: "conflict" };

export interface KernelStore {
  recordAudit(entry: AuditInput): Promise<void>;
  recordEvent(event: EventInput): Promise<bigint>;
  enqueueJob(job: JobInput): Promise<string>;
  idempotencyBegin(
    scope: string,
    key: string,
    requestHash: Uint8Array,
  ): Promise<IdempotencyClaim>;
  idempotencyFinish(
    scope: string,
    key: string,
    result: JsonValue,
  ): Promise<void>;
}

export interface UnitOfWork<S> {
  kernel: KernelStore;
  store: S;
}
