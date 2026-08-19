import { z } from "zod";
import type { CompletePreferenceProfile } from "@/modules/preferences/server";
import { githubJson, GitHubRequestError } from "@/platform/github/gateway";
import {
  githubCommitSchema,
  githubCompareSchema,
  githubContentSchema,
  githubLanguagesSchema,
  githubReadmeSchema,
  githubRepositorySchema,
  githubTreeSchema,
  type GitHubRepository
} from "@/platform/github/schemas";
import { verifiedMonthlyDownloads } from "@/platform/npm/registry";
import { hasRecognizedLicense, requiresRecognizedLicense } from "./eligibility";
import { isObviousCrypto, isReadmeOnlyList, isTutorialOrExample, nicheMatchCount, scoreActivity, scoreRepositoryFit, scoreReuse } from "./ranking";
import type { CandidateInspection, ExclusionCode, PackageEvidence } from "./types";

const packageJsonSchema = z.object({
  name: z.string().trim().min(1).optional(),
  private: z.boolean().optional(),
  main: z.unknown().optional(),
  module: z.unknown().optional(),
  types: z.unknown().optional(),
  typings: z.unknown().optional(),
  exports: z.unknown().optional(),
  bin: z.unknown().optional(),
  workspaces: z.unknown().optional()
}).passthrough();

export function emptyInspection(repository: GitHubRepository): CandidateInspection {
  return {
    repository,
    exclusionCode: null,
    exclusionDetail: null,
    packageJsonFound: false,
    jsTsRatio: 0,
    latestCommitSha: null,
    latestCommitAt: null,
    forkAheadBy: null,
    forkTotalCommits: null,
    packageEvidence: null,
    npmMonthlyDownloads: null,
    licenseFileNames: [],
    readmeExcerpt: null,
    matchReasons: [],
    warnings: [],
    repositoryFitScore: 0,
    activityScore: 0,
    reuseIndicatorScore: 0,
    demandProxyScore: 0,
    adoptionScore: 0,
    discoveryScore: 0
  };
}

function exclude(candidate: CandidateInspection, code: ExclusionCode, detail: string): CandidateInspection {
  candidate.exclusionCode = code;
  candidate.exclusionDetail = detail;
  return candidate;
}

function decodeBase64(content: string, limit: number): string {
  return Buffer.from(content.replace(/\n/g, ""), "base64").toString("utf8").slice(0, limit);
}

async function optionalGithub<T>(path: string, schema: z.ZodType<T>): Promise<T | null> {
  try {
    return (await githubJson(path, schema)).data;
  } catch (error) {
    if (error instanceof GitHubRequestError && error.code === "GITHUB_NOT_FOUND") return null;
    throw error;
  }
}

function parsePackage(content: string): PackageEvidence | null {
  try {
    const parsed = packageJsonSchema.safeParse(JSON.parse(content));
    if (!parsed.success) return null;
    const keys = ["main", "module", "types", "typings", "exports", "bin", "workspaces"].filter((key) => parsed.data[key] !== undefined);
    return { name: parsed.data.name || null, private: parsed.data.private === true, reuseKeys: keys };
  } catch {
    return null;
  }
}

function cutoffDate(runDate: Date): Date {
  const cutoff = new Date(runDate);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 18);
  return cutoff;
}

function forkDirectionIsDifferent(repository: GitHubRepository): boolean {
  if (!repository.parent) return false;
  if (repository.name.toLowerCase() !== repository.parent.name.toLowerCase()) return true;
  const current = (repository.description || "").trim().toLowerCase();
  const parent = (repository.parent.description || "").trim().toLowerCase();
  return current.length >= 20 && parent.length >= 20 && current !== parent;
}

