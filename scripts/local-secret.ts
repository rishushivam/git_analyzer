import "dotenv/config";
import { randomBytes } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const configuredDirectory = process.env.REPOFORGE_DATA_DIR?.trim();
const dataDirectory = configuredDirectory || join(homedir(), ".repoforge");
const secretPath = join(dataDirectory, "access-secret");

await mkdir(dataDirectory, { recursive: true, mode: 0o700 });
await chmod(dataDirectory, 0o700);

let secret: string;
try {
  secret = (await readFile(secretPath, "utf8")).trim();
} catch (error) {
  if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
    throw error;
  }
  secret = randomBytes(32).toString("base64url");
  await writeFile(secretPath, `${secret}\n`, { encoding: "utf8", mode: 0o600, flag: "wx" });
}

await chmod(secretPath, 0o600);
process.stdout.write(`RepoForge local access secret:\n${secret}\n\nStored at ${secretPath} with owner-only permissions.\n`);
