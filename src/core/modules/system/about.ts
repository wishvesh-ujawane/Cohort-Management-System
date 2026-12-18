import { z } from "zod";
import { ANY_STAFF, defineQuery } from "@/core/kernel/definitions";

// The port this module needs: the release the deployment is running.
export interface ReleaseInfo {
  version: string;
}

export interface SystemStore {
  release: ReleaseInfo;
}

const params = z.strictObject({});

// PRD SET-11: every deployment shows its version. Release notes join it with the release process.
export const systemAbout = defineQuery<
  typeof params,
  { version: string },
  SystemStore
>({
  name: "system.about",
  params,
  permission: ANY_STAFF,
  description: "The product version this deployment is running.",
  handler: async ({ store }) => ({ version: store.release.version }),
});
