import { sql } from "drizzle-orm";
import { z } from "zod";
import { asSystem } from "@/server/db/access";
import type { Database } from "@/server/db/client";

// The two sign-in functions (DATABASE §8.6), called in a system transaction with no organisation:
// before sign-in nothing else is reachable.

export interface StaffLink {
  orgId: string;
  staffId: string;
}

const linkRow = z.object({ org_id: z.uuid(), staff_id: z.uuid() });

function toLink(rows: unknown[]): StaffLink | null {
  const [row] = rows;
  if (row === undefined) {
    return null;
  }
  const parsed = linkRow.parse(row);
  return { orgId: parsed.org_id, staffId: parsed.staff_id };
}

// The staff record linked to a signed-in identity, active or not. Whether the person may act is
// decided afterwards from the membership tables (loadStaffActor).
export function findLinkedStaff(
  database: Database,
  authUserId: string,
  requestId: string,
): Promise<StaffLink | null> {
  return asSystem(
    database,
    "sign_in",
    { orgId: null, interface: "screen", requestId },
    async (tx) =>
      toLink(
        (
          await tx.execute(
            sql`SELECT org_id, staff_id FROM app.identity_staff(${authUserId}::uuid)`,
          )
        ).rows,
      ),
  );
}

export interface VerifiedIdentity {
  authUserId: string;
  // Verified by the identity provider; never typed by the person signing in on a hosted deployment.
  email: string;
  displayName: string;
}

// Accepts an open invitation or links an existing staff record on first sign-in. Returns null when
// the identity has no invitation and no staff record.
export function acceptSignIn(
  database: Database,
  identity: VerifiedIdentity,
  requestId: string,
): Promise<StaffLink | null> {
  return asSystem(
    database,
    "sign_in",
    { orgId: null, interface: "screen", requestId },
    async (tx) =>
      toLink(
        (
          await tx.execute(sql`
            SELECT org_id, staff_id
            FROM app.accept_sign_in(${identity.authUserId}::uuid, ${identity.email}, ${identity.displayName})
          `)
        ).rows,
      ),
  );
}
