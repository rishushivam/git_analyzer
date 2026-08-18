import { guardMutation } from "@/platform/auth/request-guard";
import { selectCandidateForAnalysis, selectCandidateSchema } from "@/modules/repositories/server";

export async function POST(request: Request): Promise<Response> {
  const failure = await guardMutation(request);
  if (failure) return Response.json(failure, { status: failure.status });
  const parsed = selectCandidateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Choose a valid repository candidate." }, { status: 400 });
  try {
    return Response.json(await selectCandidateForAnalysis(parsed.data.candidateId));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("CANDIDATE_")) {
      return Response.json({ message: "This candidate can no longer be pinned. Run discovery again." }, { status: 409 });
    }
    throw error;
  }
}

