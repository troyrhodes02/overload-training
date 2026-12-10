/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Overload 2.0 A6 PR 4 (spec §15 "The web state matrix", §8.3, §18 items 1
 * to 5; design §5, §6, §8 and §9; RD-A6-4, RD-A6-5, RD-A6-17, RD-A6-18,
 * RD-A6-47, RD-A6-52): every entitlement state on every surface the notes,
 * locks and lists touch, rendered from a fixture for each column.
 *
 * - Free shows the Pro note (sparkles, dismissible, Explore Pro) or the lock
 *   line (a lock, never dismissible) and no Pro value.
 * - Every Pro-access state (monthly, annual, trial, comp, included,
 *   canceling, grace) shows the value and no note. The server's gate reads
 *   capabilities only, so these states receive the same gated answer; each
 *   column is still rendered.
 * - Loading (the route skeletons) shows no note, lock or plan label.
 * - Unknown shows no label, note or lock (the plan-check line itself is
 *   pinned page by page in `fail-closed-pages.test.tsx`).
 * - Plan & Billing shows each state's shipped label and explanation, the
 *   shared lists, and purchase buttons only when checkout is on.
 *
 * The workout summary page and Today's finished day are rendered as pages,
 * with their reads mocked and the real `UpgradeNote`, so the `dayComplete`
 * words and the shared `day-complete` dismissal key are proven on both. The
 * other pages' unknown cells are in `fail-closed-pages.test.tsx`.
 */

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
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
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));
jest.mock("@/app/(app)/log/actions", () => ({
  logSetAction: jest.fn(),
  setExerciseSkippedAction: jest.fn(),
}));
jest.mock("@/app/(app)/history/actions", () => ({
  editLoggedSetAction: jest.fn(),
  loadHistoryWeekAction: jest.fn(),
  loadLoggedExercisesAction: jest.fn(),
}));
jest.mock("@/app/(app)/exercises/actions", () => ({
  toggleFavoriteAction: jest.fn(),
  archiveCustomExerciseAction: jest.fn(),
}));
jest.mock("@/app/(app)/settings/billing/actions", () => ({
  checkoutOutcomeAction: jest.fn(),
  createCheckoutSessionAction: jest.fn(),
  createPortalSessionAction: jest.fn(),
}));
jest.mock("@/app/(app)/settings/actions", () => ({
  sendVerificationEmailAction: jest.fn(),
}));
jest.mock("@/lib/tour/steps", () => ({ tourAnchor: () => ({}) }));
const mockCheckPlan = jest.fn();
jest.mock("@/lib/entitlements/plan-check", () => ({
  checkPlan: (...a: unknown[]) => mockCheckPlan(...a),
  logViewFailure: jest.fn(),
}));
// The summary page and Today's finished day (A6 PR 4 review): their reads,
// mocked; every component they draw, including `UpgradeNote`, is real.
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => ({ userId: "u-1", timeZone: "UTC" }),
}));
const mockDetail = jest.fn();
const mockSessionSummary = jest.fn();
jest.mock("@/lib/logging/queries", () => ({
  getLoggedWorkoutDetail: (...a: unknown[]) => mockDetail(...a),
}));
jest.mock("@/lib/progression/queries", () => ({
  getSessionProgressionSummary: (...a: unknown[]) => mockSessionSummary(...a),
}));
jest.mock("@/lib/goals/queries", () => ({
  ...jest.requireActual<typeof import("@/lib/goals/queries")>(
    "@/lib/goals/queries",
  ),
  getSessionGoalSummary: async () => [],
}));
const mockGetTodayView = jest.fn();
jest.mock("@/lib/views/today", () => ({
  getTodayView: (...a: unknown[]) => mockGetTodayView(...a),
  getTodaySpotlight: jest.fn(),
}));
jest.mock("@/lib/logging/this-week", () => ({ getThisWeek: async () => null }));
jest.mock("@/lib/tour/invitation", () => ({
  getOverload2Invitation: async () => false,
}));
jest.mock("@/lib/tour/progress", () => ({
  getTourAutoStart: async () => false,
}));
jest.mock("@/app/(app)/goals/actions", () => ({
  createGoalAction: jest.fn(),
  archiveGoalAction: jest.fn(),
  acknowledgeGoalCompletionAction: jest.fn(),
}));
jest.mock("@/app/(app)/tour-actions", () => ({
  recordTourOutcomeAction: jest.fn(),
}));
jest.mock("@/components/sharing/workout-share-menu", () => ({
  WorkoutShareMenu: () => null,
}));
jest.mock("@/lib/entitlements/resolve", () => ({
  can: (r: { capabilities: ReadonlySet<string> }, c: string) =>
    r.capabilities.has(c),
}));

