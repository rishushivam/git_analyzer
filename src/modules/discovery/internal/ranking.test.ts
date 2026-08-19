import type { CompletePreferenceProfile } from "@/modules/preferences/server";
import type { GitHubRepository } from "@/platform/github/schemas";
import { assignAdoptionScores, buildMatchReasons, calculateDiscoveryScore, compareCandidates, hasStrongPersonalMatch, isObviousCrypto, isReadmeOnlyList, isTutorialOrExample, nicheMatchCount, scoreActivity, scoreRepositoryFit, scoreReuse } from "./ranking";
import type { CandidateInspection } from "./types";

const preferences: CompletePreferenceProfile = {
  targetBuyerProblem: "Small service businesses coordinating work manually",
  strongestStack: "TypeScript · Next.js · Node.js",
  buildCapacity: "Solo · 4–6 weeks",
  businessModel: "Simple SaaS subscription",
  hardLimits: "No GPU · low ops · clear reuse rights",
  version: 1
};

function repository(overrides: Partial<GitHubRepository> = {}): GitHubRepository {
  return {
    id: 10,
    node_id: "R_10",
    name: "workflow-engine",
    full_name: "owner/workflow-engine",
    private: false,
    owner: { login: "owner" },
    html_url: "https://github.com/owner/workflow-engine",
    url: "https://api.github.com/repos/owner/workflow-engine",
    description: "TypeScript workflow automation engine for service businesses coordinating work manually",
    fork: false,
    mirror_url: null,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2026-08-01T00:00:00Z",
    pushed_at: "2026-08-01T00:00:00Z",
    stargazers_count: 200,
    watchers_count: 20,
    language: "TypeScript",
    forks_count: 30,
    open_issues_count: 10,
    default_branch: "main",
    archived: false,
    topics: ["workflow", "automation"],
    license: { spdx_id: "MIT" },
    ...overrides
  };
}

function candidate(overrides: Partial<CandidateInspection> = {}): CandidateInspection {
  return {
    repository: repository(),
    exclusionCode: null,
    exclusionDetail: null,
    packageJsonFound: true,
    jsTsRatio: .9,
    latestCommitSha: "a".repeat(40),
    latestCommitAt: new Date("2026-08-01T00:00:00Z"),
    forkAheadBy: null,
    forkTotalCommits: null,
    packageEvidence: { name: "workflow-engine", private: false, reuseKeys: ["exports", "types", "workspaces"] },
    npmMonthlyDownloads: 5_000,
    licenseFileNames: ["LICENSE"],
    readmeExcerpt: "Extensible plugins and API for approval scheduling.",
    matchReasons: [],
    warnings: [],
    repositoryFitScore: 5,
    activityScore: 5,
    reuseIndicatorScore: 4,
    demandProxyScore: 0,
    adoptionScore: 3,
    discoveryScore: 0,
    ...overrides
  };
}

describe("truthful discovery ranking", () => {
  it("uses only the five recorded factors and leaves missing demand at zero", () => {
    const value = candidate();
    expect(calculateDiscoveryScore(value)).toBe(72);
    expect(value.demandProxyScore).toBe(0);
  });

  it("scores fit, recent activity, and reusable package evidence", () => {
    const value = candidate();
    expect(nicheMatchCount(value)).toBeGreaterThanOrEqual(3);
    expect(scoreRepositoryFit(value, preferences)).toBe(5);
    expect(scoreActivity(value.latestCommitAt, new Date("2026-08-18T00:00:00Z"))).toBe(5);
    expect(scoreReuse(value)).toBe(5);
    expect(buildMatchReasons(value, preferences)).toContain("Strong JavaScript/TypeScript fit");
  });

  it("does not claim buyer fit from one generic target word", () => {
    const developerTool = candidate({
      repository: repository({ description: "TypeScript workflow automation platform for developers" }),
      readmeExcerpt: "Build and deploy background jobs as a hosted service."
    });
    developerTool.repositoryFitScore = scoreRepositoryFit(developerTool, preferences);

    expect(hasStrongPersonalMatch(developerTool, preferences)).toBe(false);
    expect(developerTool.repositoryFitScore).toBe(4);
    expect(buildMatchReasons(developerTool, preferences)).toContain("Matches the workflow or automation problem shape");
    expect(buildMatchReasons(developerTool, preferences).join(" ")).not.toContain(preferences.targetBuyerProblem.toLowerCase());
  });

  it("returns zero activity for missing and old commits", () => {
    expect(scoreActivity(null, new Date("2026-08-18T00:00:00Z"))).toBe(0);
    expect(scoreActivity(new Date("2024-01-01T00:00:00Z"), new Date("2026-08-18T00:00:00Z"))).toBe(0);
  });

  it("detects obvious non-product repositories without treating stars as demand", () => {
    expect(isObviousCrypto(repository({ description: "Web3 blockchain and NFT automation" }))).toBe(true);
    expect(isReadmeOnlyList(candidate({ repository: repository({ name: "awesome-workflows" }) }))).toBe(true);
    expect(isTutorialOrExample(candidate({ repository: repository({ name: "workflow-tutorial" }) }))).toBe(true);
  });

  it("assigns adoption relative to this run and breaks score ties by immutable GitHub ID", () => {
    const low = candidate({ repository: repository({ id: 2, stargazers_count: 50, forks_count: 2 }), npmMonthlyDownloads: null });
    const high = candidate({ repository: repository({ id: 3, stargazers_count: 5_000, forks_count: 500 }), npmMonthlyDownloads: 100_000 });
    assignAdoptionScores([low, high]);
    expect(low.adoptionScore).toBe(1);
    expect(high.adoptionScore).toBe(5);
    low.discoveryScore = high.discoveryScore = 60;
    low.repositoryFitScore = high.repositoryFitScore = 4;
    low.activityScore = high.activityScore = 4;
    expect([high, low].sort(compareCandidates).map((item) => item.repository.id)).toEqual([2, 3]);
  });
});
