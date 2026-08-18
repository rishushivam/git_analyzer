import { nextGitHubPage } from "./gateway";

describe("GitHub Link pagination", () => {
  it("uses the next link instead of constructing page numbers", () => {
    const header = '<https://api.github.com/search/repositories?q=workflow&page=2>; rel="next", <https://api.github.com/search/repositories?q=workflow&page=4>; rel="last"';
    expect(nextGitHubPage(header)).toBe("https://api.github.com/search/repositories?q=workflow&page=2");
  });

  it("returns null without a next relation", () => {
    expect(nextGitHubPage(null)).toBeNull();
    expect(nextGitHubPage('<https://api.github.com/search/repositories?page=1>; rel="prev"')).toBeNull();
  });

  it("rejects pagination outside GitHub API", () => {
    expect(() => nextGitHubPage('<https://example.com/steal>; rel="next"')).toThrow("allowed API origin");
  });
});

