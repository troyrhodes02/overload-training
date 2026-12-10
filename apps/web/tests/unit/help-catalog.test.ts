import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  HELP_ARTICLES,
  HELP_REVIEW_WINDOW_DAYS,
  IPHONE_BILLING_FORBIDDEN,
  articlesFor,
  articlesInTopic,
  helpArticle,
  helpIndexFor,
  relatedArticles,
  validateHelpCatalog,
  visibleTexts,
} from "@overload/shared/help/catalog";
import { searchHelp } from "@overload/shared/help/search";
import { HELP_TOPICS } from "@overload/shared/help/topics";
import type { HelpArticle } from "@overload/shared/help/types";
import { IPHONE_BILLING_SENTENCE } from "@overload/shared/help/articles/account";
import { readingMinutes, updatedLabel } from "@overload/shared/help/reading";

/**
 * Overload 2.0 A5 (spec §8.3, §9, §15 `help-catalog.test.ts`; RD-A5-2,
 * RD-A5-24, RD-A5-43, RD-A5-69): the catalogue is valid, holds exactly the
 * 62 articles of spec §9 in the eight topics, and an iPhone reader never sees a price, a
 * purchase word or a purchase link.
 */

/** Spec §9, in order: id → title. */
const SPEC_ARTICLES: Record<string, [string, string][]> = {
  "getting-started": [
    ["what-overload-does", "What Overload does"],
    ["whats-new-in-overload-2", "What's new in Overload 2.0"],
    ["find-your-way-around", "Find your way around: the five tabs"],
    ["where-did-exercises-and-gyms-go", "Where did Exercises and Gyms go?"],
    ["where-did-my-settings-go", "Where did my settings go?"],
    ["iphone-and-web", "Use Overload on iPhone and the web"],
  ],
  logging: [
    ["log-your-first-workout", "Log your first workout"],
    ["what-is-rir", "What is RIR?"],
    ["step-sizes", "Why the + and − steps change by equipment"],
    ["move-between-exercises", "Move between exercises"],
    ["swap-an-exercise", "Swap an exercise before you log"],
    ["correct-an-exercise", "Correct an exercise after logging"],
    ["why-cant-i-swap-after-logging", "Why can't I swap after logging?"],
    ["didnt-do-an-exercise", "Mark an exercise you didn't do"],
    ["add-an-exercise-to-a-workout", "Add an exercise to any workout"],
    ["edit-a-finished-workout", "Edit a finished workout"],
    ["wing-it-workouts", "Train without a plan: Wing-It"],
    ["log-cardio", "Log cardio"],
  ],
  progress: [
    ["how-calls-work", "How progress, hold and deload work"],
    ["why-deload", "Why did Overload say Deload?"],
    ["hold-trend-flat", "What does “Hold — trend flat” mean?"],
    ["planned-deload-weeks", "Planned deload weeks"],
    ["not-enough-history", "Why a lift has no call yet"],
    ["rir-and-calls", "How RIR can change a call"],
    ["how-e1rm-is-estimated", "How e1RM is estimated"],
    ["gym-specific-weights", "Gym-specific weights"],
    ["progress-spotlight", "The Progress Spotlight on Today"],
  ],
  plans: [
    ["build-a-block-on-the-web", "Build a block on the web"],
    ["build-a-block-on-iphone", "Build a block on iPhone"],
    ["edit-your-active-block", "Edit your active block (what's fixed and why)"],
    ["fix-the-items-to-finish", "Fix the items to finish"],
    ["swap-or-skip-a-day", "Swap a day or skip a workout"],
    ["change-this-week", "Change this week from Plan"],
    ["missed-days", "Missed a day: log it late, shift or skip"],
    ["plan-library", "Plan Library: drafts, earlier blocks and activating"],
    ["exercise-library", "Find an exercise or add your own"],
    ["manage-gyms", "Add or archive a gym"],
  ],
  goals: [
    ["set-a-goal", "Set a goal"],
    ["goal-progress", "How goal progress is worked out"],
    ["goal-reached", "When you reach a goal"],
    ["find-a-lifts-records-and-trend", "Find a lift's records and trend"],
    ["new-best-set", "What counts as a new best set"],
    ["history-week-and-calendar", "Browse History by week or month"],
  ],
  sharing: [
    ["add-friends", "Find and add friends"],
    ["what-friends-can-see", "What friends can see"],
    ["share-a-workout", "Share a workout or a block"],
    ["open-a-shared-workout", "Open a shared workout, link or code"],
    ["make-a-progress-card", "Make a progress card"],
    [
      "progress-card-from-a-new-best-set",
      "Make a progress card from a new best set",
    ],
    ["block-someone", "Remove a friend or block someone"],
  ],
  account: [
    ["free-and-pro", "What's free and what's in Pro"],
    ["check-your-plan", "Check your plan and access"],
    ["back-to-free", "What happens to my data if I go back to Free?"],
    ["cancel-any-time", "Can I cancel any time?"],
    ["subscribe-on-iphone", "Why can't I subscribe in the iPhone app?"],
    // RD-A5-55: the email is read-only on both clients, so the title no
    // longer offers to change it (spec §9 said "…, email or time zone").
    ["account-details", "Change your name, username or time zone"],
    ["reset-your-password", "Reset your password"],
    ["send-feedback", "Send feedback or ask a question"],
  ],
  privacy: [
    ["profile-privacy", "Who can find you and send you workouts"],
    ["what-overload-keeps", "What Overload keeps, and who can see it"],
    ["export-your-data", "Export your data"],
    ["delete-your-account", "Delete your account"],
  ],
};

