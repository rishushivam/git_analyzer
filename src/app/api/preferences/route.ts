import { z } from "zod";
import { guardMutation } from "@/platform/auth/request-guard";
import { savePreferenceRequestSchema, writePreferenceProfile } from "@/modules/preferences/server";

export async function PUT(request: Request): Promise<Response> {
  const failure = await guardMutation(request);
  if (failure) return Response.json(failure, { status: failure.status });

  const parsed = savePreferenceRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: "Check the preference fields and try again.", issues: z.flattenError(parsed.error).fieldErrors }, { status: 400 });
  }
  try {
    const profile = await writePreferenceProfile(parsed.data.profile, parsed.data.intent === "discover");
    return Response.json({ profile });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ message: "Complete all five preferences before discovery.", issues: z.flattenError(error).fieldErrors }, { status: 422 });
    }
    if (error instanceof Error && error.message === "PROFILE_CHANGED") {
      return Response.json({ message: "These preferences changed in another tab. Refresh before saving again." }, { status: 409 });
    }
    throw error;
  }
}

