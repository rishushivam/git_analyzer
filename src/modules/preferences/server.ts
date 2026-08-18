import { completePreferenceSchema, missingPreferenceFields, preferenceDraftSchema, type CompletePreferenceProfile, type PreferenceDraft } from "./internal/schema";
import { getPreferenceProfile, savePreferenceProfile } from "./internal/profile-store";

export { preferenceFieldLabels, savePreferenceRequestSchema } from "./internal/schema";
export type { CompletePreferenceProfile, PreferenceDraft } from "./internal/schema";

export async function readPreferenceProfile(): Promise<PreferenceDraft> {
  return getPreferenceProfile();
}

export async function writePreferenceProfile(input: unknown, requireComplete: boolean): Promise<PreferenceDraft> {
  const profile = (requireComplete ? completePreferenceSchema : preferenceDraftSchema).parse(input);
  return savePreferenceProfile(profile);
}

export async function requireCompletePreferences(): Promise<CompletePreferenceProfile> {
  const profile = await getPreferenceProfile();
  if (profile.version === 0) {
    throw new Error(`PREFERENCES_INCOMPLETE:${Object.keys(profile).filter((key) => key !== "version").join(",")}`);
  }
  const parsed = completePreferenceSchema.safeParse(profile);
  if (!parsed.success) {
    const missing = missingPreferenceFields(profile);
    throw new Error(`PREFERENCES_INCOMPLETE:${missing.join(",")}`);
  }
  return parsed.data;
}
