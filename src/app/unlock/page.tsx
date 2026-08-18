import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveSession } from "@/platform/auth/session";
import { UnlockForm } from "./unlock-form";
import styles from "./unlock.module.css";

export const metadata: Metadata = { title: "Unlock" };

export default async function UnlockPage() {
  if (await getActiveSession()) redirect("/preferences");
  return (
    <main className={`page-frame ${styles.frame}`}>
      <div className="accent-rule" />
      <section className={styles.pitch}>
        <p className="kicker">Private by default · local access</p>
        <h1>Find open-source leverage.<br /><strong>Choose one product.</strong></h1>
        <p>RepoForge stays on this machine. Unlock it with the secret stored outside this repository.</p>
      </section>
      <section className={styles.formPanel}>
        <div>
          <span className="label">RepoForge / personal workspace</span>
          <h2>Welcome back.</h2>
          <p className="muted">Use the local secret created for this machine.</p>
        </div>
        <UnlockForm />
        <aside className={styles.setup}>
          <span className="label">First time here?</span>
          <p>Run <code>npm run secret</code> in the RepoForge terminal. The command creates an owner-only secret and shows it once you ask.</p>
        </aside>
      </section>
    </main>
  );
}