import type { DisplayState } from "@overload/shared/entitlements/types";
import { billingCopy } from "@overload/shared/billing/copy";
import {
  FREE_ALWAYS,
  FREE_ALWAYS_WEB_ONLY,
  PLAN_LIST_HEADINGS,
  proFeatures,
} from "@overload/shared/billing/features";
import {
  LOCK_COPY,
  PRO_NOTE,
  PRO_NOTE_DISMISS_KEY,
  PRO_NOTE_SURFACES,
} from "@overload/shared/entitlements/copy";
import type { PlannedProgressionDto } from "@overload/shared/contracts/progression";
import type { DashboardTodayDto } from "@overload/shared/contracts/logging";
import type { SpotlightDto } from "@overload/shared/contracts/views";
import type { LoggedExerciseListDto } from "@overload/shared/contracts/exercise-history";
import type { ExerciseHistoryDto } from "@overload/shared/progression/history-types";
import { spotlightSentence } from "@overload/shared/progression/spotlight";
import { buildRecommendation } from "@overload/shared/progression/recommendation";
import type { Account } from "@/lib/data/account";
import type { BillingScreenDto } from "@/lib/billing/screen";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { LockLine } from "@/components/layered/lock-line";
import { WorkoutCard } from "@/components/today/workout-card";
import { SpotlightCard } from "@/components/today/spotlight";
import { ExerciseCard } from "@/components/logging/exercise-card";
import { LoggedExerciseList } from "@/components/history/logged-exercise-list";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { ImportEntry } from "@/components/plan/import-entry";
import { PlanBilling } from "@/components/billing/plan-billing";
import type { ExerciseCardDto } from "@/lib/logging/queries";
import TodayLoading from "@/app/(app)/loading";
import WorkoutLoading from "@/app/(app)/log/[loggedSessionId]/loading";
import HistoryExercisesLoading from "@/app/(app)/history/exercises/loading";
import ExercisePageLoading from "@/app/(app)/history/exercises/[exerciseId]/loading";
import LibraryExerciseLoading from "@/app/(app)/exercises/[id]/loading";
import PlanLoading from "@/app/(app)/plan/loading";
import SettingsLoading from "@/app/(app)/settings/loading";
import TodayPage from "@/app/(app)/page";
import WorkoutSummaryPage from "@/app/(app)/log/[loggedSessionId]/summary/page";
import type { LoggedWorkoutDetailDto } from "@overload/shared/contracts/logging";
import type { SessionProgressionSummaryDto } from "@overload/shared/contracts/progression";
import type { TodayDto } from "@overload/shared/contracts/views";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// ---------------------------------------------------------------- columns

const PRO_ACCESS = [
  "paid_monthly",
  "paid_annual",
  "trial",
  "comp",
  "included",
  "canceling",
  "grace",
] as const satisfies readonly DisplayState[];

/** Words only a plan state, a note or a lock would put on a page. */
const PLAN_WORDS =
  /part of Pro|Explore Pro|Part of Pro|You're on Free|\bFree\b|Pro —|Payment problem|complimentary/;

// ---------------------------------------------------------------- harness

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  host = document.createElement("div");
  document.body.replaceChildren(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
});

const draw = (el: React.ReactElement) => act(() => root.render(el));
const notes = () => [...host.querySelectorAll('[data-testid="upgrade-note"]')];
const text = () => (host.textContent ?? "").replace(/\s+/g, " ");

/** The one Pro note for `surface`: its words, sparkles, no lock. */
function expectNote(surface: (typeof PRO_NOTE_SURFACES)[number]) {
  const all = notes();
  expect(all).toHaveLength(1);
  const [note] = all;
  expect(note.getAttribute("data-surface")).toBe(surface);
  expect(note.textContent).toContain(PRO_NOTE[surface].message);
  expect(note.querySelector(".lucide-sparkles")).not.toBeNull();
  expect(note.querySelector(".lucide-lock")).toBeNull();
  expect(note.querySelector('a[href="/settings/billing"]')?.textContent).toBe(
    "Explore Pro",
  );
}

// ---------------------------------------------------------------- the parts

describe("the Pro note and the lock line (RD-A6-4, RD-A6-18)", () => {
  it.each(PRO_NOTE_SURFACES)(
    "%s: dismissed under its shipped key, so an earlier dismissal carries over",
    (surface) => {
      const key = `overload.upgradeNote.dismissed.${PRO_NOTE_DISMISS_KEY[surface]}`;
      draw(<UpgradeNote surface={surface} />);
      expectNote(surface);
      const dismiss = host.querySelector<HTMLButtonElement>(
        'button[aria-label="Dismiss the Pro note"]',
      )!;
      act(() => dismiss.click());
      expect(notes()).toHaveLength(0);
      expect(window.localStorage.getItem(key)).toBe("1");
      // Only that key was written.
      expect(Object.keys(window.localStorage)).toEqual([key]);

      // A lifter who dismissed it before A6 (the same key) never sees it.
      act(() => root.unmount());
      root = createRoot(host);
      draw(<UpgradeNote surface={surface} />);
      expect(notes()).toHaveLength(0);
    },
  );

  it("the five keys are the shipped ones", () => {
    expect(Object.values(PRO_NOTE_DISMISS_KEY).sort()).toEqual([
      "day-complete",
      "exercise-card",
      "exercise-page",
      "history-exercises",
      "today-plan",
    ]);
  });

  it("a lock line has a lock, no sparkles and no dismiss; boxed draws the Spotlight's box", () => {
    draw(
      <>
        <LockLine>{LOCK_COPY.trend}</LockLine>
        <LockLine boxed>{LOCK_COPY.spotlight}</LockLine>
        <LockLine explore>{LOCK_COPY.planImport}</LockLine>
      </>,
    );
    const lines = [...host.querySelectorAll('[data-testid="lock-line"]')];
    expect(lines).toHaveLength(3);
    for (const l of lines) {
      expect(l.querySelector(".lucide-lock")).not.toBeNull();
      expect(l.querySelector(".lucide-sparkles")).toBeNull();
      expect(l.querySelector("button")).toBeNull();
      expect(l.className).toContain("text-text-secondary");
    }
    const [plain, boxed, explore] = lines;
    expect(plain.className).not.toMatch(/bg-|ring-/);
    expect(boxed.className).toContain(
      "rounded-xl bg-surface-raised px-3 py-2.5 ring-1 ring-edge ring-inset",
    );
    expect(plain.querySelector("a")).toBeNull();
    expect(explore.querySelector("a")?.getAttribute("href")).toBe(
      "/settings/billing",
    );
    expect(explore.textContent).toBe(
      "Importing a written plan is part of Pro. Explore Pro",
    );
  });
});

