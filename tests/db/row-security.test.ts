import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { team } from "@db/schema/identity";
import { AppError } from "@/core/kernel/errors";
import { inActorTransaction, withActor } from "@/server/db/access";
import {
  actorFor,
  closeTestDatabase,
  count,
  createOrganisation,
  createRole,
  createStaff,
  createTeam,
  grantRole,
  superuser,
  testDatabase,
} from "./helpers";

afterAll(closeTestDatabase);

async function visibleStaff(orgId: string, staffId: string): Promise<number> {
  const actor = await actorFor(orgId, staffId);
  return withActor(testDatabase(), actor, async (tx) => {
    const result = await tx.execute(
      sql`SELECT count(*)::integer AS n FROM app.staff_user`,
    );
    return Number(result.rows[0]?.n);
  });
}

describe("row-level security", () => {
  let orgA: string;
  let orgB: string;
  let owner: string;
  let counsellor: string;

  beforeAll(async () => {
    orgA = await createOrganisation();
    orgB = await createOrganisation();
    owner = await createStaff(orgA);
    counsellor = await createStaff(orgA);
    await createStaff(orgB);
    const ownerRole = await createRole(orgA, "owner", [
      ["staff.read", null],
      ["staff.manage", null],
      ["roles.manage", null],
      ["audit.read", null],
    ]);
    await grantRole(orgA, owner, ownerRole);
  });

  it("shows nothing when no actor is set, and raises no error", async () => {
    const client = await testDatabase().pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE app_user");
      const staff = await client.query(
        "SELECT count(*)::integer AS n FROM app.staff_user",
      );
      const orgs = await client.query(
        "SELECT count(*)::integer AS n FROM app.organisation",
      );
      const permissions = await client.query(
        "SELECT count(*)::integer AS n FROM app.permission",
      );
      await client.query("COMMIT");
      expect([staff.rows[0].n, orgs.rows[0].n, permissions.rows[0].n]).toEqual([
        0, 0, 0,
      ]);
    } finally {
      client.release();
    }
  });

  it("denies, without an error, on a connection whose earlier transaction set the actor", async () => {
    const client = await testDatabase().pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT set_config('app.org_id', $1, true), set_config('app.staff_id', $2, true)",
        [orgA, owner],
      );
      await client.query("COMMIT");
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE app_user");
      const setting = await client.query(
        "SELECT current_setting('app.org_id', true) AS value",
      );
      const staff = await client.query(
        "SELECT count(*)::integer AS n FROM app.staff_user",
      );
      await client.query("COMMIT");
      expect(setting.rows[0].value).toBe("");
      expect(staff.rows[0].n).toBe(0);
    } finally {
      client.release();
    }
  });

  it("shows active staff their own organisation only", async () => {
    expect(await visibleStaff(orgA, counsellor)).toBe(2);
  });

  it("shows a deactivated staff member nothing on the next request", async () => {
    const leaver = await createStaff(orgA);
    const actor = await actorFor(orgA, leaver);
    await superuser(
      `UPDATE app.staff_user SET status = 'deactivated' WHERE id = $1`,
      [leaver],
    );
    const seen = await withActor(testDatabase(), actor, async (tx) => {
      const result = await tx.execute(
        sql`SELECT count(*)::integer AS n FROM app.staff_user`,
      );
      return Number(result.rows[0]?.n);
    });
    expect(seen).toBe(0);
  });

  it("ends support access at its expiry", async () => {
    const support = await createStaff(orgA, {
      accessExpiresAt: new Date(Date.now() - 1000),
    });
    const seen = await inActorTransaction(
      testDatabase(),
      "app_user",
      {
        orgId: orgA,
        staffId: support,
        actorKind: "staff",
        interface: "screen",
        aal: "aal1",
        requestId: "t",
      },
      async (tx) =>
        Number(
          (
            await tx.execute(
              sql`SELECT count(*)::integer AS n FROM app.staff_user`,
            )
          ).rows[0]?.n,
        ),
    );
    expect(seen).toBe(0);
  });

  it("refuses a write without the permission, answering as not found", async () => {
    const actor = await actorFor(orgA, counsellor);
    const attempt = withActor(testDatabase(), actor, (tx) =>
      tx.insert(team).values({ orgId: orgA, name: "Blocked team" }),
    );
    await expect(attempt).rejects.toMatchObject({ code: "not_found" });
    expect(await count("team", "name = $1", ["Blocked team"])).toBe(0);
  });

  it("allows the write with the permission, but never into another organisation", async () => {
    const actor = await actorFor(orgA, owner);
    await withActor(testDatabase(), actor, (tx) =>
      tx.insert(team).values({ orgId: orgA, name: "Allowed team" }),
    );
    expect(await count("team", "name = $1", ["Allowed team"])).toBe(1);

    const crossOrg = withActor(testDatabase(), actor, (tx) =>
      tx.insert(team).values({ orgId: orgB, name: "Other organisation team" }),
    );
    await expect(crossOrg).rejects.toBeInstanceOf(AppError);
    expect(await count("team", "name = $1", ["Other organisation team"])).toBe(
      0,
    );
  });

  it("does not let an update move a row out of the organisation", async () => {
    const teamId = await createTeam(orgA, "Movable team");
    const actor = await actorFor(orgA, owner);
    const move = withActor(testDatabase(), actor, (tx) =>
      tx.execute(
        sql`UPDATE app.team SET org_id = ${orgB} WHERE id = ${teamId}`,
      ),
    );
    await expect(move).rejects.toBeInstanceOf(AppError);
    expect(await count("team", "id = $1 AND org_id = $2", [teamId, orgA])).toBe(
      1,
    );
  });
});

