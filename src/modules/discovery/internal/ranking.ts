import type { CompletePreferenceProfile } from "@/modules/preferences/server";
import type { CandidateInspection } from "./types";

const stopWords = new Set(["a", "an", "and", "or", "the", "to", "for", "of", "with", "in", "on", "by", "small", "business", "businesses", "work", "manually"]);
const nicheTerms = ["workflow", "automation", "approval", "intake", "form", "scheduler", "scheduling", "pipeline", "business rule", "orchestration", "task routing", "recurring job", "notification", "document", "crm"];
const reuseTerms = ["library", "sdk", "plugin", "component", "framework", "engine", "core", "extensible", "extension", "api"];

function normalizedTerms(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9+#.]+/).filter((term) => term.length > 2 && !stopWords.has(term));
}

export function personalMatchTerms(candidate: CandidateInspection, preferences: CompletePreferenceProfile): string[] {
  const text = repositoryText(candidate);
  const personalTerms = [...new Set(normalizedTerms(preferences.targetBuyerProblem))];
  return personalTerms.filter((term) => text.includes(term));
}

export function hasStrongPersonalMatch(candidate: CandidateInspection, preferences: CompletePreferenceProfile): boolean {
  const personalTerms = [...new Set(normalizedTerms(preferences.targetBuyerProblem))];
  if (personalTerms.length === 0) return false;
  const matches = personalMatchTerms(candidate, preferences).length;
  if (personalTerms.length === 1) return matches === 1;
  return matches >= 2 && matches / personalTerms.length >= .5;
}

function containsTerm(text: string, term: string): boolean {
  return text.includes(term);
}

export function repositoryText(candidate: CandidateInspection): string {
  const repository = candidate.repository;
  return [repository.name, repository.description || "", repository.topics.join(" "), candidate.readmeExcerpt || ""].join(" ").toLowerCase();
}

export function isObviousCrypto(repository: CandidateInspection["repository"]): boolean {
  const text = [repository.name, repository.description || "", repository.topics.join(" ")].join(" ").toLowerCase();
  return /\b(crypto|cryptocurrency|blockchain|web3|defi|nft|ethereum|solana)\b/.test(text);
}

export function isTutorialOrExample(candidate: CandidateInspection): boolean {
  const text = repositoryText(candidate);
  return /\b(tutorial|course|workshop|learning project|demo project|example project|starter template)\b/.test(text)
    || /(^|[-_.])(tutorial|examples?|demo|starter)([-_.]|$)/i.test(candidate.repository.name);
}

export function isReadmeOnlyList(candidate: CandidateInspection): boolean {
  const { name, description } = candidate.repository;
  return /^awesome[-_.]/i.test(name) || /\b(curated|awesome) list\b/i.test(description || "");
}

export function nicheMatchCount(candidate: CandidateInspection): number {
  const text = repositoryText(candidate);
  return nicheTerms.filter((term) => containsTerm(text, term)).length;
}

export function scoreRepositoryFit(candidate: CandidateInspection, preferences: CompletePreferenceProfile): number {
  const text = repositoryText(candidate);
  const nicheHits = nicheMatchCount(candidate);
  const stackTerms = normalizedTerms(preferences.strongestStack);
  const stackHit = stackTerms.some((term) => text.includes(term) || candidate.repository.language?.toLowerCase() === term);
  const personalMatch = hasStrongPersonalMatch(candidate, preferences);
  return Math.min(5, (nicheHits > 0 ? 2 : 0) + (nicheHits >= 3 ? 1 : 0) + (personalMatch ? 1 : 0) + (stackHit ? 1 : 0));
}

export function scoreActivity(latestCommitAt: Date | null, runDate: Date): number {
  if (!latestCommitAt) return 0;
  const days = Math.max(0, (runDate.getTime() - latestCommitAt.getTime()) / 86_400_000);
  if (days <= 30) return 5;
  if (days <= 90) return 4;
  if (days <= 180) return 3;
  if (days <= 365) return 2;
  if (days <= 550) return 1;
  return 0;
}

export function scoreReuse(candidate: CandidateInspection): number {
  if (!candidate.packageEvidence) return 0;
  const text = repositoryText(candidate);
  const textSignals = reuseTerms.filter((term) => text.includes(term)).length;
  const packageSignals = candidate.packageEvidence.reuseKeys.length;
  if (packageSignals >= 4 || (packageSignals >= 2 && textSignals >= 3)) return 5;
  if (packageSignals >= 3 || (packageSignals >= 1 && textSignals >= 3)) return 4;
  if (packageSignals >= 2 || textSignals >= 3) return 3;
  if (packageSignals >= 1 || textSignals >= 1) return 2;
  return 1;
}

function adoptionMetric(candidate: CandidateInspection): number {
  return Math.log1p(candidate.repository.stargazers_count)
    + .7 * Math.log1p(candidate.repository.forks_count)
    + .4 * Math.log1p(candidate.npmMonthlyDownloads || 0);
}

export function assignAdoptionScores(candidates: CandidateInspection[]): void {
  const ordered = [...candidates].sort((left, right) => adoptionMetric(left) - adoptionMetric(right));
  ordered.forEach((candidate, index) => {
    const percentile = ordered.length === 1 ? .5 : index / (ordered.length - 1);
    candidate.adoptionScore = percentile >= .8 ? 5 : percentile >= .6 ? 4 : percentile >= .4 ? 3 : percentile >= .2 ? 2 : 1;
  });
}

export function calculateDiscoveryScore(candidate: CandidateInspection): number {
  return Math.round(20 * (
    .3 * candidate.repositoryFitScore
    + .2 * candidate.activityScore
    + .2 * candidate.reuseIndicatorScore
    + .2 * candidate.demandProxyScore
    + .1 * candidate.adoptionScore
  ));
}

export function compareCandidates(left: CandidateInspection, right: CandidateInspection): number {
  const materialDifference = right.discoveryScore - left.discoveryScore
    || right.repositoryFitScore - left.repositoryFitScore
    || right.activityScore - left.activityScore;
  if (materialDifference !== 0) return materialDifference;
  if (left.repository.id === right.repository.id) return 0;
  return BigInt(left.repository.id) < BigInt(right.repository.id) ? -1 : 1;
}

export function buildMatchReasons(candidate: CandidateInspection, preferences: CompletePreferenceProfile): string[] {
  const reasons: string[] = [];
  const matchedPersonalTerms = personalMatchTerms(candidate, preferences);
  if (hasStrongPersonalMatch(candidate, preferences)) {
    reasons.push(`Buyer/problem evidence: ${matchedPersonalTerms.slice(0, 3).join(" · ")}`);
  } else if (nicheMatchCount(candidate) > 0) {
    reasons.push("Matches the workflow or automation problem shape");
  }
  if (candidate.jsTsRatio >= .7) reasons.push("Strong JavaScript/TypeScript fit");
  if (candidate.reuseIndicatorScore >= 4) reasons.push("Clear reusable package or extension surface");
  else if (candidate.reuseIndicatorScore >= 2) reasons.push("Some reusable package signals");
  return reasons.slice(0, 3);
}
