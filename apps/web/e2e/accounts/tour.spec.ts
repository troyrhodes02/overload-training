import {
  test,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { TOUR_STEPS } from "../../src/lib/tour/steps";
import { tourCard } from "./tour-support";

/**
 * The tours against the LOCAL Supabase stack (Onboarding Tour spec §14.3;
 * R28; Overload 2.0 A5 spec §12, §15): the first-login tour ("Your first
 * workout"), play-throughs at phone and desktop widths (the standing D4
 * check: every step points at a control that exists on its screen at that
 * width, or is a note), Done / Skip / Escape / abandoning, Settings → Take a
 * tour opening Help at Guided tours, replay from Help's tour cards and an
 * article's Take the tour, and isolation between accounts. Serial; only
 * temporary accounts are created, and each is removed through the app's own
 * deletion flow. Every account here is empty (no plan, no workouts), so the
 * steps that need a plan or a logged workout are skipped by the mechanism.
 */

test.describe.configure({ mode: "serial" });

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/127\.0\.0\.1:/.test(URL_)) {
  throw new Error(
    "The Onboarding Tour suite runs against the local stack only.",
  );
}
const admin = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
  auth: { persistSession: false, autoRefreshToken: false },
});

const stamp = Date.now();
const tag = String(stamp).slice(-8);
const account = (k: string) => ({
  email: `e2e-${stamp}-tour-${k}@example.test`,
  password: `tour-pass-${k}-123`,
  username: `e2e_t${k}_${tag}`,
});
const T = account("t"); // finishes the tour
const S = account("s"); // skips it
const E = account("e"); // abandons it
const D = account("d"); // first page is not Today
const ALL = [T, S, E, D];
const DB_URL = process.env.DATABASE_URL ?? "";
if (!/^postgresql:\/\/[^@]*@127\.0\.0\.1:/.test(DB_URL)) {
  throw new Error(
    "The Onboarding Tour suite runs against the local stack only.",
  );
}

/**
 * Test-only: make this suite's OWN temporary account due again, as if it had
 * just signed up and never been shown the tour (stands in for a first page
 * reached by a bookmark or deep link, which the signup redirect never is).
 */
async function makeOwnAccountDue(email: string) {
  const db = new Client({ connectionString: DB_URL });
  await db.connect();
  try {
    const res = await db.query(
      `UPDATE tour_progress SET offered_at = NULL, outcome = NULL, outcome_at = NULL
        WHERE user_id = (SELECT id FROM auth.users WHERE email = $1)`,
      [email],
    );
    expect(res.rowCount).toBe(1);
  } finally {
    await db.end();
  }
}

const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 800 };

/** A step as an empty account sees it: its route, and its anchor or a note. */
type Seen = { route: string; anchor: string | null };
const NOTE = null;

/** Your first workout, empty account: no block, call or schedule actions. */
const FIRST_WORKOUT: Seen[] = [
  { route: "/", anchor: "today-heading" },
  { route: "/", anchor: "today-day" },
  { route: "/", anchor: NOTE }, // In the workout
];
/** Fix a logged workout, empty account: no finished workout to open. */
const FIX_DESKTOP: Seen[] = [
  { route: "/history", anchor: "nav-history" },
  { route: "/history", anchor: NOTE }, // Edit workout
  { route: "/history", anchor: NOTE }, // Correct
];
/** Share with a friend: everything on You. */
const SHARE_PHONE: Seen[] = [
  { route: "/you", anchor: "you-title" },
  { route: "/you", anchor: "you-friends" },
  { route: "/you", anchor: "you-shared" },
  { route: "/you", anchor: NOTE }, // Sharing a workout
  { route: "/you", anchor: "you-settings" }, // Profile & privacy
];
/** What moved in Overload 2.0 on a phone (empty account). */
const MOVED_PHONE: Seen[] = [
  { route: "/", anchor: "today-heading" },
  { route: "/", anchor: "nav-tabs" },
  { route: "/history", anchor: "page-history" },
  { route: "/plan", anchor: "plan-resources" },
  { route: "/you", anchor: "you-settings" },
  { route: "/you", anchor: "you-help" },
];

const contexts: BrowserContext[] = [];
async function newPage(browser: Browser, viewport = PHONE): Promise<Page> {
  const ctx = await browser.newContext({
    timezoneId: "America/Chicago",
    viewport,
  });
  contexts.push(ctx);
  return ctx.newPage();
}

async function userExists(email: string): Promise<boolean> {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  return data.users.some((u) => u.email === email);
}

async function signUp(p: Page, who: typeof T) {
  await p.goto("/signup");
  await p.getByLabel("First name").fill("Robin");
  await p.getByLabel("Last name").fill("Tester");
  await p.getByLabel("Username").fill(who.username);
  await p.getByLabel("Email").fill(who.email);
  await p.getByLabel("Password", { exact: true }).fill(who.password);
  await p.getByLabel("Confirm password", { exact: true }).fill(who.password);
  await p.getByRole("button", { name: "Create account" }).click();
  await expect(p).toHaveURL(/\/$/);
}

