import { expect, test, type Page } from "@playwright/test";

/**
 * Overload 2.0 A6 PR 5 (spec §15 "Web e2e", `keyboard.spec.ts`): the keyboard
 * contract in a real browser, on the A1 gallery (it reads no data). The same
 * at every width and appearance, so one project runs it. No screenshot: the
 * gallery baselines draw the focus outline statically.
 */
const KEYBOARD_PROJECT = "1440-light";

test.beforeEach(() => {
  test.skip(
    test.info().project.name !== KEYBOARD_PROJECT,
    `The keyboard checks run once, in ${KEYBOARD_PROJECT}.`,
  );
});

/** The focused element's outline, as the browser computes it. */
function focusOutline(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return null;
    const s = getComputedStyle(el);
    return {
      text: el.textContent?.trim() ?? "",
      id: el.id,
      style: s.outlineStyle,
      width: s.outlineWidth,
      offset: s.outlineOffset,
    };
  });
}

test("Skip to content is the first tab stop and moves focus to main", async ({
  page,
}) => {
  await page.goto("/design-system");
  await page.keyboard.press("Tab");
  const skip = await focusOutline(page);
  expect(skip?.text).toBe("Skip to content");
  expect(skip?.style).toBe("solid");
  expect(skip?.width).toBe("2px");
  expect(skip?.offset).toBe("2px");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeVisible();

  await page.keyboard.press("Enter");
  const main = await focusOutline(page);
  expect(main?.id).toBe("main");
  // main is a script-only target: no ring when it takes focus.
  expect(main?.style).toBe("none");

  // It is focusable only while it holds that focus (RD-A6-104).
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(() =>
      document.getElementById("main")?.hasAttribute("tabindex"),
    ),
  ).toBe(false);
});

test("keyboard focus is a 2 px outline at a 2 px offset, kept in forced colors", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/design-system");
  // Tab past the skip link into the page until a button takes focus.
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const tag = await page.evaluate(() => document.activeElement?.tagName);
    if (tag === "BUTTON") break;
  }
  const focused = await focusOutline(page);
  expect(focused?.style).toBe("solid");
  expect(focused?.width).toBe("2px");
  expect(focused?.offset).toBe("2px");
});
