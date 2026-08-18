import { z } from "zod";
import { prisma } from "@/platform/database/prisma";
import { discoveryRecipes, MAX_VISIBLE_CANDIDATES } from "./recipes";

const querySnapshotSchema = z.array(z.object({ key: z.string(), label: z.string(), query: z.string() }));

export type DiscoveryCandidateDto = {
  id: string;
  rank: number | null;
  included: boolean;
  exclusionCode: string | null;
  exclusionDetail: string | null;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  stars: number;
  forks: number;
  licenseSpdx: string | null;
  latestCommitAt: string | null;
  latestCommitSha: string | null;
  jsTsPercent: number;
  npmMonthlyDownloads: number | null;
  matchReasons: string[];
  warnings: string[];
  scores: { repositoryFit: number; activity: number; reuse: number; demand: number; adoption: number; total: number };
  selectedCommitSha: string | null;
};

export type DiscoveryScreenDto = {
  githubConfigured: boolean;
  recipes: ReadonlyArray<{ key: string; label: string; query: string }>;
  run: null | {
    id: string;
    status: string;
    runDate: string;
    completedAt: string | null;
    thresholdUsed: number;
    thresholdWasLowered: boolean;
    errorCode: string | null;
    errorMessage: string | null;
    rateLimitRemaining: number | null;
    rateLimitResetAt: string | null;
    returnedCount: number;
    eligibleCount: number;
    querySnapshot: Array<{ key: string; label: string; query: string }>;
    candidates: DiscoveryCandidateDto[];
    exclusions: DiscoveryCandidateDto[];
  };
};

type LatestRun = NonNullable<Awaited<ReturnType<typeof latestRun>>>;

function candidateDto(candidate: LatestRun["candidates"][number]): DiscoveryCandidateDto {
  return {
    id: candidate.id,
    rank: candidate.rank,
    included: candidate.included,
    exclusionCode: candidate.exclusionCode,
    exclusionDetail: candidate.exclusionDetail,
    fullName: candidate.repository.fullName,
    htmlUrl: candidate.repository.htmlUrl,
    description: candidate.repository.description,
    stars: candidate.repository.stars,
    forks: candidate.repository.forks,
    licenseSpdx: candidate.repository.licenseSpdx,
    latestCommitAt: candidate.latestCommitAt?.toISOString() || null,
    latestCommitSha: candidate.latestCommitSha,
    jsTsPercent: Math.round(candidate.jsTsRatio * 100),
    npmMonthlyDownloads: candidate.npmMonthlyDownloads,
    matchReasons: candidate.matchReasons,
    warnings: candidate.warnings,
    scores: {
      repositoryFit: candidate.repositoryFitScore,
      activity: candidate.activityScore,
      reuse: candidate.reuseIndicatorScore,
      demand: candidate.demandProxyScore,
      adoption: candidate.adoptionScore,
      total: candidate.discoveryScore
    },
    selectedCommitSha: candidate.selection?.commitSha || null
  };
}

function latestRun() {
  return prisma.discoveryRun.findFirst({
    orderBy: { createdAt: "desc" },
    include: {
      queryItems: { select: { repositoryId: true } },
      candidates: {
        include: { repository: true, selection: true },
        orderBy: [{ included: "desc" }, { rank: "asc" }, { repositoryId: "asc" }]
      }
    }
  });
}

export async function readDiscoveryScreen(githubConfigured: boolean): Promise<DiscoveryScreenDto> {
  const run = await latestRun();
  if (!run) return { githubConfigured, recipes: discoveryRecipes, run: null };
  const querySnapshot = querySnapshotSchema.parse(run.querySnapshot);
  const included = run.candidates.filter((candidate) => candidate.included);
  const excluded = run.candidates.filter((candidate) => !candidate.included);
  return {
    githubConfigured,
    recipes: discoveryRecipes,
    run: {
      id: run.id,
      status: run.status,
      runDate: run.runDate.toISOString(),
      completedAt: run.completedAt?.toISOString() || null,
      thresholdUsed: run.thresholdUsed,
      thresholdWasLowered: run.thresholdWasLowered,
      errorCode: run.errorCode,
      errorMessage: run.errorMessage,
      rateLimitRemaining: run.rateLimitRemaining,
      rateLimitResetAt: run.rateLimitResetAt?.toISOString() || null,
      returnedCount: new Set(run.queryItems.map((item) => item.repositoryId)).size,
      eligibleCount: included.length,
      querySnapshot,
      candidates: included.slice(0, MAX_VISIBLE_CANDIDATES).map(candidateDto),
      exclusions: excluded.map(candidateDto)
    }
  };
}
