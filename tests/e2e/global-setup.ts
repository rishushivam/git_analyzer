import { randomBytes } from "node:crypto";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export const e2eSecret = "repoforge-e2e-local-secret-00000000000000000000";

export default async function globalSetup() {
  const directory = resolve(".repoforge/e2e");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await chmod(directory, 0o700);
  const padding = randomBytes(8).toString("hex");
  await writeFile(resolve(directory, "access-secret"), `${e2eSecret}${padding}\n`, { mode: 0o600 });

  // Playwright's port check can pass before Next has finished its first route graph.
  await new Promise((resolveDelay) => setTimeout(resolveDelay, 2_000));
}
