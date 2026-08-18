import { DiscoveryRunStatus, type Prisma } from "@/generated/prisma/client";
import type { CompletePreferenceProfile } from "@/modules/preferences/server";
import { prisma } from "@/platform/database/prisma";
import { getLatestGitHubRate, githubJson, GitHubRequestError, nextGitHubPage } from "@/platform/github/gateway";
import { githubSearchSchema, type GitHubRepository } from "@/platform/github/schemas";
import { assignAdoptionScores, buildMatchReasons, calculateDiscoveryScore, compareCandidates } from "./ranking";
import { emptyInspection, inspectRepository } from "./inspection";
import { discoveryRecipes, SEARCH_RESULTS_PER_RECIPE } from "./recipes";
import type { CandidateInspection } from "./types";

function repositoryData(repository: GitHubRepository): Prisma.RepositoryUncheckedCreateInput {
  return {
    githubId: String(repository.id),
    nodeId: repository.node_id,
    owner: repository.owner.login,
    name: repository.name,
    fullName: repository.full_name,
    htmlUrl: repository.html_url,
    apiUrl: repository.url,
    description: repository.description,
    defaultBranch: repository.default_branch,
    isPrivate: repository.private,
    isArchived: repository.archived,
    isFork: repository.fork,
    mirrorUrl: repository.mirror_url || null,
    parentFullName: repository.parent?.full_name || null,
    stars: repository.stargazers_count,
    forks: repository.forks_count,
    watchers: repository.watchers_count,
    openIssues: repository.open_issues_count,
    primaryLanguage: repository.language,
    topics: repository.topics,
    licenseSpdx: repository.license?.spdx_id || null,
    pushedAt: repository.pushed_at ? new Date(repository.pushed_at) : null,
    githubCreatedAt: new Date(repository.created_at),
    githubUpdatedAt: new Date(repository.updated_at),
    observedAt: new Date()
  };
}

async function saveRepository(repository: GitHubRepository): Promise<void> {
  const data = repositoryData(repository);
  await prisma.repository.upsert({
    where: { githubId: data.githubId },
    create: data,
    update: data
  });
}

function lowUsageInspection(repository: GitHubRepository): CandidateInspection {
  const candidate = emptyInspection(repository);
  candidate.exclusionCode = "LOW_OBSERVABLE_USAGE";
  candidate.exclusionDetail = "Fewer than 50 stars and fewer than 20 forks; too little observable usage for this proving batch.";
  return candidate;
}

function failedInspection(repository: GitHubRepository, message: string): CandidateInspection {
  const candidate = emptyInspection(repository);
  candidate.exclusionCode = "INSPECTION_FAILED";
  candidate.exclusionDetail = message;
  return candidate;
}

function candidateData(runId: string, candidate: CandidateInspection, finalized: boolean, rank: number | null = null): Prisma.DiscoveryCandidateUncheckedCreateInput {
  const exclusionCode = candidate.exclusionCode || (finalized ? null : "RUN_INCOMPLETE");
  return {
    runId,
    repositoryId: String(candidate.repository.id),
    included: finalized && !exclusionCode,
    exclusionCode,
    exclusionDetail: candidate.exclusionDetail || (finalized ? null : "This repository was inspected, but the run stopped before final ranking."),
    packageJsonFound: candidate.packageJsonFound,
    jsTsRatio: candidate.jsTsRatio,
    latestCommitSha: candidate.latestCommitSha,
    latestCommitAt: candidate.latestCommitAt,
    forkAheadBy: candidate.forkAheadBy,
    forkTotalCommits: candidate.forkTotalCommits,
    npmPackageName: candidate.packageEvidence?.name || null,
    npmMonthlyDownloads: candidate.npmMonthlyDownloads,
    licenseFileNames: candidate.licenseFileNames,
    readmeExcerpt: candidate.readmeExcerpt,
    matchReasons: candidate.matchReasons,
    warnings: candidate.warnings,
    repositoryFitScore: candidate.repositoryFitScore,
    activityScore: candidate.activityScore,
    reuseIndicatorScore: candidate.reuseIndicatorScore,
    demandProxyScore: candidate.demandProxyScore,
    adoptionScore: candidate.adoptionScore,
    discoveryScore: candidate.discoveryScore,
    rank
  };
}

async function persistInspection(runId: string, candidate: CandidateInspection, finalized = false, rank: number | null = null) {
  const data = candidateData(runId, candidate, finalized, rank);
  await prisma.discoveryCandidate.upsert({
    where: { runId_repositoryId: { runId, repositoryId: String(candidate.repository.id) } },
    create: data,
    update: data
  });
}

function shouldStopRun(error: unknown): error is GitHubRequestError {
  return error instanceof GitHubRequestError && ["GITHUB_AUTH_REQUIRED", "GITHUB_RATE_LIMITED", "GITHUB_RESPONSE_INVALID"].includes(error.code);
}

