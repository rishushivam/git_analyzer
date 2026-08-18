import { deleteActiveSession } from "@/platform/auth/session";
import { guardMutation } from "@/platform/auth/request-guard";

export async function POST(request: Request): Promise<Response> {
  const failure = await guardMutation(request);
  if (failure) return Response.json(failure, { status: failure.status });
  await deleteActiveSession();
  return Response.json({ ok: true });
}

