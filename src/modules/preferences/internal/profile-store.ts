import { prisma } from "@/platform/database/prisma";
import type { PreferenceDraft } from "./schema";

const defaults: PreferenceDraft = {
  targetBuyerProblem: "Small service businesses coordinating work manually",
  strongestStack: "TypeScript · Next.js · Node.js",
  buildCapacity: "Solo · 4–6 weeks",
  businessModel: "Simple SaaS subscription",
  hardLimits: "No GPU · low ops · clear reuse rights",
  version: 0
};

export async function getPreferenceProfile(): Promise<PreferenceDraft> {
  const profile = await prisma.preferenceProfile.findUnique({ where: { id: "personal" } });
  if (!profile) return defaults;
  return {
    targetBuyerProblem: profile.targetBuyerProblem,
    strongestStack: profile.strongestStack,
    buildCapacity: profile.buildCapacity,
    businessModel: profile.businessModel,
    hardLimits: profile.hardLimits,
    version: profile.version
  };
}

export async function savePreferenceProfile(profile: PreferenceDraft): Promise<PreferenceDraft> {
  if (profile.version === 0) {
    const created = await prisma.preferenceProfile.create({
      data: { id: "personal", ...profile, version: 1 }
    }).catch(() => null);
    if (!created) throw new Error("PROFILE_CHANGED");
    return { ...profile, version: created.version };
  }

  const updated = await prisma.preferenceProfile.updateMany({
    where: { id: "personal", version: profile.version },
    data: {
      targetBuyerProblem: profile.targetBuyerProblem,
      strongestStack: profile.strongestStack,
      buildCapacity: profile.buildCapacity,
      businessModel: profile.businessModel,
      hardLimits: profile.hardLimits,
      version: { increment: 1 }
    }
  });
  if (updated.count !== 1) throw new Error("PROFILE_CHANGED");
  return getPreferenceProfile();
}

