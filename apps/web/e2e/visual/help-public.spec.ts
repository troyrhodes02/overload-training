import { expect, test } from "@playwright/test";

/**
 * Overload 2.0 A5 (spec §10.1, §16 item 2): the public Help & guides at
 * every baseline width and appearance. The pages read the shared catalogue
 * only (the contact card's variant follows the session's presence, signed
 * out here), so they need no seeded data.
 */
const PAGES = [
  ["help-home", "/help", "Help & guides"],
  ["help-topic", "/help/topic/progress", "Progress and deloads"],
  ["help-article", "/help/why-deload", "Why did Overload say Deload?"],
] as const;

for (const [name, path, heading] of PAGES) {
  test(`public ${name}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(
      page.getByRole("heading", { level: 1, name: heading }),
    ).toBeVisible();
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
}

test("public help: /support redirects to /help", async ({ page }) => {
  await page.goto("/support");
  await expect(page).toHaveURL(/\/help$/);
});
