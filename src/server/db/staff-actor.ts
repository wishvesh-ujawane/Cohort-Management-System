import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Aal, Grant, Scope, StaffActor } from "@/core/kernel/actor";
import { inActorTransaction } from "@/server/db/access";
import type { Database } from "@/server/db/client";

const grantRow = z.object({
  key: z.string(),
  scope: z.enum(["own", "team", "all"]).nullable(),
  granted: z.boolean(),
  requires_aal2: z.boolean(),
});
const activeRow = z.object({ active: z.boolean() });

export interface StaffIdentity {
  orgId: string;
  staffId: string;
  aal: Aal;
  requestId: string;
}

// Builds the actor for a signed-in staff member on every request. Membership and grants are read
// through the helper functions each time, so a deactivation or a removed role takes effect on the
// next request (PRD ACC-04). Returns null when the staff record is not active.
export async function loadStaffActor(
  database: Database,
  identity: StaffIdentity,
): Promise<StaffActor | null> {
  return inActorTransaction(
    database,
    "app_user",
    { ...identity, actorKind: "staff", interface: "screen" },
    async (tx) => {
      const active = activeRow.parse(
        (await tx.execute(sql`SELECT app.is_active_staff() AS active`)).rows[0],
      );
      if (!active.active) {
        return null;
      }
      const rows = await tx.execute(sql`
        SELECT p.key, app.scope_for(p.key) AS scope, app.has_perm(p.key) AS granted, p.requires_aal2
        FROM app.permission p
      `);
      const grants = new Map<string, Grant>();
      for (const raw of rows.rows) {
        const row = grantRow.parse(raw);
        if (row.granted) {
          const scope: Scope | null = row.scope;
          grants.set(row.key, { scope, requiresAal2: row.requires_aal2 });
        }
      }
      return {
        kind: "staff",
        orgId: identity.orgId,
        staffId: identity.staffId,
        interface: "screen",
        aal: identity.aal,
        requestId: identity.requestId,
        grants,
      };
    },
  );
}
