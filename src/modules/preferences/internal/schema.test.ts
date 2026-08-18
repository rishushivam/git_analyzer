import { completePreferenceSchema, missingPreferenceFields, preferenceDraftSchema } from "./schema";

const complete = {
  targetBuyerProblem: "Independent repair shops coordinating jobs manually",
  strongestStack: "TypeScript and Node.js",
  buildCapacity: "Solo · 4–6 weeks",
  businessModel: "Simple SaaS subscription",
  hardLimits: "No GPU and clear reuse rights",
  version: 2
};

describe("preference profile", () => {
  it("accepts a concrete five-field profile", () => {
    expect(completePreferenceSchema.parse(complete)).toEqual(complete);
  });

  it("allows an incomplete draft but reports the exact missing fields", () => {
    const draft = preferenceDraftSchema.parse({ ...complete, targetBuyerProblem: "", hardLimits: "" });
    expect(missingPreferenceFields(draft)).toEqual(["targetBuyerProblem", "hardLimits"]);
    expect(completePreferenceSchema.safeParse(draft).success).toBe(false);
  });

  it("trims saved values", () => {
    expect(preferenceDraftSchema.parse({ ...complete, strongestStack: "  TypeScript  " }).strongestStack).toBe("TypeScript");
  });
});

