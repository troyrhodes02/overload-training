import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  articlesFor,
  helpArticle,
  visibleTexts,
} from "@overload/shared/help/catalog";
import type { HelpPlatform } from "@overload/shared/help/types";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { GOALS_COPY } from "@overload/shared/goals/goal-card";
import { EDIT_COPY } from "@overload/shared/logging/corrections";
import { WING_IT_COPY } from "@overload/shared/logging/wing-it";
import { workoutActions } from "@overload/shared/logging/workout-nav";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";
import {
  CHANGE_THIS_WEEK_COPY,
  PLAN_ROOT_COPY,
} from "@overload/shared/plan/plan-root";
import {
  HISTORY_COPY,
  HISTORY_SEGMENTS,
} from "@overload/shared/progression/logged-exercise-list";
import {
  settingsGroupsFor,
  settingsRowTitle,
} from "@overload/shared/settings/rows";
import {
  INCOMING_SHARE_LABEL,
  SOCIAL_COPY,
} from "@overload/shared/social/copy";
import { YOU_COPY } from "@overload/shared/social/you";
import {
  TOUR_CONTENT,
  TOUR_NATIVE_BODIES,
} from "@overload/shared/tour/content";
import { DESTINATIONS } from "@/components/shell/nav-items";

/**
 * Overload 2.0 A5 PR 7 (OVE-367, spec §16 item 7): Help names the shipped
 * screens with their own words. Where a screen's label comes from shared
 * copy, an article that names it must use that copy's exact words; where a
 * label is typed in each client, the article's word must be in that client's
 * source. A renamed screen or control then fails here instead of leaving a
 * guide that points at nothing. Route resolution is help-destinations.test.ts.
 */

const ROOT = join(__dirname, "..", "..", "..", "..");
const PLATFORMS: readonly HelpPlatform[] = ["web", "ios"];

/** A source without its comments, so a label a comment names proves nothing. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\/|(^|[^:"'`])\/\/.*$/gm, "$1");
}

function escaped(label: string): string {
  return label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The forms a label takes when a client renders it: JSX text (`>Label<`), a
 * prop or option (`label=`, `title:`, `text:`, `accessibilityLabel=`,
 * `aria-label=`), a ternary branch, or an expression child (`{"Label"}`,
 * a template literal).
 */
function renderedForms(label: string): RegExp[] {
  const l = escaped(label);
  const q = "[\"'`]";
  return [
    new RegExp(`>\\s*${l}\\s*<`, "g"),
    new RegExp(
      `\\b(?:label|title|text|accessibilityLabel|aria-label)\\s*[=:]\\s*\\{?\\s*${q}${l}${q}`,
      "g",
    ),
    new RegExp(`\\?\\s*${q}${l}${q}\\s*:`, "g"),
    new RegExp(`\\?\\s*${q}[^"'\`]*${q}\\s*:\\s*${q}${l}${q}`, "g"),
    new RegExp(`\\{\\s*${q}${l}${q}\\s*\\}`, "g"),
  ];
}

/** Whether a client source renders the label (comments ignored). */
function renders(src: string, label: string): boolean {
  const body = code(src);
  return renderedForms(label).some((re) => new RegExp(re.source).test(body));
}

/** The source with each rendered use of the label renamed, comments kept. */
function renamedLabel(src: string, label: string): string {
  return renderedForms(label).reduce(
    (out, re) => out.replace(re, (m) => m.replace(label, "Renamed control")),
    src,
  );
}

/** An article's text as a reader on that platform sees it, in one string. */
function text(id: string, platform: HelpPlatform): string {
  const article = helpArticle(id, platform);
  if (!article) throw new Error(`${id} is not on ${platform}`);
  return visibleTexts(article, platform).join("\n");
}

