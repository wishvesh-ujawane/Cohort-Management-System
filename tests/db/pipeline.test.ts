import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { team } from "@db/schema/identity";
import { defineAction } from "@/core/kernel/definitions";
import { runAction, runQuery } from "@/core/kernel/pipeline";
import { systemAbout } from "@/core/modules/system/about";
import { loadStaffActor } from "@/server/db/staff-actor";
import { createPipelineDeps, type ServerStore } from "@/server/pipeline-deps";
import {
  actorFor,
  closeTestDatabase,
  count,
  createOrganisation,
  createRole,
  createStaff,
  grantRole,
  testDatabase,
} from "./helpers";

afterAll(closeTestDatabase);

// A fixture action that exercises every part of the pipeline: a table write under row security,
// an event and a job through the kernel functions, and a result kept for idempotency.
let handlerRuns = 0;
let failAfterEvent = false;

const createTeamInput = z.strictObject({ name: z.string().min(1).max(100) });

const createTeamAction = defineAction<
  typeof createTeamInput,
  { teamId: string },
  ServerStore
>({
  name: "test.createTeam",
  input: createTeamInput,
  permission: "staff.manage",
  riskClass: "routine_write",
  description: "Test fixture: create a team.",
  handler: async ({ input, actor, kernel, store }) => {
    handlerRuns += 1;
    const [row] = await store.tx
      .insert(team)
      .values({ orgId: actor.orgId, name: input.name })
      .returning({ id: team.id });
    if (!row) {
      throw new Error("insert returned no row");
    }
    const eventId = await kernel.recordEvent({
      type: "team.created",
      subjectType: "team",
      subjectId: row.id,
    });
    if (failAfterEvent) {
      throw new Error("simulated failure after the event");
    }
    await kernel.enqueueJob({
      kind: "test_team_created",
      payload: { teamId: row.id },
      idempotencyKey: `team-created-${row.id}`,
      dueAt: new Date(),
      maxAttempts: 3,
      causeEventId: eventId,
    });
    return { data: { teamId: row.id }, subject: { type: "team", id: row.id } };
  },
});

