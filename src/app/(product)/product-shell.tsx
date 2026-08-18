"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { mutateJson } from "@/shared/http/client";
import styles from "./product-shell.module.css";

export function ProductShell() {
  const pathname = usePathname();
  const router = useRouter();
  const [locking, setLocking] = useState(false);

  function changeTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    localStorage.setItem("rf_theme", next);
  }

  async function lock() {
    setLocking(true);
    try {
      await mutateJson<{ ok: true }>("/api/auth/lock");
      router.replace("/unlock");
      router.refresh();
    } finally {
      setLocking(false);
    }
  }

  const exploreActive = pathname === "/preferences" || pathname.startsWith("/discover");
  return (
    <header className={styles.header}>
      <Link className={styles.brand} href="/discover" aria-label="RepoForge home">Repo<b>Forge</b></Link>
      <nav className={styles.nav} aria-label="Product">
        <Link href="/discover" aria-current={exploreActive ? "page" : undefined}>Explore</Link>
        <span aria-disabled="true" title="Available after repository analysis">Runs <small>later</small></span>
        <span aria-disabled="true" title="Available after a product decision">Workspace <small>later</small></span>
      </nav>
      <div className={styles.tools}>
        <Link className={styles.preferences} href="/preferences" aria-current={pathname === "/preferences" ? "page" : undefined}>Preferences</Link>
        <button className={styles.theme} type="button" onClick={changeTheme} aria-label="Change color theme">Theme</button>
        <button className={styles.lock} type="button" onClick={lock} disabled={locking}>{locking ? "Locking…" : "Lock"}</button>
      </div>
    </header>
  );
}
