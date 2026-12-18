import type { AccessStore } from "@/core/modules/access/account";
import type { SystemStore } from "@/core/modules/system/about";
import type { PipelineDeps } from "@/core/kernel/pipeline";
import { withActor, type Transaction } from "@/server/db/access";
import { createAccountStore } from "@/server/db/account-store";
import type { Database } from "@/server/db/client";
import { createKernelStore } from "@/server/db/kernel-store";
import { appVersion } from "@/server/release";

// Everything a handler can reach inside its transaction: the union of the ports the core modules
// declare. Each module adds its port here as it arrives.
export interface ServerStore extends SystemStore, AccessStore {
  tx: Transaction;
}

export function createPipelineDeps(
  database: Database,
): PipelineDeps<ServerStore> {
  return {
    runInTransaction: (actor, work) =>
      withActor(database, actor, (tx) =>
        work({
          kernel: createKernelStore(tx),
          store: {
            tx,
            release: { version: appVersion() },
            account: createAccountStore(tx),
          },
        }),
      ),
    recordDenied: (actor, actionName) =>
      withActor(database, actor, (tx) =>
        createKernelStore(tx).recordAudit({ actionName, outcome: "denied" }),
      ),
  };
}
