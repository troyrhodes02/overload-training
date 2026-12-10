/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { LoggedWorkoutDetailDto } from "@overload/shared/contracts/logging";
import type { SessionProgressionSummaryDto } from "@overload/shared/contracts/progression";
import { buildRecommendation } from "@overload/shared/progression/recommendation";

/**
 * Overload 2.0 A3 workout (design §9.8, RD-A3-17): the web summary. The
 * header counts from the record; Pro sees each lift's next-time call; a Free
 * account (the gated summary arrives locked, with no calls) sees the one
 * note and no call; an open workout is continued, not summarized.
 */
const mockDetail = jest.fn<Promise<LoggedWorkoutDetailDto | null>, []>();
const mockSummary = jest.fn<Promise<SessionProgressionSummaryDto | null>, []>();
const mockRedirect = jest.fn((to: string) => {
  throw new Error(`REDIRECT ${to}`);
});
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => ({ userId: "u-1" }),
}));
jest.mock("@/lib/logging/queries", () => ({
  getLoggedWorkoutDetail: () => mockDetail(),
}));
jest.mock("@/lib/progression/queries", () => ({
  getSessionProgressionSummary: () => mockSummary(),
}));
jest.mock("@/lib/goals/queries", () => ({
  getSessionGoalSummary: async () => [
    {
      goalId: "g-1",
      exerciseName: "Barbell Bench Press",
      targetLabel: "225 × 5",
      kind: "progress",
      percentBefore: 82,
      percentAfter: 85,
    },
  ],
}));
jest.mock("@/lib/entitlements/resolve", () => ({
  resolveRequestEntitlement: async () => ({}),
}));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => mockRedirect(to),
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn() }),
}));
jest.mock("@/components/sharing/workout-share-menu", () => ({
  WorkoutShareMenu: () => <span>share-menu</span>,
}));
// The note's own words, by its shared surface (A6 PR 4).
jest.mock("@/components/billing/upgrade-note", () => ({
  UpgradeNote: ({
    surface,
  }: {
    surface: import("@overload/shared/entitlements/copy").ProNoteSurface;
  }) => (
    <p>
      {
        jest.requireActual<typeof import("@overload/shared/entitlements/copy")>(
          "@overload/shared/entitlements/copy",
        ).PRO_NOTE[surface].message
      }
    </p>
  ),
}));
jest.mock("next/link", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: ({
      href,
      children,
      ...rest
    }: { href: string; children: React.ReactNode } & Record<string, unknown>) =>
      createElement("a", { href, ...rest }, children),
  };
});

import WorkoutSummaryPage from "@/app/(app)/log/[loggedSessionId]/summary/page";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const set = (n: number) => ({
  loggedSetId: `s-${n}`,
  setNumber: n,
  weightLbs: 185,
  reps: 8,
  rir: null,
  extra: false,
});

const detail = (over: Partial<LoggedWorkoutDetailDto> = {}) =>
  ({
    loggedSessionId: "ls-1",
    kind: "planned",
    finished: true,
    sessionName: "Upper B",
    dateIso: "2026-12-10",
    dateLabel: "Thu, Dec 10",
    gymName: "Northside",
    exercises: [
      {
        loggedExerciseId: "le-1",
        exerciseId: "ex-1",
        historyHref: "/exercises/ex-1",
        performedName: "Barbell Bench Press",
        plannedName: "Barbell Bench Press",
        swapped: false,
        archived: false,
        skipped: false,
        requiresExternalWeight: true,
        plannedSets: 3,
        sets: [set(1), set(2), set(3)],
      },
    ],
    ...over,
  }) as LoggedWorkoutDetailDto;

const call = buildRecommendation({
  scheduledDeload: false,
  state: "progress",
  rirEffect: null,
  evidence: { kind: "progress", sessions: 2, repMax: 8 },
  externalLoad: true,
  workingWeightLbs: 185,
  progressLoadLbs: 190,
  gymName: null,
  latestIsLastTime: true,
  referenceIso: "2026-12-10",
  when: "next",
});

const summary = (locked: boolean): SessionProgressionSummaryDto => ({
  loggedSessionId: "ls-1",
  scheduledDeloadWeek: false,
  locked: locked ? "progression_insights" : null,
  exercises: locked
    ? []
    : [
        {
          performedExerciseId: "ex-1",
          performedExerciseName: "Barbell Bench Press",
          tag: "progress",
          rirEffect: null,
          suggestion: null,
          historyHref: null,
          recommendation: call,
          plannedSets: 3,
          loggedWorkingSets: 3,
        },
      ],
});

async function render() {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const ui = await WorkoutSummaryPage({
    params: Promise.resolve({ loggedSessionId: "ls-1" }),
  });
  await act(async () => createRoot(host).render(ui));
  return host.textContent ?? "";
}

