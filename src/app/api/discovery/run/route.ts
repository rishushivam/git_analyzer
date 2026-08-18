import { GitHubRequestError } from "@/platform/github/gateway";
import { guardMutation } from "@/platform/auth/request-guard";
import { startDiscovery } from "@/modules/discovery/server";

export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  const failure = await guardMutation(request);
  if (failure) return Response.json(failure, { status: failure.status });
  try {
    const runId = await startDiscovery();
    return Response.json({ runId });
  } catch (error) {
    if (error instanceof GitHubRequestError) {
      return Response.json({ code: error.code, message: error.message, retryAt: error.retryAt?.toISOString() || null }, { status: error.status });
    }
    if (error instanceof Error && error.message.startsWith("PREFERENCES_INCOMPLETE:")) {
      return Response.json({ code: "PREFERENCES_INCOMPLETE", message: "Save all five preferences before discovery." }, { status: 422 });
    }
    return Response.json({ code: "DISCOVERY_FAILED", message: "Discovery stopped. The failed run is saved with its reason." }, { status: 500 });
  }
}

