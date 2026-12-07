import { expect, test } from "@playwright/test";

// SHELL-001: test/openspec/specs/default-page/spec.md
test("SHELL-001: default page loads and shows the login component", async ({ page }) => {
  const response = await page.goto(process.env.LINK_UP_URL);

  expect(response.status()).toBe(200);
  await expect(page.locator("link-up-login form.login")).toBeVisible();
});