// ---------------------------------------------------------------- Today

const NONE: PlannedProgressionDto = {
  tag: null,
  rirEffect: null,
  gymVariable: false,
  suggestion: null,
  hasTrend: true,
  recommendation: null,
  locked: null,
};
const PRO_CALL: PlannedProgressionDto = {
  ...NONE,
  tag: "progress",
  suggestion: { lbs: 185, kind: "progress_increment" },
  recommendation: {
    kind: "progress",
    tone: "strong",
    action: "Try 185 lb today (+5 lb)",
    evidence: "8 reps on every set, 2 sessions running",
  },
};
const FREE_CALL: PlannedProgressionDto = {
  ...NONE,
  hasTrend: false,
  locked: "progression_insights",
};
const DAY: DashboardTodayDto = {
  kind: "pending",
  sessionId: "s-upper",
  loggedSessionId: null,
  sessionName: "Upper A",
  scheduledFor: "2026-12-09",
  week: 2,
  scheduledDeloadWeek: false,
  gymName: null,
  exercises: [
    {
      name: "Barbell Bench Press",
      scheme: "3 × 6–8",
      done: false,
      exerciseId: "e-bench",
      isGymVariable: false,
    },
  ],
  setsLogged: 0,
  cardio: [],
};

describe("Today's workout card", () => {
  it("Free: the todayPlan note and no call", () => {
    draw(<WorkoutCard day={DAY} progression={[FREE_CALL]} wingItHref={null} />);
    expectNote("todayPlan");
    expect(text()).not.toContain("Try 185 lb today");
  });

  // Capability-gated: this part takes no display state, so each column
  // renders the same gated answer (see the header).
  it.each(PRO_ACCESS)("%s: the call and no note", () => {
    draw(<WorkoutCard day={DAY} progression={[PRO_CALL]} wingItHref={null} />);
    expect(notes()).toHaveLength(0);
    expect(text()).toContain("Progress");
  });

  it("unknown (the withoutPro read, no calls): no note, no lock, no plan word", () => {
    draw(<WorkoutCard day={DAY} progression={[]} wingItHref={null} />);
    expect(notes()).toHaveLength(0);
    expect(text()).not.toMatch(PLAN_WORDS);
  });
});

const spotlight = (
  over: Partial<Omit<SpotlightDto, "accessibilityLabel">> = {},
): SpotlightDto => {
  const d: Omit<SpotlightDto, "accessibilityLabel"> = {
    exerciseId: "e-bench",
    exerciseName: "Barbell Bench Press",
    historyHref: "/exercises/e-bench",
    rule: 3,
    source: { kind: "today", dateIso: "2026-12-09", dateLabel: "Dec 9" },
    state: "progress",
    bodyweight: false,
    bestSet: {
      weightLbs: 180,
      reps: 8,
      dateIso: "2026-12-03",
      dateLabel: "Dec 3",
    },
    previousBest: null,
    value: { amount: 228, unit: "lb", caption: "Estimated 1RM" },
    change: { amount: 18, sinceDateIso: "2026-10-19", sinceLabel: "Oct 19" },
    sparkline: [210, 216, 222, 228].map((value) => ({
      value,
      scheduledDeload: false,
    })),
    call: {
      tag: "progress",
      recommendation: {
        kind: "progress",
        tone: "strong",
        action: "Add 5 lb next time",
        evidence: "8 reps on every set",
      },
    },
    locked: null,
    ...over,
  };
  return { ...d, accessibilityLabel: spotlightSentence(d) };
};
const FREE_SPOTLIGHT = spotlight({
  rule: 4,
  state: "free",
  source: { kind: "recent", dateIso: "2026-12-03", dateLabel: "Dec 3" },
  value: null,
  change: null,
  sparkline: null,
  call: null,
  locked: "progression_insights",
});

