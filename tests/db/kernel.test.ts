import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { withActor } from "@/server/db/access";
import { createKernelStore } from "@/server/db/kernel-store";
import {
  actorFor,
  closeTestDatabase,
  count,
  createOrganisation,
  createStaff,
  superuser,
  testDatabase,
} from "./helpers";

afterAll(closeTestDatabase);

describe("kernel functions", () => {
  let orgId: string;
  let staffId: string;

  beforeAll(async () => {
    orgId = await createOrganisation();
    staffId = await createStaff(orgId);
  });

  it("does not let staff write audit entries or events directly", async () => {
    const actor = await actorFor(orgId, staffId);
    const audit = withActor(testDatabase(), actor, (tx) =>
      tx.execute(sql`
        INSERT INTO app.audit_entry (org_id, at, actor_kind, interface, action_name, outcome)
        VALUES (${orgId}, now(), 'staff', 'screen', 'forged', 'ok')
      `),
    );
    await expect(audit).rejects.toMatchObject({ code: "not_found" });
    expect(await count("audit_entry", "action_name = 'forged'", [])).toBe(0);
  });

  it("records the actor from the transaction, not from the caller", async () => {
    const actor = await actorFor(orgId, staffId);
    await withActor(testDatabase(), actor, (tx) =>
      createKernelStore(tx).recordAudit({
        actionName: "test.audited",
        outcome: "ok",
      }),
    );
    const [entry] = await superuser<{
      actor_staff_id: string;
      actor_kind: string;
      request_id: string;
    }>(
      `SELECT actor_staff_id, actor_kind, request_id FROM app.audit_entry
       WHERE org_id = $1 AND action_name = 'test.audited'`,
      [orgId],
    );
    expect(entry).toEqual({
      actor_staff_id: staffId,
      actor_kind: "staff",
      request_id: actor.requestId,
    });
  });

  it("refuses to record anything without an actor", async () => {
    const attempt = superuser(
      `SELECT app.record_event('test.none', 'team', gen_random_uuid())`,
    );
    await expect(attempt).rejects.toThrow(/no actor/);
  });

  it("keeps audit entries and events append-only, even for the superuser", async () => {
    const actor = await actorFor(orgId, staffId);
    await withActor(testDatabase(), actor, (tx) =>
      createKernelStore(tx).recordEvent({
        type: "test.kept",
        subjectType: "team",
        subjectId: orgId,
      }),
    );
    await expect(
      superuser(`UPDATE app.audit_entry SET outcome = 'failed'`),
    ).rejects.toThrow(/append-only/);
    await expect(
      superuser(`DELETE FROM app.event WHERE type = 'test.kept'`),
    ).rejects.toThrow(/append-only/);
    await expect(superuser(`TRUNCATE app.audit_entry`)).rejects.toThrow(
      /append-only/,
    );
  });

  it("returns the existing job for a repeated idempotency key", async () => {
    const actor = await actorFor(orgId, staffId);
    const job = {
      kind: "test_job",
      payload: { teamId: "x" },
      idempotencyKey: `job-${orgId}`,
      dueAt: new Date(),
      maxAttempts: 3,
    };
    const first = await withActor(testDatabase(), actor, (tx) =>
      createKernelStore(tx).enqueueJob(job),
    );
    const second = await withActor(testDatabase(), actor, (tx) =>
      createKernelStore(tx).enqueueJob(job),
    );
    expect(second).toBe(first);
    expect(
      await count("job", "idempotency_key = $1", [job.idempotencyKey]),
    ).toBe(1);
  });

  // Socket server 0.1.3 returned results out of step after a failed transaction; this guards
  // the pinned version against a regression (ARCHITECTURE §14.4).
  it("keeps results in step after failed transactions", async () => {
    const client = await testDatabase().pool.connect();
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await client.query("BEGIN");
        await expect(client.query("SELECT 1 / 0")).rejects.toThrow();
        await client.query("ROLLBACK");
      }
      const result = await client.query("SELECT 42 AS answer");
      expect(result.rows[0].answer).toBe(42);
    } finally {
      client.release();
    }
  });
});
