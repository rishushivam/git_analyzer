import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";

const run = promisify(execFile);
let container: StartedPostgreSqlContainer;
let prisma: typeof import("@/platform/database/prisma").prisma;
let githubJson: typeof import("./gateway").githubJson;

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:18-alpine").start();
  process.env.DATABASE_URL = container.getConnectionUri();
  process.env.APP_ORIGIN = "http://127.0.0.1:3000";
  process.env.GITHUB_TOKEN = "test-token";
  const environment = await import("@/platform/config/env");
  environment.resetEnvironmentForTests();
  await run("npx", ["prisma", "db", "push"], { env: { ...process.env, DATABASE_URL: container.getConnectionUri() } });
  prisma = (await import("@/platform/database/prisma")).prisma;
  githubJson = (await import("./gateway")).githubJson;
});

afterAll(async () => {
  await prisma.$disconnect();
  await container.stop();
});

beforeEach(async () => {
  await prisma.gitHubCacheEntry.deleteMany();
  vi.restoreAllMocks();
});

describe("GitHub response cache", () => {
  it("keeps the pagination link when a response comes from cache", async () => {
    const link = '<https://api.github.com/search/repositories?q=workflow&page=2>; rel="next"';
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json", link }
    }));
    const schema = z.object({ ok: z.boolean() });

    const first = await githubJson("/search/repositories?q=workflow", schema, 3_600);
    const cached = await githubJson("/search/repositories?q=workflow", schema, 3_600);

    expect(first).toMatchObject({ link, fromCache: false });
    expect(cached).toMatchObject({ link, fromCache: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
