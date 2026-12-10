import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";

/**
 * Overload 2.0 A6 (spec §6, §8.2 and §15; design §7; RD-A6-7 to RD-A6-10,
 * RD-A6-39, RD-A6-44, RD-A6-45, AC 6): every web page that resolves the plan
 * renders its Free parts and one plan-check line when `resolveEntitlement`
 * throws, instead of the generic error page. Each page is rendered with the
 * real `checkPlan` over a resolver that throws.
 *
 * - No page shows a plan label, "Free", a lock, a Pro note, "Explore Pro",
 *   a purchase action or any Pro value while the plan is unknown, and no
 *   gated reader is called, so a Pro account whose check failed never sees a
 *   Pro value.
 * - Free logging keeps working: the workout renders its runner with every
 *   card (the set entry itself is proven in fail-closed.int.test.ts).
 * - Retry recovers: the same page with the resolver answering renders its
 *   Pro parts and no line.
 * - A calls read that fails after the plan resolved renders the page
 *   without calls and the calls line (RD-A6-10).
 */

const mockResolve = jest.fn();
const mockNotFound = jest.fn(() => {
  throw new Error("NOT_FOUND");
});
jest.mock("@/lib/entitlements/resolve", () => ({
  resolveRequestEntitlement: (...a: unknown[]) => mockResolve(...a),
  can: (r: { capabilities: ReadonlySet<string> }, c: string) =>
    r.capabilities.has(c),
}));
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => mockAccount,
  accountToday: () => "2026-12-09",
}));
jest.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  useRouter: () => ({
    refresh: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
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
jest.mock("@/components/billing/upgrade-note", () => ({
  UpgradeNote: () => <p>upgrade-note Explore Pro</p>,
}));

// Today -----------------------------------------------------------------------
const mockGetTodayView = jest.fn();
const mockGetTodaySpotlight = jest.fn();
jest.mock("@/lib/views/today", () => ({
  getTodayView: (...a: unknown[]) => mockGetTodayView(...a),
  getTodaySpotlight: (...a: unknown[]) => mockGetTodaySpotlight(...a),
}));
jest.mock("@/lib/logging/this-week", () => ({ getThisWeek: async () => null }));
jest.mock("@/lib/tour/invitation", () => ({
  getOverload2Invitation: async () => false,
}));
jest.mock("@/lib/tour/progress", () => ({
  getTourAutoStart: async () => false,
}));
jest.mock("@/lib/tour/steps", () => ({ tourAnchor: () => ({}) }));
jest.mock("@/components/today/today-header", () => ({
  TodayHeader: ({ greeting }: { greeting: string }) => <h1>{greeting}</h1>,
}));
jest.mock("@/components/today/workout-card", () => ({
  WorkoutCard: ({
    day,
    progression,
  }: {
    day: { exercises: { name: string }[] };
    progression: { tag: string | null; locked: string | null }[];
  }) => (
    <section>
      workout-card {day.exercises.map((e) => e.name).join(", ")} ·{" "}
      {progression.map((p) => p.tag ?? p.locked ?? "none").join(",")}
    </section>
  ),
}));
jest.mock("@/components/today/today-goals", () => ({
  TodayGoals: ({
    goals,
  }: {
    goals: { active: { exerciseName: string }[] };
  }) => <section>goals {goals.active.map((g) => g.exerciseName)}</section>,
}));
jest.mock("@/components/today/today-recent", () => ({
  TodayRecent: () => null,
}));
jest.mock("@/components/today/spotlight", () => ({
  ...jest.requireActual("@/components/today/spotlight"),
  TodaySpotlight: () => <p>spotlight-card e1RM 247</p>,
  SpotlightSectionSkeleton: () => null,
}));
jest.mock("@/components/logging/missed-day-prompt", () => ({
  MissedDayPrompt: () => null,
}));
jest.mock("@/components/logging/unfinished-workouts", () => ({
  UnfinishedWorkouts: () => null,
}));
jest.mock("@/components/logging/this-week-strip", () => ({
  ThisWeekStrip: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock("@/components/logging/wing-it-today", () => ({
  WingItToday: () => null,
}));
jest.mock("@/components/today/invitation-card", () => ({
  InvitationCard: () => null,
}));
jest.mock("@/components/cardio/cardio-today", () => ({
  CardioCards: () => null,
  CardioFocal: () => null,
}));
jest.mock("@/components/goals/session-goal-rows", () => ({
  SessionGoalRows: ({ rows }: { rows: { exerciseName: string }[] }) => (
    <p>goal-rows {rows.map((r) => r.exerciseName)}</p>
  ),
}));

// Workout ---------------------------------------------------------------------
const mockGetWorkoutView = jest.fn();
jest.mock("@/lib/views/workout", () => ({
  getWorkoutView: (...a: unknown[]) => mockGetWorkoutView(...a),
}));
jest.mock("@/lib/gyms/queries", () => ({ listActiveGyms: async () => [] }));
jest.mock("@/components/logging/workout-runner", () => ({
  WorkoutRunner: ({
    workout,
    progression,
    notice,
  }: {
    workout: { sessionName: string; exercises: unknown[] };
    progression: Record<string, { tag: string | null; locked: boolean }>;
    notice?: ReactNode;
  }) => (
    <section>
      <h1>{workout.sessionName}</h1>
      {notice}
      <p>
        runner cards={workout.exercises.length} calls=
        {Object.values(progression)
          .map((p) => p.tag ?? (p.locked ? "locked" : "none"))
          .join(",")}
      </p>
    </section>
  ),
}));

// Summary ---------------------------------------------------------------------
const mockDetail = jest.fn();
const mockSummary = jest.fn();
jest.mock("@/lib/logging/queries", () => ({
  getLoggedWorkoutDetail: () => mockDetail(),
}));
jest.mock("@/lib/progression/queries", () => ({
  getSessionProgressionSummary: (...a: unknown[]) => mockSummary(...a),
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
jest.mock("@/components/sharing/workout-share-menu", () => ({
  WorkoutShareMenu: () => <span>share-menu</span>,
}));
jest.mock("@/components/history/new-best-set-card", () => ({
  NewBestSetCard: () => <p>new-best-set</p>,
}));

// History → Exercises and the exercise page -----------------------------------
const mockList = jest.fn();
const mockLoadExercisePage = jest.fn();
jest.mock("@/lib/progression/logged-exercise-list", () => ({
  listLoggedExercises: (...a: unknown[]) => mockList(...a),
}));
jest.mock("@/app/(app)/history/exercises/load", () => ({
  loadExercisePage: (...a: unknown[]) => mockLoadExercisePage(...a),
}));
jest.mock("@/components/history/history-header", () => ({
  HistoryHeader: () => <h1>History</h1>,
}));
jest.mock("@/components/history/logged-exercise-list-pane", () => ({
  LoggedExerciseListPane: () => null,
}));
jest.mock("@/components/exercises/history/exercise-history-page", () => ({
  ExerciseHistoryPage: ({
    planUnknown,
    planCheckLine,
    history,
  }: {
    planUnknown?: boolean;
    planCheckLine?: boolean;
    history: { locked: string | null };
  }) => (
    <section>
      exercise-page planUnknown={String(!!planUnknown)} line=
      {String(!!planCheckLine)} marker={String(history.locked)}
    </section>
  ),
}));

// Plan import -----------------------------------------------------------------
jest.mock("@/lib/import/config", () => ({ isPlanImportEnabled: () => true }));
jest.mock("@/lib/import/extract", () => ({
  getImportStatus: jest.fn(),
  sourceReadUrls: jest.fn(),
}));
jest.mock("@/lib/import/retention", () => ({
  runImportRetention: async () => undefined,
}));
jest.mock("@/lib/import/usage", () => ({
  readImportUsage: async () => ({ used: 0, limit: 3 }),
}));
jest.mock("@/lib/import/sessions", () => ({
  importDayKey: () => "2026-12-09",
}));
jest.mock("@/components/plan/import/source-intake", () => ({
  SourceIntake: () => <p>import-form</p>,
}));
jest.mock("@/components/plan/import/import-flow", () => ({
  ImportFlow: () => <p>import-flow</p>,
}));

// Plan & Billing --------------------------------------------------------------
const mockBillingScreen = jest.fn();
jest.mock("@/lib/billing/screen", () => ({
  getBillingScreen: (...a: unknown[]) => mockBillingScreen(...a),
}));
jest.mock("@/lib/billing/sync", () => ({
  refreshBillingFromStripe: async () => undefined,
}));
jest.mock("@/lib/platform/request", () => ({
  isAppShellRequest: async () => false,
}));
jest.mock("@/app/(app)/settings/billing/actions", () => ({
  checkoutOutcomeAction: jest.fn(),
  createCheckoutSessionAction: jest.fn(),
  createPortalSessionAction: jest.fn(),
}));
jest.mock("@/app/(app)/settings/actions", () => ({
  sendVerificationEmailAction: jest.fn(),
}));
jest.mock("@/components/settings/billing-questions", () => ({
  BillingQuestions: () => <section>Questions</section>,
}));

import TodayPage from "@/app/(app)/page";
import WorkoutPage from "@/app/(app)/log/[loggedSessionId]/page";
import WorkoutSummaryPage from "@/app/(app)/log/[loggedSessionId]/summary/page";
import HistoryExercisesPage from "@/app/(app)/history/exercises/page";
import HistoryExercisePage from "@/app/(app)/history/exercises/[exerciseId]/page";
import ExerciseDetailPage from "@/app/(app)/exercises/[id]/page";
import PlanImportPage from "@/app/(app)/plan/import/page";
import BillingPage from "@/app/(app)/settings/billing/page";
import { ImportEntry } from "@/components/plan/import-entry";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import type { Account } from "@/lib/data/account";

const mockAccount = { userId: "u-1", timeZone: "UTC" } as unknown as Account;
const PRO = {
  account: mockAccount,
  resolved: {
    plan: "pro",
    capabilities: new Set([
      "progression_insights",
      "e1rm_trends",
      "exercise_history_intelligence",
      "plan_import",
    ]),
    sources: ["comp"],
    displayState: "comp",
    trialDaysLeft: null,
  },
};

function planReadError() {
  const e = new Error("connection refused for ada@example.com");
  e.name = "PlanReadError";
  return e;
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const lines = (t: string) => t.split(PLAN_CHECK_COPY.title).length - 1;

/** Unknown never names a plan, locks, sells, or shows a Pro value. */
function expectNothingAboutThePlan(t: string) {
  expect(t).not.toMatch(/\bFree\b/);
  expect(t).not.toMatch(/part of Pro|Explore Pro|upgrade-note|locked\b/i);
  expect(t).not.toMatch(/Subscribe|Manage billing|checkout|\/yr|Current/);
  expect(t).not.toMatch(/Pro —/);
}

let errorSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockResolve.mockReset().mockRejectedValue(planReadError());
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => errorSpy.mockRestore());

/** Logs carry the kind, the route and the error's name only. */
function expectQuietLogs() {
  for (const call of errorSpy.mock.calls) {
    expect(call).toHaveLength(1);
    expect(call[0]).toMatch(/^\[a6\] (plan_check|calls|billing) [a-z-]+ \w+$/);
    expect(String(call[0])).not.toMatch(/ada@example\.com|u-1/);
  }
}

// ---------------------------------------------------------------------------
// Today
// ---------------------------------------------------------------------------

const todayView = (over: Record<string, unknown> = {}) => ({
  today: "2026-12-09",
  greeting: "Good evening, Sam. Upper A is up.",
  dashboard: {
    kind: "pending",
    sessionId: "s-1",
    sessionName: "Upper A",
    loggedSessionId: null,
    exercises: [{ name: "Barbell Bench Press" }, { name: "Overhead Press" }],
    cardio: [],
  },
  plannedProgression: [],
  sessionSummary: null,
  sessionGoals: [],
  goals: {
    reached: [],
    active: [{ exerciseName: "Bench 225 × 5" }],
    activeTotal: 1,
  },
  unfinishedWorkouts: [],
  wingIt: { open: null, finishedToday: [], blockedBy: null },
  recent: [{ loggedSessionId: "ls-old" }],
  ...over,
});

describe("Today", () => {
  it("unknown: block, workout card and goals render, no Pro read, one line in the Spotlight's place", async () => {
    mockGetTodayView.mockResolvedValue(todayView());
    const t = text(renderToStaticMarkup(await TodayPage()));
    expect(mockGetTodayView).toHaveBeenCalledTimes(1);
    expect(mockGetTodayView.mock.calls[0][1]).toEqual({
      now: expect.any(Date),
      withoutPro: true,
      spotlight: false,
    });
    expect(mockGetTodaySpotlight).not.toHaveBeenCalled();
    expect(t).toContain("Good evening, Sam. Upper A is up.");
    expect(t).toContain("workout-card Barbell Bench Press, Overhead Press");
    expect(t).toContain("goals Bench 225 × 5");
    expect(lines(t)).toBe(1);
    expect(t).toContain(PLAN_CHECK_COPY.body);
    expect(t).not.toContain("spotlight-card");
    expectNothingAboutThePlan(t);
    expect(errorSpy).toHaveBeenCalledWith(
      "[a6] plan_check today PlanReadError",
    );
    expectQuietLogs();
  });

  it("unknown with no finished workout still says it once", async () => {
    mockGetTodayView.mockResolvedValue(todayView({ recent: [], goals: null }));
    const t = text(renderToStaticMarkup(await TodayPage()));
    expect(lines(t)).toBe(1);
  });

  it("retry recovers: the plan resolves, the calls and the Spotlight return, no line", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    mockGetTodayView.mockResolvedValue(
      todayView({
        plannedProgression: [
          {
            exerciseId: "ex-1",
            progression: { tag: "progress", locked: null },
          },
          { exerciseId: "ex-2", progression: { tag: null, locked: null } },
        ],
      }),
    );
    mockGetTodaySpotlight.mockReturnValue(Promise.resolve(null));
    const t = text(renderToStaticMarkup(await TodayPage()));
    expect(mockGetTodayView.mock.calls[0][1]).toMatchObject({
      spotlight: false,
      entitlement: PRO,
    });
    expect(mockGetTodayView.mock.calls[0][1]).not.toHaveProperty("withoutPro");
    expect(mockGetTodaySpotlight).toHaveBeenCalledTimes(1);
    expect(t).toContain("progress,none");
    expect(t).toContain("spotlight-card");
    expect(lines(t)).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("calls fail after the plan resolved: read again without Pro, the calls line, no Spotlight", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    mockGetTodayView
      .mockRejectedValueOnce(planReadError())
      .mockResolvedValueOnce(todayView());
    const t = text(renderToStaticMarkup(await TodayPage()));
    expect(mockGetTodayView).toHaveBeenCalledTimes(2);
    expect(mockGetTodayView.mock.calls[1][1]).toEqual({
      now: expect.any(Date),
      withoutPro: true,
      spotlight: false,
    });
    expect(mockGetTodaySpotlight).not.toHaveBeenCalled();
    expect(t).toContain(PLAN_CHECK_COPY.workoutCalls);
    expect(lines(t)).toBe(0);
    expect(t).toContain("goals Bench 225 × 5");
    expectNothingAboutThePlan(t);
    expect(errorSpy).toHaveBeenCalledWith("[a6] calls today PlanReadError");
    expectQuietLogs();
  });

  it("a Free read that fails still reaches the error page", async () => {
    mockGetTodayView.mockRejectedValue(new Error("dashboard failed"));
    await expect(TodayPage()).rejects.toThrow("dashboard failed");
  });
});

// ---------------------------------------------------------------------------
// The workout
// ---------------------------------------------------------------------------

const workoutView = (calls = false) => ({
  workout: {
    loggedSessionId: "ls-1",
    kind: "planned",
    status: "in_progress",
    sessionName: "Upper A",
    exercises: [{ loggedExerciseId: "le-1" }, { loggedExerciseId: "le-2" }],
  },
  progression: calls
    ? [
        {
          loggedExerciseId: "le-1",
          progression: { tag: "progress", recommendation: { action: "190" } },
        },
      ]
    : [],
});
const workoutPage = () =>
  WorkoutPage({
    params: Promise.resolve({ loggedSessionId: "ls-1" }),
    searchParams: Promise.resolve({}),
  });

describe("the workout", () => {
  it("unknown: every card renders for logging, no call, one line under the header", async () => {
    mockGetWorkoutView.mockResolvedValue(workoutView());
    const t = text(renderToStaticMarkup(await workoutPage()));
    expect(mockGetWorkoutView).toHaveBeenCalledTimes(1);
    expect(mockGetWorkoutView.mock.calls[0][2]).toEqual({
      skipProgression: true,
    });
    expect(t).toMatch(/^Upper A Couldn't check your plan\./);
    expect(t).toContain("runner cards=2 calls=none,none");
    expect(lines(t)).toBe(1);
    expectNothingAboutThePlan(t);
    expectQuietLogs();
  });

  it("a Wing-It workout has no calls on any plan, so no line", async () => {
    const v = workoutView();
    mockGetWorkoutView.mockResolvedValue({
      ...v,
      workout: { ...v.workout, kind: "wing_it" },
    });
    const t = text(renderToStaticMarkup(await workoutPage()));
    expect(lines(t)).toBe(0);
    expect(t).toContain("runner cards=2");
  });

  it("retry recovers: the calls come back with the checked entitlement", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    mockGetWorkoutView.mockResolvedValue(workoutView(true));
    const t = text(renderToStaticMarkup(await workoutPage()));
    expect(mockGetWorkoutView.mock.calls[0][2]).toEqual({
      skipProgressionWhenComplete: true,
      entitlement: PRO,
    });
    expect(t).toContain("calls=progress,none");
    expect(lines(t)).toBe(0);
  });

  it("calls fail after the plan resolved: logging still loads, with the calls line", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    mockGetWorkoutView
      .mockRejectedValueOnce(planReadError())
      .mockResolvedValueOnce(workoutView());
    const t = text(renderToStaticMarkup(await workoutPage()));
    expect(mockGetWorkoutView.mock.calls[1][2]).toEqual({
      skipProgression: true,
    });
    expect(t).toContain(PLAN_CHECK_COPY.workoutCalls);
    expect(t).toContain("runner cards=2 calls=none,none");
    expect(errorSpy).toHaveBeenCalledWith("[a6] calls workout PlanReadError");
  });
});

// ---------------------------------------------------------------------------
// The summary
// ---------------------------------------------------------------------------

const set = (n: number) => ({
  loggedSetId: `s-${n}`,
  setNumber: n,
  weightLbs: 185,
  reps: 8,
  rir: null,
  extra: false,
});
const detail = {
  loggedSessionId: "ls-1",
  kind: "planned",
  finished: true,
  sessionName: "Upper B",
  dateIso: "2026-12-09",
  dateLabel: "Wed, Dec 9",
  gymName: "Northside Strength",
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
      newBestSet: { loggedSetId: "s-1", weightLbs: 185, reps: 8 },
    },
  ],
};
const summaryPage = () =>
  WorkoutSummaryPage({ params: Promise.resolve({ loggedSessionId: "ls-1" }) });

describe("the summary", () => {
  it("unknown: sets, new best and goals render, the gated summary is never read, one line", async () => {
    mockDetail.mockResolvedValue(detail);
    mockSummary.mockResolvedValue({
      scheduledDeloadWeek: false,
      locked: null,
      exercises: [
        {
          performedExerciseId: "ex-1",
          tag: "progress",
          recommendation: { action: "Add 5 lb", evidence: "e", tone: "strong" },
        },
      ],
    });
    const t = text(renderToStaticMarkup(await summaryPage()));
    expect(mockSummary).not.toHaveBeenCalled();
    expect(t).toContain("Barbell Bench Press 3 sets");
    expect(t).toContain("new-best-set");
    expect(t).toContain("Goals Barbell Bench Press 225 × 5 82% → 85%");
    expect(t).not.toContain("Add 5 lb");
    expect(lines(t)).toBe(1);
    expectNothingAboutThePlan(t);
    expect(errorSpy).toHaveBeenCalledWith(
      "[a6] plan_check summary PlanReadError",
    );
  });

  it("retry recovers: the next-time calls return", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    mockDetail.mockResolvedValue(detail);
    mockSummary.mockResolvedValue({
      scheduledDeloadWeek: false,
      locked: null,
      exercises: [
        {
          performedExerciseId: "ex-1",
          tag: "progress",
          recommendation: {
            action: "Add 5 lb",
            evidence: "Top of range twice",
            tone: "strong",
          },
        },
      ],
    });
    const t = text(renderToStaticMarkup(await summaryPage()));
    expect(mockSummary.mock.calls[0][2]).toEqual({ entitlement: PRO });
    expect(t).toContain("Add 5 lb");
    expect(lines(t)).toBe(0);
  });

  it("calls fail after the plan resolved: the page without calls and the calls line", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    mockDetail.mockResolvedValue(detail);
    mockSummary.mockRejectedValue(planReadError());
    const t = text(renderToStaticMarkup(await summaryPage()));
    expect(t).toContain(PLAN_CHECK_COPY.workoutCalls);
    expect(t).toContain("Barbell Bench Press 3 sets");
    expect(errorSpy).toHaveBeenCalledWith("[a6] calls summary PlanReadError");
  });

  it("a Wing-It summary has no calls on any plan, so no line and no gated read (RD-A6-67)", async () => {
    mockDetail.mockResolvedValue({ ...detail, kind: "wing_it" });
    const t = text(renderToStaticMarkup(await summaryPage()));
    expect(mockSummary).not.toHaveBeenCalled();
    expect(t).toContain("Barbell Bench Press 3 sets");
    expect(lines(t)).toBe(0);
    expectNothingAboutThePlan(t);

    mockResolve.mockReset().mockResolvedValue(PRO);
    const resolved = text(renderToStaticMarkup(await summaryPage()));
    expect(mockSummary).not.toHaveBeenCalled();
    expect(lines(resolved)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// History → Exercises and the exercise page (both routes)
// ---------------------------------------------------------------------------

const listData = (pro: boolean) => ({
  exercises: [
    {
      exerciseId: "ex-1",
      name: "Barbell Bench Press",
      isArchived: false,
      kind: "loaded",
      lastIso: "2026-12-08",
      bestSet: { weightLbs: 185, reps: 8, dateIso: "2026-12-08" },
      machine: null,
      newBest: false,
      historyHref: "/history/exercises/ex-1",
    },
  ],
  ...(pro ? { calls: { "ex-1": "progress" } } : { locked: null }),
});
const exercisePage = {
  exercise: { id: "ex-1", name: "Barbell Bench Press" },
  history: { locked: null },
  goals: {},
};

describe("History → Exercises", () => {
  it("unknown: the list without calls, the detail without Pro parts and without a second line", async () => {
    mockList.mockResolvedValue(listData(false));
    mockLoadExercisePage.mockResolvedValue(exercisePage);
    const t = text(
      renderToStaticMarkup(
        await HistoryExercisesPage({ searchParams: Promise.resolve({}) }),
      ),
    );
    expect(mockList).toHaveBeenCalledWith(mockAccount, { calls: false });
    expect(mockLoadExercisePage.mock.calls[0][3]).toEqual({
      planUnknown: true,
    });
    expect(t).toContain("Barbell Bench Press");
    expect(t).toContain(
      "exercise-page planUnknown=true line=false marker=null",
    );
    expect(lines(t)).toBe(1);
    expectNothingAboutThePlan(t);
  });

  it("retry recovers: the tags return through the checked entitlement", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    mockList.mockResolvedValue(listData(true));
    mockLoadExercisePage.mockResolvedValue(exercisePage);
    const t = text(
      renderToStaticMarkup(
        await HistoryExercisesPage({ searchParams: Promise.resolve({}) }),
      ),
    );
    expect(mockList).toHaveBeenCalledWith(mockAccount, { entitlement: PRO });
    expect(mockLoadExercisePage.mock.calls[0][3]).toEqual({ entitlement: PRO });
    expect(t).toContain("Progress");
    expect(t).toContain("planUnknown=false");
    expect(lines(t)).toBe(0);
  });

  it("an empty list still says it once", async () => {
    mockList.mockResolvedValue({ exercises: [], locked: null });
    const t = text(
      renderToStaticMarkup(
        await HistoryExercisesPage({ searchParams: Promise.resolve({}) }),
      ),
    );
    expect(lines(t)).toBe(1);
  });
});

describe("the exercise page, from History and from the library", () => {
  const routes = [
    [
      "/history/exercises/[exerciseId]",
      () =>
        HistoryExercisePage({
          params: Promise.resolve({ exerciseId: "ex-1" }),
          searchParams: Promise.resolve({ gym: "g-1" }),
        }),
    ],
    [
      "/exercises/[id]",
      () =>
        ExerciseDetailPage({
          params: Promise.resolve({ id: "ex-1" }),
          searchParams: Promise.resolve({ gym: "g-1" }),
        }),
    ],
  ] as const;

  it.each(routes)(
    "%s: unknown reads through the shared loader with planUnknown and shows the line",
    async (_r, render) => {
      mockLoadExercisePage.mockResolvedValue(exercisePage);
      const t = text(renderToStaticMarkup(await render()));
      expect(mockLoadExercisePage).toHaveBeenCalledWith(
        mockAccount,
        "ex-1",
        { gym: "g-1" },
        { planUnknown: true },
      );
      expect(t).toContain(
        "exercise-page planUnknown=true line=true marker=null",
      );
      expect(errorSpy).toHaveBeenCalledWith(
        "[a6] plan_check exercise PlanReadError",
      );
    },
  );

  it.each(routes)(
    "%s: retry recovers with the checked entitlement",
    async (_r, render) => {
      mockResolve.mockReset().mockResolvedValue(PRO);
      mockLoadExercisePage.mockResolvedValue(exercisePage);
      const t = text(renderToStaticMarkup(await render()));
      expect(mockLoadExercisePage.mock.calls[0][3]).toEqual({
        entitlement: PRO,
      });
      expect(t).toContain("planUnknown=false line=false");
    },
  );

  it.each(routes)(
    "%s: another account's or a missing exercise is still not found",
    async (_r, render) => {
      mockLoadExercisePage.mockResolvedValue(null);
      await expect(render()).rejects.toThrow("NOT_FOUND");
    },
  );
});

// ---------------------------------------------------------------------------
// Plan and plan import
// ---------------------------------------------------------------------------

describe("Plan and plan import", () => {
  it("Plan's import entry renders nothing while unknown", async () => {
    expect(await ImportEntry({ account: mockAccount })).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith("[a6] plan_check plan PlanReadError");
  });

  it("the import entry returns once the plan resolves", async () => {
    mockResolve.mockReset().mockResolvedValue(PRO);
    const el = await ImportEntry({ account: mockAccount });
    expect(text(renderToStaticMarkup(el!))).toContain("Import existing plan");
  });

  it("/plan/import shows the line instead of the gate card or the form", async () => {
    const t = text(
      renderToStaticMarkup(
        await PlanImportPage({ searchParams: Promise.resolve({}) }),
      ),
    );
    expect(lines(t)).toBe(1);
    expect(t).not.toContain("import-form");
    expectNothingAboutThePlan(t);
  });

  it("/plan/import on Free keeps its gate card, in the shared lock words", async () => {
    mockResolve.mockReset().mockResolvedValue({
      account: mockAccount,
      resolved: { ...PRO.resolved, plan: "free", capabilities: new Set() },
    });
    const t = text(
      renderToStaticMarkup(
        await PlanImportPage({ searchParams: Promise.resolve({}) }),
      ),
    );
    expect(t).toContain("Importing a written plan is part of Pro.");
    expect(lines(t)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Plan & Billing
// ---------------------------------------------------------------------------

describe("Plan & Billing", () => {
  const billingPage = () => BillingPage({ searchParams: Promise.resolve({}) });

  it("unknown: the line in the plan card, lists and Questions stay, nothing about this account's plan", async () => {
    mockBillingScreen.mockRejectedValue(planReadError());
    const t = text(renderToStaticMarkup(await billingPage()));
    expect(t).toContain("Your plan");
    expect(lines(t)).toBe(1);
    // The lists describe the plans (A6 PR 4): "Pro includes" names no plan.
    expect(t).toContain("Pro includes");
    expect(t).toContain("Free always includes");
    expect(t).not.toContain("Pro adds");
    expect(t).toContain("Questions");
    expect(t).not.toContain("Current");
    expect(t).not.toMatch(/Annual is|\/yr/);
    expect(t).not.toMatch(
      /Subscribe|Manage billing|checkout|Verify your email/,
    );
    expect(t).not.toMatch(/You're on Free|Pro —|complimentary|trial/i);
    expect(errorSpy).toHaveBeenCalledWith("[a6] billing billing PlanReadError");
    expectQuietLogs();
  });

  it("retry recovers: the label returns, and the lists read Pro adds", async () => {
    mockBillingScreen.mockResolvedValue({
      displayState: "comp",
      label: "Pro — complimentary",
      shortLabel: "Pro — complimentary",
      explanation: "Granted by Overload.",
      canSubscribe: false,
      canManage: false,
      emailVerified: true,
      trialDaysLeft: null,
      prices: { monthly: "$4.99", annual: "$49.99" },
      problem: false,
      billingEnabled: false,
      freeProPeriod: false,
      inAppShell: false,
      cancelAtPeriodEnd: false,
      endsOn: null,
      promoReminder: null,
    });
    const t = text(renderToStaticMarkup(await billingPage()));
    expect(t).toContain("Pro — complimentary");
    expect(t).toContain("Pro adds");
    expect(t).not.toContain("Pro includes");
    expect(lines(t)).toBe(0);
  });
});
