import { handleSignInCallback } from "@/server/auth/sign-in-flow";

export function GET(request: Request): Promise<Response> {
  return handleSignInCallback(request);
}
