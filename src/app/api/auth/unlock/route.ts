import { z } from "zod";
import { createSession, setSessionCookies } from "@/platform/auth/session";
import { guardUnlockRequest } from "@/platform/auth/request-guard";
import { readLocalAccessSecret, secretsMatch } from "@/platform/auth/secret";

const unlockSchema = z.object({ secret: z.string().min(1) });

export async function POST(request: Request): Promise<Response> {
  const requestFailure = guardUnlockRequest(request);
  if (requestFailure) return Response.json(requestFailure, { status: requestFailure.status });

  const parsed = unlockSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Enter your local access secret." }, { status: 400 });

  let expected: string;
  try {
    expected = await readLocalAccessSecret();
  } catch (error) {
    const code = error instanceof Error ? error.message : "LOCAL_SECRET_INVALID";
    const message = code === "LOCAL_SECRET_MISSING"
      ? "Create your local access secret in the terminal first."
      : "The local access secret file is not secure. Run npm run secret to repair it.";
    return Response.json({ code, message }, { status: 503 });
  }

  if (!secretsMatch(parsed.data.secret, expected)) {
    return Response.json({ message: "That access secret is not correct." }, { status: 401 });
  }
  const session = await createSession();
  await setSessionCookies(session.sessionToken, session.requestToken);
  return Response.json({ ok: true });
}

