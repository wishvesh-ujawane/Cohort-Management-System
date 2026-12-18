import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AppError } from "@/core/kernel/errors";
import { RATE_LIMITS } from "@/core/kernel/rate-limit";
import {
  collectingJar,
  expiredCookie,
  redirectTo,
  type CookieToSet,
} from "@/server/auth/cookies";
import {
  DEV_SESSION_COOKIE,
  DEV_SESSION_SECONDS,
  devAuthUserId,
  isDevSignInEnabled,
  issueDevSession,
} from "@/server/auth/dev-session";
import { defaultAuthOptions, type AuthOptions } from "@/server/auth/options";
import { acceptSignIn, type StaffLink } from "@/server/db/sign-in-store";
import { loadStaffActor } from "@/server/db/staff-actor";
import { getEnv } from "@/server/env";
import { logEvent } from "@/server/log";
import { enforceRateLimit } from "@/server/rate-limiter";

// The sign-in routes (API §3.1). Each answers with a redirect: to the page the person wanted, or
// back to the sign-in page with a reason code that the page turns into wording.

export const SIGN_IN_ERRORS = [
  "no_access",
  "rate_limited",
  "unavailable",
  "failed",
] as const;
export type SignInError = (typeof SIGN_IN_ERRORS)[number];

export const AFTER_SIGN_IN = "/account";
const MAX_FORM_BYTES = 4 * 1024;

// Only a path on this host, never another site: "//host" and "/\host" are refused, and the
// sign-in routes themselves would loop.
export function safeNextPath(value: string | null | undefined): string {
  if (
    !value ||
    !/^\/(?![/\\])[A-Za-z0-9\-._~/?=&%]*$/.test(value) ||
    value.startsWith("/auth/") ||
    value.startsWith("/sign-in")
  ) {
    return AFTER_SIGN_IN;
  }
  return value;
}

function signInPage(
  error: SignInError,
  next: string,
  status: 302 | 303,
  cookies: CookieToSet[] = [],
): Response {
  const query = new URLSearchParams({ error });
  if (next !== AFTER_SIGN_IN) {
    query.set("next", next);
  }
  return redirectTo(`/sign-in?${query.toString()}`, status, cookies);
}