describe("action pipeline", () => {
  let orgId: string;
  let ownerId: string;
  let counsellorId: string;
  const deps = () => createPipelineDeps(testDatabase());

  beforeAll(async () => {
    orgId = await createOrganisation();
    ownerId = await createStaff(orgId);
    counsellorId = await createStaff(orgId);
    await grantRole(
      orgId,
      ownerId,
      await createRole(orgId, "owner", [
        ["staff.read", null],
        ["staff.manage", null],
      ]),
    );
  });

  it("commits the change, audit entry, event, job and idempotency record together", async () => {
    const actor = await actorFor(orgId, ownerId, "aal2");
    const key = randomUUID();
    const result = await runAction(
      createTeamAction,
      { actor, input: { name: "Sales" }, idempotencyKey: key },
      deps(),
    );

    expect(result.replayed).toBe(false);
    const teamId = z.object({ teamId: z.uuid() }).parse(result.data).teamId;
    expect(await count("team", "id = $1", [teamId])).toBe(1);
    expect(
      await count(
        "audit_entry",
        "subject_id = $1 AND action_name = 'test.createTeam' AND outcome = 'ok'",
        [teamId],
      ),
    ).toBe(1);
    expect(
      await count("event", "subject_id = $1 AND type = 'team.created'", [
        teamId,
      ]),
    ).toBe(1);
    expect(
      await count("job", "idempotency_key = $1", [`team-created-${teamId}`]),
    ).toBe(1);
    expect(await count("idempotency_record", "key = $1", [key])).toBe(1);
  });

  it("returns the stored result for a repeated key and runs nothing again", async () => {
    const actor = await actorFor(orgId, ownerId, "aal2");
    const key = randomUUID();
    const request = { actor, input: { name: "Repeat" }, idempotencyKey: key };
    const runsBefore = handlerRuns;

    const first = await runAction(createTeamAction, request, deps());
    const second = await runAction(createTeamAction, request, deps());

    expect(handlerRuns - runsBefore).toBe(1);
    expect(second).toEqual({ ...first, replayed: true });
    expect(
      await count("team", "org_id = $1 AND name = 'Repeat'", [orgId]),
    ).toBe(1);
  });

  it("refuses the same key with a different request", async () => {
    const actor = await actorFor(orgId, ownerId, "aal2");
    const key = randomUUID();
    await runAction(
      createTeamAction,
      { actor, input: { name: "Original" }, idempotencyKey: key },
      deps(),
    );
    const reuse = runAction(
      createTeamAction,
      { actor, input: { name: "Different" }, idempotencyKey: key },
      deps(),
    );
    await expect(reuse).rejects.toMatchObject({ code: "idempotency_conflict" });
    expect(
      await count("team", "org_id = $1 AND name = 'Different'", [orgId]),
    ).toBe(0);
  });

  it("rolls everything back when the handler fails, so the same key can be retried", async () => {
    const actor = await actorFor(orgId, ownerId, "aal2");
    const key = randomUUID();
    const request = {
      actor,
      input: { name: "Fails first" },
      idempotencyKey: key,
    };
    const eventsBefore = await count("event", "org_id = $1", [orgId]);

    failAfterEvent = true;
    await expect(
      runAction(createTeamAction, request, deps()),
    ).rejects.toThrow();
    failAfterEvent = false;

    expect(
      await count("team", "org_id = $1 AND name = 'Fails first'", [orgId]),
    ).toBe(0);
    expect(await count("event", "org_id = $1", [orgId])).toBe(eventsBefore);
    expect(await count("idempotency_record", "key = $1", [key])).toBe(0);

    const retry = await runAction(createTeamAction, request, deps());
    expect(retry.replayed).toBe(false);
    expect(
      await count("team", "org_id = $1 AND name = 'Fails first'", [orgId]),
    ).toBe(1);
  });

  it("refuses a caller without the permission and keeps the refusal in the audit log", async () => {
    const actor = await actorFor(orgId, counsellorId, "aal2");
    const attempt = runAction(
      createTeamAction,
      { actor, input: { name: "Not allowed" }, idempotencyKey: randomUUID() },
      deps(),
    );
    await expect(attempt).rejects.toMatchObject({ code: "not_permitted" });
    expect(
      await count("team", "org_id = $1 AND name = 'Not allowed'", [orgId]),
    ).toBe(0);
    expect(
      await count(
        "audit_entry",
        "actor_staff_id = $1 AND action_name = 'test.createTeam' AND outcome = 'denied'",
        [counsellorId],
      ),
    ).toBe(1);
  });

  it("asks for the second factor when the permission needs it", async () => {
    const actor = await actorFor(orgId, ownerId, "aal1");
    const attempt = runAction(
      createTeamAction,
      {
        actor,
        input: { name: "No second factor" },
        idempotencyKey: randomUUID(),
      },
      deps(),
    );
    await expect(attempt).rejects.toMatchObject({
      code: "second_factor_required",
    });
  });

  it("rejects unknown fields with a field error", async () => {
    const actor = await actorFor(orgId, ownerId, "aal2");
    const attempt = runAction(
      createTeamAction,
      {
        actor,
        input: { name: "Extra", colour: "red" },
        idempotencyKey: randomUUID(),
      },
      deps(),
    );
    await expect(attempt).rejects.toMatchObject({
      code: "validation_failed",
      details: { fields: [{ path: "colour", code: "unrecognized_keys" }] },
    });
  });

  it("turns a duplicate into a conflict", async () => {
    const actor = await actorFor(orgId, ownerId, "aal2");
    await runAction(
      createTeamAction,
      { actor, input: { name: "Unique name" }, idempotencyKey: randomUUID() },
      deps(),
    );
    const duplicate = runAction(
      createTeamAction,
      { actor, input: { name: "Unique name" }, idempotencyKey: randomUUID() },
      deps(),
    );
    await expect(duplicate).rejects.toMatchObject({ code: "conflict" });
  });

  it("reads a role change on the next request", async () => {
    const promoted = await createStaff(orgId);
    expect(
      (await actorFor(orgId, promoted, "aal2")).grants.has("staff.manage"),
    ).toBe(false);
    await grantRole(
      orgId,
      promoted,
      await createRole(orgId, "promoted", [["staff.manage", null]]),
    );
    expect(
      (await actorFor(orgId, promoted, "aal2")).grants.has("staff.manage"),
    ).toBe(true);
  });

  it("resolves no actor for a deactivated staff member", async () => {
    const leaver = await createStaff(orgId, { status: "deactivated" });
    const actor = await loadStaffActor(testDatabase(), {
      orgId,
      staffId: leaver,
      aal: "aal2",
      requestId: "r",
    });
    expect(actor).toBeNull();
  });

  it("answers system.about for any active staff member", async () => {
    const actor = await actorFor(orgId, counsellorId);
    const about = await runQuery(systemAbout, { actor, params: {} }, deps());
    expect(about).toEqual({ version: process.env.APP_VERSION });
  });

  it("refuses to define an action that would need approval routing", () => {
    expect(() =>
      defineAction({
        ...createTeamAction,
        name: "test.money",
        riskClass: "money",
      }),
    ).toThrow(/approval routing/);
  });
});