async function signIn(p: Page, who: typeof T) {
  await p.goto("/login");
  await p.getByLabel("Email").fill(who.email);
  await p.getByLabel("Password", { exact: true }).fill(who.password);
  await p.getByRole("button", { name: "Sign in" }).click();
  await expect(p).toHaveURL(/\/$/);
}

async function signOut(p: Page) {
  // Overload 2.0 A2: Sign out is on Settings at every width.
  await p.goto("/settings");
  await p.getByRole("button", { name: "Sign out" }).click();
  await expect(p).toHaveURL(/\/login/);
}

/**
 * Wait until step `n` of the running tour `title` is fully shown (not
 * loading). The total can shrink as steps with no target are skipped.
 */
async function shownStep(p: Page, title: string, n: number) {
  const card = tourCard(p);
  await expect(card.locator("p").first()).toHaveText(
    new RegExp(`^${title.replace(/[.]/g, "\\.")} · step ${n} of \\d+$`),
    { timeout: 20_000 },
  );
  await expect(card.getByRole("button", { name: /^(Next|Done)$/ })).toBeEnabled(
    { timeout: 20_000 },
  );
  // Let the spotlight settle on its target.
  await p.waitForTimeout(250);
}

/**
 * The anchor the spotlight is drawn around: the [data-tour] element whose
 * box, inflated by the spotlight padding, equals the spotlight's box — and
 * that element really is visible.
 */
function spotlitAnchor(p: Page) {
  return p.evaluate(() => {
    const spot = document
      .querySelector("[data-tour-spotlight]")
      ?.getBoundingClientRect();
    if (!spot) return null;
    const near = (a: number, b: number) => Math.abs(a - b) < 1.5;
    const el = [...document.querySelectorAll<HTMLElement>("[data-tour]")].find(
      (e) => {
        const r = e.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          near(r.left - 6, spot.left) &&
          near(r.top - 6, spot.top) &&
          near(r.width + 12, spot.width) &&
          near(r.height + 12, spot.height)
        );
      },
    );
    return el ? el.getAttribute("data-tour") : null;
  });
}

/**
 * Walks a whole tour from step 1, asserting each step's route and target (or
 * that it is a centred note with no spotlight) and focus. Ends with Done.
 */
async function playThrough(p: Page, title: string, steps: Seen[]) {
  for (let n = 1; n <= steps.length; n++) {
    const want = steps[n - 1];
    await shownStep(p, title, n);
    expect(new URL(p.url()).pathname).toBe(want.route);
    if (want.anchor === NOTE) {
      await expect(p.locator("[data-tour-note]")).toBeVisible();
      await expect(p.locator("[data-tour-spotlight]")).toHaveCount(0);
    } else {
      await expect(p.locator("[data-tour-spotlight]")).toBeAttached();
      const anchor = await spotlitAnchor(p);
      expect([n, anchor]).toEqual([n, want.anchor]);
      // The anchor is one a registry step itself names, on this route.
      const step = TOUR_STEPS.find(
        (s) =>
          s.route === want.route && s.targets.some((t) => t.anchor === anchor),
      );
      expect(step).toBeDefined();
    }
    const last = n === steps.length;
    const primary = tourCard(p).getByRole("button", {
      name: last ? "Done" : "Next",
    });
    await expect(primary).toBeFocused();
    await primary.click();
  }
  await expect(tourCard(p)).toHaveCount(0);
}

/** Settings → Take a tour opens Help at Guided tours (RD-A5-19). */
async function openGuidedTours(p: Page) {
  await p.goto("/settings");
  await p.getByRole("link", { name: "Take a tour" }).click();
  await expect(p).toHaveURL(/\/you\/help\?section=tours$/);
  await expect(
    p.getByRole("heading", { name: "Guided tours" }).filter({ visible: true }),
  ).toBeFocused();
}

/** Replays a listed tour from its Help card. */
async function replay(p: Page, title: string) {
  await openGuidedTours(p);
  await p
    .getByRole("button", { name: new RegExp(`^${title}, \\d+-second tour`) })
    .filter({ visible: true })
    .click();
}

test.afterAll(async ({ browser }) => {
  for (const ctx of contexts) await ctx.close().catch(() => undefined);
  for (const who of ALL) {
    if (!(await userExists(who.email))) continue;
    const p = await newPage(browser);
    await signIn(p, who);
    await p.goto("/settings/delete-account");
    await p.getByLabel("Password", { exact: true }).fill(who.password);
    await p.getByRole("button", { name: "Delete account permanently" }).click();
    await expect(p).toHaveURL(/\/login\?notice=deleted$/);
    await p.context().close();
  }
});

test("first login opens Your first workout; at 375 it walks Today and its note, and Done returns to Today", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signUp(p, T);
  await playThrough(p, "Your first workout", FIRST_WORKOUT);
  await expect(p).toHaveURL(/\/$/);
  await expect(p.getByRole("dialog")).toHaveCount(0);
  // The page is usable: a tab navigates.
  await p
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Goals" })
    .click();
  await expect(p).toHaveURL(/\/goals$/);
  await expect(
    p.getByRole("heading", { level: 1, name: "Goals" }),
  ).toBeVisible();
});

