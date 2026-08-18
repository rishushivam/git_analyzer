import { hashSecret, secretHashesMatch, secretsMatch } from "./secret";

describe("local secret comparison", () => {
  it("matches equal secrets and rejects different secrets", () => {
    expect(secretsMatch("correct horse battery staple", "correct horse battery staple")).toBe(true);
    expect(secretsMatch("correct horse battery staple", "wrong")).toBe(false);
  });

  it("compares stored hashes without comparing raw tokens", () => {
    expect(secretHashesMatch(hashSecret("request-token"), hashSecret("request-token"))).toBe(true);
    expect(secretHashesMatch(hashSecret("request-token"), hashSecret("other-token"))).toBe(false);
    expect(secretHashesMatch("aa", "aaaa")).toBe(false);
  });
});

