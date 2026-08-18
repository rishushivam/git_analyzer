import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Client } from "pg";

const run = promisify(execFile);
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for E2E setup.");
const target = new URL(databaseUrl);
const databaseName = target.pathname.slice(1);
if (databaseName !== "repoforge_e2e") throw new Error("E2E setup only resets the fixed repoforge_e2e database.");

const adminUrl = new URL(databaseUrl);
adminUrl.pathname = "/postgres";
adminUrl.search = "";
const client = new Client({ connectionString: adminUrl.toString() });
await client.connect();
const existing = await client.query<{ exists: boolean }>("SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AS exists", [databaseName]);
if (!existing.rows[0]?.exists) await client.query("CREATE DATABASE repoforge_e2e");
await client.end();

await run("npx", ["prisma", "db", "push"], {
  env: { ...process.env, DATABASE_URL: databaseUrl }
});
