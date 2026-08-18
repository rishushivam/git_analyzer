import { createHash, timingSafeEqual } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { getEnvironment } from "@/platform/config/env";

function secretPath(): string {
  const configuredDirectory = getEnvironment().REPOFORGE_DATA_DIR;
  return join(configuredDirectory || join(homedir(), ".repoforge"), "access-secret");
}

export async function readLocalAccessSecret(): Promise<string> {
  const path = secretPath();
  const file = await stat(path).catch(() => null);
  if (!file) {
    throw new Error("LOCAL_SECRET_MISSING");
  }
  if ((file.mode & 0o077) !== 0) {
    throw new Error("LOCAL_SECRET_PERMISSIONS");
  }
  const secret = (await readFile(path, "utf8")).trim();
  if (Buffer.from(secret, "utf8").byteLength < 32) {
    throw new Error("LOCAL_SECRET_INVALID");
  }
  return secret;
}

export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function secretsMatch(received: string, expected: string): boolean {
  const receivedHash = Buffer.from(hashSecret(received), "hex");
  const expectedHash = Buffer.from(hashSecret(expected), "hex");
  return timingSafeEqual(receivedHash, expectedHash);
}

export function secretHashesMatch(receivedHash: string, expectedHash: string): boolean {
  const received = Buffer.from(receivedHash, "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return received.byteLength === expected.byteLength && timingSafeEqual(received, expected);
}
