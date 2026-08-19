"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DiscoveryCandidateDto, DiscoveryScreenDto } from "@/modules/discovery/browser";
import { mutateJson } from "@/shared/http/client";
import styles from "./discover.module.css";

const number = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

const exclusionNames: Record<string, string> = {
  PRIVATE_REPOSITORY: "Private",
  ARCHIVED_REPOSITORY: "Archived",
  MIRROR_REPOSITORY: "Mirror",
  LOW_OBSERVABLE_USAGE: "Low usage",
  LICENSE_REVIEW_REQUIRED: "License review required",
  NO_ROOT_PACKAGE_JSON: "No root package",
  JAVASCRIPT_TYPESCRIPT_SHARE_LOW: "Stack mismatch",
  NO_RECENT_COMMIT: "Inactive",
  TUTORIAL_OR_EXAMPLE: "Tutorial or example",
  README_ONLY_LIST: "README list",
  CRYPTO_PROJECT: "Crypto",
  OUTSIDE_WORKFLOW_NICHE: "Outside niche",
  FORK_DIRECTION_UNPROVEN: "Fork direction unclear",
  FORK_NOT_ENOUGH_AHEAD: "Fork not far enough ahead",
  RUN_INCOMPLETE: "Run incomplete",
  INSPECTION_FAILED: "Inspection failed"
};

function formatDate(value: string | null): string {
  return value ? date.format(new Date(value)) : "Not found";
}

function CandidateRow({ candidate }: { candidate: DiscoveryCandidateDto }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [selection, setSelection] = useState(candidate.selectedCommitSha);
  const [message, setMessage] = useState("");

  async function pin() {
    setPending(true);
    setMessage("");
    try {
      const result = await mutateJson<{ commitSha: string; fullName: string }>("/api/discovery/select", { candidateId: candidate.id });
      setSelection(result.commitSha);
      setMessage(`Pinned ${result.commitSha.slice(0, 9)} for analysis.`);
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "This repository could not be pinned.");
    } finally {
      setPending(false);
    }
  }

  return (
    <article className={styles.repoRow}>
      <span className={styles.rank}>{String(candidate.rank || 0).padStart(2, "0")}</span>
      <div className={styles.identity}>
        <h2><a href={candidate.htmlUrl} target="_blank" rel="noreferrer">{candidate.fullName}<span className="sr-only"> on GitHub</span></a></h2>
        <p>{candidate.description || "GitHub provides no repository description."}</p>
      </div>
      <div className={styles.matches}>
        {candidate.matchReasons.length ? candidate.matchReasons.map((reason) => <span key={reason}>{reason}</span>) : <span>Passed the recorded candidate rules</span>}
      </div>
      <div className={styles.facts}>
        <span>{number.format(candidate.stars)} stars</span>
        <span>{number.format(candidate.forks)} forks</span>
        <span>{candidate.jsTsPercent}% JS/TS</span>
        <span>{candidate.licenseSpdx || "License unclear"}</span>
      </div>
      <div className={styles.score}>
        <strong>{candidate.scores.total}</strong>
        <span>Discovery score</span>
      </div>
      <div className={styles.rowActions}>
        <details className={styles.inspect}>
          <summary className="button button-small">Inspect</summary>
          <div className={styles.evidencePanel}>
            <div className={styles.factorHead}>
              <div><span className="label">Why it is here</span><strong>Discovery evidence, not a product verdict</strong></div>
              <span className={styles.sha}>{candidate.latestCommitSha?.slice(0, 12) || "No commit"}</span>
            </div>
            <dl className={styles.factorGrid}>
              <div><dt>Repository fit</dt><dd>{candidate.scores.repositoryFit}/5</dd></div>
              <div><dt>Activity</dt><dd>{candidate.scores.activity}/5</dd></div>
              <div><dt>Reuse indicator</dt><dd>{candidate.scores.reuse}/5</dd></div>
              <div><dt>Demand proxy</dt><dd>{candidate.scores.demand}/5 <small>not checked yet</small></dd></div>
              <div><dt>Adoption</dt><dd>{candidate.scores.adoption}/5</dd></div>
            </dl>
            <div className={styles.observed}>
              <p><span className="label">Default-branch commit</span>{formatDate(candidate.latestCommitAt)} · {candidate.latestCommitSha || "Missing"}</p>
              <p><span className="label">Published package</span>{candidate.npmMonthlyDownloads === null ? "No verified npm download count" : `${number.format(candidate.npmMonthlyDownloads)} downloads last month`}</p>
            </div>
            {candidate.warnings.map((warning) => <p className={styles.warning} key={warning}>{warning}</p>)}
          </div>
        </details>
        <button className="button button-primary button-small" type="button" onClick={pin} disabled={pending || Boolean(selection)}>
          {pending ? "Pinning…" : selection ? `Pinned ${selection.slice(0, 7)}` : "Pin commit"}
        </button>
        {message ? <span className={styles.rowMessage} role="status">{message}</span> : null}
      </div>
    </article>
  );
}

function ExclusionRow({ candidate }: { candidate: DiscoveryCandidateDto }) {
  return (
    <article className={styles.exclusionRow}>
      <div>
        <a href={candidate.htmlUrl} target="_blank" rel="noreferrer">{candidate.fullName}</a>
        <span>{candidate.description || "No description"}</span>
      </div>
      <strong>{exclusionNames[candidate.exclusionCode || ""] || candidate.exclusionCode || "Excluded"}</strong>
      <p>{candidate.exclusionDetail}</p>
    </article>
  );
}

