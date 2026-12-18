import { healthResponse } from "@/server/health";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return healthResponse();
}
