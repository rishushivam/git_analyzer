import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";

const run = promisify(execFile);
let container: StartedPostgreSqlContainer;
let prisma: typeof import("@/platform/database/prisma").prisma;
let store: typeof import("./profile-store");

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:18-alpine").start();
  process.env.DATABASE_URL = container.getConnectionUri();
  process.env.APP_ORIGIN = "http://127.0.0.1:3000";
  const environment = await import("@/platform/config/env");
  environment.resetEnvironmentForTests();
  await run("npx", ["prisma", "db", "push"], { env: { ...process.env, DATABASE_URL: container.getConnectionUri() } });
  prisma = (await import("@/platform/database/prisma")).prisma;
  store = await import("./profile-store");
});

afterAll(async () => {
  await prisma.$disconnect();
  await container.stop();
});

beforeEach(async () => {
  await prisma.preferenceProfile.deleteMany();
});

describe("preference persistence", () => {
  it("returns useful unsaved defaults, then creates version one", async () => {
    expect((await store.getPreferenceProfile()).version).toBe(0);
    const saved = await store.savePreferenceProfile({
      targetBuyerProblem: "Repair shops managing job exceptions",
      strongestStack: "TypeScript",
      buildCapacity: "Solo · 4–6 weeks",
      businessModel: "Simple SaaS subscription",
      hardLimits: "Low ops",
      version: 0
    });
    expect(saved.version).toBe(1);
    expect((await store.getPreferenceProfile()).targetBuyerProblem).toContain("Repair shops");
  });

  it("rejects a stale write instead of losing a newer profile", async () => {
    const first = await store.savePreferenceProfile({
      targetBuyerProblem: "Repair shops managing jobs",
      strongestStack: "TypeScript",
      buildCapacity: "Six weeks",
      businessModel: "SaaS",
      hardLimits: "Low ops",
      version: 0
    });
    const second = await store.savePreferenceProfile({ ...first, strongestStack: "TypeScript and PostgreSQL" });
    await expect(store.savePreferenceProfile({ ...first, strongestStack: "Stale value" })).rejects.toThrow("PROFILE_CHANGED");
    expect((await store.getPreferenceProfile()).strongestStack).toBe(second.strongestStack);
  });
});
