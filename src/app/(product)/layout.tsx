import { requireSessionOrRedirect } from "@/platform/auth/session";
import { ProductShell } from "./product-shell";
import styles from "./product-shell.module.css";

export default async function ProductLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireSessionOrRedirect();
  return (
    <main className="page-frame">
      <div className="accent-rule" />
      <ProductShell />
      <div className={styles.content}>{children}</div>
    </main>
  );
}