/** "Parent → Child": the screens Help walks into, per platform. */
function childrenOf(platform: HelpPlatform): Record<string, string[]> {
  return {
    Settings: settingsGroupsFor(platform).flatMap((g) =>
      g.rows.map((r) => settingsRowTitle(r.id, platform)),
    ),
    Plan: [
      CHANGE_THIS_WEEK_COPY.row,
      PLAN_ROOT_COPY.exercises,
      PLAN_ROOT_COPY.gyms,
      PLAN_ROOT_COPY.openShared,
      PLAN_LIBRARY_COPY.title,
    ],
    History: HISTORY_SEGMENTS.map((s) => s.label),
    You: [YOU_COPY.friendsRow, SOCIAL_COPY.sharedWithMe],
  };
}

/**
 * "Parent → Child", plain or bold on either side ("**Settings** → …"): a
 * capitalised word before the arrow is a screen ("the ← and → keys" is not).
 */
const PATH = /(?:\*\*)?\b([A-Z]\w*)(?:\*\*)? → (?:\*\*)?/g;

describe("every “Screen → Row” in Help names a row that screen shows", () => {
  it("the path pattern sees a bold parent and a bold child", () => {
    const found = (t: string) =>
      [...t.matchAll(PATH)].map((m) => [m[1], t.slice(m.index! + m[0].length)]);
    expect(found("Open **Settings** → **Units**.")).toEqual([
      ["Settings", "Units**."],
    ]);
    expect(found("Open Settings → Units.")).toEqual([["Settings", "Units."]]);
    expect(found("Use the ← and → keys.")).toEqual([]);
  });

  it("the parents are known, and each child is that platform's row", () => {
    let seen = 0;
    for (const platform of PLATFORMS) {
      const children = childrenOf(platform);
      for (const article of articlesFor(platform)) {
        for (const t of visibleTexts(article, platform)) {
          for (const m of t.matchAll(PATH)) {
            seen += 1;
            const parent = m[1];
            const after = t.slice(m.index! + m[0].length);
            expect([article.id, platform, parent in children]).toEqual([
              article.id,
              platform,
              true,
            ]);
            const named = (children[parent] ?? []).some((c) =>
              after.startsWith(c),
            );
            expect([
              article.id,
              platform,
              `${parent} → ${after}`,
              named,
            ]).toEqual([article.id, platform, `${parent} → ${after}`, true]);
          }
        }
      }
    }
    // The walk found the paths it guards (Settings, Plan, History, You).
    expect(seen).toBeGreaterThan(15);
  });

  it("the plan row is Plan & access on iPhone and Plan & Billing on the web", () => {
    expect(text("check-your-plan", "ios")).toContain(
      `Settings → ${settingsRowTitle("plan", "ios")}`,
    );
    expect(text("check-your-plan", "ios")).not.toContain("Plan & Billing");
    expect(text("check-your-plan", "web")).toContain(
      `Settings → ${settingsRowTitle("plan", "web")}`,
    );
  });
});

