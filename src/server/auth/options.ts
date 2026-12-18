import { isDevSignInEnabled } from "@/server/auth/dev-session";
import type { IdentityProvider } from "@/server/auth/identity";
import { supabaseIdentityProvider } from "@/server/auth/supabase";
import { getDatabase, type Database } from "@/server/db/client";

// Development and test use the development sign-in; every hosted deployment uses Supabase Auth
// with Google (ARCHITECTURE §9.1). The environment decides; no setting can change it.
export interface AuthOptions {
  database: Database;
  mode: "development" | "hosted";
  provider: () => IdentityProvider;
}

export function defaultAuthOptions(): AuthOptions {
  return {
    database: getDatabase(),
    mode: isDevSignInEnabled() ? "development" : "hosted",
    provider: supabaseIdentityProvider,
  };
}
