import { test, expect } from "@playwright/test";

/** Shareable Progress Cards (Pitch 28) — the auth boundary of every card route. */
const ID = "3f2c1d1e-8a7b-4c6d-9e0f-112233445566";

test.describe("card routes require authentication", () => {
  for (const route of [
    `/cards/goal/${ID}`,
    `/cards/set/${ID}`,
    `/cards/workout/${ID}`,
  ]) {
    test(`unauthenticated ${route} redirects to /login`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login(\?|$)/);
      await expect(
        page.getByRole("button", { name: /sign in/i }),
      ).toBeVisible();
    });
  }
});
