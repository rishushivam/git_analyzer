import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDiscoveryScreen } from "@/modules/discovery/server";
import { requireCompletePreferences } from "@/modules/preferences/server";
import { DiscoverView } from "./discover-view";

export const metadata: Metadata = { title: "Discover" };

export default async function DiscoverPage() {
  try {
    await requireCompletePreferences();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("PREFERENCES_INCOMPLETE:")) redirect("/preferences");
    throw error;
  }
  return <DiscoverView initialScreen={await getDiscoveryScreen()} />;
}

