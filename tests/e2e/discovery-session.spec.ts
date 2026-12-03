import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const fixturePath = process.env.DISCOVERY_E2E_FIXTURES;
const fixture = fixturePath
  ? (JSON.parse(readFileSync(fixturePath, "utf8")) as { tutorEmail: string; password: string })
  : null;

test.use({ trace: "off" });
test("tutor keeps account navigation through discovery, profile, refresh and logout", async ({ page }, testInfo) => {
  test.skip(!fixture, "Requires explicit disposable tutor credentials.");
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill(fixture!.tutorEmail);
  await page.getByLabel("Password", { exact: true }).fill(fixture!.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("link", { name: "Bookings", exact: true }).click();
  await page.getByRole("link", { name: "Find a tutor", exact: true }).click();
  await expect(page).toHaveURL(/\/tutors$/);
  await expect(page.getByRole("heading", { name: "Find your tutor.", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tutor studio", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Find tutors", exact: false }).click();
  await expect(page).toHaveURL(/\/tutors\?/);
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("signed-in-discovery.png"), fullPage: true });
  await page.getByRole("link", { name: "Meet your tutor", exact: false }).first().click();
  await expect(page).toHaveURL(/\/tutors\/[^/?]+$/);
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Tutor studio", exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("signed-in-tutor-profile.png"), fullPage: true });
  await page.getByRole("link", { name: "Tutor studio", exact: true }).click();
  await expect(page).toHaveURL(/\/tutor-studio/);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.goto("/tutors");
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toHaveCount(0);
});
