"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function UnlockForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/unlock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ secret: data.get("secret") })
      });
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) throw new Error(payload.message || "RepoForge could not unlock.");
      router.replace("/preferences");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "RepoForge could not unlock.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label className="field">
        <span className="label">Local access secret</span>
        <input name="secret" type="password" autoComplete="current-password" autoFocus required placeholder="Paste the secret from your terminal" />
      </label>
      {error ? <p className="error-banner" role="alert">{error}</p> : null}
      <button className="button button-primary" type="submit" disabled={pending}>
        {pending ? "Checking…" : "Unlock RepoForge"}
      </button>
    </form>
  );
}

