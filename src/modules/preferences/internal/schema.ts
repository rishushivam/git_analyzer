import { z } from "zod";

const preferenceValue = z.string().trim().max(500);

export const preferenceDraftSchema = z.object({
  targetBuyerProblem: preferenceValue,
  strongestStack: preferenceValue,
  buildCapacity: preferenceValue,
  businessModel: preferenceValue,
  hardLimits: preferenceValue,
  version: z.int().nonnegative()
});

export const completePreferenceSchema = preferenceDraftSchema.extend({
  targetBuyerProblem: preferenceValue.min(3, "Describe a buyer or painful problem."),
  strongestStack: preferenceValue.min(2, "Add the stack you can build with fastest."),
  buildCapacity: preferenceValue.min(2, "Choose the time you can commit."),
  businessModel: preferenceValue.min(2, "Choose how you prefer to charge."),
  hardLimits: preferenceValue.min(2, "Add at least one hard limit.")
});

export const savePreferenceRequestSchema = z.object({
  intent: z.enum(["draft", "discover"]),
  profile: preferenceDraftSchema
});

export type PreferenceDraft = z.infer<typeof preferenceDraftSchema>;
export type CompletePreferenceProfile = z.infer<typeof completePreferenceSchema>;
export type PreferenceField = Exclude<keyof PreferenceDraft, "version">;

export const preferenceFieldLabels: Record<PreferenceField, string> = {
  targetBuyerProblem: "Target buyer or painful problem",
  strongestStack: "Strongest technical stack",
  buildCapacity: "Build capacity",
  businessModel: "Preferred business model",
  hardLimits: "Hard limits"
};

export function missingPreferenceFields(profile: PreferenceDraft): PreferenceField[] {
  return (Object.keys(preferenceFieldLabels) as PreferenceField[]).filter((field) => profile[field].trim().length < (field === "targetBuyerProblem" ? 3 : 2));
}