describe("controls named from shared copy use its exact words", () => {
  const planned = workoutActions(
    { sets: [], skipped: false, openEnded: false },
    { wingIt: false, inProgress: true },
  ).map((a) => a.label);
  const openEnded = workoutActions(
    { sets: [], skipped: false, openEnded: true },
    { wingIt: true, inProgress: true },
  ).map((a) => a.label);

  const NAMED: [string, string[]][] = [
    // The workout's soft actions (RD-A3-10): planned, then open-ended.
    ["swap-an-exercise", [planned[0], planned[1]]],
    ["correct-an-exercise", [planned[1], EDIT_COPY.editWorkout]],
    ["didnt-do-an-exercise", [planned[2], openEnded[2]]],
    ["add-an-exercise-to-a-workout", [planned[3]]],
    ["edit-a-finished-workout", [EDIT_COPY.editWorkout]],
    ["wing-it-workouts", [WING_IT_COPY.start]],
    // History, Plan and Goals.
    [
      "history-week-and-calendar",
      [
        HISTORY_SEGMENTS[0].label,
        HISTORY_SEGMENTS[1].label,
        HISTORY_COPY.earlierBlocks,
      ],
    ],
    ["find-a-lifts-records-and-trend", [HISTORY_SEGMENTS[2].label]],
    ["change-this-week", [CHANGE_THIS_WEEK_COPY.row]],
    ["swap-or-skip-a-day", [CHANGE_THIS_WEEK_COPY.row]],
    [
      "where-did-exercises-and-gyms-go",
      [
        PLAN_ROOT_COPY.trainingResources,
        PLAN_ROOT_COPY.exercises,
        PLAN_ROOT_COPY.gyms,
        PLAN_LIBRARY_COPY.title,
      ],
    ],
    [
      "plan-library",
      [
        PLAN_LIBRARY_COPY.title,
        PLAN_LIBRARY_COPY.activate,
        PLAN_LIBRARY_COPY.useAgain,
        PLAN_LIBRARY_COPY.duplicate,
      ],
    ],
    ["set-a-goal", [GOALS_COPY.newGoal]],
    [
      "goal-reached",
      [
        GOALS_COPY.reached,
        GOALS_COPY.setNew,
        GOALS_COPY.history,
        CARD_COPY.shareAchievement,
      ],
    ],
    // Friends, sharing and privacy.
    [
      "add-friends",
      [YOU_COPY.friendsRow, SOCIAL_COPY.addFriend, SOCIAL_COPY.requests],
    ],
    [
      "block-someone",
      [
        SOCIAL_COPY.removeFriend,
        YOU_COPY.friendsRow,
        SOCIAL_COPY.blocked,
        SOCIAL_COPY.unblock,
      ],
    ],
    [
      "open-a-shared-workout",
      [SOCIAL_COPY.sharedWithMe, PLAN_ROOT_COPY.openShared],
    ],
    ["share-a-workout", [CARD_COPY.shareIcon, CARD_COPY.menuStructure]],
    [
      "make-a-progress-card",
      [CARD_COPY.menuSetCard, CARD_COPY.shareAchievement],
    ],
    [
      "profile-privacy",
      [
        SOCIAL_COPY.discoverable,
        SOCIAL_COPY.incomingShares,
        ...Object.values(INCOMING_SHARE_LABEL),
      ],
    ],
  ];

  it.each(NAMED)("%s", (id, labels) => {
    for (const platform of PLATFORMS) {
      const t = text(id, platform);
      for (const label of labels) {
        expect([platform, label, t.includes(label)]).toEqual([
          platform,
          label,
          true,
        ]);
      }
    }
  });
});

