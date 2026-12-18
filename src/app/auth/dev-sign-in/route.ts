import { handleDevSignIn } from "@/server/auth/sign-in-flow";

export function POST(request: Request): Promise<Response> {
  return handleDevSignIn(request);
}