describe("the Spotlight", () => {
  it("Free: the boxed lock line, with the lock in place of the sparkles (RD-A6-47)", () => {
    draw(<SpotlightCard spotlight={FREE_SPOTLIGHT} />);
    const line = host.querySelector('[data-testid="spotlight-locked"]')!;
    expect(line.textContent).toBe(LOCK_COPY.spotlight);
    expect(line.getAttribute("data-boxed")).toBe("true");
    expect(line.className).toContain("bg-surface-raised");
    expect(line.querySelector(".lucide-lock")).not.toBeNull();
    expect(host.querySelector(".lucide-sparkles")).toBeNull();
    expect(text()).not.toContain("Add 5 lb next time");
    expect(notes()).toHaveLength(0);
  });

  it("Free, bodyweight: the bodyweight lock words", () => {
    draw(<SpotlightCard spotlight={{ ...FREE_SPOTLIGHT, bodyweight: true }} />);
    expect(
      host.querySelector('[data-testid="spotlight-locked"]')!.textContent,
    ).toBe(LOCK_COPY.spotlightBodyweight);
  });

  // Capability-gated: this part takes no display state, so each column
  // renders the same gated answer (see the header).
  it.each(PRO_ACCESS)("%s: the value and the call, no lock", () => {
    draw(<SpotlightCard spotlight={spotlight()} />);
    expect(text()).toContain("Add 5 lb next time");
    expect(host.querySelector('[data-testid="spotlight-locked"]')).toBeNull();
    expect(host.querySelector(".lucide-lock")).toBeNull();
  });
});

// ---------------------------------------------------------------- the workout

const CARD: ExerciseCardDto = {
  loggedExerciseId: "le-1",
  performedExerciseName: "Barbell Bench Press",
  plannedExerciseName: "Barbell Bench Press",
  performedExerciseId: "ex-1",
  plannedPrimaryMuscle: "chest",
  swapped: false,
  performedArchived: false,
  isGymVariable: false,
  requiresExternalWeight: true,
  gymName: null,
  plannedSets: 3,
  plannedRepRange: { min: 6, max: 8 },
  suggestedWeightLbs: 185,
  workingWeightFromBaseline: false,
  referencePerformance: null,
  weightContext: "trusted",
  previousPerformance: null,
  skipped: false,
  sets: [1, 2, 3].map((setNumber) => ({
    setNumber,
    loggedSetId: null,
    weightLbs: null,
    reps: null,
    rir: null,
    saved: false,
    extra: false,
  })),
};
const PRO_REC = buildRecommendation({
  scheduledDeload: false,
  state: "progress",
  rirEffect: null,
  evidence: { kind: "progress", sessions: 2, repMax: 8 },
  externalLoad: true,
  workingWeightLbs: 185,
  progressLoadLbs: 190,
  gymName: null,
  latestIsLastTime: true,
  referenceIso: "2026-12-02",
  when: "today",
})!;

describe("the workout's exercise card", () => {
  it("Free: the exerciseCard note and no call", () => {
    draw(
      <ExerciseCard
        exercise={CARD}
        gymLocked={false}
        progression={{
          tag: null,
          recommendation: null,
          scheduledDeloadWeek: false,
          historyHref: null,
          locked: true,
        }}
      />,
    );
    expectNote("exerciseCard");
    expect(text()).not.toContain(PRO_REC.action);
  });

  // Capability-gated: this part takes no display state, so each column
  // renders the same gated answer (see the header).
  it.each(PRO_ACCESS)("%s: the call and no note", () => {
    draw(
      <ExerciseCard
        exercise={CARD}
        gymLocked={false}
        progression={{
          tag: "progress",
          recommendation: PRO_REC,
          scheduledDeloadWeek: false,
          historyHref: null,
        }}
      />,
    );
    expect(notes()).toHaveLength(0);
    expect(text()).toContain(PRO_REC.action);
  });

  it("unknown (skipProgression, no progression): logging, no note, no plan word", () => {
    draw(<ExerciseCard exercise={CARD} gymLocked={false} />);
    expect(notes()).toHaveLength(0);
    expect(text()).not.toMatch(PLAN_WORDS);
  });
});

// ---------------------------------------------------------------- Summary and day complete