const WEB_ONLY = ["subscribe-on-iphone", "cancel-any-time"];

describe("validateHelpCatalog", () => {
  it("finds no problem in the shipped catalogue", () => {
    expect(validateHelpCatalog()).toEqual([]);
  });

  const base = HELP_ARTICLES.find((a) => a.id === "what-is-rir")!;
  const check = (patch: Partial<HelpArticle>) =>
    validateHelpCatalog(
      HELP_ARTICLES.map((a) =>
        a.id === base.id ? ({ ...a, ...patch } as HelpArticle) : a,
      ),
      new Date(Date.UTC(2026, 11, 9)),
    );

  it.each<[string, Partial<HelpArticle>, RegExp]>([
    ["a bad id", { id: "What Is RIR" }, /kebab-case/],
    ["a long title", { title: "x".repeat(73) }, /title must be/],
    [
      "a two-sentence summary",
      { summary: "One thing. Another thing." },
      /one sentence/,
    ],
    ["too few questions", { questions: ["a", "b"] }, /3–6 questions/],
    [
      "a question another article has",
      { questions: ["what is rir", "log cardio", "x y z"] },
      /also/,
    ],
    ["an upper-case synonym", { synonyms: ["RIR"] }, /lower-case/],
    ["an unknown related id", { related: ["nope"] }, /does not exist/],
    ["no related article", { related: [] }, /1–4 related/],
    [
      "an unknown placeholder",
      { body: [{ type: "p", text: "Uses {{nope}}." }] },
      /unknown placeholder/,
    ],
    [
      "a typed rule number",
      { body: [{ type: "p", text: "After 2 sessions running." }] },
      /a number before a rule noun/,
    ],
    [
      "a price",
      { body: [{ type: "p", text: "Pro is $5/mo." }] },
      /dollar sign/,
    ],
    [
      "a coach",
      { body: [{ type: "p", text: "Your coach says so." }] },
      /coach/,
    ],
    ["an emoji", { body: [{ type: "p", text: "Nice 💪" }] }, /emoji/],
    [
      "a parameterised link without a fallback",
      { deepLinks: [{ destination: "exerciseHistory" }] },
      /needs a fallback/,
    ],
    ["an unknown tour", { tour: "nope" as never }, /unknown tour/],
    [
      "a web-only related article on an iPhone article",
      { related: ["cancel-any-time"] },
      /not on ios/,
    ],
    ["a future review date", { lastReviewed: "2026-12-20" }, /in the future/],
    ["a stale review", { lastReviewed: "2026-01-01" }, /review it/],
    ["an unreal date", { lastReviewed: "2026-02-30" }, /real YYYY-MM-DD/],
    [
      "subscribe on iPhone",
      { body: [{ type: "p", text: "Subscribe on the website." }] },
      /iPhone text contains subscribe/,
    ],
    [
      "upgrade on iPhone",
      { body: [{ type: "p", text: "Upgrading unlocks the calls." }] },
      /iPhone text contains upgrade/,
    ],
  ])("reports %s", (_name, patch, problem) => {
    expect(check(patch).join("\n")).toMatch(problem);
  });

  it("measures the review window from the clock it is given", () => {
    // Articles are reviewed on different days (A6 PR 7 re-reviewed
    // check-your-plan): the window runs from each article's own date.
    const days = HELP_ARTICLES.map((a) =>
      Date.parse(`${a.lastReviewed}T00:00:00Z`),
    );
    const window = HELP_REVIEW_WINDOW_DAYS * 24 * 3600 * 1000;
    const within = new Date(Math.min(...days) + window);
    const past = new Date(Math.max(...days) + window + 24 * 3600 * 1000);
    expect(Math.min(...days)).toBe(Date.UTC(2026, 11, 9));
    const stale = (d: Date) =>
      validateHelpCatalog(HELP_ARTICLES, d).filter((p) => /review it/.test(p));
    expect(HELP_REVIEW_WINDOW_DAYS).toBe(180);
    expect(stale(within)).toEqual([]);
    expect(stale(past).length).toBe(HELP_ARTICLES.length);
  });
});

