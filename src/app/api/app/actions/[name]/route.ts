import { handleInternalRequest } from "@/server/http/internal-api";

export async function POST(
  request: Request,
  context: { params: Promise<{ name: string }> },
): Promise<Response> {
  const { name } = await context.params;
  return handleInternalRequest(request, "action", name);
}
