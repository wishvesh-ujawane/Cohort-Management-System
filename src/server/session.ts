import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { StaffActor } from "@/core/kernel/actor";
import { requestCookies, type CookieJar } from "@/server/auth/cookies";
import { DEV_SESSION_COOKIE, readDevSession } from "@/server/auth/dev-session";
import type { SessionIdentity } from "@/server/auth/identity";
import { defaultAuthOptions, type AuthOptions } from "@/server/auth/options";
import { findLinkedStaff } from "@/server/db/sign-in-store";
import { loadStaffActor } from "@/server/db/staff-actor";

// Resolves the signed-in staff member on every request (API §3.1): the session first, then the
// staff record, roles and assurance level from the database. Nothing is cached between requests,
// so a deactivation or an ended session takes effect on the next one (PRD ACC-04).

export function readSessionIdentity(
  jar: CookieJar,
  options: AuthOptions,
): Promise<SessionIdentity | null> {
  if (options.mode === "development") {
    const value = jar
      .getAll()
      .find((cookie) => cookie.name === DEV_SESSION_COOKIE)?.value;
    return Promise.resolve(readDevSession(value));
  }
  return options.provider().readSession(jar);
}

async function resolve(
  jar: CookieJar,
  requestId: string,
  options: AuthOptions,
): Promise<StaffActor | null> {
  const identity = await readSessionIdentity(jar, options);
  if (!identity) {
    return null;
  }
  const link = await findLinkedStaff(
    options.database,
    identity.authUserId,
    requestId,
  );
  if (!link) {
    return null;
  }
  return loadStaffActor(options.database, {
    ...link,
    aal: identity.aal,
    requestId,
  });
}

// For the internal endpoints and the sign-in routes.
export function resolveStaffActor(
  request: Request,
  requestId: string,
  options: AuthOptions = defaultAuthOptions(),
): Promise<StaffActor | null> {
  return resolve({ getAll: () => requestCookies(request) }, requestId, options);
}

// For server-rendered pages, which read the request's cookies through Next.js.
export async function resolvePageActor(): Promise<StaffActor | null> {
  const store = await cookies();
  return resolve(
    { getAll: () => store.getAll() },
    randomUUID(),
    defaultAuthOptions(),
  );
}