describe("the catalogue's shape (spec §9)", () => {
  it("has the eight topics in the architecture's order", () => {
    expect(HELP_TOPICS.map((t) => [t.id, t.title])).toEqual([
      ["getting-started", "Getting started"],
      ["logging", "Logging workouts"],
      ["progress", "Progress and deloads"],
      ["plans", "Plans and blocks"],
      ["goals", "Goals and records"],
      ["sharing", "Friends and sharing"],
      ["account", "Account and Pro"],
      ["privacy", "Privacy and data"],
    ]);
  });

  it("holds the 62 articles of spec §9, in order, with their titles", () => {
    const expected = Object.values(SPEC_ARTICLES).flat();
    expect(HELP_ARTICLES).toHaveLength(62);
    expect(HELP_ARTICLES.map((a) => [a.id, a.title])).toEqual(expected);
    for (const [topic, list] of Object.entries(SPEC_ARTICLES)) {
      expect(articlesInTopic(topic as never, "web").map((a) => a.id)).toEqual(
        list.map(([id]) => id),
      );
    }
  });

  it("every topic has an article on each platform", () => {
    for (const t of HELP_TOPICS) {
      expect(articlesInTopic(t.id, "web").length).toBeGreaterThan(0);
      expect(articlesInTopic(t.id, "ios").length).toBeGreaterThan(0);
    }
  });

  it("counts per platform: 62 on the web, 60 on iPhone; Account and Pro 8 and 6", () => {
    const counts = (pl: "web" | "ios") =>
      HELP_TOPICS.map((t) => articlesInTopic(t.id, pl).length);
    expect(counts("web")).toEqual([6, 12, 9, 10, 6, 7, 8, 4]);
    expect(counts("ios")).toEqual([6, 12, 9, 10, 6, 7, 6, 4]);
    expect(articlesFor("web")).toHaveLength(62);
    expect(articlesFor("ios")).toHaveLength(60);
  });

  it("includes every article an earlier slice deferred to A5 (A2, A3b, A4b, A4)", () => {
    for (const id of [
      "where-did-exercises-and-gyms-go", // A2
      "add-an-exercise-to-a-workout", // A3b
      "build-a-block-on-iphone", // A4b
      "edit-your-active-block", // A4b
      "fix-the-items-to-finish", // A4b
      "find-a-lifts-records-and-trend", // A4
      "where-did-my-settings-go", // A4
      "change-this-week", // A4
      "progress-card-from-a-new-best-set", // A4
    ]) {
      expect(helpArticle(id, "web")).not.toBeNull();
      expect(helpArticle(id, "ios")).not.toBeNull();
    }
  });

  it("describes no unshipped units preference (RD-A5-20)", () => {
    for (const a of HELP_ARTICLES) {
      expect(visibleTexts(a, "web").join(" ")).not.toMatch(/\bkg\b|kilogram/i);
    }
  });

  it("reading time and the updated label come from the article", () => {
    const a = helpArticle("why-deload", "web")!;
    expect(readingMinutes(a)).toBeGreaterThanOrEqual(1);
    expect(updatedLabel(a)).toBe("Updated for Overload 2.0");
    expect(updatedLabel(a, "2026-12-01")).toBe("Updated December 2026");
  });
});

