"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { missingPreferenceFields, preferenceFieldLabels, type PreferenceDraft, type PreferenceField } from "@/modules/preferences/browser";
import { mutateJson } from "@/shared/http/client";
import styles from "./preferences.module.css";

const buildCapacityOptions = ["Solo · 2–3 weeks", "Solo · 4–6 weeks", "Solo · 2–3 months", "Small team · 4–6 weeks"];
const businessModelOptions = ["Simple SaaS subscription", "Usage-based SaaS", "Paid self-hosted license", "Services first, product later"];

type SaveResponse = { profile: PreferenceDraft };

export function PreferencesForm({ initialProfile }: { initialProfile: PreferenceDraft }) {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [errors, setErrors] = useState<Partial<Record<PreferenceField, string>>>({});
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState<"draft" | "discover" | null>(null);

  function update(field: PreferenceField, value: string) {
    setProfile((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setStatus("");
  }

  async function save(intent: "draft" | "discover") {
    if (intent === "discover") {
      const missing = missingPreferenceFields(profile);
      if (missing.length) {
        setErrors(Object.fromEntries(missing.map((field) => [field, `${preferenceFieldLabels[field]} is required.`])));
        document.getElementById(missing[0]!)?.focus();
        return;
      }
    }
    setPending(intent);
    setStatus("");
    try {
      const response = await mutateJson<SaveResponse>("/api/preferences", { intent, profile }, "PUT");
      setProfile(response.profile);
      if (intent === "discover") {
        router.push("/discover");
        router.refresh();
      } else {
        setStatus("Draft saved on this machine.");
      }
    } catch (caught) {
      setStatus(caught instanceof Error ? caught.message : "Preferences could not be saved.");
    } finally {
      setPending(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save("discover");
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={`field ${styles.wide}`} data-invalid={Boolean(errors.targetBuyerProblem)}>
        <label className="label" htmlFor="targetBuyerProblem">Target buyer or painful problem</label>
        <input id="targetBuyerProblem" value={profile.targetBuyerProblem} onChange={(event) => update("targetBuyerProblem", event.target.value)} placeholder="Small service businesses coordinating work manually" aria-describedby="buyer-help buyer-error" aria-invalid={Boolean(errors.targetBuyerProblem)} />
        <span className="field-help" id="buyer-help">Name a buyer or problem you can investigate this month.</span>
        {errors.targetBuyerProblem ? <span className="field-error" id="buyer-error">{errors.targetBuyerProblem}</span> : null}
      </div>
      <div className="field" data-invalid={Boolean(errors.strongestStack)}>
        <label className="label" htmlFor="strongestStack">Strongest technical stack</label>
        <input id="strongestStack" value={profile.strongestStack} onChange={(event) => update("strongestStack", event.target.value)} placeholder="TypeScript · Next.js · Node.js" aria-invalid={Boolean(errors.strongestStack)} />
        <span className="field-help">The stack you can ship and maintain fastest.</span>
        {errors.strongestStack ? <span className="field-error">{errors.strongestStack}</span> : null}
      </div>
      <div className="field" data-invalid={Boolean(errors.buildCapacity)}>
        <label className="label" htmlFor="buildCapacity">Build capacity</label>
        <select id="buildCapacity" value={profile.buildCapacity} onChange={(event) => update("buildCapacity", event.target.value)} aria-invalid={Boolean(errors.buildCapacity)}>
          <option value="">Choose a realistic window</option>
          {buildCapacityOptions.map((option) => <option key={option}>{option}</option>)}
        </select>
        <span className="field-help">Time available for a useful first version.</span>
        {errors.buildCapacity ? <span className="field-error">{errors.buildCapacity}</span> : null}
      </div>
      <div className="field" data-invalid={Boolean(errors.businessModel)}>
        <label className="label" htmlFor="businessModel">Preferred business model</label>
        <select id="businessModel" value={profile.businessModel} onChange={(event) => update("businessModel", event.target.value)} aria-invalid={Boolean(errors.businessModel)}>
          <option value="">Choose how you prefer to charge</option>
          {businessModelOptions.map((option) => <option key={option}>{option}</option>)}
        </select>
        <span className="field-help">A preference, not a promise about the market.</span>
        {errors.businessModel ? <span className="field-error">{errors.businessModel}</span> : null}
      </div>
      <div className="field" data-invalid={Boolean(errors.hardLimits)}>
        <label className="label" htmlFor="hardLimits">Hard limits</label>
        <input id="hardLimits" value={profile.hardLimits} onChange={(event) => update("hardLimits", event.target.value)} placeholder="No GPU · low ops · clear reuse rights" aria-invalid={Boolean(errors.hardLimits)} />
        <span className="field-help">License, infrastructure, budget, or customer-access limits.</span>
        {errors.hardLimits ? <span className="field-error">{errors.hardLimits}</span> : null}
      </div>
      <div className={`${styles.actions} ${styles.wide}`}>
        <button className="button button-primary" type="submit" disabled={pending !== null}>{pending === "discover" ? "Saving…" : "Save and find repositories"}</button>
        <button className="button button-quiet" type="button" onClick={() => void save("draft")} disabled={pending !== null}>{pending === "draft" ? "Saving…" : "Save draft"}</button>
        <span className={styles.status} role="status">{status}</span>
      </div>
    </form>
  );
}
