import type { StaffActor } from "@/core/kernel/actor";
import { runQuery } from "@/core/kernel/pipeline";
import { accountGet, type AccountView } from "@/core/modules/access/account";
import { getDatabase } from "@/server/db/client";
import { createPipelineDeps } from "@/server/pipeline-deps";

// Server-rendered pages load their first view by calling queries directly, through the same
// pipeline as the query endpoint (ARCHITECTURE §6.1).
export function loadAccount(actor: StaffActor): Promise<AccountView> {
  return runQuery(
    accountGet,
    { actor, params: {} },
    createPipelineDeps(getDatabase()),
  );
}