export async function inspectRepository(searchRepository: GitHubRepository, preferences: CompletePreferenceProfile, runDate: Date): Promise<CandidateInspection> {
  const [owner, name] = searchRepository.full_name.split("/") as [string, string];
  const repository = (await githubJson(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, githubRepositorySchema)).data;
  const candidate = emptyInspection(repository);

  if (repository.private) return exclude(candidate, "PRIVATE_REPOSITORY", "The repository is not public.");
  if (repository.archived) return exclude(candidate, "ARCHIVED_REPOSITORY", "The owner archived the repository.");
  if (repository.mirror_url) return exclude(candidate, "MIRROR_REPOSITORY", "GitHub marks this repository as a mirror.");
  if (isObviousCrypto(repository)) return exclude(candidate, "CRYPTO_PROJECT", "The repository is primarily a crypto or blockchain project.");

  const branchRef = encodeURIComponent(repository.default_branch);
  const commit = (await githubJson(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/commits/${branchRef}`, githubCommitSchema, 3_600)).data;
  candidate.latestCommitSha = commit.sha;
  const commitDate = commit.commit.committer?.date || commit.commit.author?.date;
  candidate.latestCommitAt = commitDate ? new Date(commitDate) : null;
  if (!candidate.latestCommitAt || candidate.latestCommitAt < cutoffDate(runDate)) {
    return exclude(candidate, "NO_RECENT_COMMIT", "The default branch has no commit within the last 18 months.");
  }

  const pinnedRef = encodeURIComponent(commit.sha);
  const rootTree = (await githubJson(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/git/trees/${pinnedRef}`, githubTreeSchema)).data;
  const rootFiles = rootTree.tree.filter((entry) => entry.type === "blob").map((entry) => entry.path);
  candidate.licenseFileNames = rootFiles.filter((path) => /^(licen[cs]e|copying|notice)(\.|$)/i.test(path));
  if (requiresRecognizedLicense(preferences.hardLimits) && !hasRecognizedLicense(repository.license?.spdx_id)) {
    return exclude(candidate, "LICENSE_REVIEW_REQUIRED", "GitHub could not identify a reusable license, and your hard limits require clear reuse rights.");
  }
  candidate.packageJsonFound = rootFiles.some((path) => path === "package.json");
  if (!candidate.packageJsonFound) return exclude(candidate, "NO_ROOT_PACKAGE_JSON", "No package.json exists at the repository root.");

  const languages = (await githubJson(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/languages`, githubLanguagesSchema)).data;
  const languageBytes = Object.values(languages).reduce((sum, bytes) => sum + bytes, 0);
  candidate.jsTsRatio = languageBytes === 0 ? 0 : ((languages.JavaScript || 0) + (languages.TypeScript || 0)) / languageBytes;
  if (candidate.jsTsRatio < .3) return exclude(candidate, "JAVASCRIPT_TYPESCRIPT_SHARE_LOW", `JavaScript and TypeScript are ${Math.round(candidate.jsTsRatio * 100)}% of GitHub-reported source; 30% is required.`);

  const packageContent = (await githubJson(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/package.json?ref=${pinnedRef}`, githubContentSchema)).data;
  candidate.packageEvidence = parsePackage(decodeBase64(packageContent.content, 500_000));
  if (!candidate.packageEvidence) return exclude(candidate, "NO_ROOT_PACKAGE_JSON", "The root package.json could not be parsed safely.");

  const readme = await optionalGithub(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/readme?ref=${pinnedRef}`, githubReadmeSchema);
  candidate.readmeExcerpt = readme ? decodeBase64(readme.content, 6_000) : null;
  if (isReadmeOnlyList(candidate)) return exclude(candidate, "README_ONLY_LIST", "This is a curated list rather than reusable software.");
  if (isTutorialOrExample(candidate)) return exclude(candidate, "TUTORIAL_OR_EXAMPLE", "This repository is primarily a tutorial, demo, starter, or example.");
  if (nicheMatchCount(candidate) === 0) return exclude(candidate, "OUTSIDE_WORKFLOW_NICHE", "The repository does not match the small-business workflow proving ground.");

  if (repository.fork) {
    if (!repository.parent || !forkDirectionIsDifferent(repository)) {
      return exclude(candidate, "FORK_DIRECTION_UNPROVEN", "The fork does not show a clearly different product direction.");
    }
    const [parentOwner, parentName] = repository.parent.full_name.split("/") as [string, string];
    const compare = (await githubJson(
      `/repos/${encodeURIComponent(parentOwner)}/${encodeURIComponent(parentName)}/compare/${encodeURIComponent(repository.parent.default_branch)}...${encodeURIComponent(`${owner}:${repository.default_branch}`)}`,
      githubCompareSchema
    )).data;
    candidate.forkAheadBy = compare.ahead_by;
    candidate.forkTotalCommits = compare.total_commits;
    if (compare.total_commits === 0 || compare.ahead_by / compare.total_commits < .2) {
      return exclude(candidate, "FORK_NOT_ENOUGH_AHEAD", `The fork is ${compare.ahead_by} commits ahead across ${compare.total_commits} compared commits; at least 20% ahead is required.`);
    }
  }

  candidate.repositoryFitScore = scoreRepositoryFit(candidate, preferences);
  candidate.activityScore = scoreActivity(candidate.latestCommitAt, runDate);
  candidate.reuseIndicatorScore = scoreReuse(candidate);
  candidate.demandProxyScore = 0;
  if (candidate.packageEvidence.name && !candidate.packageEvidence.private) {
    candidate.npmMonthlyDownloads = await verifiedMonthlyDownloads(candidate.packageEvidence.name).catch(() => null);
  }
  if (!repository.license?.spdx_id || repository.license.spdx_id === "NOASSERTION") {
    candidate.warnings.push("License missing or unclear; this blocks a later build recommendation.");
  }
  candidate.warnings.push("Demand is not claimed during discovery; issue and external evidence come in analysis.");
  return candidate;
}
