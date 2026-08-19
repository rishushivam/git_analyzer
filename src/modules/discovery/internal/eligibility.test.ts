import { hasRecognizedLicense, requiresRecognizedLicense } from "./eligibility";

describe("discovery eligibility", () => {
  it("recognizes a hard limit that requires clear reuse rights", () => {
    expect(requiresRecognizedLicense("No GPU · low ops · clear reuse rights")).toBe(true);
    expect(requiresRecognizedLicense("The license must be recognized before reuse")).toBe(true);
    expect(requiresRecognizedLicense("Avoid unclear licenses")).toBe(true);
    expect(requiresRecognizedLicense("No GPU · low ops")).toBe(false);
  });

  it("treats only identified SPDX licenses as recognized", () => {
    expect(hasRecognizedLicense("MIT")).toBe(true);
    expect(hasRecognizedLicense("Apache-2.0")).toBe(true);
    expect(hasRecognizedLicense("NOASSERTION")).toBe(false);
    expect(hasRecognizedLicense("OTHER")).toBe(false);
    expect(hasRecognizedLicense(null)).toBe(false);
  });
});
