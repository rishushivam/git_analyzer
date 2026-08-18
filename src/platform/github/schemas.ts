import { z } from "zod";

const licenseSchema = z.object({ spdx_id: z.string().nullable() }).nullable();
const parentRepositorySchema = z.object({
  name: z.string(),
  full_name: z.string(),
  description: z.string().nullable(),
  default_branch: z.string()
});

export const githubRepositorySchema = z.object({
  id: z.number().int().nonnegative(),
  node_id: z.string(),
  name: z.string(),
  full_name: z.string(),
  private: z.boolean(),
  owner: z.object({ login: z.string() }),
  html_url: z.url(),
  url: z.url(),
  description: z.string().nullable(),
  fork: z.boolean(),
  mirror_url: z.string().nullable().optional(),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
  pushed_at: z.iso.datetime().nullable(),
  homepage: z.string().nullable().optional(),
  stargazers_count: z.number().int().nonnegative(),
  watchers_count: z.number().int().nonnegative(),
  language: z.string().nullable(),
  forks_count: z.number().int().nonnegative(),
  open_issues_count: z.number().int().nonnegative(),
  default_branch: z.string(),
  archived: z.boolean(),
  topics: z.array(z.string()).default([]),
  license: licenseSchema.optional(),
  parent: parentRepositorySchema.optional()
});

export const githubSearchSchema = z.object({
  total_count: z.number().int().nonnegative(),
  incomplete_results: z.boolean(),
  items: z.array(githubRepositorySchema)
});

export const githubLanguagesSchema = z.record(z.string(), z.number().int().nonnegative());

export const githubTreeSchema = z.object({
  sha: z.string(),
  truncated: z.boolean(),
  tree: z.array(z.object({
    path: z.string(),
    mode: z.string(),
    type: z.enum(["blob", "tree", "commit"]),
    sha: z.string(),
    size: z.number().int().nonnegative().optional(),
    url: z.url().optional()
  }))
});

export const githubContentSchema = z.object({
  type: z.literal("file"),
  encoding: z.literal("base64"),
  content: z.string(),
  sha: z.string()
});

export const githubReadmeSchema = githubContentSchema.extend({ name: z.string(), path: z.string() });

export const githubCommitSchema = z.object({
  sha: z.string().min(7),
  commit: z.object({
    committer: z.object({ date: z.iso.datetime().nullable() }).nullable(),
    author: z.object({ date: z.iso.datetime().nullable() }).nullable()
  })
});

export const githubCompareSchema = z.object({
  ahead_by: z.number().int().nonnegative(),
  total_commits: z.number().int().nonnegative()
});

export type GitHubRepository = z.infer<typeof githubRepositorySchema>;