describe("controls typed in each client appear there with Help's words", () => {
  const WEB = (p: string) => join(ROOT, "apps", "web", "src", p);
  const IOS = (p: string) => join(ROOT, "apps", "mobile", "src", p);

  /**
   * [article, label, the web source that renders it, the iPhone source].
   * Each source is checked against that platform's article text, so an
   * article that names an iPhone control is held to the mobile code too.
   */
  const TYPED: [string, string, string | null, string | null][] = [
    [
      "log-your-first-workout",
      "Start workout",
      WEB("components/today/workout-card.tsx"),
      IOS("today/TodayView.tsx"),
    ],
    [
      "missed-days",
      "Log it late",
      WEB("components/logging/missed-day-prompt.tsx"),
      IOS("today/TodayView.tsx"),
    ],
    [
      "missed-days",
      "Shift the week",
      WEB("components/logging/missed-day-prompt.tsx"),
      IOS("today/TodayView.tsx"),
    ],
    [
      "missed-days",
      "Skip it",
      WEB("components/logging/missed-day-prompt.tsx"),
      IOS("today/TodayView.tsx"),
    ],
    [
      "swap-or-skip-a-day",
      "Train today",
      WEB("components/logging/this-week-strip.tsx"),
      IOS("today/WeekSchedule.tsx"),
    ],
    [
      "wing-it-workouts",
      "Wing-It",
      WEB("components/logging/this-week-strip.tsx"),
      IOS("today/TodayView.tsx"),
    ],
    [
      "log-cardio",
      "Log cardio",
      WEB("components/cardio/cardio-today.tsx"),
      IOS("today/TodayView.tsx"),
    ],
    [
      "edit-a-finished-workout",
      "Resume workout",
      WEB("components/history/workout-record.tsx"),
      IOS("history/LoggedWorkoutScreen.tsx"),
    ],
    [
      "reset-your-password",
      "Forgot password?",
      WEB("app/login/login-form.tsx"),
      IOS("app/(auth)/sign-in.tsx"),
    ],
    // Web controls: the iPhone builds blocks and adds exercises its own way.
    [
      "build-a-block-on-the-web",
      "New mesocycle",
      WEB("app/(app)/plan/page.tsx"),
      null,
    ],
    [
      "exercise-library",
      "Add custom exercise",
      WEB("app/(app)/exercises/page.tsx"),
      null,
    ],
  ];

  it.each(TYPED)("%s: %s", (id, label, web, ios) => {
    const sources: [HelpPlatform, string | null][] = [
      ["web", web],
      ["ios", ios],
    ];
    for (const [platform, source] of sources) {
      if (!source) continue;
      expect([platform, text(id, platform).includes(label)]).toEqual([
        platform,
        true,
      ]);
      expect([source, renders(readFileSync(source, "utf8"), label)]).toEqual([
        source,
        true,
      ]);
    }
  });

  /**
   * The labels a comment also names: the check passes on the rendered label
   * alone, and renaming that label fails it even with the comment left.
   */
  it.each([
    ["Log it late", "web", WEB("components/logging/missed-day-prompt.tsx")],
    ["Log it late", "ios", IOS("today/TodayView.tsx")],
    ["Train today", "ios", IOS("today/WeekSchedule.tsx")],
    ["Forgot password?", "web", WEB("app/login/login-form.tsx")],
  ])("a comment never stands in for “%s” (%s)", (label, _client, source) => {
    const src = readFileSync(source, "utf8");
    expect(renders(src, label)).toBe(true);
    const renamed = renamedLabel(src, label);
    expect(renamed.includes(label)).toBe(true);
    expect(renders(renamed, label)).toBe(false);
  });

  it("only the rendered forms count", () => {
    expect(renders("// Start workout", "Start workout")).toBe(false);
    expect(renders("/* Start workout */", "Start workout")).toBe(false);
    expect(renders("{/* <b>Start workout</b> */}", "Start workout")).toBe(
      false,
    );
    expect(renders('const note = "Start workout";', "Start workout")).toBe(
      false,
    );
    expect(renders("<b>\n  Start workout\n</b>", "Start workout")).toBe(true);
    expect(renders('label="Start workout"', "Start workout")).toBe(true);
    expect(renders('{ title: "Start workout" }', "Start workout")).toBe(true);
    expect(renders('{ text: "Start workout" }', "Start workout")).toBe(true);
    expect(renders('accessibilityLabel="Start workout"', "Start workout")).toBe(
      true,
    );
    expect(
      renders('{busy ? "Resume" : "Start workout"}', "Start workout"),
    ).toBe(true);
    expect(renders("{`Start workout`}", "Start workout")).toBe(true);
    expect(
      renders('<a href="https://x.test">Start workout</a>', "Start workout"),
    ).toBe(true);
  });
});

describe("the five tabs are named in the navigation's order", () => {
  const labels = DESTINATIONS.map((d) => d.label);
  const list = `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;

  it("the iPhone tab bar has the web's five destinations, in order", () => {
    const layout = readFileSync(
      join(ROOT, "apps", "mobile", "src", "app", "(tabs)", "_layout.tsx"),
      "utf8",
    );
    const ios = [
      ...layout.matchAll(
        /<NativeTabs\.Trigger\.Label>([^<]+)<\/NativeTabs\.Trigger\.Label>/g,
      ),
    ].map((m) => m[1]);
    expect(ios).toEqual(labels);
  });

  it("the articles that list them, and the Getting around step", () => {
    for (const platform of PLATFORMS) {
      expect(text("find-your-way-around", platform)).toContain(list);
      expect(text("whats-new-in-overload-2", platform)).toContain(list);
    }
    const oxford = `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
    const step = TOUR_CONTENT.find((s) => s.id === "navigation")!;
    expect(step.body).toContain(oxford);
    expect(TOUR_NATIVE_BODIES.navigation).toContain(oxford);
  });
});
