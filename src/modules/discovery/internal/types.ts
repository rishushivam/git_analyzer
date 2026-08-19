import type { GitHubRepository } from "@/platform/github/schemas";

export type ExclusionCode =
  | "PRIVATE_REPOSITORY"
  | "ARCHIVED_REPOSITORY"
  | "MIRROR_REPOSITORY"
  | "LOW_OBSERVABLE_USAGE"
  | "LICENSE_REVIEW_REQUIRED"
  | "NO_ROOT_PACKAGE_JSON"
  | "JAVASCRIPT_TYPESCRIPT_SHARE_LOW"
  | "NO_RECENT_COMMIT"
  | "TUTORIAL_OR_EXAMPLE"
  | "README_ONLY_LIST"
  | "CRYPTO_PROJECT"
  | "OUTSIDE_WORKFLOW_NICHE"
  | "FORK_DIRECTION_UNPROVEN"
  | "FORK_NOT_ENOUGH_AHEAD"
  | "RUN_INCOMPLETE"
  | "INSPECTION_FAILED";

export type PackageEvidence = {
  name: string | null;
  private: boolean;
  reuseKeys: string[];
};

export type CandidateInspection = {
  repository: GitHubRepository;
  exclusionCode: ExclusionCode | null;
  exclusionDetail: string | null;
  packageJsonFound: boolean;
  jsTsRatio: number;
  latestCommitSha: string | null;
  latestCommitAt: Date | null;
  forkAheadBy: number | null;
  forkTotalCommits: number | null;
  packageEvidence: PackageEvidence | null;
  npmMonthlyDownloads: number | null;
  licenseFileNames: string[];
  readmeExcerpt: string | null;
  matchReasons: string[];
  warnings: string[];
  repositoryFitScore: number;
  activityScore: number;
  reuseIndicatorScore: number;
  demandProxyScore: number;
  adoptionScore: number;
  discoveryScore: number;
};
