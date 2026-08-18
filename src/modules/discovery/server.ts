import { getEnvironment } from "@/platform/config/env";
import { requireCompletePreferences } from "@/modules/preferences/server";
import { executeDiscoveryRun } from "./internal/discovery-run";
import { readDiscoveryScreen } from "./internal/screen-query";

export { discoveryRecipes } from "./internal/recipes";
export type { DiscoveryCandidateDto, DiscoveryScreenDto } from "./internal/screen-query";

export async function startDiscovery(): Promise<string> {
  const preferences = await requireCompletePreferences();
  return executeDiscoveryRun(preferences);
}

export async function getDiscoveryScreen() {
  return readDiscoveryScreen(Boolean(getEnvironment().GITHUB_TOKEN));
}

