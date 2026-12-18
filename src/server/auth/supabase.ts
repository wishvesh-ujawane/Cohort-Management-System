import { createServerClient } from "@supabase/ssr";
import {
  createClient,
  isAuthRetryableFetchError,
  type AuthError,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { z } from "zod";
import { AppError } from "@/core/kernel/errors";
import {
  expiredCookie,
  sessionCookieOptions,
  type CookieJar,
} from "@/server/auth/cookies";
import type { IdentityProvider } from "@/server/auth/identity";
import { getEnv } from "@/server/env";
import { logEvent } from "@/server/log";

// Supabase Auth with Google (ARCHITECTURE §9.1, API §3.1). Used for sign-in only, never for tables
// (AD-1). The session lives in HttpOnly cookies, so scripts in the browser never see the tokens.

// Verification calls time out after 5 seconds (API §12.2, API-2).
const TIMEOUT_MS = 5000;

// Supabase names its cookies sb-<project>-auth-token, in chunks, plus a PKCE code verifier.
const SUPABASE_COOKIE_PREFIX = "sb-";

function timedFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  return fetch(input, {
    ...init,
    signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
}

function config() {
  const env = getEnv();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = env.SUPABASE_SECRET_KEY;
  // The environment check requires all three on every hosted deployment.
  if (!url || !publishableKey || !secretKey) {
    throw new Error("Supabase Auth is not configured");
  }
  return { url, publishableKey, secretKey };
}

function clientFor(jar: CookieJar): SupabaseClient {
  const { url, publishableKey } = config();
  const { setAll } = jar;
  return createServerClient(url, publishableKey, {
    cookies: setAll
      ? { getAll: () => jar.getAll(), setAll: (cookies) => setAll(cookies) }
      : { getAll: () => jar.getAll() },
    cookieOptions: sessionCookieOptions(),
    global: { fetch: timedFetch },
  });
}

// A provider outage is "unavailable", never "signed out" (PRD §3, principle 5). Any other
// refusal means there is no valid session.
function refusal(error: AuthError): null {
  if (isAuthRetryableFetchError(error)) {
    throw new AppError("unavailable");
  }
  return null;
}

const userMetadata = z.object({
  full_name: z.string().optional(),
  name: z.string().optional(),
});

export function supabaseIdentityProvider(): IdentityProvider {
  return {
    async startSignIn(jar, callbackUrl) {
      const { data, error } = await clientFor(jar).auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
          skipBrowserRedirect: true,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error || !data.url) {
        throw new AppError("unavailable");
      }
      return data.url;
    },

    async completeSignIn(jar, code) {
      const { data, error } =
        await clientFor(jar).auth.exchangeCodeForSession(code);
      if (error) {
        return refusal(error);
      }
      const { user } = data;
      // Google only, with an address Google has verified (PRD ACC-01).
      if (
        user.app_metadata.provider !== "google" ||
        !user.email ||
        !user.email_confirmed_at
      ) {
        return null;
      }
      const metadata = userMetadata.safeParse(user.user_metadata);
      const name = metadata.success
        ? (metadata.data.full_name ?? metadata.data.name)
        : undefined;
      return {
        authUserId: user.id,
        email: user.email,
        displayName: name ?? "",
      };
    },

    async readSession(jar) {
      const supabase = clientFor(jar);
      const claims = await supabase.auth.getClaims();
      if (claims.error) {
        return refusal(claims.error);
      }
      if (!claims.data) {
        return null;
      }
      // getClaims checks the token's signature and expiry. getUser also asks Supabase whether the
      // session still exists, so an ended session is refused on the next request (API §3.1, §12.1).
      const user = await supabase.auth.getUser();
      if (user.error) {
        return refusal(user.error);
      }
      if (user.data.user.id !== claims.data.claims.sub) {
        return null;
      }
      return {
        authUserId: user.data.user.id,
        aal: claims.data.claims.aal === "aal2" ? "aal2" : "aal1",
      };
    },

    async refreshSession(jar) {
      await clientFor(jar).auth.getClaims();
    },

    async endSession(jar) {
      try {
        const { error } = await clientFor(jar).auth.signOut({ scope: "local" });
        if (error) {
          logEvent("warn", "sign_out_provider_refused", {
            errorName: error.name,
          });
        }
      } catch (error) {
        logEvent("warn", "sign_out_provider_failed", {
          errorName: error instanceof Error ? error.name : typeof error,
        });
      }
      // Whatever the provider answered, this browser keeps no session cookie.
      jar.setAll?.(
        jar
          .getAll()
          .filter((cookie) => cookie.name.startsWith(SUPABASE_COOKIE_PREFIX))
          .map((cookie) => expiredCookie(cookie.name)),
      );
    },

    async removeIdentity(authUserId) {
      const { url, secretKey } = config();
      const admin = createClient(url, secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: timedFetch },
      });
      try {
        const { error } = await admin.auth.admin.deleteUser(authUserId);
        if (error) {
          logEvent("warn", "remove_identity_refused", {
            errorName: error.name,
          });
        }
      } catch (error) {
        logEvent("warn", "remove_identity_failed", {
          errorName: error instanceof Error ? error.name : typeof error,
        });
      }
    },
  };
}
