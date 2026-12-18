import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Aal, ActorInterface, StaffActor } from "@/core/kernel/actor";
import type { Database } from "@/server/db/client";
import { toAppError } from "@/server/db/errors";

export type Transaction = Parameters<
  Parameters<NodePgDatabase["transaction"]>[0]
>[0];

// The only two ways to reach application tables (ARCHITECTURE §8.1). Each opens one transaction,
// switches to a restricted role and sets the actor for row security and the kernel functions.
// The settings and the role reset when the transaction ends (DATABASE §2.3).

interface TransactionSettings {
  // Null only before sign-in, when no organisation is known: every table policy then denies.
  orgId: string | null;
  staffId: string | null;
  actorKind: "staff" | "system";
  interface: ActorInterface;
  aal: Aal | null;
  requestId: string;
}

const ROLES = { app_user: "app_user", app_system: "app_system" } as const;

export async function inActorTransaction<T>(
  database: Database,
  role: keyof typeof ROLES,
  settings: TransactionSettings,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  try {
    return await database.db.transaction(async (tx) => {
      await tx.execute(sql.raw(`SET LOCAL ROLE ${ROLES[role]}`));
      await tx.execute(sql`
        SELECT
          set_config('app.org_id', ${settings.orgId ?? ""}, true),
          set_config('app.staff_id', ${settings.staffId ?? ""}, true),
          set_config('app.actor_kind', ${settings.actorKind}, true),
          set_config('app.interface', ${settings.interface}, true),
          set_config('app.aal', ${settings.aal ?? ""}, true),
          set_config('app.request_id', ${settings.requestId}, true)
      `);
      return work(tx);
    });
  } catch (error) {
    throw toAppError(error);
  }
}

// As a staff member: row security applies as that person.
export function withActor<T>(
  database: Database,
  actor: StaffActor,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return inActorTransaction(
    database,
    "app_user",
    {
      orgId: actor.orgId,
      staffId: actor.staffId,
      actorKind: "staff",
      interface: actor.interface,
      aal: actor.aal,
      requestId: actor.requestId,
    },
    work,
  );
}

// As the system, limited to the organisation. Each caller names its reason; only the reasons
// listed here exist, so a new use of the system context is a visible change. Sign-in runs before
// any organisation is known, so its context has none: it can then reach only the sign-in
// functions and the sign-in rate-limit buckets (DATABASE §8.6).
export type SystemReason = "rate_limit" | "sign_in";

export interface SystemContext {
  orgId: string | null;
  interface: ActorInterface;
  requestId: string;
}

export function asSystem<T>(
  database: Database,
  _reason: SystemReason,
  context: SystemContext,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return inActorTransaction(
    database,
    "app_system",
    { ...context, staffId: null, actorKind: "system", aal: null },
    work,
  );
}

// Connectivity only: touches no table, so it needs no actor (API §10, health).
export async function pingDatabase(database: Database): Promise<boolean> {
  try {
    await database.pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
