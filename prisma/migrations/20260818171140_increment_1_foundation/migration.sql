-- CreateEnum
CREATE TYPE "DiscoveryRunStatus" AS ENUM ('RUNNING', 'COMPLETE', 'FAILED', 'RATE_LIMITED');

-- CreateTable
CREATE TABLE "LocalSession" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "requestTokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LocalSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PreferenceProfile" (
    "id" TEXT NOT NULL DEFAULT 'personal',
    "targetBuyerProblem" TEXT NOT NULL DEFAULT '',
    "strongestStack" TEXT NOT NULL DEFAULT '',
    "buildCapacity" TEXT NOT NULL DEFAULT '',
    "businessModel" TEXT NOT NULL DEFAULT '',
    "hardLimits" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PreferenceProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryRun" (
    "id" UUID NOT NULL,
    "profileId" TEXT NOT NULL,
    "profileVersion" INTEGER NOT NULL,
    "status" "DiscoveryRunStatus" NOT NULL DEFAULT 'RUNNING',
    "runDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "thresholdUsed" INTEGER NOT NULL DEFAULT 100,
    "thresholdWasLowered" BOOLEAN NOT NULL DEFAULT false,
    "querySnapshot" JSONB NOT NULL,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "rateLimitRemaining" INTEGER,
    "rateLimitResetAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryQueryItem" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "queryKey" TEXT NOT NULL,
    "queryText" TEXT NOT NULL,
    "resultPosition" INTEGER NOT NULL,
    "repositoryId" TEXT NOT NULL,

    CONSTRAINT "DiscoveryQueryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Repository" (
    "githubId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "htmlUrl" TEXT NOT NULL,
    "apiUrl" TEXT NOT NULL,
    "description" TEXT,
    "defaultBranch" TEXT NOT NULL,
    "isPrivate" BOOLEAN NOT NULL,
    "isArchived" BOOLEAN NOT NULL,
    "isFork" BOOLEAN NOT NULL,
    "mirrorUrl" TEXT,
    "parentFullName" TEXT,
    "stars" INTEGER NOT NULL,
    "forks" INTEGER NOT NULL,
    "watchers" INTEGER NOT NULL,
    "openIssues" INTEGER NOT NULL,
    "primaryLanguage" TEXT,
    "topics" TEXT[],
    "licenseSpdx" TEXT,
    "pushedAt" TIMESTAMP(3),
    "githubCreatedAt" TIMESTAMP(3) NOT NULL,
    "githubUpdatedAt" TIMESTAMP(3) NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Repository_pkey" PRIMARY KEY ("githubId")
);

-- CreateTable
CREATE TABLE "DiscoveryCandidate" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "included" BOOLEAN NOT NULL,
    "exclusionCode" TEXT,
    "exclusionDetail" TEXT,
    "packageJsonFound" BOOLEAN NOT NULL DEFAULT false,
    "jsTsRatio" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "latestCommitSha" TEXT,
    "latestCommitAt" TIMESTAMP(3),
    "forkAheadBy" INTEGER,
    "forkTotalCommits" INTEGER,
    "npmPackageName" TEXT,
    "npmMonthlyDownloads" INTEGER,
    "readmeExcerpt" TEXT,
    "matchReasons" TEXT[],
    "warnings" TEXT[],
    "repositoryFitScore" INTEGER NOT NULL DEFAULT 0,
    "activityScore" INTEGER NOT NULL DEFAULT 0,
    "reuseIndicatorScore" INTEGER NOT NULL DEFAULT 0,
    "demandProxyScore" INTEGER NOT NULL DEFAULT 0,
    "adoptionScore" INTEGER NOT NULL DEFAULT 0,
    "discoveryScore" INTEGER NOT NULL DEFAULT 0,
    "rank" INTEGER,
    "inspectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoveryCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepositorySelection" (
    "id" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "commitSha" TEXT NOT NULL,
    "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "RepositorySelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GitHubCacheEntry" (
    "cacheKey" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "status" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "etag" TEXT,
    "lastModified" TEXT,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubCacheEntry_pkey" PRIMARY KEY ("cacheKey")
);

-- CreateIndex
CREATE UNIQUE INDEX "LocalSession_tokenHash_key" ON "LocalSession"("tokenHash");

-- CreateIndex
CREATE INDEX "LocalSession_expiresAt_idx" ON "LocalSession"("expiresAt");

-- CreateIndex
CREATE INDEX "DiscoveryRun_createdAt_idx" ON "DiscoveryRun"("createdAt");

-- CreateIndex
CREATE INDEX "DiscoveryQueryItem_runId_repositoryId_idx" ON "DiscoveryQueryItem"("runId", "repositoryId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveryQueryItem_runId_queryKey_resultPosition_key" ON "DiscoveryQueryItem"("runId", "queryKey", "resultPosition");

-- CreateIndex
CREATE UNIQUE INDEX "Repository_fullName_key" ON "Repository"("fullName");

-- CreateIndex
CREATE INDEX "DiscoveryCandidate_runId_included_rank_idx" ON "DiscoveryCandidate"("runId", "included", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveryCandidate_runId_repositoryId_key" ON "DiscoveryCandidate"("runId", "repositoryId");

-- CreateIndex
CREATE UNIQUE INDEX "RepositorySelection_candidateId_key" ON "RepositorySelection"("candidateId");

-- CreateIndex
CREATE INDEX "RepositorySelection_selectedAt_idx" ON "RepositorySelection"("selectedAt");

-- CreateIndex
CREATE INDEX "GitHubCacheEntry_expiresAt_idx" ON "GitHubCacheEntry"("expiresAt");

-- AddForeignKey
ALTER TABLE "DiscoveryRun" ADD CONSTRAINT "DiscoveryRun_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PreferenceProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryQueryItem" ADD CONSTRAINT "DiscoveryQueryItem_runId_fkey" FOREIGN KEY ("runId") REFERENCES "DiscoveryRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryQueryItem" ADD CONSTRAINT "DiscoveryQueryItem_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("githubId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryCandidate" ADD CONSTRAINT "DiscoveryCandidate_runId_fkey" FOREIGN KEY ("runId") REFERENCES "DiscoveryRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryCandidate" ADD CONSTRAINT "DiscoveryCandidate_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("githubId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepositorySelection" ADD CONSTRAINT "RepositorySelection_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "DiscoveryCandidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepositorySelection" ADD CONSTRAINT "RepositorySelection_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("githubId") ON DELETE RESTRICT ON UPDATE CASCADE;