test("a finished tour never opens by itself again: reload, sign out and in", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signIn(p, T);
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
  await p.reload();
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
  await signOut(p);
  await signIn(p, T);
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
});

test("at 1280, Settings → Take a tour opens Guided tours; Fix a logged workout runs and Done returns to its card", async ({
  browser,
}) => {
  const p = await newPage(browser, DESKTOP);
  // Dark here, light on the phone walk: both appearances are seen.
  await p.emulateMedia({ colorScheme: "dark" });
  await signIn(p, T);
  await replay(p, "Fix a logged workout");
  await playThrough(p, "Fix a logged workout", FIX_DESKTOP);
  await expect(p).toHaveURL(/\/you\/help\?section=tours$/);
  await expect(
    p.locator('[data-tour-start="fix-logged-workout"]').filter({
      visible: true,
    }),
  ).toBeFocused();
  // The replay re-armed nothing.
  await p.reload();
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
});

test("at 375, Share with a friend runs on You from its Help card", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signIn(p, T);
  await replay(p, "Share with a friend");
  await playThrough(p, "Share with a friend", SHARE_PHONE);
});

test("What moved in Overload 2.0 starts from its article and walks the app at 375", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signIn(p, T);
  await p.goto("/you/help/whats-new-in-overload-2");
  await p.getByRole("button", { name: "Take the 60-second tour" }).click();
  await playThrough(p, "What moved in Overload 2.0", MOVED_PHONE);
  await expect(p).toHaveURL(/\/you\/help\/whats-new-in-overload-2$/);
});

test("crossing md mid-tour re-picks the target (rail item ↔ heading)", async ({
  browser,
}) => {
  const p = await newPage(browser, DESKTOP);
  await signIn(p, T);
  await p.goto("/you/help/whats-new-in-overload-2");
  await p.getByRole("button", { name: "Take the 60-second tour" }).click();
  await shownStep(p, "What moved in Overload 2.0", 1);
  await tourCard(p).getByRole("button", { name: "Next" }).click();
  await shownStep(p, "What moved in Overload 2.0", 2);
  expect(await spotlitAnchor(p)).toBe("nav-history");
  await p.setViewportSize(PHONE);
  await expect
    .poll(() => spotlitAnchor(p), { timeout: 10_000 })
    .toBe("page-history");
  await tourCard(p).getByRole("button", { name: "Skip tour" }).click();
  await expect(tourCard(p)).toHaveCount(0);
});

test("another new account still gets its first tour; Skip closes it in place and it never returns", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signUp(p, S);
  await shownStep(p, "Your first workout", 1);
  await tourCard(p).getByRole("button", { name: "Next" }).click();
  await shownStep(p, "Your first workout", 2);
  // Keyboard: Tab stays inside the card.
  for (let i = 0; i < 4; i++) {
    await p.keyboard.press("Tab");
    expect(
      await p.evaluate(
        () => !!document.activeElement?.closest("[data-tour-card]"),
      ),
    ).toBe(true);
  }
  await tourCard(p).getByRole("button", { name: "Skip tour" }).click();
  await expect(tourCard(p)).toHaveCount(0);
  await expect(p).toHaveURL(/\/$/);
  await p.reload();
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
  await signOut(p);
  await signIn(p, S);
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
});

test("a skipped account can replay from Help; Escape ends a replay like Skip", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signIn(p, S);
  await replay(p, "Your first workout");
  await shownStep(p, "Your first workout", 1);
  await expect(p).toHaveURL(/\/$/);
  await p.keyboard.press("Escape");
  await expect(tourCard(p)).toHaveCount(0);
  await expect(p).toHaveURL(/\/$/);
  await p.reload();
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
});

test("abandoning the first tour (a reload mid-tour) spends it; browser Back ends a replay", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signUp(p, E);
  await shownStep(p, "Your first workout", 1);
  await p.reload();
  await p.waitForTimeout(3000);
  await expect(tourCard(p)).toHaveCount(0);
  // Browser Back during a replay ends it and leaves the page usable.
  await replay(p, "Plan your week");
  await shownStep(p, "Plan your week", 1);
  await expect(p).toHaveURL(/\/plan$/);
  await p.goBack();
  await expect(tourCard(p)).toHaveCount(0);
  await expect(p).toHaveURL(/\/you\/help\?section=tours$/);
  await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a due account whose first page is not Today still gets its tour, starting on Today", async ({
  browser,
}) => {
  const p = await newPage(browser, PHONE);
  await signUp(p, D);
  await shownStep(p, "Your first workout", 1);
  await makeOwnAccountDue(D.email);
  // First page of the "first visit" is /plan (a bookmark or deep link).
  await p.goto("/plan");
  await shownStep(p, "Your first workout", 1);
  await expect(p).toHaveURL(/\/$/);
  expect(await spotlitAnchor(p)).toBe("today-heading");
  await tourCard(p).getByRole("button", { name: "Skip tour" }).click();
  await expect(tourCard(p)).toHaveCount(0);
  await p.goto("/plan");
  await p.waitForTimeout(2500);
  await expect(tourCard(p)).toHaveCount(0);
});