export async function executeDiscoveryRun(preferences: CompletePreferenceProfile): Promise<string> {
  const runDate = new Date();
  const querySnapshot = discoveryRecipes.map((recipe) => ({ key: recipe.key, label: recipe.label, query: recipe.query }));
  const run = await prisma.discoveryRun.create({
    data: {
      profileId: "personal",
      profileVersion: preferences.version,
      runDate,
      querySnapshot
    }
  });

  try {
    const repositoriesById = new Map<string, GitHubRepository>();
    for (const recipe of discoveryRecipes) {
      const query = encodeURIComponent(recipe.query);
      let nextPage: string | null = `/search/repositories?q=${query}&sort=updated&order=desc&per_page=10`;
      let resultPosition = 0;
      while (nextPage && resultPosition < SEARCH_RESULTS_PER_RECIPE) {
        const response = await githubJson(nextPage, githubSearchSchema);
        for (const repository of response.data.items) {
          if (resultPosition >= SEARCH_RESULTS_PER_RECIPE) break;
          resultPosition += 1;
          const repositoryId = String(repository.id);
          repositoriesById.set(repositoryId, repository);
          await saveRepository(repository);
          await prisma.discoveryQueryItem.create({
            data: {
              runId: run.id,
              queryKey: recipe.key,
              queryText: recipe.query,
              resultPosition,
              repositoryId
            }
          });
        }
        nextPage = nextGitHubPage(response.link);
      }
    }

    const inspections: CandidateInspection[] = [];
    for (const repository of repositoriesById.values()) {
      if (repository.stargazers_count < 50 && repository.forks_count < 20) {
        const inspected = lowUsageInspection(repository);
        inspections.push(inspected);
        await persistInspection(run.id, inspected);
        continue;
      }
      try {
        const inspected = await inspectRepository(repository, preferences, runDate);
        inspections.push(inspected);
        await saveRepository(inspected.repository);
        await persistInspection(run.id, inspected);
      } catch (error) {
        if (shouldStopRun(error)) throw error;
        const message = error instanceof GitHubRequestError && error.code === "GITHUB_NOT_FOUND"
          ? "A required GitHub resource disappeared during inspection."
          : "GitHub data for this repository could not be inspected safely.";
        const inspected = failedInspection(repository, message);
        inspections.push(inspected);
        await persistInspection(run.id, inspected);
      }
    }

    const eligibleAt100 = inspections.filter((candidate) => !candidate.exclusionCode && (candidate.repository.stargazers_count >= 100 || candidate.repository.forks_count >= 20));
    const threshold = eligibleAt100.length < 15 ? 50 : 100;
    for (const candidate of inspections) {
      if (!candidate.exclusionCode && candidate.repository.stargazers_count < threshold && candidate.repository.forks_count < 20) {
        candidate.exclusionCode = "LOW_OBSERVABLE_USAGE";
        candidate.exclusionDetail = `Fewer than ${threshold} stars and fewer than 20 forks; below this run's recorded usage threshold.`;
      }
    }

    const included = inspections.filter((candidate) => !candidate.exclusionCode);
    assignAdoptionScores(included);
    for (const candidate of included) {
      candidate.discoveryScore = calculateDiscoveryScore(candidate);
      candidate.matchReasons = buildMatchReasons(candidate, preferences);
    }
    included.sort(compareCandidates);
    const rankById = new Map(included.map((candidate, index) => [String(candidate.repository.id), index + 1]));

    await Promise.all(inspections.map((candidate) => persistInspection(
      run.id,
      candidate,
      true,
      rankById.get(String(candidate.repository.id)) || null
    )));

    const rate = getLatestGitHubRate();
    await prisma.discoveryRun.update({
      where: { id: run.id },
      data: {
        status: DiscoveryRunStatus.COMPLETE,
        thresholdUsed: threshold,
        thresholdWasLowered: threshold === 50,
        completedAt: new Date(),
        rateLimitRemaining: rate.remaining,
        rateLimitResetAt: rate.resetAt
      }
    });
    return run.id;
  } catch (error) {
    const githubError = error instanceof GitHubRequestError ? error : null;
    const status = githubError?.code === "GITHUB_RATE_LIMITED" ? DiscoveryRunStatus.RATE_LIMITED : DiscoveryRunStatus.FAILED;
    const rate = getLatestGitHubRate();
    await prisma.discoveryRun.update({
      where: { id: run.id },
      data: {
        status,
        completedAt: new Date(),
        errorCode: githubError?.code || "DISCOVERY_FAILED",
        errorMessage: githubError?.message || "Discovery stopped before it could save a complete result.",
        rateLimitRemaining: rate.remaining,
        rateLimitResetAt: githubError?.retryAt || rate.resetAt
      }
    });
    throw error;
  }
}
