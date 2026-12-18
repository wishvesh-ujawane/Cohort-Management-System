import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieOptions } from "@/server/auth/cookies";
import { defaultAuthOptions } from "@/server/auth/options";
import { logEvent } from "@/server/log";

// Runs before every admin request. Supabase rotates refresh tokens, and a page cannot write
// cookies, so an expiring session is renewed here, once, and the new cookies reach both the page
// and the browser. It authorises nothing: every page and endpoint resolves the caller itself.
export async function refreshSession(
  request: NextRequest,
): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const options = defaultAuthOptions();
  if (options.mode === "development") {
    return response;
  }
  try {
    await options.provider().refreshSession({
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        for (const cookie of cookies) {
          request.cookies.set(cookie.name, cookie.value);
        }
        response = NextResponse.next({ request });
        for (const cookie of cookies) {
          response.cookies.set(
            cookie.name,
            cookie.value,
            sessionCookieOptions(cookie.options),
          );
        }
        response.headers.set("Cache-Control", "private, no-store");
      },
    });
  } catch (error) {
    logEvent("warn", "session_refresh_failed", {
      errorName: error instanceof Error ? error.name : typeof error,
    });
  }
  return response;
}