describe("the iPhone billing guard (spec §8.3, RD-A5-43)", () => {
  it("the two billing articles are web-only, and absent from iPhone search", () => {
    for (const id of WEB_ONLY) {
      expect(helpArticle(id, "web")).not.toBeNull();
      expect(helpArticle(id, "ios")).toBeNull();
      expect(articlesFor("ios").map((a) => a.id)).not.toContain(id);
    }
    const ios = helpIndexFor("ios");
    for (const q of [
      "why cant i subscribe in the iphone app",
      "can i cancel any time",
      "cancel my subscription",
    ]) {
      const ids = searchHelp(q, ios).hits.map((h) => h.article.id);
      for (const id of WEB_ONLY) expect(ids).not.toContain(id);
    }
    for (const a of articlesFor("ios")) {
      for (const r of relatedArticles(a, "ios")) {
        expect(WEB_ONLY).not.toContain(r.id);
      }
      expect(a.related.filter((id) => WEB_ONLY.includes(id))).toEqual([]);
    }
  });

  it("no iPhone-visible text has a price, $, checkout, or any form of subscribe, upgrade, purchase, price or buy", () => {
    for (const a of articlesFor("ios")) {
      for (const text of visibleTexts(a, "ios")) {
        for (const f of IPHONE_BILLING_FORBIDDEN) {
          expect([a.id, f.name, f.re.test(text)]).toEqual([
            a.id,
            f.name,
            false,
          ]);
        }
        expect(text).not.toMatch(/upgrade/i);
      }
    }
  });

  it("the guard itself catches each form", () => {
    const hit = (t: string) =>
      IPHONE_BILLING_FORBIDDEN.some((f) => f.re.test(t));
    for (const t of [
      "$9",
      "9.99 per month",
      "4/mo",
      "Go to checkout",
      "Subscribe",
      "subscribes",
      "subscribed",
      "subscribing",
      "a Pro subscription",
      "Subscriptions",
      "subscriber",
      "Upgrade to Pro",
      "upgrading",
      "an in-app purchase",
      "Purchases",
      "See the price",
      "pricing",
      "Buy Pro",
      "buying",
    ]) {
      expect([t, hit(t)]).toEqual([t, true]);
    }
    expect(hit(IPHONE_BILLING_SENTENCE)).toBe(false);
    // Words that only look like a stem stay allowed.
    for (const t of [
      "Describe the problem",
      "Prescription-aware calls",
      "a transcript",
      "Plan & access",
    ]) {
      expect([t, hit(t)]).toEqual([t, false]);
    }
    // The trial's own words are not a purchase prompt (RD-A5-70).
    expect(
      hit("A new account starts with a Pro trial, with no card needed."),
    ).toBe(false);
  });

  it("check-your-plan explains the plan-check line on both clients (A6 design §17, RD-A6-36)", () => {
    const sentence =
      "If Overload can't check your plan, it says so and shows your training without Pro parts. Try again in a moment.";
    for (const platform of ["ios", "web"] as const) {
      const a = helpArticle("check-your-plan", platform)!;
      expect(visibleTexts(a, platform)).toContain(sentence);
      expect(a.lastReviewed).toBe("2026-12-10");
    }
    // No plan word on its own: the line it describes never names one.
    expect(IPHONE_BILLING_FORBIDDEN.filter((f) => f.re.test(sentence))).toEqual(
      [],
    );
  });

  it("check-your-plan carries the 21j sentence on iPhone only, unlinked", () => {
    const a = helpArticle("check-your-plan", "ios")!;
    expect(IPHONE_BILLING_SENTENCE).toBe(
      "Plans and billing are managed on the Overload website.",
    );
    // The shipped 21j footnote, word for word (shared cannot import mobile).
    const planModel = readFileSync(
      join(__dirname, "../../../mobile/src/account/plan-model.ts"),
      "utf8",
    );
    expect(planModel).toContain(`"${IPHONE_BILLING_SENTENCE}"`);
    expect(visibleTexts(a, "ios")).toContain(IPHONE_BILLING_SENTENCE);
    expect(visibleTexts(a, "web")).not.toContain(IPHONE_BILLING_SENTENCE);
    const block = a.body.find(
      (b) => b.type === "p" && b.text === IPHONE_BILLING_SENTENCE,
    );
    expect(block).toEqual({
      type: "p",
      text: IPHONE_BILLING_SENTENCE,
      platforms: ["ios"],
    });
  });

  it("billing words on iPhone are only the 21j sentence", () => {
    for (const a of articlesFor("ios")) {
      for (const text of visibleTexts(a, "ios")) {
        if (/billing/i.test(text)) {
          expect([a.id, text]).toEqual([a.id, IPHONE_BILLING_SENTENCE]);
        }
      }
    }
  });
});
