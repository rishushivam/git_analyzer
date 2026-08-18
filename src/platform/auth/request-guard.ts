import { getEnvironment } from "@/platform/config/env";
import { REQUEST_TOKEN_HEADER } from "./constants";
import { getActiveSession } from "./session";
import { hashSecret, secretHashesMatch } from "./secret";

export type GuardFailure = {
  status: 401 | 403;
  code: "LOCKED" | "INVALID_ORIGIN" | "INVALID_REQUEST_TOKEN";
  message: string;
};

function sameConfiguredOrigin(request: Request): boolean {
  const configured = new URL(getEnvironment().APP_ORIGIN);
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  return (
    origin === configured.origin &&
    host === configured.host &&
    request.headers.get("sec-fetch-site") !== "cross-site"
  );
}

export async function guardMutation(request: Request): Promise<GuardFailure | null> {
  const session = await getActiveSession();
  if (!session) {
    return { status: 401, code: "LOCKED", message: "Unlock RepoForge to continue." };
  }
  if (!sameConfiguredOrigin(request)) {
    return { status: 403, code: "INVALID_ORIGIN", message: "This request did not come from RepoForge." };
  }
  const requestToken = request.headers.get(REQUEST_TOKEN_HEADER);
  if (!requestToken || !secretHashesMatch(hashSecret(requestToken), session.requestTokenHash)) {
    return { status: 403, code: "INVALID_REQUEST_TOKEN", message: "Refresh RepoForge and try again." };
  }
  return null;
}

export function guardUnlockRequest(request: Request): GuardFailure | null {
  if (!sameConfiguredOrigin(request)) {
    return { status: 403, code: "INVALID_ORIGIN", message: "Open RepoForge from its configured local address." };
  }
  return null;
}
