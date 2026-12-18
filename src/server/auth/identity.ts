import type { Aal } from "@/core/kernel/actor";
import type { CookieJar } from "@/server/auth/cookies";

// Who the session cookie says is signed in, before the staff record is looked up. On hosted
// deployments Supabase Auth with Google proves it; in development and test the development
// sign-in stands in for it (ARCHITECTURE §9.1, §14.4).
export interface SessionIdentity {
  authUserId: string;
  aal: Aal;
}

// An identity the provider has verified at sign-in. The email comes from Google, never from
// what the person typed.
export interface ProviderIdentity {
  authUserId: string;
  email: string;
  displayName: string;
}

export interface IdentityProvider {
  // The provider's sign-in address. Cookies the flow needs, such as the PKCE verifier, go to the jar.
  startSignIn(jar: CookieJar, callbackUrl: string): Promise<string>;
  // Exchanges the callback code for a session written to the jar. Null when the code is refused.
  completeSignIn(
    jar: CookieJar,
    code: string,
  ): Promise<ProviderIdentity | null>;
  // Null when there is no valid, unended session.
  readSession(jar: CookieJar): Promise<SessionIdentity | null>;
  // Renews an expiring session and writes the new cookies through the jar. Runs before rendering,
  // because pages cannot write cookies.
  refreshSession(jar: CookieJar): Promise<void>;
  // Ends the session at the provider and clears its cookies through the jar. Never throws.
  endSession(jar: CookieJar): Promise<void>;
  // Removes a provider account that has no staff record (ARCHITECTURE §20, item 4). Never throws.
  removeIdentity(authUserId: string): Promise<void>;
}
