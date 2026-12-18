import { z } from "zod";
import type { Aal } from "@/core/kernel/actor";
import { ANY_STAFF, defineQuery } from "@/core/kernel/definitions";
import { AppError } from "@/core/kernel/errors";

// The port this module needs: the signed-in staff member's own record.
export interface AccountProfile {
  displayName: string;
  email: string;
}

export interface AccessStore {
  account: {
    profile(staffId: string): Promise<AccountProfile | null>;
  };
}

export type AccountView = {
  displayName: string;
  email: string;
  assuranceLevel: Aal;
};

const params = z.strictObject({});

// The caller's own account (API §11.1). Preferences join it with account.updatePreferences.
export const accountGet = defineQuery<typeof params, AccountView, AccessStore>({
  name: "account.get",
  params,
  permission: ANY_STAFF,
  description:
    "The signed-in staff member's name, email and second sign-in step.",
  handler: async ({ actor, store }) => {
    const profile = await store.account.profile(actor.staffId);
    if (!profile) {
      throw new AppError("not_found");
    }
    return { ...profile, assuranceLevel: actor.aal };
  },
});
