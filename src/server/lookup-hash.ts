import { createHmac } from "node:crypto";
import { getEnv } from "@/server/env";

// Keyed hash for rate-limit buckets and lookups, so no raw address, token or identifier is stored
// (DATABASE §10.3).
export function lookupHash(value: string): string {
  return createHmac("sha256", getEnv().LOOKUP_HASH_KEY)
    .update(value)
    .digest("hex");
}
