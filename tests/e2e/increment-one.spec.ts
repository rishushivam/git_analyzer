import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const appOrigin = "http://127.0.0.1:3217";

async function unlock(page: import("@playwright/test").Page) {
  const secret = (await readFile(resolve(".repoforge/e2e/access-secret"), "utf8")).trim();
  await page.goto(`${appOrigin}/unlock`);
  await page.getByLabel("Local access secret").fill(secret);
  await page.getByRole("button", { name: "Unlock RepoForge" }).click();
  await expect(page).toHaveURL(/\/preferences$/);
}

test("wrong local secret stays locked with a plain error", async ({ page }) => {
  await page.goto(`${appOrigin}/unlock`);
  await page.getByLabel("Local access secret").fill("wrong-secret");
  await page.getByRole("button", { name: "Unlock RepoForge" }).click();
  await expect(page.getByText("That access secret is not correct.")).toBeVisible();
  await expect(page).toHaveURL(/\/unlock$/);
});

test("complete preferences open truthful discovery setup", async ({ page }) => {
  await unlock(page);
  await expect(page.getByRole("heading", { name: "What can you credibly build and sell?" })).toBeVisible();
  await page.getByRole("button", { name: "Save and find repositories" }).click();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole("heading", { name: "Which repository deserves deeper analysis?" })).toBeVisible();
  await expect(page.getByText("GitHub token required")).toBeVisible();
  await expect(page.getByText("No demo repositories will appear.", { exact: false })).toBeVisible();
});

test("discovery names the missing preference", async ({ page }) => {
  await unlock(page);
  await page.getByLabel("Target buyer or painful problem").fill("");
  await page.getByRole("button", { name: "Save and find repositories" }).click();
  await expect(page.getByText("Target buyer or painful problem is required.")).toBeVisible();
  await expect(page).toHaveURL(/\/preferences$/);
});
