import { defineConfig, devices } from "@playwright/test";

const e2eDatabaseUrl = "postgresql://repoforge:repoforge_local@127.0.0.1:54329/repoforge_e2e?schema=public";
const e2eDataDirectory = ".repoforge/e2e";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3217",
    trace: "on-first-retry",
    screenshot: "only-on-failure"
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: { args: ["--no-proxy-server"] }
      }
    }
  ],
  webServer: {
    command: "npm run e2e:prepare && npm run dev -- --port 3217",
    port: 3217,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      DATABASE_URL: e2eDatabaseUrl,
      REPOFORGE_DATA_DIR: e2eDataDirectory,
      APP_ORIGIN: "http://127.0.0.1:3217",
      GITHUB_TOKEN: ""
    }
  }
});
