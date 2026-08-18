import { z } from "zod";
import { prisma } from "@/platform/database/prisma";

export const selectCandidateSchema = z.object({ candidateId: z.uuid() });

export async function selectCandidateForAnalysis(candidateId: string): Promise<{ commitSha: string; fullName: string }> {
  const candidate = await prisma.discoveryCandidate.findUnique({
    where: { id: candidateId },
    include: { repository: true, selection: true }
  });
  if (!candidate || !candidate.included || !candidate.latestCommitSha) throw new Error("CANDIDATE_NOT_SELECTABLE");
  if (!/^[a-f0-9]{40}$/i.test(candidate.latestCommitSha)) throw new Error("CANDIDATE_SHA_INVALID");
  if (candidate.selection) {
    return { commitSha: candidate.selection.commitSha, fullName: candidate.repository.fullName };
  }
  const selection = await prisma.repositorySelection.create({
    data: {
      candidateId: candidate.id,
      repositoryId: candidate.repositoryId,
      commitSha: candidate.latestCommitSha
    }
  });
  return { commitSha: selection.commitSha, fullName: candidate.repository.fullName };
}

