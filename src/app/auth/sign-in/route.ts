import { handleSignInStart } from "@/server/auth/sign-in-flow";

export function GET(request: Request): Promise<Response> {
  return handleSignInStart(request);
}
