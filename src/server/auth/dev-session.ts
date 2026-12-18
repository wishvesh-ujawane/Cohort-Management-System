import {
  createHash,
  createHmac,
  hkdfSync,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import type { Aal } from "@/core/kernel/actor";
import type { SessionIdentity } from "@/server/auth/identity";
import { getEnv } from "@/server/env";

// The local stand-in for Supabase Auth (ARCHITECTURE §14.4): a signed, short-lived cookie naming
// an identity. It works only when APP_ENV is development or test, which the environment check
// refuses on any hosted deployment (ARCHITECTURE §9.1).

export const DEV_SESSION_COOKIE = "dev_session";
export const DEV_SESSION_SECONDS = 8 * 60 * 60;

const payload = z.strictObject({
  sub: z.uuid(),
  aal: z.enum(["aal1", "aal2"]),
  sid: z.uuid(),
  exp: z.number().int().positive(),
});

export function isDevSignInEnabled(): boolean {
  const { APP_ENV } = getEnv();
  return APP_ENV === "development" || APP_ENV === "test";
}

// Derived from the local lookup-hash key, so the stand-in needs no variable of its own.
function sign(body: string): Buffer {
  const key = Buffer.from(
    hkdfSync(
      "sha256",
      getEnv().LOOKUP_HASH_KEY,
      Buffer.alloc(0),
      "dev-session-cookie",
      32,
    ),
  );
  return createHmac("sha256", key).update(body).digest();
}

// The same email always gives the same identity, as a Google account would.
export function devAuthUserId(email: string): string {
  const bytes = createHash("sha256")
    .update(`dev-identity:${email.trim().toLowerCase()}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function issueDevSession(
  authUserId: string,
  aal: Aal,
  now: Date = new Date(),
): string {
  if (!isDevSignInEnabled()) {
    throw new Error(
      "The development sign-in exists only in development and test",
    );
  }
  const body = Buffer.from(
    JSON.stringify({
      sub: authUserId,
      aal,
      sid: randomUUID(),
      exp: Math.floor(now.getTime() / 1000) + DEV_SESSION_SECONDS,
    }),
  ).toString("base64url");
  return `${body}.${sign(body).toString("base64url")}`;
}

export function readDevSession(
  value: string | undefined,
  now: Date = new Date(),
): SessionIdentity | null {
  if (value === undefined || !isDevSignInEnabled()) {
    return null;
  }
  const [body, signature, ...rest] = value.split(".");
  if (!body || !signature || rest.length > 0) {
    return null;
  }
  const expected = sign(body);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const parsed = payload.safeParse(json);
  if (!parsed.success || parsed.data.exp <= now.getTime() / 1000) {
    return null;
  }
  return { authUserId: parsed.data.sub, aal: parsed.data.aal };
}
