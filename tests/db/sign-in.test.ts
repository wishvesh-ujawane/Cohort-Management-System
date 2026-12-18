import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { invitation } from "@db/schema/identity";
import { RATE_LIMITS } from "@/core/kernel/rate-limit";
import { asSystem, withActor } from "@/server/db/access";
import { acceptSignIn, findLinkedStaff } from "@/server/db/sign-in-store";
import { loadStaffActor } from "@/server/db/staff-actor";
import { enforceRateLimit } from "@/server/rate-limiter";
import {
  actorFor,
  closeTestDatabase,
  count,
  createOrganisation,
  createRole,
  createStaff,
  grantRole,
  superuser,
  testDatabase,
} from "./helpers";

afterAll(closeTestDatabase);

function uniqueEmail(label: string): string {
  return `${label}.${randomUUID()}@example.test`;
}

async function createInvitation(
  orgId: string,
  email: string,
  roleIds: string[],
  options: { expiresAt?: Date; revoked?: boolean; accessExpiresAt?: Date } = {},
): Promise<string> {
  const [row] = await superuser<{ id: string }>(
    `INSERT INTO app.invitation (org_id, email, role_ids, expires_at, revoked_at, access_expires_at)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [
      orgId,
      email,
      roleIds,
      options.expiresAt ?? new Date(Date.now() + 86_400_000),
      options.revoked ? new Date() : null,
      options.accessExpiresAt ?? null,
    ],
  );
  if (!row) {
    throw new Error("fixture insert returned no row");
  }
  return row.id;
}

function signIn(email: string, authUserId: string = randomUUID()) {
  return acceptSignIn(
    testDatabase(),
    { authUserId, email, displayName: "Fictional Person" },
    "test-sign-in",
  );
}

describe("sign-in", () => {
  let orgId: string;
  let ownerRole: string;
  let archivedRole: string;
  let foreignRole: string;

  beforeAll(async () => {
    orgId = await createOrganisation();
    ownerRole = await createRole(orgId, "owner", [
      ["staff.read", null],
      ["audit.read", null],
    ]);
    archivedRole = await createRole(
      orgId,
      "retired",
      [["staff.manage", null]],
      {
        archived: true,
      },
    );
    foreignRole = await createRole(await createOrganisation(), "foreign", [
      ["roles.manage", null],
    ]);
  });

  it("accepts an open invitation once: active staff, the organisation's live roles, audit and event", async () => {
    const email = uniqueEmail("invited");
    const invitationId = await createInvitation(orgId, email, [
      ownerRole,
      archivedRole,
      foreignRole,
    ]);
    const authUserId = randomUUID();

    const link = await signIn(email.toUpperCase(), authUserId);

    expect(link?.orgId).toBe(orgId);
    const staffId = link?.staffId ?? "";
    const [staff] = await superuser<{
      status: string;
      auth_user_id: string;
      email: string;
    }>(`SELECT status, auth_user_id, email FROM app.staff_user WHERE id = $1`, [
      staffId,
    ]);
    expect(staff).toEqual({
      status: "active",
      auth_user_id: authUserId,
      email,
    });
    const actor = await actorFor(orgId, staffId);
    expect([...actor.grants.keys()].sort()).toEqual([
      "audit.read",
      "staff.read",
    ]);
    expect(
      await count("invitation", "id = $1 AND accepted_at IS NOT NULL", [
        invitationId,
      ]),
    ).toBe(1);
    expect(
      await count(
        "audit_entry",
        "subject_id = $1 AND action_name = 'signIn.acceptInvitation' AND actor_kind = 'staff' AND actor_staff_id = $1",
        [staffId],
      ),
    ).toBe(1);
    expect(
      await count("event", "subject_id = $1 AND type = 'invitation.accepted'", [
        staffId,
      ]),
    ).toBe(1);

    expect(await signIn(email, authUserId)).toEqual(link);
    expect(await count("audit_entry", "subject_id = $1", [staffId])).toBe(1);
  });

  it("refuses an identity with no invitation and no staff record, and writes nothing", async () => {
    const before = await count("audit_entry", "true", []);
    expect(await signIn(uniqueEmail("stranger"))).toBeNull();
    expect(await count("audit_entry", "true", [])).toBe(before);
  });

  it("refuses an expired, revoked or lapsed support invitation", async () => {
    const expired = uniqueEmail("expired");
    const revoked = uniqueEmail("revoked");
    const lapsed = uniqueEmail("lapsed");
    await createInvitation(orgId, expired, [ownerRole], {
      expiresAt: new Date(Date.now() - 1000),
    });
    await createInvitation(orgId, revoked, [ownerRole], { revoked: true });
    await createInvitation(orgId, lapsed, [ownerRole], {
      accessExpiresAt: new Date(Date.now() - 1000),
    });
    expect([
      await signIn(expired),
      await signIn(revoked),
      await signIn(lapsed),
    ]).toEqual([null, null, null]);
  });

  it("refuses an email invited in two organisations", async () => {
    const email = uniqueEmail("twice");
    await createInvitation(orgId, email, [ownerRole]);
    const otherOrg = await createOrganisation();
    await createInvitation(otherOrg, email, [
      await createRole(otherOrg, "owner", [["staff.read", null]]),
    ]);
    expect(await signIn(email)).toBeNull();
  });

  it("links an active staff record with no identity, but never a deactivated one", async () => {
    const activeId = await createStaff(orgId);
    const leaverId = await createStaff(orgId, { status: "deactivated" });
    const [active] = await superuser<{ email: string }>(
      `SELECT email FROM app.staff_user WHERE id = $1`,
      [activeId],
    );
    const [leaver] = await superuser<{ email: string }>(
      `SELECT email FROM app.staff_user WHERE id = $1`,
      [leaverId],
    );

    expect(await signIn(active?.email ?? "")).toEqual({
      orgId,
      staffId: activeId,
    });
    expect(await signIn(leaver?.email ?? "")).toBeNull();
    expect(
      await count(
        "audit_entry",
        "subject_id = $1 AND action_name = 'signIn.linkIdentity'",
        [activeId],
      ),
    ).toBe(1);
  });

  it("refuses an email whose staff record is linked to another identity", async () => {
    const email = uniqueEmail("taken");
    await createInvitation(orgId, email, [ownerRole]);
    expect(await signIn(email)).not.toBeNull();

    await createInvitation(orgId, email, [ownerRole]);
    expect(await signIn(email, randomUUID())).toBeNull();
  });

  it("reactivates a deactivated staff member who accepts a new invitation", async () => {
    const email = uniqueEmail("returning");
    const authUserId = randomUUID();
    await createInvitation(orgId, email, [ownerRole]);
    const link = await signIn(email, authUserId);
    await superuser(
      `UPDATE app.staff_user SET status = 'deactivated', deactivated_at = now() WHERE id = $1`,
      [link?.staffId],
    );
    expect(
      await loadStaffActor(testDatabase(), {
        orgId,
        staffId: link?.staffId ?? "",
        aal: "aal1",
        requestId: "t",
      }),
    ).toBeNull();

    await createInvitation(orgId, email, [ownerRole]);
    expect(await signIn(email, authUserId)).toEqual(link);
    expect(await actorFor(orgId, link?.staffId ?? "")).toMatchObject({
      staffId: link?.staffId,
    });
  });

  it("finds the staff record linked to an identity, active or not", async () => {
    const email = uniqueEmail("found");
    const authUserId = randomUUID();
    await createInvitation(orgId, email, [ownerRole]);
    const link = await signIn(email, authUserId);
    await superuser(
      `UPDATE app.staff_user SET status = 'deactivated' WHERE id = $1`,
      [link?.staffId],
    );
    expect(await findLinkedStaff(testDatabase(), authUserId, "t")).toEqual(
      link,
    );
    expect(await findLinkedStaff(testDatabase(), randomUUID(), "t")).toBeNull();
  });
});

describe("the sign-in boundary", () => {
  it("lets a system transaction with no organisation read and write no table", async () => {
    const orgId = await createOrganisation();
    await createStaff(orgId);
    await createInvitation(orgId, uniqueEmail("hidden"), [
      await createRole(orgId, "owner", [["staff.read", null]]),
    ]);
    const seen = await asSystem(
      testDatabase(),
      "sign_in",
      { orgId: null, interface: "screen", requestId: "t" },
      async (tx) => {
        const result = await tx.execute(sql`
          SELECT (SELECT count(*) FROM app.staff_user)::integer AS staff,
                 (SELECT count(*) FROM app.invitation)::integer AS invitations,
                 (SELECT count(*) FROM app.organisation)::integer AS organisations
        `);
        return result.rows[0];
      },
    );
    expect(seen).toEqual({ staff: 0, invitations: 0, organisations: 0 });
  });

  it("does not let staff run the sign-in functions", async () => {
    const orgId = await createOrganisation();
    const actor = await actorFor(orgId, await createStaff(orgId));
    const attempt = withActor(testDatabase(), actor, (tx) =>
      tx.execute(sql`SELECT * FROM app.identity_staff(${randomUUID()}::uuid)`),
    );
    await expect(attempt).rejects.toMatchObject({ code: "not_found" });
  });

  it("counts sign-in attempts without an organisation, and nothing else", async () => {
    const context = {
      orgId: null,
      interface: "screen" as const,
      requestId: "t",
    };
    const address = `203.0.113.${Math.floor(Math.random() * 250)}`;
    for (let attempt = 0; attempt < RATE_LIMITS.signIn.limit; attempt += 1) {
      await enforceRateLimit(
        testDatabase(),
        RATE_LIMITS.signIn,
        address,
        context,
      );
    }
    await expect(
      enforceRateLimit(testDatabase(), RATE_LIMITS.signIn, address, context),
    ).rejects.toMatchObject({ code: "rate_limited" });

    await expect(
      enforceRateLimit(
        testDatabase(),
        RATE_LIMITS.internalAction,
        address,
        context,
      ),
    ).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("invitation row security", () => {
  it("shows invitations to active colleagues in the organisation, and needs staff.manage to write", async () => {
    const orgId = await createOrganisation();
    const otherOrg = await createOrganisation();
    const role = await createRole(orgId, "owner", [["staff.read", null]]);
    await createInvitation(orgId, uniqueEmail("mine"), [role]);
    await createInvitation(otherOrg, uniqueEmail("theirs"), [
      await createRole(otherOrg, "owner", [["staff.read", null]]),
    ]);
    const colleague = await actorFor(orgId, await createStaff(orgId));
    const manager = await createStaff(orgId);
    await grantRole(
      orgId,
      manager,
      await createRole(orgId, "manager", [["staff.manage", null]]),
    );

    const visible = await withActor(testDatabase(), colleague, async (tx) =>
      Number(
        (
          await tx.execute(
            sql`SELECT count(*)::integer AS n FROM app.invitation`,
          )
        ).rows[0]?.n,
      ),
    );
    expect(visible).toBe(1);

    const values = {
      orgId,
      email: uniqueEmail("new"),
      roleIds: [role],
      expiresAt: new Date(Date.now() + 86_400_000),
    };
    await expect(
      withActor(testDatabase(), colleague, (tx) =>
        tx.insert(invitation).values(values),
      ),
    ).rejects.toMatchObject({ code: "not_found" });
    await withActor(testDatabase(), await actorFor(orgId, manager), (tx) =>
      tx.insert(invitation).values(values),
    );
    expect(await count("invitation", "email = $1", [values.email])).toBe(1);
  });
});
