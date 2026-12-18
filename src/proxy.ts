import type { NextRequest } from "next/server";
import { refreshSession } from "@/server/auth/refresh";

export function proxy(request: NextRequest) {
  return refreshSession(request);
}

// Everything except static assets and the health check, which carry no session.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/health).*)"],
};