export function DiscoverView({ initialScreen }: { initialScreen: DiscoveryScreenDto }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function runDiscovery() {
    setPending(true);
    setError("");
    try {
      await mutateJson<{ runId: string }>("/api/discovery/run");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Discovery could not finish.");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  const { run } = initialScreen;
  return (
    <>
      <header className={styles.compactHead}>
        <div>
          <p className="kicker">Explore · real public repositories</p>
          <h1>Which repository deserves deeper analysis?</h1>
        </div>
        <p>Discovery scores use personal fit, activity, reuse signals, and adoption. They do not claim a product idea or buyer demand.</p>
      </header>

      <section className={styles.tools} aria-label="Discovery controls">
        <div className={styles.scope}>
          <span className="label">Current proving ground</span>
          <strong>Small-business workflow engines · TypeScript and Node.js</strong>
        </div>
        <div className={styles.toolActions}>
          <Link className="button" href="/preferences">Edit preferences</Link>
          <button className="button button-dark" type="button" onClick={runDiscovery} disabled={pending || !initialScreen.githubConfigured}>
            {pending ? "Inspecting GitHub…" : run ? "Run discovery again" : "Search GitHub"}
          </button>
        </div>
      </section>

      {!initialScreen.githubConfigured ? (
        <section className={styles.setupNotice}>
          <div><span className="label">GitHub token required</span><strong>Complete discovery needs authenticated GitHub access.</strong></div>
          <p>Add <code>GITHUB_TOKEN</code> to <code>.env</code>, then restart RepoForge. The token is only sent to <code>api.github.com</code>.</p>
        </section>
      ) : null}
      {pending ? <div className="notice"><strong>Checking repository evidence one request at a time.</strong><span>Metadata, root package, languages, README, commit, forks, license, and npm can take a few minutes.</span></div> : null}
      {error ? <div className="error-banner" role="alert">{error}</div> : null}
      {run?.errorMessage ? <div className="error-banner"><strong>{run.errorCode}</strong> · {run.errorMessage}{run.rateLimitResetAt ? ` Retry after ${formatDate(run.rateLimitResetAt)}.` : ""}</div> : null}

      {!run ? (
        <section className={styles.empty}>
          <span className={styles.emptyNumber}>01</span>
          <div><p className="kicker">First real batch</p><h2>Search three saved GitHub recipes.</h2><p>No demo repositories will appear. RepoForge records the exact query, returned IDs, result order, every exclusion, and the commit you choose.</p></div>
          <RecipeList recipes={initialScreen.recipes} />
        </section>
      ) : (
        <>
          <section className={styles.runSummary}>
            <div><span className="label">Latest run</span><strong>{formatDate(run.runDate)}</strong></div>
            <div><span className="label">Unique results inspected</span><strong>{run.returnedCount}</strong></div>
            <div><span className="label">Eligible repositories</span><strong>{run.eligibleCount}</strong></div>
            <div><span className="label">Usage threshold</span><strong>{run.thresholdUsed} stars or 20 forks</strong></div>
            <div><span className="label">GitHub requests left</span><strong>{run.rateLimitRemaining ?? "Cached"}</strong></div>
          </section>
          {run.thresholdWasLowered ? <div className="notice"><strong>Threshold lowered once, as planned.</strong><span>Fewer than 15 repositories passed at 100 stars, so this run recorded a 50-star floor.</span></div> : null}
          <section className={styles.explainer}>
            <p><strong>Score =</strong> 30% repository fit + 20% activity + 20% reuse + 20% demand + 10% adoption. Every factor is 0–5; missing evidence is 0.</p>
            <span>Rank chooses what to inspect next. It is not a build recommendation.</span>
          </section>
          {run.candidates.length ? (
            <section className={styles.repoList} aria-label="Eligible repositories">
              {run.candidates.map((candidate) => <CandidateRow candidate={candidate} key={candidate.id} />)}
            </section>
          ) : run.status === "COMPLETE" ? (
            <section className={styles.nullResult}><h2>No repository passed this batch.</h2><p>The exclusions below explain why. Change a real preference or wait for repository conditions to change; RepoForge will not fill the list with weaker fake matches.</p></section>
          ) : null}
          <section className={styles.auditArea}>
            <RecipeList recipes={run.querySnapshot} />
            <details className={styles.exclusions}>
              <summary><span>Excluded repositories</span><strong>{run.exclusions.length}</strong></summary>
              <div>{run.exclusions.map((candidate) => <ExclusionRow candidate={candidate} key={candidate.id} />)}</div>
            </details>
          </section>
        </>
      )}
    </>
  );
}

function RecipeList({ recipes }: { recipes: ReadonlyArray<{ key: string; label: string; query: string }> }) {
  return (
    <details className={styles.recipes}>
      <summary>Saved search recipes <span>{recipes.length}</span></summary>
      <ol>{recipes.map((recipe) => <li key={recipe.key}><strong>{recipe.label}</strong><code>{recipe.query}</code></li>)}</ol>
    </details>
  );
}