const SUMMARY_SET = (setNumber: number) => ({
  loggedSetId: `s-${setNumber}`,
  setNumber,
  weightLbs: 185,
  reps: 8,
  rir: null,
  extra: false,
});
const SUMMARY_DETAIL = {
  loggedSessionId: "ls-1",
  kind: "planned",
  finished: true,
  sessionName: "Upper B",
  dateIso: "2026-12-09",
  dateLabel: "Wed, Dec 9",
  gymName: null,
  exercises: [
    {
      loggedExerciseId: "le-1",
      exerciseId: "ex-1",
      historyHref: "/history/exercises/ex-1",
      performedName: "Barbell Bench Press",
      plannedName: "Barbell Bench Press",
      swapped: false,
      archived: false,
      skipped: false,
      requiresExternalWeight: true,
      plannedSets: 3,
      sets: [1, 2, 3].map(SUMMARY_SET),
    },
  ],
} as LoggedWorkoutDetailDto;
const NEXT_REC = buildRecommendation({
  scheduledDeload: false,
  state: "progress",
  rirEffect: null,
  evidence: { kind: "progress", sessions: 2, repMax: 8 },
  externalLoad: true,
  workingWeightLbs: 185,
  progressLoadLbs: 190,
  gymName: null,
  latestIsLastTime: true,
  referenceIso: "2026-12-09",
  when: "next",
})!;
const PRO_SESSION_SUMMARY: SessionProgressionSummaryDto = {
  loggedSessionId: "ls-1",
  scheduledDeloadWeek: false,
  locked: null,
  exercises: [
    {
      performedExerciseId: "ex-1",
      performedExerciseName: "Barbell Bench Press",
      tag: "progress",
      rirEffect: null,
      suggestion: null,
      historyHref: null,
      recommendation: NEXT_REC,
      plannedSets: 3,
      loggedWorkingSets: 3,
    },
  ],
};
const FREE_SESSION_SUMMARY: SessionProgressionSummaryDto = {
  ...PRO_SESSION_SUMMARY,
  locked: "progression_insights",
  exercises: [],
};
/** Today with the day's workout finished (`CompleteBlock`). */
const completeToday = (
  sessionSummary: SessionProgressionSummaryDto | null,
): TodayDto => ({
  today: "2026-12-09",
  greeting: "Good evening, Sam.",
  dashboard: {
    ...DAY,
    kind: "complete",
    loggedSessionId: "ls-1",
    exercises: DAY.exercises.map((e) => ({ ...e, done: true })),
    setsLogged: 3,
  },
  plannedProgression: [],
  sessionSummary,
  sessionGoals: [],
  goals: null,
  unfinishedWorkouts: [],
  recent: [],
});
/** A resolved plan check for one display state, as `checkPlan` returns it. */
const resolvedAs = (state: DisplayState, caps: string[]) => ({
  status: "resolved" as const,
  entitlement: {
    account: { userId: "u-1" },
    resolved: { capabilities: new Set(caps), displayState: state },
  },
});
const DAY_COMPLETE_KEY = `overload.upgradeNote.dismissed.${PRO_NOTE_DISMISS_KEY.dayComplete}`;

describe("Summary and day complete (the dayComplete note)", () => {
  const surfaces = [
    [
      "the workout summary page",
      async () => {
        mockDetail.mockResolvedValue(SUMMARY_DETAIL);
        draw(
          await WorkoutSummaryPage({
            params: Promise.resolve({ loggedSessionId: "ls-1" }),
          }),
        );
      },
    ],
    [
      "Today's finished day",
      async () => {
        draw(await TodayPage());
      },
    ],
  ] as const;
  /** Serve the gated summary to both surfaces. */
  const serveSummary = (summary: SessionProgressionSummaryDto | null) => {
    mockSessionSummary.mockResolvedValue(summary);
    mockGetTodayView.mockResolvedValue(completeToday(summary));
  };

  describe.each(surfaces)("%s", (_name, show) => {
    it("Free: the real note in the dayComplete words, with Explore Pro, and no call; dismissed under day-complete", async () => {
      mockCheckPlan.mockResolvedValue(resolvedAs("free", []));
      serveSummary(FREE_SESSION_SUMMARY);
      await show();
      expectNote("dayComplete");
      expect(PRO_NOTE_DISMISS_KEY.dayComplete).toBe("day-complete");
      expect(text()).not.toContain(NEXT_REC.action);
      expect(host.querySelector(".lucide-lock")).toBeNull();
      const dismiss = host.querySelector<HTMLButtonElement>(
        'button[aria-label="Dismiss the Pro note"]',
      )!;
      act(() => dismiss.click());
      expect(notes()).toHaveLength(0);
      expect(window.localStorage.getItem(DAY_COMPLETE_KEY)).toBe("1");
      expect(Object.keys(window.localStorage)).toEqual([DAY_COMPLETE_KEY]);
    });

    it("Free, dismissed earlier on either surface (the one day-complete key): no note", async () => {
      window.localStorage.setItem(DAY_COMPLETE_KEY, "1");
      mockCheckPlan.mockResolvedValue(resolvedAs("free", []));
      serveSummary(FREE_SESSION_SUMMARY);
      await show();
      expect(notes()).toHaveLength(0);
      expect(text()).not.toContain(NEXT_REC.action);
    });

    // The gate reads capabilities only, so every Pro-access column gets the
    // same gated summary. What is state-specific is that the page reads it
    // with the request's own entitlement, so that is asserted per column.
    it.each(PRO_ACCESS)(
      "%s: the call, no note; read with this state's entitlement",
      async (state) => {
        const plan = resolvedAs(state, ["progression_insights"]);
        mockCheckPlan.mockResolvedValue(plan);
        serveSummary(PRO_SESSION_SUMMARY);
        await show();
        expect(notes()).toHaveLength(0);
        expect(text()).toContain(NEXT_REC.action);
        expect(text()).not.toContain(PRO_NOTE.dayComplete.message);
        const read = mockSessionSummary.mock.calls.length
          ? mockSessionSummary.mock.calls[0]![2]
          : mockGetTodayView.mock.calls[0]![1];
        expect((read as { entitlement: unknown }).entitlement).toBe(
          plan.entitlement,
        );
      },
    );

    it("unknown: the plan-check line, no note, no call, no plan word", async () => {
      mockCheckPlan.mockResolvedValue({ status: "unknown" });
      // What the unknown path reads: no gated summary at all.
      serveSummary(null);
      await show();
      expect(
        host.querySelector('[data-testid="plan-check-failed"]'),
      ).not.toBeNull();
      expect(notes()).toHaveLength(0);
      expect(text()).not.toContain(NEXT_REC.action);
      expect(text()).not.toMatch(PLAN_WORDS);
      expect(host.querySelector(".lucide-lock, .lucide-sparkles")).toBeNull();
    });
  });

  it("unknown: neither surface reads the gated summary", async () => {
    mockCheckPlan.mockResolvedValue({ status: "unknown" });
    serveSummary(null);
    await surfaces[0][1]();
    expect(mockSessionSummary).not.toHaveBeenCalled();
    await surfaces[1][1]();
    expect(mockGetTodayView).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ withoutPro: true }),
    );
  });
});

