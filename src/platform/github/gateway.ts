import { createHash } from "node:crypto";
import { z, type ZodType } from "zod";
import { prisma } from "@/platform/database/prisma";
import { getEnvironment } from "@/platform/config/env";

const API_ORIGIN = "https://api.github.com";
const MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
const inflight = new Map<string, Promise<GitHubResponse<unknown>>>();
let credentialQueue: Promise<void> = Promise.resolve();
let latestRate: GitHubRate = { remaining: null, resetAt: null };

export type GitHubRate = { remaining: number | null; resetAt: Date | null };
export type GitHubResponse<T> = { data: T; rate: GitHubRate; link: string | null; fromCache: boolean };

export class GitHubRequestError extends Error {
  constructor(
    public readonly code: "GITHUB_AUTH_REQUIRED" | "GITHUB_RATE_LIMITED" | "GITHUB_NOT_FOUND" | "GITHUB_RESPONSE_INVALID" | "GITHUB_REQUEST_FAILED",
    message: string,
    public readonly status: number,
    public readonly retryAt: Date | null = null
  ) {
    super(message);
  }
}

function stableKey(url: string): string {
  return createHash("sha256").update(url).digest("hex");
}

function parseRate(headers: Headers): GitHubRate {
  const remainingValue = headers.get("x-ratelimit-remaining");
  const resetValue = headers.get("x-ratelimit-reset");
  return {
    remaining: remainingValue === null ? null : Number.parseInt(remainingValue, 10),
    resetAt: resetValue === null ? null : new Date(Number.parseInt(resetValue, 10) * 1000)
  };
}

function parseRetryAt(headers: Headers): Date | null {
  const retryAfter = headers.get("retry-after");
  if (retryAfter) return new Date(Date.now() + Number.parseInt(retryAfter, 10) * 1000);
  return parseRate(headers).resetAt;
}

function queueRequest<T>(work: () => Promise<T>): Promise<T> {
  const result = credentialQueue.then(work, work);
  credentialQueue = result.then(() => undefined, () => undefined);
  return result;
}

async function requestUncached(url: string, ttlSeconds: number): Promise<GitHubResponse<unknown>> {
  const environment = getEnvironment();
  if (!environment.GITHUB_TOKEN) {
    throw new GitHubRequestError("GITHUB_AUTH_REQUIRED", "Add GITHUB_TOKEN to .env before running complete discovery.", 401);
  }
  const key = stableKey(url);
  const cached = await prisma.gitHubCacheEntry.findUnique({ where: { cacheKey: key } });
  if (cached && cached.expiresAt > new Date()) {
    return { data: JSON.parse(cached.body), rate: { remaining: null, resetAt: null }, link: cached.linkHeader, fromCache: true };
  }

  const headers = new Headers({
    accept: "application/vnd.github+json",
    authorization: `Bearer ${environment.GITHUB_TOKEN}`,
    "user-agent": "RepoForge/0.1",
    "x-github-api-version": "2022-11-28"
  });
  if (cached?.etag) headers.set("if-none-match", cached.etag);
  if (cached?.lastModified) headers.set("if-modified-since", cached.lastModified);

  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
  const rate = parseRate(response.headers);
  latestRate = rate;
  if (response.status === 304 && cached) {
    const linkHeader = response.headers.get("link") || cached.linkHeader;
    await prisma.gitHubCacheEntry.update({
      where: { cacheKey: key },
      data: { expiresAt: new Date(Date.now() + ttlSeconds * 1000), linkHeader }
    });
    return { data: JSON.parse(cached.body), rate, link: linkHeader, fromCache: true };
  }
  if (response.status === 401) {
    throw new GitHubRequestError("GITHUB_AUTH_REQUIRED", "GitHub rejected the configured token. Check GITHUB_TOKEN in .env.", 401);
  }
  if (response.status === 403 || response.status === 429) {
    throw new GitHubRequestError("GITHUB_RATE_LIMITED", "GitHub paused this discovery run. Retry after the shown reset time.", response.status, parseRetryAt(response.headers));
  }
  if (response.status === 404) {
    throw new GitHubRequestError("GITHUB_NOT_FOUND", "GitHub could not find this repository resource.", 404);
  }
  if (!response.ok) {
    throw new GitHubRequestError("GITHUB_REQUEST_FAILED", `GitHub returned ${response.status} for a discovery request.`, response.status);
  }
  const body = await response.text();
  if (Buffer.byteLength(body, "utf8") > MAX_RESPONSE_BYTES) {
    throw new GitHubRequestError("GITHUB_RESPONSE_INVALID", "GitHub returned more data than the discovery safety limit.", 502);
  }
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw new GitHubRequestError("GITHUB_RESPONSE_INVALID", "GitHub returned invalid JSON.", 502);
  }
  const linkHeader = response.headers.get("link");
  await prisma.gitHubCacheEntry.upsert({
    where: { cacheKey: key },
    create: {
      cacheKey: key,
      url,
      status: response.status,
      body,
      etag: response.headers.get("etag"),
      lastModified: response.headers.get("last-modified"),
      linkHeader,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000)
    },
    update: {
      status: response.status,
      body,
      etag: response.headers.get("etag"),
      lastModified: response.headers.get("last-modified"),
      linkHeader,
      capturedAt: new Date(),
      expiresAt: new Date(Date.now() + ttlSeconds * 1000)
    }
  });
  return { data, rate, link: linkHeader, fromCache: false };
}

export function getLatestGitHubRate(): GitHubRate {
  return latestRate;
}

export function nextGitHubPage(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(",")) {
    const match = part.match(/^\s*<([^>]+)>;\s*rel="([^"]+)"\s*$/);
    if (!match || match[2] !== "next") continue;
    const url = new URL(match[1]!);
    if (url.origin !== API_ORIGIN) throw new Error("GitHub pagination left the allowed API origin.");
    return url.toString();
  }
  return null;
}

export async function githubJson<T>(path: string, schema: ZodType<T>, ttlSeconds = 86_400): Promise<GitHubResponse<T>> {
  const url = new URL(path, API_ORIGIN);
  if (url.origin !== API_ORIGIN) throw new Error("GitHub path left the allowed API origin.");
  const key = stableKey(url.toString());
  const existing = inflight.get(key);
  const request = existing ?? queueRequest(() => requestUncached(url.toString(), ttlSeconds));
  if (!existing) inflight.set(key, request);
  try {
    const response = await request;
    const parsed = schema.safeParse(response.data);
    if (!parsed.success) {
      throw new GitHubRequestError("GITHUB_RESPONSE_INVALID", `GitHub response failed validation: ${z.prettifyError(parsed.error)}`, 502);
    }
    return { ...response, data: parsed.data };
  } finally {
    if (!existing) inflight.delete(key);
  }
}