function plainStatus(status: 403 | 404): Response {
  return new Response(null, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// A form post must come from the admin host itself (API §3.2).
function isSameOrigin(request: Request): boolean {
  return (
    request.headers.get("Origin") === new URL(getEnv().APP_BASE_URL).origin
  );
}

// On Vercel the first X-Forwarded-For entry is set by the platform, not the caller.
function clientAddress(request: Request): string {
  return (
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "local"
  );
}

// 10 attempts in 15 minutes per network address, counted before any organisation is known
// (API §13).
async function limitSignIn(
  request: Request,
  options: AuthOptions,
  requestId: string,
): Promise<SignInError | null> {
  try {
    await enforceRateLimit(
      options.database,
      RATE_LIMITS.signIn,
      clientAddress(request),
      { orgId: null, interface: "screen", requestId },
    );
    return null;
  } catch (error) {
    return error instanceof AppError && error.code === "rate_limited"
      ? "rate_limited"
      : "unavailable";
  }
}

async function isActive(
  options: AuthOptions,
  link: StaffLink | null,
  requestId: string,
): Promise<boolean> {
  if (!link) {
    return false;
  }
  const actor = await loadStaffActor(options.database, {
    ...link,
    aal: "aal1",
    requestId,
  });
  return actor !== null;
}

function failureCode(error: unknown, requestId: string): SignInError {
  if (error instanceof AppError && error.code === "unavailable") {
    return "unavailable";
  }
  logEvent("error", "sign_in_failed", {
    requestId,
    errorName: error instanceof Error ? error.name : typeof error,
  });
  return "failed";
}

// GET /auth/sign-in: starts Google sign-in. Locally there is no Google; the sign-in page shows the
// development sign-in instead.
export async function handleSignInStart(
  request: Request,
  options: AuthOptions = defaultAuthOptions(),
): Promise<Response> {
  const next = safeNextPath(new URL(request.url).searchParams.get("next"));
  if (options.mode === "development") {
    return redirectTo(`/sign-in?next=${encodeURIComponent(next)}`, 302);
  }
  const requestId = randomUUID();
  const limited = await limitSignIn(request, options, requestId);
  if (limited) {
    return signInPage(limited, next, 302);
  }
  const { jar, written } = collectingJar(request);
  try {
    const callback = new URL("/auth/callback", getEnv().APP_BASE_URL);
    callback.searchParams.set("next", next);
    const providerUrl = await options
      .provider()
      .startSignIn(jar, callback.toString());
    return redirectTo(providerUrl, 302, written);
  } catch (error) {
    return signInPage(failureCode(error, requestId), next, 302);
  }
}

// GET /auth/callback: exchanges Google's code for a session, then accepts the invitation or links
// the staff record. An account with no access keeps no session; one with no staff record at all is
// removed from Supabase Auth, the fallback if the sign-in hook fails (ARCHITECTURE §20, item 4).
export async function handleSignInCallback(
  request: Request,
  options: AuthOptions = defaultAuthOptions(),
): Promise<Response> {
  if (options.mode === "development") {
    return plainStatus(404);
  }
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const requestId = randomUUID();
  const limited = await limitSignIn(request, options, requestId);
  if (limited) {
    return signInPage(limited, next, 302);
  }
  if (!code) {
    return signInPage("failed", next, 302);
  }

  const provider = options.provider();
  const { jar, written } = collectingJar(request);
  try {
    const identity = await provider.completeSignIn(jar, code);
    if (!identity) {
      return signInPage("failed", next, 302, written);
    }
    const link = await acceptSignIn(options.database, identity, requestId);
    if (await isActive(options, link, requestId)) {
      return redirectTo(next, 302, written);
    }
    await provider.endSession(jar);
    if (!link) {
      await provider.removeIdentity(identity.authUserId);
    }
    return signInPage("no_access", next, 302, written);
  } catch (error) {
    await provider.endSession(jar);
    return signInPage(failureCode(error, requestId), next, 302, written);
  }
}

// POST /auth/sign-out: ends this session and clears the cookie.
export async function handleSignOut(
  request: Request,
  options: AuthOptions = defaultAuthOptions(),
): Promise<Response> {
  if (!isSameOrigin(request)) {
    return plainStatus(403);
  }
  const { jar, written } = collectingJar(request);
  if (options.mode === "development") {
    written.push(expiredCookie(DEV_SESSION_COOKIE));
  } else {
    await options.provider().endSession(jar);
  }
  return redirectTo("/sign-in?notice=signed_out", 303, written);
}

const devSignInForm = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  aal: z.enum(["aal1", "aal2"]),
  next: z.string().optional(),
});

// POST /auth/dev-sign-in: the development stand-in for Google (ARCHITECTURE §14.4). It does not
// exist outside development and test. It applies the same invitation and staff rules as Google.
export async function handleDevSignIn(
  request: Request,
  options: AuthOptions = defaultAuthOptions(),
): Promise<Response> {
  if (options.mode !== "development" || !isDevSignInEnabled()) {
    return plainStatus(404);
  }
  if (!isSameOrigin(request)) {
    return plainStatus(403);
  }
  const requestId = randomUUID();
  const limited = await limitSignIn(request, options, requestId);
  if (limited) {
    return signInPage(limited, AFTER_SIGN_IN, 303);
  }
  if (Number(request.headers.get("Content-Length") ?? "0") > MAX_FORM_BYTES) {
    return signInPage("failed", AFTER_SIGN_IN, 303);
  }
  let form: z.output<typeof devSignInForm>;
  try {
    form = devSignInForm.parse(
      Object.fromEntries((await request.formData()).entries()),
    );
  } catch {
    return signInPage("failed", AFTER_SIGN_IN, 303);
  }
  const next = safeNextPath(form.next);
  try {
    const authUserId = devAuthUserId(form.email);
    const link = await acceptSignIn(
      options.database,
      { authUserId, email: form.email, displayName: "" },
      requestId,
    );
    if (!(await isActive(options, link, requestId))) {
      return signInPage("no_access", next, 303);
    }
    return redirectTo(next, 303, [
      {
        name: DEV_SESSION_COOKIE,
        value: issueDevSession(authUserId, form.aal),
        options: { maxAge: DEV_SESSION_SECONDS },
      },
    ]);
  } catch (error) {
    return signInPage(failureCode(error, requestId), next, 303);
  }
}