// ---------------------------------------------------------------- History

const LIST: LoggedExerciseListDto = {
  exercises: [
    {
      exerciseId: "ex-bench",
      name: "Bench Press",
      isArchived: false,
      kind: "loaded",
      lastIso: "2026-12-07",
      bestSet: { weightLbs: 185, reps: 8, dateIso: "2026-12-03" },
      machine: null,
      newBest: false,
      historyHref: "/history/exercises/ex-bench",
    },
  ],
};

describe("History → Exercises", () => {
  it("Free: the historyExercises note, with its title, and no tag", () => {
    draw(
      <LoggedExerciseList
        data={{ ...LIST, locked: "progression_insights" }}
        todayIso="2026-12-09"
      />,
    );
    expectNote("historyExercises");
    expect(notes()[0].textContent).toContain(PRO_NOTE.historyExercises.title);
    expect(text()).not.toMatch(/Progress\b|Deload|trend flat/);
  });

  // Capability-gated: this part takes no display state, so each column
  // renders the same gated answer (see the header).
  it.each(PRO_ACCESS)("%s: the tags and no note", () => {
    draw(
      <LoggedExerciseList
        data={{ ...LIST, calls: { "ex-bench": "progress" } }}
        todayIso="2026-12-09"
      />,
    );
    expect(notes()).toHaveLength(0);
    expect(text()).toContain("Progress");
  });

  it("unknown (calls: false): no tag, no note, no plan word", () => {
    draw(<LoggedExerciseList data={LIST} todayIso="2026-12-09" />);
    expect(notes()).toHaveLength(0);
    expect(text()).not.toMatch(PLAN_WORDS);
  });
});

const set = (weightLbs: number, reps: number, dateLabel: string) => ({
  weightLbs,
  reps,
  dateIso: "2026-10-09",
  dateLabel,
});
const series = (values: number[]) => ({
  points: values.map((value, i) => ({
    dateIso: `2026-11-0${i + 1}`,
    dateLabel: `Nov ${i + 1}`,
    value,
  })),
  latest: values.at(-1)!,
});
const HISTORY_BASE: ExerciseHistoryDto = {
  exerciseId: "ex-1",
  gymVariable: false,
  externalLoad: true,
  hasHistory: true,
  scopes: [],
  selectedScope: null,
  next: null,
  nextByWorkout: [],
  records: {
    kind: "loaded",
    bestSet: set(185, 10, "Oct 9"),
    bestE1rm: 247,
    heaviest: set(205, 5, "Aug 28"),
    repRecords: [set(185, 10, "Oct 9")],
  },
  trend: {
    e1rm: series([240, 247]) as never,
    weight: series([185, 190]) as never,
    reps: series([8, 10]) as never,
  },
  sessions: { rows: [], total: 0, showingAll: false },
  locked: null,
};
const FREE_HISTORY: ExerciseHistoryDto = {
  ...HISTORY_BASE,
  records: {
    ...HISTORY_BASE.records!,
    bestE1rm: null,
    repRecords: null,
  } as never,
  trend: { ...HISTORY_BASE.trend, e1rm: null, weight: null },
  locked: "e1rm_trends",
};
const exercisePage = (
  history: ExerciseHistoryDto,
  extra: { planUnknown?: boolean } = {},
) => (
  <ExerciseHistoryPage
    exercise={{
      id: "ex-1",
      name: "Barbell Bench Press",
      primaryMuscle: "chest",
      primaryMuscleLabel: "Chest",
      equipmentLabel: "Barbell",
      isCustom: false,
      isFavorite: false,
      imageUrl: null,
      equipmentType: "barbell",
      secondaryMuscleLabels: [],
      isArchived: false,
      canArchive: false,
    }}
    history={history}
    goals={{
      active: null,
      past: [],
      newGoalEligible: false,
      bodyweight: false,
    }}
    sp={{}}
    basePath="/history/exercises/ex-1"
    back={null}
    archiveBackHref="/history/exercises"
    {...extra}
  />
);

