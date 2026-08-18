import type { Metadata } from "next";
import { readPreferenceProfile } from "@/modules/preferences/server";
import { PreferencesForm } from "./preferences-form";
import styles from "./preferences.module.css";

export const metadata: Metadata = { title: "Preferences" };

export default async function PreferencesPage() {
  const profile = await readPreferenceProfile();
  return (
    <>
      <header className={styles.editorialHead}>
        <div>
          <p className="kicker">Your reality shapes every recommendation</p>
          <h1>What can you credibly build and sell?</h1>
        </div>
        <p>RepoForge uses these limits before it looks at repositories. Change them when your skills, time, or access changes.</p>
      </header>
      <div className={styles.preferences}>
        <aside className={styles.promise}>
          <blockquote>Find open-source leverage.<br /><strong>Choose one product.</strong></blockquote>
          <p>Start with your skills, reach, time, and limits. Five concrete answers are enough.</p>
        </aside>
        <PreferencesForm initialProfile={profile} />
      </div>
    </>
  );
}

