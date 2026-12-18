import { sql } from "drizzle-orm";
import { z } from "zod";
import type { JsonValue } from "@/core/kernel/request-hash";
import type { IdempotencyClaim, KernelStore } from "@/core/ports/kernel-store";
import type { Transaction } from "@/server/db/access";

// The kernel functions (DATABASE §8.5) behind the core's port. Values read back from the
// database are validated at this boundary (AGENTS §7).

const idRow = z.object({ id: z.union([z.string(), z.number(), z.bigint()]) });
const claimRow = z.object({
  state: z.enum(["claimed", "replay", "conflict"]),
  result: z.json().nullable(),
});

export function createKernelStore(tx: Transaction): KernelStore {
  return {
    async recordAudit(entry) {
      await tx.execute(sql`
        SELECT app.record_audit(
          ${entry.actionName}::text,
          ${entry.outcome}::text,
          ${entry.subjectType ?? null}::text,
          ${entry.subjectId ?? null}::uuid,
          ${entry.reason ?? null}::text
        )
      `);
    },

    async recordEvent(event) {
      const result = await tx.execute(sql`
        SELECT app.record_event(
          ${event.type}::text,
          ${event.subjectType}::text,
          ${event.subjectId}::uuid,
          ${JSON.stringify(event.data ?? {})}::jsonb,
          ${event.isSilent ?? false}::boolean
        ) AS id
      `);
      return BigInt(idRow.parse(result.rows[0]).id);
    },

    async enqueueJob(job) {
      const result = await tx.execute(sql`
        SELECT app.enqueue_job(
          ${job.kind}::text,
          ${JSON.stringify(job.payload)}::jsonb,
          ${job.idempotencyKey}::text,
          ${job.dueAt.toISOString()}::timestamptz,
          ${job.maxAttempts}::integer,
          ${job.causeEventId === undefined ? null : job.causeEventId.toString()}::bigint
        ) AS id
      `);
      return String(idRow.parse(result.rows[0]).id);
    },

    async idempotencyBegin(scope, key, requestHash): Promise<IdempotencyClaim> {
      const result = await tx.execute(sql`
        SELECT state, result
        FROM app.idempotency_begin(${scope}::text, ${key}::text, ${Buffer.from(requestHash)}::bytea)
      `);
      const row = claimRow.parse(result.rows[0]);
      if (row.state === "replay") {
        return { state: "replay", result: toJsonValue(row.result) };
      }
      return { state: row.state };
    },

    async idempotencyFinish(scope, key, value) {
      await tx.execute(sql`
        SELECT app.idempotency_finish(${scope}::text, ${key}::text, ${JSON.stringify(value)}::jsonb)
      `);
    },
  };
}

function toJsonValue(value: z.infer<typeof claimRow>["result"]): JsonValue {
  return value ?? null;
}
