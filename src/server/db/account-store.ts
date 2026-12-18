import { eq } from "drizzle-orm";
import { staffUser } from "@db/schema/identity";
import type { AccessStore } from "@/core/modules/access/account";
import type { Transaction } from "@/server/db/access";

// Runs inside the actor's transaction, so row security limits it to the caller's organisation.
export function createAccountStore(tx: Transaction): AccessStore["account"] {
  return {
    async profile(staffId) {
      const [row] = await tx
        .select({ displayName: staffUser.displayName, email: staffUser.email })
        .from(staffUser)
        .where(eq(staffUser.id, staffId));
      return row ?? null;
    },
  };
}