describe("the web workout summary", () => {
  it("Pro: the header from the record, each lift's call, goals and actions", async () => {
    mockDetail.mockResolvedValue(detail());
    mockSummary.mockResolvedValue(summary(false));
    const text = await render();
    expect(text).toContain("Upper B complete");
    expect(text).toContain("Northside · Thu, Dec 10 · 3 sets");
    expect(
      document.querySelector('[aria-label="3 of 3 sets logged"]'),
    ).not.toBeNull();
    expect(text).toContain("Progress");
    expect(text).toContain(call!.action);
    expect(text).toContain("82% → 85%");
    expect(text).toContain("Make a progress card");
    expect(text).toContain("Edit workout");
  });

  it("Free: the one note and no call", async () => {
    mockDetail.mockResolvedValue(detail());
    mockSummary.mockResolvedValue(summary(true));
    const text = await render();
    expect(text).toContain(
      "What to do next time on each lift, and why, is part of Pro.",
    );
    expect(text).not.toContain(call!.action);
    expect(text).toContain("3 sets");
  });

  it("an added exercise keeps its place, tagged, with no call (A3b)", async () => {
    const base = detail();
    mockDetail.mockResolvedValue(
      detail({
        exercises: [
          base.exercises[0]!,
          {
            ...base.exercises[0]!,
            loggedExerciseId: "le-2",
            exerciseId: "ex-2",
            performedName: "Hammer Curl",
            plannedName: "Hammer Curl",
            openEnded: true,
            added: true,
            sets: [set(1)],
          },
        ],
      }),
    );
    const s = summary(false);
    mockSummary.mockResolvedValue({
      ...s,
      exercises: [
        ...s.exercises,
        {
          performedExerciseId: "ex-2",
          performedExerciseName: "Hammer Curl",
          tag: null,
          rirEffect: null,
          suggestion: null,
          historyHref: null,
          recommendation: null,
          plannedSets: 1,
          loggedWorkingSets: 1,
          openEnded: true,
        },
      ],
    });
    const text = await render();
    expect(text).toContain(call!.action);
    expect(text).toContain("Hammer Curl");
    expect(document.querySelectorAll('[data-testid="added-tag"]')).toHaveLength(
      1,
    );
    expect(text).toContain("Added to this workout");
  });

  it("an open workout is continued, not summarized; another account's is not found", async () => {
    mockDetail.mockResolvedValue(detail({ finished: false }));
    await expect(render()).rejects.toThrow("REDIRECT /log/ls-1");
    mockDetail.mockResolvedValue(null);
    await expect(render()).rejects.toThrow("NOT_FOUND");
  });
});

/**
 * Overload 2.0 A4 (design §10, RD-A4-22, RD-A4-23): a lift that set a new
 * best set gets the New best set card on the summary, whose Make a progress
 * card opens the composer for that set; an older server (no `newBestSet`)
 * shows none. The card the composer makes never says best (Pitch 28); the
 * words here are the lifter's own summary.
 */
describe("the summary's New best set card (A4)", () => {
  const withBest = () =>
    detail({
      exercises: [
        {
          ...detail().exercises[0]!,
          newBestSet: {
            loggedSetId: "s-2",
            weightLbs: 185,
            reps: 8,
            previousBest: { weightLbs: 180, reps: 8, dateIso: "2026-11-19" },
          },
        },
      ],
    });

  it("shows the lift, the set, the best it beat and the card entry for that set", async () => {
    mockDetail.mockResolvedValue(withBest());
    mockSummary.mockResolvedValue(summary(false));
    await render();
    const cards = document.querySelectorAll(
      '[data-testid="new-best-set-card"]',
    );
    expect(cards).toHaveLength(1);
    const card = cards[0]!;
    expect(card.textContent).toContain("New best set");
    expect(card.textContent).toContain("Barbell Bench Press");
    expect(card.textContent).toContain("185 × 8");
    expect(card.textContent).toContain("Your best was 180 × 8 on Nov 19");
    const link = card.querySelector("a")!;
    expect(link.getAttribute("href")).toBe("/cards/set/s-2");
    expect(link.getAttribute("aria-label")).toBe(
      "Make a progress card of your new best Barbell Bench Press set",
    );
  });

  it("comes before Next time, and the summary keeps its own card entry", async () => {
    mockDetail.mockResolvedValue(withBest());
    mockSummary.mockResolvedValue(summary(false));
    const text = await render();
    expect(text.indexOf("New best set")).toBeLessThan(
      text.indexOf("Next time"),
    );
    const hrefs = [...document.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).toContain("/cards/workout/ls-1");
  });

  it("an older server or a lift with no new best shows no card", async () => {
    mockDetail.mockResolvedValue(detail());
    mockSummary.mockResolvedValue(summary(true));
    const text = await render();
    expect(
      document.querySelector('[data-testid="new-best-set-card"]'),
    ).toBeNull();
    expect(text).not.toContain("New best");
    expect(text).not.toContain("Your best was");
  });

  it("a Free account sees the card too (Free data) beside the one Pro note", async () => {
    mockDetail.mockResolvedValue(withBest());
    mockSummary.mockResolvedValue(summary(true));
    const text = await render();
    expect(
      document.querySelector('[data-testid="new-best-set-card"]'),
    ).not.toBeNull();
    expect(text).toContain(
      "What to do next time on each lift, and why, is part of Pro.",
    );
    expect(text).not.toContain(call!.action);
  });
});