describe("the exercise page", () => {
  it("Free: the one-sentence exerciseHistory note, two locked tiles, locked segments", () => {
    draw(exercisePage(FREE_HISTORY));
    expectNote("exerciseHistory");
    // RD-A6-3: one sentence, the board's words, no title.
    expect(notes()[0].querySelector("p.font-medium")).toBeNull();
    expect(text()).not.toContain("smarter progression recommendations");
    expect(host.querySelectorAll('[data-locked="true"]')).toHaveLength(2);
    expect(text().match(/Part of Pro/g)).toHaveLength(2);
    const tabs = [...host.querySelectorAll('[role="tab"]')].map(
      (t) => t.textContent,
    );
    expect(tabs).toEqual(["e1RM, part of Pro", "Weight, part of Pro", "Reps"]);
    expect(text()).not.toContain("247");
  });

  // Capability-gated: this part takes no display state, so each column
  // renders the same gated answer (see the header).
  it.each(PRO_ACCESS)("%s: the values, no note and no lock", () => {
    draw(exercisePage(HISTORY_BASE));
    expect(notes()).toHaveLength(0);
    expect(text()).toContain("247");
    expect(host.querySelector('[data-locked="true"]')).toBeNull();
    expect(text()).not.toMatch(/part of Pro/i);
  });

  it("unknown: no Pro tile or segment, nothing locked, no note", () => {
    // What `gateHistory(dto, WITHHOLD_ALL)` leaves, with `locked` forced null.
    draw(
      exercisePage({ ...FREE_HISTORY, locked: null }, { planUnknown: true }),
    );
    expect(notes()).toHaveLength(0);
    expect(host.querySelector('[data-locked="true"]')).toBeNull();
    expect(text()).not.toMatch(/part of Pro|Best e1RM/i);
  });
});

// ---------------------------------------------------------------- Plan

const account = { userId: "u-1", timeZone: "UTC" } as unknown as Account;
const resolved = (caps: string[]) => ({
  status: "resolved" as const,
  entitlement: { account, resolved: { capabilities: new Set(caps) } },
});

describe("Plan's import entry", () => {
  const html = async () => {
    const el = await ImportEntry({ account });
    return el ? renderToStaticMarkup(el) : "";
  };
  const withImport = (on: boolean) => {
    const prev = process.env.PLAN_IMPORT_ENABLED;
    process.env.PLAN_IMPORT_ENABLED = on ? "true" : "false";
    return () => {
      if (prev === undefined) delete process.env.PLAN_IMPORT_ENABLED;
      else process.env.PLAN_IMPORT_ENABLED = prev;
    };
  };

  it("Free, import on: the plain lock line, in the shared words, with Explore Pro", async () => {
    const restore = withImport(true);
    mockCheckPlan.mockResolvedValue(resolved([]));
    const h = await html();
    restore();
    expect(h).toContain(LOCK_COPY.planImport);
    expect(h).toContain("lucide-lock");
    expect(h).not.toContain("lucide-sparkles");
    expect(h).toContain('href="/settings/billing"');
    expect(h).not.toContain("<button");
  });

  it("Free, import off (unavailable): nothing", async () => {
    const restore = withImport(false);
    mockCheckPlan.mockResolvedValue(resolved([]));
    const h = await html();
    restore();
    expect(h).toBe("");
  });

  // Capability-gated: this part takes no display state, so each column
  // renders the same gated answer (see the header).
  it.each(PRO_ACCESS)("%s, import on: the entry, no lock", async () => {
    const restore = withImport(true);
    mockCheckPlan.mockResolvedValue(resolved(["plan_import"]));
    const h = await html();
    restore();
    expect(h).toContain("Import existing plan");
    expect(h).not.toContain(LOCK_COPY.planImport);
  });

  it("Pro, import off (unavailable): the operational line, no lock", async () => {
    const restore = withImport(false);
    mockCheckPlan.mockResolvedValue(resolved(["plan_import"]));
    const h = await html();
    restore();
    expect(h).toContain("Plan import is temporarily unavailable.");
    expect(h).not.toContain("lucide-lock");
  });

  it("unknown: nothing", async () => {
    mockCheckPlan.mockResolvedValue({ status: "unknown" });
    expect(await html()).toBe("");
  });
});

// ---------------------------------------------------------------- Plan & Billing

const screenFor = (
  displayState: DisplayState,
  over: Partial<BillingScreenDto> = {},
): BillingScreenDto => {
  const copy = billingCopy(displayState, {
    trialDaysLeft: displayState === "trial" ? 9 : null,
    endsOn: displayState === "canceling" ? "Jan 7" : null,
  });
  const managed =
    displayState === "paid_monthly" ||
    displayState === "paid_annual" ||
    displayState === "canceling" ||
    displayState === "grace";
  return {
    displayState,
    label: copy.label,
    shortLabel: copy.shortLabel,
    explanation: copy.explanation,
    canSubscribe: displayState === "free" || displayState === "trial",
    canManage: managed,
    emailVerified: true,
    trialDaysLeft: displayState === "trial" ? 9 : null,
    prices: { monthly: "$4.99", annual: "$39.99" },
    problem: displayState === "grace",
    billingEnabled: true,
    freeProPeriod: displayState === "included",
    inAppShell: false,
    cancelAtPeriodEnd: displayState === "canceling",
    endsOn: displayState === "canceling" ? "Jan 7" : null,
    promoReminder: null,
    ...over,
  };
};
const PRO_LINES = proFeatures({ client: "web", planImport: false });
const listRows = () =>
  [...host.querySelectorAll('[data-testid="feature-lists"] li')].map(
    (li) => li.textContent,
  );
