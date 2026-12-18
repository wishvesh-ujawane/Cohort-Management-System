import {
  parseCookieHeader,
  serializeCookieHeader,
  type CookieOptions,
} from "@supabase/ssr";
import { getEnv } from "@/server/env";

export interface CookieValue {
  name: string;
  value: string;
}

export interface CookieToSet extends CookieValue {
  options: CookieOptions;
}

// Where the session cookies are read from and, when the response can carry them, written to.
export interface CookieJar {
  getAll(): CookieValue[];
  setAll?(cookies: CookieToSet[]): void;
}

// Every session cookie is HttpOnly, host-only on the admin host, SameSite=Lax and, over HTTPS,
// Secure (API §3.1). Applied to every write, whatever the library asked for.
export function sessionCookieOptions(
  options: CookieOptions = {},
): CookieOptions {
  const { domain: _hostOnly, ...rest } = options;
  return {
    ...rest,
    httpOnly: true,
    secure: new URL(getEnv().APP_BASE_URL).protocol === "https:",
    sameSite: "lax",
    path: "/",
  };
}

export function requestCookies(request: Request): CookieValue[] {
  return parseCookieHeader(request.headers.get("Cookie") ?? "").flatMap(
    (cookie) =>
      cookie.value === undefined
        ? []
        : [{ name: cookie.name, value: cookie.value }],
  );
}

// A jar over the request's cookies that keeps every write for the response. Reads see earlier
// writes, so a step that follows a sign-in sees the new session.
export function collectingJar(request: Request): {
  jar: CookieJar;
  written: CookieToSet[];
} {
  const written: CookieToSet[] = [];
  return {
    jar: {
      getAll: () => {
        const current = new Map(
          requestCookies(request).map((cookie) => [cookie.name, cookie.value]),
        );
        for (const cookie of written) {
          if (cookie.options.maxAge === 0 || cookie.value === "") {
            current.delete(cookie.name);
          } else {
            current.set(cookie.name, cookie.value);
          }
        }
        return [...current].map(([name, value]) => ({ name, value }));
      },
      setAll: (cookies) => {
        written.push(...cookies);
      },
    },
    written,
  };
}

export function expiredCookie(name: string): CookieToSet {
  return { name, value: "", options: { maxAge: 0 } };
}

// A relative path stays on the admin host; only the identity provider's sign-in address is
// absolute. The response is never cached, because it may carry a session cookie.
export function redirectTo(
  location: string,
  status: 302 | 303,
  cookies: CookieToSet[] = [],
): Response {
  const headers = new Headers({
    Location: new URL(location, getEnv().APP_BASE_URL).toString(),
    "Cache-Control": "private, no-store",
  });
  const finalWrites = new Map(cookies.map((cookie) => [cookie.name, cookie]));
  for (const cookie of finalWrites.values()) {
    headers.append(
      "Set-Cookie",
      serializeCookieHeader(
        cookie.name,
        cookie.value,
        sessionCookieOptions(cookie.options),
      ),
    );
  }
  return new Response(null, { status, headers });
}