describe("record scope helpers", () => {
  let orgId: string;
  let teamA: string;
  let me: string;
  let teammate: string;
  let outsider: string;

  async function scopeOf(staffId: string, ownerId: string) {
    const actor = await actorFor(orgId, staffId);
    return withActor(testDatabase(), actor, async (tx) => {
      const result = await tx.execute(
        sql`SELECT app.scope_for('test.scoped') AS scope, app.in_scope('test.scoped', ${ownerId}::uuid) AS in_scope`,
      );
      return result.rows[0];
    });
  }

  beforeAll(async () => {
    await superuser(
      `INSERT INTO app.permission (key, module, risk_class, scoped, requires_aal2, description)
       VALUES ('test.scoped', 'test', 'read', true, false, 'Scoped permission used by tests only')
       ON CONFLICT (key) DO NOTHING`,
    );
    orgId = await createOrganisation();
    teamA = await createTeam(orgId, "Team A");
    me = await createStaff(orgId, { teamId: teamA });
    teammate = await createStaff(orgId, { teamId: teamA });
    outsider = await createStaff(orgId);
  });

  it("limits own scope to the staff member's records", async () => {
    await grantRole(
      orgId,
      me,
      await createRole(orgId, "own-role", [["test.scoped", "own"]]),
    );
    expect(await scopeOf(me, me)).toEqual({ scope: "own", in_scope: true });
    expect(await scopeOf(me, teammate)).toEqual({
      scope: "own",
      in_scope: false,
    });
  });

  it("takes the widest scope across roles, and covers the team", async () => {
    await grantRole(
      orgId,
      me,
      await createRole(orgId, "team-role", [["test.scoped", "team"]]),
    );
    expect(await scopeOf(me, teammate)).toEqual({
      scope: "team",
      in_scope: true,
    });
    expect(await scopeOf(me, outsider)).toEqual({
      scope: "team",
      in_scope: false,
    });
  });

  it("ignores archived roles", async () => {
    await grantRole(
      orgId,
      me,
      await createRole(orgId, "archived-all", [["test.scoped", "all"]], {
        archived: true,
      }),
    );
    expect(await scopeOf(me, outsider)).toEqual({
      scope: "team",
      in_scope: false,
    });
  });

  it("rejects a scoped grant without a scope", async () => {
    const attempt = createRole(orgId, "broken-role", [["test.scoped", null]]);
    await expect(attempt).rejects.toThrow(/needs a scope/);
  });
});