const headings = () =>
  [...host.querySelectorAll('[data-testid="feature-lists"] h2')].map(
    (h) => h.textContent,
  );
const buttons = () =>
  [...host.querySelectorAll("button")].map((b) => b.textContent ?? "");

describe("Plan & Billing", () => {
  it.each(["free", ...PRO_ACCESS] as DisplayState[])(
    "%s: its shipped label and explanation, Pro adds and Free always includes (four rows)",
    (state) => {
      const screen = screenFor(state);
      draw(<PlanBilling screen={screen} status={null} proLines={PRO_LINES} />);
      expect(text()).toContain(screen.label);
      expect(text()).toContain(screen.explanation);
      expect(headings()).toEqual([
        PLAN_LIST_HEADINGS.proAdds,
        PLAN_LIST_HEADINGS.freeAlways,
      ]);
      expect(listRows()).toEqual([
        ...PRO_LINES,
        ...FREE_ALWAYS,
        ...FREE_ALWAYS_WEB_ONLY,
      ]);
      expect(FREE_ALWAYS_WEB_ONLY).toEqual(["No ads, ever"]);
      // The lists describe the plans: no name, price or Current on them.
      const lists = host.querySelector('[data-testid="feature-lists"]')!;
      expect(lists.textContent).not.toMatch(/Current|\$|Everything in Free/);
      // Purchase buttons only where checkout can start.
      const subscribe = buttons().some((b) => b.startsWith("Monthly —"));
      expect(subscribe).toBe(screen.canSubscribe);
      expect(buttons().some((b) => b.includes("Manage billing"))).toBe(
        screen.canManage,
      );
      // No note or lock on a list page.
      expect(notes()).toHaveLength(0);
      expect(host.querySelector(".lucide-lock")).toBeNull();
    },
  );

  it("grace: the problem icon beside the label", () => {
    draw(
      <PlanBilling
        screen={screenFor("grace")}
        status={null}
        proLines={PRO_LINES}
      />,
    );
    expect(text()).toContain("Payment problem");
  });

  it.each(["free", "trial"] as DisplayState[])(
    "%s, billing not on sale (unavailable): the shipped line and no Subscribe",
    (state) => {
      draw(
        <PlanBilling
          screen={screenFor(state, {
            billingEnabled: false,
            canSubscribe: false,
          })}
          status={null}
          proLines={PRO_LINES}
        />,
      );
      expect(text()).toContain("Pro subscriptions aren't available yet.");
      expect(buttons().some((b) => b.startsWith("Monthly —"))).toBe(false);
      expect(listRows()).toHaveLength(PRO_LINES.length + 4);
    },
  );

  // The public pages' lists (/pricing, /welcome) never carry the import
  // line: pinned in `marketing-pages.test.tsx` ("Pro names only capabilities
  // the code gates today").
  it("import on: the import line joins Plan & Billing's Pro adds", () => {
    const lines = proFeatures({ client: "web", planImport: true });
    draw(
      <PlanBilling screen={screenFor("free")} status={null} proLines={lines} />,
    );
    expect(listRows()).toContain("Import a written plan");
  });

  it("unknown: the line, Pro includes, Free always includes; no label, Current or action", () => {
    draw(<PlanBilling screen={null} inAppShell={false} proLines={PRO_LINES} />);
    expect(
      host.querySelector('[data-testid="plan-check-failed"]'),
    ).not.toBeNull();
    expect(headings()).toEqual([
      PLAN_LIST_HEADINGS.proIncludes,
      PLAN_LIST_HEADINGS.freeAlways,
    ]);
    expect(text()).not.toMatch(
      /Pro adds|Current|Pro —|Subscribe|Manage billing|Annual is/,
    );
  });
});

// ---------------------------------------------------------------- loading

describe("loading: the route skeletons show no note, lock or plan label", () => {
  it.each([
    ["Today", TodayLoading],
    ["the workout", WorkoutLoading],
    ["History → Exercises", HistoryExercisesLoading],
    ["the exercise page", ExercisePageLoading],
    ["the library exercise page", LibraryExerciseLoading],
    ["Plan", PlanLoading],
    ["Settings and Plan & Billing", SettingsLoading],
  ] as const)("%s", (_name, Loading) => {
    const html = renderToStaticMarkup(<Loading />);
    expect(html).not.toMatch(PLAN_WORDS);
    expect(html).not.toMatch(/lucide-lock|lucide-sparkles|upgrade-note/);
  });
});

// ---------------------------------------------------------------- Settings row

describe("the Settings plan row (`billingCopy(...).shortLabel`)", () => {
  it("each state's shipped short label; unknown and loading show none (the page passes null)", () => {
    const short = (s: DisplayState) =>
      billingCopy(s, { trialDaysLeft: 9, endsOn: null }).shortLabel;
    expect(
      Object.fromEntries(
        (["free", ...PRO_ACCESS] as DisplayState[]).map((s) => [s, short(s)]),
      ),
    ).toEqual({
      free: "Free",
      paid_monthly: "Pro — Monthly",
      paid_annual: "Pro — Annual",
      trial: "Pro — trial · 9d",
      comp: "Pro — complimentary",
      included: "Pro — included",
      canceling: "Pro — ending",
      grace: "Payment problem",
    });
  });
});
