/**
 * Overload 2.0 A6 PR 3 (spec §6.1 rules 3 and 4, §6.3, §9.1, §15 "iPhone";
 * RD-A6-12, RD-A6-13, RD-A6-41, RD-A6-42, RD-A6-43): the iPhone fails closed.
 * A cached Pro value or plan label is never shown once its read's latest
 * fetch failed (`isError`) or is waiting for a connection (`isPaused`). Free
 * parts stay. Each surface is checked failed and paused, with and without a
 * cached answer; Retry recovers; a Free account is unchanged; and every
 * rendered screen passes the iPhone purchase guard.
 */
import { useEffect as mockUseEffect } from "react";
import { Alert } from "react-native";
import { onlineManager, type QueryClient } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  userEvent,
  within,
} from "@testing-library/react-native";
import type {
  ExerciseHistoryDto,
  ExerciseHistoryViewDto,
  LoggedExerciseListDto,
  LoggedExerciseListItemDto,
} from "@overload/shared/contracts/exercise-history";
import type { MePlanDto } from "@overload/shared/contracts/account";
import type {
  DashboardTodayDto,
  LoggedWorkoutDetailDto,
} from "@overload/shared/contracts/logging";
import type {
  ThisWeekDay,
  ThisWeekDto,
} from "@overload/shared/contracts/schedule";
import type {
  PlannedProgressionDto,
  SessionProgressionSummaryDto,
} from "@overload/shared/contracts/progression";
import type {
  LoggedWorkoutDetailViewDto,
  SpotlightDto,
  TodayDto,
} from "@overload/shared/contracts/views";
import type { ExerciseDetailDto } from "@overload/shared/contracts/exercises";
import {
  assertIphoneWords,
  IPHONE_PLAN_STATE_FORBIDDEN,
  IPHONE_PURCHASE_FORBIDDEN,
} from "@overload/shared/billing/iphone-words";
import { billingCopy } from "@overload/shared/billing/copy";
import {
  FREE_ALWAYS,
  PLAN_LIST_HEADINGS,
  proFeatures,
} from "@overload/shared/billing/features";
import {
  LOCK_COPY,
  PLAN_CHECK_COPY,
  PRO_NOTE,
  PRO_NOTE_DISMISS_KEY,
} from "@overload/shared/entitlements/copy";
import type { DisplayState } from "@overload/shared/entitlements/types";
import { icons } from "@overload/shared/design/icons";
import { SPOTLIGHT_COPY } from "@overload/shared/progression/spotlight-display";
import { spotlightSentence } from "@overload/shared/progression/spotlight";
import { ApiError } from "../src/api/errors";
import { ACCOUNT_KEYS } from "../src/api/account";
import { GOAL_KEYS } from "../src/api/goals";
import { QUERY_KEYS } from "../src/api/queries";
import {
  invalidateInsights,
  markTrainingStale,
  TRAINING_KEYS,
} from "../src/api/training";
import {
  planRowValue,
  planSections,
  readUnconfirmed,
} from "../src/account/plan-model";
import { PlanAccessScreen } from "../src/account/PlanAccessScreen";
import SettingsScreen from "../src/app/(tabs)/more/settings";
import {
  nextLines,
  recordTiles,
  trendSegments,
  withoutProParts,
} from "../src/exercise-history/history-model";
import { ExerciseHistoryScreen } from "../src/exercise-history/ExerciseHistoryScreen";
import { HistoryScreen } from "../src/history/HistoryScreen";
import {
  listReadUnconfirmed,
  withoutCalls,
} from "../src/history/logged-exercises-model";
import { resetHistoryViewForTests } from "../src/history/view-store";
import { InsightBlock } from "../src/insights/InsightBlock";
import { dismissProNote, resetProNotes } from "../src/insights/pro-note-store";
import type { InsightView } from "../src/workout/insight-model";
import { SummaryScreen } from "../src/workout/SummaryScreen";
import { spotlightView } from "../src/today/spotlight-model";
import { todayCallsState } from "../src/today/today-calls";
import { TodayView } from "../src/today/TodayView";
import { meDto, Providers } from "./harness";
import { renderedText } from "./support/rendered-text";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
};
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ view: "exercises" }),
  usePathname: () => "/today",
  // A real effect, run only while a test puts the screen in view
  // (`mockFocus.on`), so the other tests keep the no-op focus they had.
  useFocusEffect: (effect: () => void | (() => void)) =>
    mockUseEffect(() => (mockFocus.on ? effect() : undefined), [effect]),
}));
const mockFocus = { on: false };
jest.mock("../src/ui/haptics", () => ({
  haptic: {
    light: jest.fn(),
    success: jest.fn(),
    warning: jest.fn(),
    selection: jest.fn(),
  },
}));
jest.mock("../src/auth/session", () => ({
  useSession: () => ({ signOut: jest.fn() }),
}));
/**
 * `tests/setup.ts` draws every SF Symbol as nothing. Here each one is an
 * empty view whose testID is `sf-<name>`, so a test can tell the lock from the
 * sparkles (A6 PR 4 review). It carries no text or label, so the screen scan
 * reads the same words as before.
 */
jest.mock("expo-symbols", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { View } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    SymbolView: ({ name }: { name: string }) =>
      createElement(View, { testID: `sf-${name}` }),
  };
});

/**
 * Serve paths: a `"PUT /path"` key answers that method, a bare path answers
 * any; an Error is thrown, a function is called for each request (so a test
 * can hold one open), and an unknown path is a 404.
 */
let routes: Record<string, unknown> = {};
function serve(next: Record<string, unknown>) {
  routes = next;
  mockApi.request.mockImplementation(
    async (path: string, opts: { method?: string } = {}) => {
      const keyed = `${opts.method ?? "GET"} ${path}`;
      const r = keyed in routes ? routes[keyed] : routes[path];
      if (r === undefined) throw new ApiError("not_found", "nope", 404);
      if (r instanceof Error) throw r;
      return typeof r === "function" ? (r as () => unknown)() : r;
    },
  );
}
/** How many times `path` was read. */
const reads = (path: string) =>
  mockApi.request.mock.calls.filter(
    ([p, o]) => p === path && (!o?.method || o.method === "GET"),
  ).length;
/** A request held open until the test answers it. */
function held<T>() {
  let answer: (value: T) => void = () => {};
  const promise = new Promise<T>((resolve) => (answer = resolve));
  return { route: () => promise, answer };
}
/** The screen's host scroll view, the one a pull refreshes. */
function scrollView() {
  type Node = { type?: unknown; children?: unknown[] };
  const find = (n: unknown): Node | null => {
    if (!n || typeof n !== "object") return null;
    const node = n as Node;
    if (node.type === "RCTScrollView") return node;
    for (const c of node.children ?? []) {
      const hit = find(c);
      if (hit) return hit;
    }
    return null;
  };
  const hit = find(screen.container);
  if (!hit) throw new Error("no scroll view rendered");
  return hit as typeof screen.container;
}
const OFFLINE = new ApiError("network", "offline", 0);

/** Seed a cached answer that is already stale, so mounting re-reads it. */
const cached =
  (key: readonly unknown[], data: unknown) => (client: QueryClient) =>
    client.setQueryData(key, data, { updatedAt: 0 });
const seedAll =
  (...seeds: ((client: QueryClient) => void)[]) =>
  (client: QueryClient) =>
    seeds.forEach((s) => s(client));

/** Words the purchase guard must pass, everywhere on the screen. */
const guard = () =>
  assertIphoneWords(renderedText(), IPHONE_PURCHASE_FORBIDDEN);

beforeEach(() => {
  jest.clearAllMocks();
  mockFocus.on = false;
  resetProNotes();
  resetHistoryViewForTests();
  onlineManager.setOnline(true);
});
afterEach(() => {
  onlineManager.setOnline(true);
});

// ---------------------------------------------------------------- fixtures

const day = (): DashboardTodayDto => ({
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
      name: "Bench",
      scheme: "3 × 6–8",
      done: false,
      exerciseId: "e-bench",
      isGymVariable: false,
    },
  ],
  setsLogged: 0,
  cardio: [],
});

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

const todayDto = (
  calls: PlannedProgressionDto[],
  s: SpotlightDto | null | undefined,
): TodayDto => ({
  today: "2026-12-09",
  greeting: "Good morning, Sam.",
  dashboard: day(),
  plannedProgression: calls.map((progression) => ({
    exerciseId: "e-bench",
    progression,
  })),
  sessionSummary: null,
  sessionGoals: [],
  goals: null,
  unfinishedWorkouts: [],
  recent: [
    {
      loggedSessionId: "ls-1",
      name: "Upper A",
      gymName: null,
      performedOn: "2026-12-03",
      sets: 12,
    },
  ],
  ...(s === undefined ? {} : { spotlight: s }),
});
const CORE = todayDto([], undefined);
const PRO_TODAY = todayDto([PRO_CALL], spotlight());
const FREE_TODAY = todayDto([FREE_CALL], FREE_SPOTLIGHT);

/** Every Pro value Today could show from the fixtures above. */
function expectNoProOnToday() {
  expect(screen.queryByText("Try 185 lb today (+5 lb)")).toBeNull();
  expect(screen.queryByTestId("spotlight-card")).toBeNull();
  expect(screen.queryByTestId("spotlight-figure")).toBeNull();
  expect(screen.queryByText("Add 5 lb next time")).toBeNull();
  expect(screen.queryByText("+18 lb since Oct 19")).toBeNull();
  expect(screen.queryByText(SPOTLIGHT_COPY.locked)).toBeNull();
  expect(screen.queryByTestId("spotlight-locked")).toBeNull();
  expect(screen.queryByTestId("pro-note")).toBeNull();
}

const item = (
  over: Partial<LoggedExerciseListItemDto> = {},
): LoggedExerciseListItemDto => ({
  exerciseId: "e-bench",
  name: "Barbell Bench Press",
  isArchived: false,
  kind: "loaded",
  lastIso: "2026-12-04",
  bestSet: { weightLbs: 185, reps: 8, dateIso: "2026-12-04" },
  machine: null,
  newBest: true,
  historyHref: "/history/exercises/e-bench",
  ...over,
});
const LIFTS = [
  item(),
  item({
    exerciseId: "e-row",
    name: "Barbell Row",
    newBest: false,
    lastIso: "2026-12-02",
    historyHref: "/history/exercises/e-row",
  }),
];
const PRO_LIST: LoggedExerciseListDto = {
  exercises: LIFTS,
  calls: { "e-bench": "progress", "e-row": "hold_flat" },
};
const FREE_LIST: LoggedExerciseListDto = {
  exercises: LIFTS,
  locked: "progression_insights",
};

const EXERCISE = {
  id: "ex-bench",
  name: "Barbell Bench Press",
  primaryMuscle: "chest",
  primaryMuscleLabel: "Chest",
  equipmentType: "barbell",
  equipmentLabel: "Barbell",
  secondaryMuscleLabels: [],
  imageUrl: null,
  isCustom: false,
  isFavorite: false,
  isArchived: false,
  canArchive: false,
} as unknown as ExerciseDetailDto;

const point = (dateLabel: string, value: number) => ({
  dateIso: `2026-11-${dateLabel.slice(4).padStart(2, "0")}`,
  dateLabel,
  value,
  scheduledDeload: false,
  setsLabel: "185 × 8 · 8 · 7",
  projected: null,
});
const PRO_HISTORY: ExerciseHistoryDto = {
  exerciseId: "ex-bench",
  gymVariable: false,
  externalLoad: true,
  hasHistory: true,
  scopes: [],
  selectedScope: { key: "global", label: "", archived: false },
  next: {
    kind: "call",
    tag: "progress",
    recommendation: {
      kind: "progress",
      tone: "strong",
      action: "Try 190 lb next time (+5 lb)",
      evidence: "Top of 6–8 two sessions running.",
    } as never,
    insufficientNote: null,
  },
  nextByWorkout: [],
  records: {
    kind: "loaded",
    bestSet: {
      weightLbs: 185,
      reps: 8,
      dateIso: "2026-11-18",
      dateLabel: "Nov 18",
    },
    bestE1rm: 234,
    heaviest: {
      weightLbs: 195,
      reps: 3,
      dateIso: "2026-10-30",
      dateLabel: "Oct 30",
    },
    repRecords: [
      { weightLbs: 195, reps: 3, dateIso: "2026-10-30", dateLabel: "Oct 30" },
    ],
  },
  trend: {
    e1rm: { points: [point("Nov 11", 228), point("Nov 18", 234)], latest: 234 },
    weight: {
      points: [point("Nov 11", 180), point("Nov 18", 185)],
      latest: 185,
    },
    reps: { points: [point("Nov 11", 8), point("Nov 18", 8)], latest: 8 },
  },
  sessions: {
    rows: [
      {
        loggedExerciseId: "le-1",
        loggedSessionId: "ls-1",
        dateIso: "2026-11-18",
        dateLabel: "Nov 18",
        gymName: "Downtown Gym",
        gymArchived: false,
        workingSets: [
          { weightLbs: 185, reps: 8, rir: 2 },
          { weightLbs: 185, reps: 8, rir: 1 },
          { weightLbs: 185, reps: 7, rir: null },
        ],
        extraSets: [],
        plannedSets: 3,
        swappedFromName: null,
        sessionName: "Push",
        call: "progress",
      },
    ],
    total: 1,
    showingAll: false,
  },
  locked: null,
};
const FREE_HISTORY: ExerciseHistoryDto = {
  ...PRO_HISTORY,
  next: {
    kind: "call",
    tag: null,
    recommendation: null,
    insufficientNote: null,
  },
  records: {
    ...(PRO_HISTORY.records as Extract<
      ExerciseHistoryDto["records"],
      { kind: "loaded" }
    >),
    bestE1rm: null,
    repRecords: null,
  },
  trend: { e1rm: null, weight: null, reps: PRO_HISTORY.trend.reps },
  sessions: {
    ...PRO_HISTORY.sessions,
    rows: PRO_HISTORY.sessions.rows.map((r) => ({
      ...r,
      call: "none" as const,
    })),
  },
  locked: "progression_insights",
};
const historyView = (h: ExerciseHistoryDto): ExerciseHistoryViewDto => ({
  history: h,
  goals: { active: null, past: [], newGoalEligible: true, bodyweight: false },
});
const HISTORY_KEY = [
  ...GOAL_KEYS.exerciseHistoryAll,
  "ex-bench",
  "default",
  "recent",
];

/** Every Pro value and lock the exercise page could show from the fixtures. */
function expectNoProOnExercisePage() {
  expect(screen.queryByText("Next time")).toBeNull();
  expect(screen.queryByText("Try 190 lb next time (+5 lb)")).toBeNull();
  expect(screen.queryByText(/234/)).toBeNull();
  expect(screen.queryByLabelText(/^Best estimated 1RM/)).toBeNull();
  expect(screen.queryByLabelText(/^Rep records/)).toBeNull();
  expect(screen.queryByTestId("record-tile-locked")).toBeNull();
  expect(screen.queryByText("Part of Pro")).toBeNull();
  expect(screen.queryByRole("button", { name: /^e1RM/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Weight/ })).toBeNull();
  expect(
    screen.queryByText("The e1RM and weight trends are part of Pro."),
  ).toBeNull();
  expect(screen.queryByText("Progress")).toBeNull();
  expect(screen.queryByTestId("pro-note")).toBeNull();
  expect(screen.queryByText(PRO_NOTE.exerciseHistory.message)).toBeNull();
}

const plan = (over: Partial<MePlanDto> = {}): MePlanDto => ({
  displayState: "grace",
  label: "Payment problem",
  shortLabel: "Payment problem",
  explanation:
    "We couldn't take your last payment. Update it to keep Pro — nothing is lost either way.",
  trialDaysLeft: null,
  problem: true,
  cancelAtPeriodEnd: false,
  endsOn: null,
  proIncludes: ["e1RM trend and stall detection"],
  ...over,
});

// ------------------------------------------------------------------ models

describe("the fail-closed models", () => {
  const ok = {
    isFetching: false,
    isError: false,
    isPaused: false,
    hasData: true,
    isInvalidated: false,
  };

  it("todayCallsState: an error or a paused read is failed", () => {
    expect(todayCallsState(ok)).toBe("ok");
    expect(todayCallsState({ ...ok, isError: true })).toBe("failed");
    expect(todayCallsState({ ...ok, isPaused: true })).toBe("failed");
    // A Retry with nothing cached reads as a first load; the line stays.
    expect(todayCallsState({ ...ok, retryingAfterFailure: true })).toBe(
      "failed",
    );
    expect(todayCallsState({ ...ok, retryingAfterFailure: false })).toBe("ok");
    // A Retry keeps the line (it reads "Retrying…") until an answer lands.
    expect(todayCallsState({ ...ok, isError: true })).toBe("failed");
  });

  it("spotlightView: a failed or paused read never returns the cached card (RD-A6-41)", () => {
    const pro = PRO_TODAY;
    expect(spotlightView(ok, pro)).toEqual({
      kind: "card",
      spotlight: pro.spotlight,
    });
    // Paused, with and without a cached answer.
    expect(spotlightView({ ...ok, isPaused: true }, pro).kind).toBe("failed");
    expect(
      spotlightView({ ...ok, isPaused: true, hasData: false }, undefined).kind,
    ).toBe("failed");
    // Failed with a cached answer.
    expect(
      spotlightView({ ...ok, isError: true, isInvalidated: true }, pro).kind,
    ).toBe("failed");
    // During a Retry (TanStack marks a failed read invalidated): loading.
    expect(
      spotlightView(
        { ...ok, isError: true, isFetching: true, isInvalidated: true },
        pro,
      ).kind,
    ).toBe("loading");
    // Paused with data while fetching is still failed (paused comes first).
    expect(
      spotlightView({ ...ok, isPaused: true, isFetching: true }, pro).kind,
    ).toBe("failed");
    // A cached "nothing to feature" never hides a failure.
    const nothing = todayDto([], null);
    expect(spotlightView(ok, nothing).kind).toBe("none");
    expect(spotlightView({ ...ok, isError: true }, nothing).kind).toBe(
      "failed",
    );
    // A Free card is never shown from a failed read either (no lock line).
    expect(spotlightView({ ...ok, isError: true }, FREE_TODAY).kind).toBe(
      "failed",
    );
    // No answer yet, or an answer known to be old: loading.
    expect(
      spotlightView({ ...ok, isFetching: true, hasData: false }, undefined)
        .kind,
    ).toBe("loading");
    expect(spotlightView({ ...ok, isInvalidated: true }, pro).kind).toBe(
      "loading",
    );
    // An ordinary re-check keeps the card until the answer lands.
    expect(spotlightView({ ...ok, isFetching: true }, pro).kind).toBe("card");
    // An older server's answer without the field: the shipped failed line.
    expect(spotlightView(ok, todayDto([], undefined)).kind).toBe("failed");
  });

  it("withoutCalls removes the tags and the note and keeps every row (RD-A6-42)", () => {
    expect(withoutCalls(PRO_LIST)).toEqual({ exercises: LIFTS, locked: null });
    expect(withoutCalls(FREE_LIST)).toEqual({
      exercises: LIFTS,
      locked: null,
    });
    expect(withoutCalls(PRO_LIST).calls).toBeUndefined();
    expect(listReadUnconfirmed({ isError: false, isPaused: false })).toBe(
      false,
    );
    expect(listReadUnconfirmed({ isError: true, isPaused: false })).toBe(true);
    expect(listReadUnconfirmed({ isError: false, isPaused: true })).toBe(true);
  });

  it("withoutProParts removes every Pro field and keeps every Free one", () => {
    const v = withoutProParts(historyView(PRO_HISTORY));
    const h = v.history;
    // The call goes; the shape the web's gate leaves for Free stays
    // (RD-A6-78), and with no Free line in it nothing is drawn.
    expect(h.next).toEqual({
      kind: "call",
      tag: null,
      recommendation: null,
      insufficientNote: null,
    });
    expect(nextLines(h)).toEqual([]);
    expect(h.nextByWorkout).toEqual([]);
    expect(h.locked).toBeNull();
    expect(h.trend.e1rm).toBeNull();
    expect(h.trend.weight).toBeNull();
    expect(h.trend.reps).toEqual(PRO_HISTORY.trend.reps);
    expect(h.sessions.rows.map((r) => r.call)).toEqual(["none"]);
    expect(h.sessions.rows[0].workingSets).toEqual(
      PRO_HISTORY.sessions.rows[0].workingSets,
    );
    const records = h.records as Extract<
      ExerciseHistoryDto["records"],
      { kind: "loaded" }
    >;
    expect(records.bestE1rm).toBeNull();
    expect(records.repRecords).toBeNull();
    expect(records.bestSet).toEqual(
      (PRO_HISTORY.records as typeof records).bestSet,
    );
    expect(records.heaviest).toEqual(
      (PRO_HISTORY.records as typeof records).heaviest,
    );
    expect(v.goals).toEqual(historyView(PRO_HISTORY).goals);
    // The original answer is untouched (the cache is never rewritten).
    expect(PRO_HISTORY.trend.e1rm).not.toBeNull();
    // A bodyweight lift's most reps is Free and kept.
    const bw = withoutProParts(
      historyView({
        ...PRO_HISTORY,
        externalLoad: false,
        records: {
          kind: "bodyweight",
          mostReps: { reps: 12, dateIso: "2026-11-18", dateLabel: "Nov 18" },
        },
      }),
    );
    expect(bw.history.records).toEqual({
      kind: "bodyweight",
      mostReps: { reps: 12, dateIso: "2026-11-18", dateLabel: "Nov 18" },
    });
  });

  it("withoutProParts keeps the Free not-enough-history line, as the web's gate does (RD-A6-78)", () => {
    const NOTE = "Log it in one more session for a call.";
    const one = withoutProParts(
      historyView({
        ...PRO_HISTORY,
        next: {
          kind: "call",
          tag: null,
          recommendation: null,
          insufficientNote: NOTE,
        },
      }),
    ).history;
    expect(one.next).toEqual({
      kind: "call",
      tag: null,
      recommendation: null,
      insufficientNote: NOTE,
    });
    expect(nextLines(one).map((l) => l.kind === "call" && l.next)).toEqual([
      { kind: "call", tag: null, recommendation: null, insufficientNote: NOTE },
    ]);
    // Several workouts: each call goes, each Free line stays, and the per-gym
    // line (about calls Free never gets) is dropped, as in `gateHistory`.
    const call = PRO_HISTORY.next!;
    const several = withoutProParts(
      historyView({
        ...PRO_HISTORY,
        next: null,
        nextByWorkout: [
          { sessionName: "Push", repRange: { min: 6, max: 8 }, next: call },
          {
            sessionName: "Pull",
            repRange: { min: 8, max: 10 },
            next: {
              kind: "call",
              tag: null,
              recommendation: null,
              insufficientNote: NOTE,
            },
          },
          {
            sessionName: "Legs",
            repRange: { min: 5, max: 5 },
            next: { kind: "no_gym" },
          },
        ],
      }),
    ).history;
    expect(several.next).toBeNull();
    expect(several.nextByWorkout).toEqual([
      {
        sessionName: "Push",
        repRange: { min: 6, max: 8 },
        next: {
          kind: "call",
          tag: null,
          recommendation: null,
          insufficientNote: null,
        },
      },
      {
        sessionName: "Pull",
        repRange: { min: 8, max: 10 },
        next: {
          kind: "call",
          tag: null,
          recommendation: null,
          insufficientNote: NOTE,
        },
      },
    ]);
    expect(
      several.nextByWorkout.some((w) => w.next.kind === "call" && w.next.tag),
    ).toBe(false);
  });

  it("with the plan unknown, the Pro tiles and segments are not drawn: no value and no lock", () => {
    const h = withoutProParts(historyView(PRO_HISTORY)).history;
    const keys = (r: ReturnType<typeof recordTiles>) => r.map((t) => t.key);
    expect(keys(recordTiles(h.records!, { planUnknown: true }))).toEqual([
      "best-set",
      "heaviest",
    ]);
    expect(
      recordTiles(h.records!, { planUnknown: true }).some((t) => t.locked),
    ).toBe(false);
    // Without the flag the same nulls are a Free account's locked tiles.
    expect(
      recordTiles(h.records!)
        .filter((t) => t.locked)
        .map((t) => t.key),
    ).toEqual(["best-e1rm", "rep-records"]);
    const seg = trendSegments(h, { planUnknown: true })!;
    expect(seg.segments.map((s) => [s.key, s.locked])).toEqual([
      ["reps", false],
    ]);
    // Even a full cached Pro answer draws no e1RM or Weight segment.
    expect(
      trendSegments(PRO_HISTORY, { planUnknown: true })!.segments.map(
        (s) => s.key,
      ),
    ).toEqual(["reps"]);
  });

  it("planSections while unknown: 'Pro includes' and no problem banner", () => {
    const unknown = planSections(plan(), { unknown: true });
    expect(unknown).toEqual({
      proHeading: PLAN_LIST_HEADINGS.proIncludes,
      proLines: ["e1RM trend and stall detection"],
      problemBanner: null,
    });
    expect(
      planSections(plan({ displayState: "free", problem: false })),
    ).toMatchObject({ proHeading: "Pro adds" });
    expect(readUnconfirmed({ isError: true, isPaused: false })).toBe(true);
    expect(readUnconfirmed({ isError: false, isPaused: true })).toBe(true);
    expect(readUnconfirmed({ isError: false, isPaused: false })).toBe(false);
  });

  it("planRowValue: no value with no data, an error or a paused read (RD-A6-43)", () => {
    const me = meDto();
    const read = { data: me, isError: false, isPaused: false };
    expect(planRowValue(read)).toBe("Pro — trial · 9d");
    expect(planRowValue({ ...read, data: undefined })).toBeUndefined();
    expect(planRowValue({ ...read, isError: true })).toBeUndefined();
    expect(planRowValue({ ...read, isPaused: true })).toBeUndefined();
    expect(
      planRowValue({
        ...read,
        data: meDto({
          entitlement: {
            plan: "free",
            capabilities: [],
            sources: [],
            displayState: "free",
            trialDaysLeft: null,
          } as never,
        }),
      }),
    ).toBe("Free");
  });
});

// ------------------------------------------------------------------- Today

describe("Today: the calls line and the Spotlight (RD-A6-13, RD-A6-41)", () => {
  async function showToday(seed?: (client: QueryClient) => void) {
    await render(
      <Providers seed={seed}>
        <TodayView />
      </Providers>,
    );
    await screen.findByText("3 × 6–8");
  }

  it("Pro, refresh failed with a cached answer: no call, no card; the line and the failed Spotlight; Retry recovers", async () => {
    serve({ "/today?fields=core": CORE, "/today": OFFLINE });
    await showToday(cached(TRAINING_KEYS.todayInsights, PRO_TODAY));
    expect(await screen.findByText(PLAN_CHECK_COPY.todayCalls)).toBeTruthy();
    expect(screen.getByText(SPOTLIGHT_COPY.failed)).toBeTruthy();
    expectNoProOnToday();
    // Free parts stay.
    expect(screen.getByText("3 × 6–8")).toBeTruthy();
    guard();

    serve({ "/today?fields=core": CORE, "/today": PRO_TODAY });
    const line = screen.getByTestId("today-calls-failed");
    await fireEvent.press(within(line).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Try 185 lb today (+5 lb)")).toBeTruthy();
    expect(await screen.findByTestId("spotlight-card")).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.todayCalls)).toBeNull();
    expect(screen.queryByText(SPOTLIGHT_COPY.failed)).toBeNull();
  });

  it("Pro, refresh paused with a cached answer: the same, never the cached card", async () => {
    onlineManager.setOnline(false);
    serve({ "/today?fields=core": CORE, "/today": PRO_TODAY });
    await showToday(
      seedAll(
        (c) => c.setQueryData(TRAINING_KEYS.today, CORE),
        cached(TRAINING_KEYS.todayInsights, PRO_TODAY),
      ),
    );
    expect(await screen.findByText(PLAN_CHECK_COPY.todayCalls)).toBeTruthy();
    expect(screen.getByText(SPOTLIGHT_COPY.failed)).toBeTruthy();
    expectNoProOnToday();
    guard();
  });

  it("failed with no cached answer: the line and the failed Spotlight", async () => {
    serve({ "/today?fields=core": CORE, "/today": OFFLINE });
    await showToday();
    expect(await screen.findByText(PLAN_CHECK_COPY.todayCalls)).toBeTruthy();
    expect(screen.getByText(SPOTLIGHT_COPY.failed)).toBeTruthy();
    expectNoProOnToday();
    guard();
  });

  it("paused with no cached answer: the line and the failed Spotlight", async () => {
    onlineManager.setOnline(false);
    serve({ "/today?fields=core": CORE, "/today": PRO_TODAY });
    await showToday((c) => c.setQueryData(TRAINING_KEYS.today, CORE));
    expect(await screen.findByText(PLAN_CHECK_COPY.todayCalls)).toBeTruthy();
    expect(screen.getByText(SPOTLIGHT_COPY.failed)).toBeTruthy();
    expectNoProOnToday();
    guard();
  });

  it("each Retry names what it loads, for VoiceOver (RD-A6-79)", async () => {
    serve({ "/today?fields=core": CORE, "/today": OFFLINE });
    await showToday();
    await screen.findByText(PLAN_CHECK_COPY.todayCalls);
    const calls = within(screen.getByTestId("today-calls-failed")).getByRole(
      "button",
      { name: "Retry" },
    );
    const spot = within(screen.getByTestId("spotlight-failed")).getByRole(
      "button",
      { name: "Retry" },
    );
    expect(calls.props.accessibilityHint).toBe(
      PLAN_CHECK_COPY.todayCallsRetryHint,
    );
    expect(spot.props.accessibilityHint).toBe(SPOTLIGHT_COPY.retryHint);
    expect(calls.props.accessibilityHint).not.toBe(
      spot.props.accessibilityHint,
    );
    // The hints are in the rendered text the guard scans.
    guard();
  });

  it("Retry held open: the calls line reads Retrying… and is disabled, the Spotlight waits on its skeleton; then both recover", async () => {
    serve({ "/today?fields=core": CORE, "/today": OFFLINE });
    await showToday(cached(TRAINING_KEYS.todayInsights, PRO_TODAY));
    await screen.findByText(PLAN_CHECK_COPY.todayCalls);
    const open = held<TodayDto>();
    serve({ "/today?fields=core": CORE, "/today": open.route });
    await fireEvent.press(
      within(screen.getByTestId("today-calls-failed")).getByRole("button", {
        name: "Retry",
      }),
    );
    const busy = await within(
      screen.getByTestId("today-calls-failed"),
    ).findByRole("button", { name: PLAN_CHECK_COPY.retrying });
    const line = screen.getByTestId("today-calls-failed");
    expect(busy.props.accessibilityState).toMatchObject({ disabled: true });
    expect(within(line).queryByRole("button", { name: "Retry" })).toBeNull();
    // The Spotlight's pending state is its skeleton (spotlightView: a fetch
    // after a failure is invalidated), never the cached card (RD-A6-82).
    expect(screen.getByTestId("spotlight-skeleton")).toBeTruthy();
    expect(screen.queryByTestId("spotlight-card")).toBeNull();
    expect(screen.queryByTestId("spotlight-failed")).toBeNull();
    expectNoProOnToday();
    guard();

    await act(async () => open.answer(PRO_TODAY));
    expect(await screen.findByText("Try 185 lb today (+5 lb)")).toBeTruthy();
    expect(screen.getByTestId("spotlight-card")).toBeTruthy();
    expect(screen.queryByTestId("today-calls-failed")).toBeNull();
  });

  it("the Spotlight's Retry held open: its skeleton, and the calls line reads Retrying…; then the card", async () => {
    serve({ "/today?fields=core": CORE, "/today": OFFLINE });
    await showToday();
    await screen.findByText(SPOTLIGHT_COPY.failed);
    const open = held<TodayDto>();
    serve({ "/today?fields=core": CORE, "/today": open.route });
    await fireEvent.press(
      within(screen.getByTestId("spotlight-failed")).getByRole("button", {
        name: "Retry",
      }),
    );
    expect(await screen.findByTestId("spotlight-skeleton")).toBeTruthy();
    expect(screen.queryByTestId("spotlight-failed")).toBeNull();
    expect(
      within(screen.getByTestId("today-calls-failed")).getByRole("button", {
        name: PLAN_CHECK_COPY.retrying,
      }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    guard();

    await act(async () => open.answer(PRO_TODAY));
    expect(await screen.findByTestId("spotlight-card")).toBeTruthy();
    expect(screen.queryByTestId("spotlight-skeleton")).toBeNull();
  });

  it("Free, answered: unchanged (the note and the boxed lock line, no line)", async () => {
    serve({ "/today?fields=core": CORE, "/today": FREE_TODAY });
    await showToday();
    expect(await screen.findByText(PRO_NOTE.todayPlan.message)).toBeTruthy();
    expect(await screen.findByTestId("spotlight-locked")).toBeTruthy();
    expect(screen.getByText(SPOTLIGHT_COPY.locked)).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.todayCalls)).toBeNull();
    guard();
  });

  it("Free, refresh failed with a cached answer: no note and no lock line (unknown is not Free)", async () => {
    serve({ "/today?fields=core": CORE, "/today": OFFLINE });
    await showToday(cached(TRAINING_KEYS.todayInsights, FREE_TODAY));
    expect(await screen.findByText(PLAN_CHECK_COPY.todayCalls)).toBeTruthy();
    expectNoProOnToday();
    expect(screen.queryByText(PRO_NOTE.todayPlan.message)).toBeNull();
    guard();
  });

  it("Pro, answered: the calls and the card, no line", async () => {
    serve({ "/today?fields=core": CORE, "/today": PRO_TODAY });
    await showToday();
    expect(await screen.findByText("Try 185 lb today (+5 lb)")).toBeTruthy();
    expect(screen.getByTestId("spotlight-card")).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.todayCalls)).toBeNull();
  });
});

// ------------------------------------------ Today: re-read on a write there

describe("Today re-reads its calls after a write made on Today (RD-A6-76, RD-A6-77)", () => {
  /** The Spotlight after the write: another lift, so the re-read shows. */
  const AFTER = todayDto(
    [PRO_CALL],
    spotlight({ exerciseName: "Incline Dumbbell Press" }),
  );
  /** The full read answers PRO_TODAY first, then AFTER. */
  const insights = () => (reads("/today") <= 1 ? PRO_TODAY : AFTER);
  let client: QueryClient | null = null;
  const keep = (c: QueryClient) => {
    client = c;
  };
  async function showToday(seed?: (c: QueryClient) => void) {
    await render(
      <Providers seed={seedAll(keep, ...(seed ? [seed] : []))}>
        <TodayView />
      </Providers>,
    );
    expect(await screen.findByTestId("spotlight-card")).toBeTruthy();
    expect(screen.getByText("Barbell Bench Press")).toBeTruthy();
    expect(reads("/today")).toBe(1);
  }
  /** The re-read landed: the new card, no skeleton left behind. */
  async function expectReRead() {
    expect(await screen.findByText("Incline Dumbbell Press")).toBeTruthy();
    expect(screen.getByTestId("spotlight-card")).toBeTruthy();
    expect(screen.queryByTestId("spotlight-skeleton")).toBeNull();
    expect(reads("/today")).toBe(2);
    guard();
  }

  it("a missed day shifted on Today: the Spotlight is re-read and shown, not left on a skeleton", async () => {
    mockFocus.on = true;
    const MISSED = {
      ...CORE,
      dashboard: {
        kind: "missed_day" as const,
        today: "2026-12-09",
        missed: {
          mesocycleId: "m-1",
          sessionId: "s-legs",
          sessionName: "Legs",
          missedOn: "2026-12-07",
          daysAgo: 2,
        },
        below: day(),
        cardio: [],
      },
    };
    let resolved = false;
    serve({
      "/today?fields=core": () => (resolved ? CORE : MISSED),
      "/today": insights,
      "PUT /mesocycles/m-1/missed-days/2026-12-07": () => {
        resolved = true;
        return { id: "r1", missedOn: "2026-12-07", outcome: "shifted" };
      },
    });
    jest
      .spyOn(Alert, "alert")
      .mockImplementation((_t, _m, buttons) =>
        buttons?.find((b) => b.text === "Shift the week")?.onPress?.(),
      );
    await showToday();
    await fireEvent.press(
      screen.getByRole("button", { name: "Shift the week" }),
    );
    expect(
      await screen.findByText("This week shifted forward a day."),
    ).toBeTruthy();
    await expectReRead();
  });

  it("a workout moved in the week strip's sheet: the Spotlight is re-read and shown", async () => {
    mockFocus.on = true;
    const LABELS: [string, string, string][] = [
      ["2026-12-07", "Mon", "7"],
      ["2026-12-08", "Tue", "8"],
      ["2026-12-09", "Wed", "9"],
      ["2026-12-10", "Thu", "10"],
      ["2026-12-11", "Fri", "11"],
      ["2026-12-12", "Sat", "12"],
      ["2026-12-13", "Sun", "13"],
    ];
    const workout = (sessionId: string, name: string, on: string) => ({
      sessionId,
      scheduledFor: on,
      sessionName: name,
      state: "upcoming" as const,
      loggedSessionId: null,
      movedFrom: null,
      adjustable: true,
      exercises: [{ name: "Bench", scheme: "3 × 6–8" }],
    });
    const holds: Record<string, ReturnType<typeof workout>> = {
      "2026-12-09": workout("s-upper", "Upper A", "2026-12-09"),
      "2026-12-11": workout("s-lower", "Lower A", "2026-12-11"),
    };
    const days: ThisWeekDay[] = LABELS.map(([iso, wd, n]) => ({
      dateIso: iso,
      weekday: wd,
      dayOfMonth: n,
      dayLabel: `${wd}, Dec ${n}`,
      isToday: iso === "2026-12-09",
      isPast: iso < "2026-12-09",
      workout: holds[iso] ?? null,
      skipped: [],
    }));
    const week: ThisWeekDto = {
      mesocycleId: "m-1",
      weekNumber: 2,
      lengthWeeks: 5,
      rangeLabel: "Dec 7 – 13",
      scheduledDeloadWeek: false,
      today: "2026-12-09",
      days,
      blockedReason: null,
    };
    serve({
      "/today?fields=core": CORE,
      "/today": insights,
      "/this-week": { week },
      "POST /mesocycles/m-1/schedule/move": { status: "moved" },
    });
    await showToday();
    await fireEvent.press(
      await screen.findByRole("button", { name: "Swap day" }),
    );
    await fireEvent.press(
      await screen.findByRole("radio", { name: "Fri, Dec 11, Lower A" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Swap days" }));
    expect(
      await screen.findByText("Week updated. Next week is unchanged."),
    ).toBeTruthy();
    await expectReRead();
  });

  it("pull to refresh re-reads the calls and the Spotlight too", async () => {
    serve({ "/today?fields=core": CORE, "/today": insights });
    await showToday();
    await userEvent.pullToRefresh(scrollView());
    await expectReRead();
  });

  it("out of view, a write only marks the read stale (no background re-read); in view it re-reads", async () => {
    serve({ "/today?fields=core": CORE, "/today": insights });
    // Out of view: Today mounted behind another tab, as after every write
    // made on the workout screen.
    await showToday();
    await act(() => invalidateInsights(client!));
    await act(async () => {});
    expect(reads("/today")).toBe(1);
    expect(client!.getQueryState(TRAINING_KEYS.todayInsights)).toMatchObject({
      isInvalidated: true,
      fetchStatus: "idle",
    });
  });

  it("in view, logging a set re-reads nothing (it marks no insight read stale)", async () => {
    mockFocus.on = true;
    serve({ "/today?fields=core": CORE, "/today": insights });
    await showToday();
    await act(() => markTrainingStale(client!, "ls-1"));
    await act(async () => {});
    expect(reads("/today")).toBe(1);
    expect(screen.getByTestId("spotlight-card")).toBeTruthy();

    // A write that can change a call does re-read, at once.
    await act(() => invalidateInsights(client!));
    await expectReRead();
  });
});

// ----------------------------------------------------- History → Exercises

describe("History → Exercises (RD-A6-42)", () => {
  const seedToday = (c: QueryClient) =>
    c.setQueryData(TRAINING_KEYS.today, { today: "2026-12-09" });
  async function showList(seed?: (client: QueryClient) => void) {
    await render(
      <Providers seed={seedAll(seedToday, ...(seed ? [seed] : []))}>
        <HistoryScreen />
      </Providers>,
    );
  }
  const expectNoCalls = () => {
    expect(screen.queryByText("Progress")).toBeNull();
    expect(screen.queryByText("Hold — trend flat")).toBeNull();
    expect(screen.queryByTestId("pro-note")).toBeNull();
    expect(screen.queryByText(PRO_NOTE.historyExercises.message)).toBeNull();
  };

  it("Pro, refresh failed with a cached list: the rows stay, no tag, no note; the line; Retry recovers", async () => {
    serve({ "/history/exercises": OFFLINE });
    await showList(cached(TRAINING_KEYS.loggedExercises, PRO_LIST));
    expect(await screen.findByText(PLAN_CHECK_COPY.listCalls)).toBeTruthy();
    // The Free list: names, last-done facts and New best.
    expect(
      screen.getByLabelText(
        "Barbell Bench Press, Best 185 × 8, last Dec 4, new best set",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Barbell Row")).toBeTruthy();
    expectNoCalls();
    guard();

    serve({ "/history/exercises": PRO_LIST });
    await fireEvent.press(
      within(screen.getByTestId("list-calls-failed")).getByRole("button", {
        name: "Retry",
      }),
    );
    expect(await screen.findByText("Progress")).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.listCalls)).toBeNull();
  });

  it("Pro, refresh paused with a cached list: the rows stay, no tag, the line", async () => {
    onlineManager.setOnline(false);
    serve({ "/history/exercises": PRO_LIST });
    await showList(cached(TRAINING_KEYS.loggedExercises, PRO_LIST));
    expect(await screen.findByText(PLAN_CHECK_COPY.listCalls)).toBeTruthy();
    expect(screen.getByText("Barbell Bench Press")).toBeTruthy();
    expectNoCalls();
    guard();
  });

  it("Free, refresh failed with a cached list: no Pro note (unknown is not Free)", async () => {
    serve({ "/history/exercises": OFFLINE });
    await showList(cached(TRAINING_KEYS.loggedExercises, FREE_LIST));
    expect(await screen.findByText(PLAN_CHECK_COPY.listCalls)).toBeTruthy();
    expectNoCalls();
    guard();
  });

  it("Retry held open: the line reads Retrying… and is disabled, with no tag; then the tags", async () => {
    serve({ "/history/exercises": OFFLINE });
    await showList(cached(TRAINING_KEYS.loggedExercises, PRO_LIST));
    await screen.findByText(PLAN_CHECK_COPY.listCalls);
    const open = held<LoggedExerciseListDto>();
    serve({ "/history/exercises": open.route });
    await fireEvent.press(
      within(screen.getByTestId("list-calls-failed")).getByRole("button", {
        name: "Retry",
      }),
    );
    const busy = await within(
      screen.getByTestId("list-calls-failed"),
    ).findByRole("button", { name: PLAN_CHECK_COPY.retrying });
    expect(busy.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText("Barbell Row")).toBeTruthy();
    expectNoCalls();
    guard();

    await act(async () => open.answer(PRO_LIST));
    expect(await screen.findByText("Progress")).toBeTruthy();
    expect(screen.queryByTestId("list-calls-failed")).toBeNull();
  });

  it("failed with no cached list: the shipped load error, no line", async () => {
    serve({ "/history/exercises": OFFLINE });
    await showList();
    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.listCalls)).toBeNull();
    expectNoCalls();
    guard();
  });

  it("paused with no cached list: the skeleton, no tag, no note", async () => {
    onlineManager.setOnline(false);
    serve({ "/history/exercises": PRO_LIST });
    await showList();
    expect(screen.getByLabelText("Loading")).toBeTruthy();
    expectNoCalls();
    guard();
  });

  it("Free, answered: unchanged (one Pro note, no line)", async () => {
    serve({ "/history/exercises": FREE_LIST });
    await showList();
    expect(await screen.findByTestId("pro-note")).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.listCalls)).toBeNull();
    guard();
  });
});

// ----------------------------------------------------------- exercise page

describe("the exercise page (RD-A6-12)", () => {
  async function showPage(seed?: (client: QueryClient) => void) {
    await render(
      <Providers seed={seed}>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="history"
        />
      </Providers>,
    );
  }
  const STALE = "Can't reach Overload. Showing what was last loaded.";

  it("Pro, refresh failed with a cached answer: Free parts and the stale banner, no Pro part; Retry recovers", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": OFFLINE,
    });
    await showPage(cached(HISTORY_KEY, historyView(PRO_HISTORY)));
    expect(await screen.findByText(PLAN_CHECK_COPY.insights)).toBeTruthy();
    expect(screen.getByText(STALE)).toBeTruthy();
    expectNoProOnExercisePage();
    // Free parts stay: best set, heaviest, the reps trend, the session.
    expect(
      screen.getByLabelText("Best set, 185 pounds for 8, Nov 18"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("Heaviest, 195 pounds for 3, Oct 30"),
    ).toBeTruthy();
    expect(screen.getByText("Reps (best set)")).toBeTruthy();
    expect(screen.getByText("185 × 8 · 8 · 7")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Set a goal" })).toBeTruthy();
    guard();

    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": historyView(PRO_HISTORY),
    });
    await fireEvent.press(
      within(screen.getByTestId("insights-failed")).getByRole("button", {
        name: "Retry",
      }),
    );
    expect(
      await screen.findByText("Try 190 lb next time (+5 lb)"),
    ).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.insights)).toBeNull();
    expect(screen.queryByText(STALE)).toBeNull();
  });

  it("Pro, refresh paused with a cached answer: the stale banner and no Pro part", async () => {
    onlineManager.setOnline(false);
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": historyView(PRO_HISTORY),
    });
    await showPage(cached(HISTORY_KEY, historyView(PRO_HISTORY)));
    expect(await screen.findByText(PLAN_CHECK_COPY.insights)).toBeTruthy();
    expect(screen.getByText(STALE)).toBeTruthy();
    expectNoProOnExercisePage();
    guard();
  });

  it("Free, refresh failed with a cached answer: no locked tile, segment or note", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": OFFLINE,
    });
    await showPage(cached(HISTORY_KEY, historyView(FREE_HISTORY)));
    expect(await screen.findByText(PLAN_CHECK_COPY.insights)).toBeTruthy();
    expectNoProOnExercisePage();
    guard();
  });

  it("Retry held open: the line reads Retrying… and is disabled, with no Pro part; then the call", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": OFFLINE,
    });
    await showPage(cached(HISTORY_KEY, historyView(PRO_HISTORY)));
    await screen.findByText(PLAN_CHECK_COPY.insights);
    const open = held<ExerciseHistoryViewDto>();
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": open.route,
    });
    await fireEvent.press(
      within(screen.getByTestId("insights-failed")).getByRole("button", {
        name: "Retry",
      }),
    );
    const busy = await within(screen.getByTestId("insights-failed")).findByRole(
      "button",
      { name: PLAN_CHECK_COPY.retrying },
    );
    expect(busy.props.accessibilityState).toMatchObject({ disabled: true });
    expectNoProOnExercisePage();
    guard();

    await act(async () => open.answer(historyView(PRO_HISTORY)));
    expect(
      await screen.findByText("Try 190 lb next time (+5 lb)"),
    ).toBeTruthy();
    expect(screen.queryByTestId("insights-failed")).toBeNull();
  });

  it("refresh failed with the Free not-enough-history line cached: the line stays (RD-A6-78)", async () => {
    const NOTE = "Log it in one more session for a call.";
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": OFFLINE,
    });
    await showPage(
      cached(
        HISTORY_KEY,
        historyView({
          ...PRO_HISTORY,
          next: {
            kind: "call",
            tag: null,
            recommendation: null,
            insufficientNote: NOTE,
          },
        }),
      ),
    );
    expect(await screen.findByText(PLAN_CHECK_COPY.insights)).toBeTruthy();
    expect(screen.getByText("Next time")).toBeTruthy();
    expect(screen.getByText(NOTE)).toBeTruthy();
    expect(screen.queryByText("Try 190 lb next time (+5 lb)")).toBeNull();
    guard();
  });

  it("failed with no cached answer: the shipped load error and nothing else", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": OFFLINE,
    });
    await showPage();
    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeTruthy();
    expect(screen.queryByText(PLAN_CHECK_COPY.insights)).toBeNull();
    expectNoProOnExercisePage();
    guard();
  });

  it("Free, answered: unchanged (the note, two locked tiles)", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": historyView(FREE_HISTORY),
    });
    await showPage();
    expect(await screen.findByTestId("pro-note")).toBeTruthy();
    expect(screen.getAllByTestId("record-tile-locked")).toHaveLength(2);
    expect(screen.queryByText(PLAN_CHECK_COPY.insights)).toBeNull();
    guard();
  });
});

// ----------------------------------------------------------- Plan & access

describe("Plan & access while the plan is unknown (RD-A6-12)", () => {
  async function showPlan(seed?: (client: QueryClient) => void) {
    await render(
      <Providers seed={seed}>
        <PlanAccessScreen />
      </Providers>,
    );
  }
  const expectUnknown = (served: MePlanDto) => {
    expect(screen.getByText(PLAN_CHECK_COPY.title)).toBeTruthy();
    expect(screen.getByText(PLAN_CHECK_COPY.body)).toBeTruthy();
    expect(screen.queryByText(served.label)).toBeNull();
    expect(screen.queryByText(served.explanation)).toBeNull();
    expect(
      screen.queryByText("We couldn't take your last payment."),
    ).toBeNull();
    expect(screen.getByText(PLAN_LIST_HEADINGS.proIncludes)).toBeTruthy();
    expect(screen.queryByText(PLAN_LIST_HEADINGS.proAdds)).toBeNull();
    expect(screen.queryByText(PLAN_LIST_HEADINGS.included)).toBeNull();
    expect(screen.queryByText("Free")).toBeNull();
    expect(screen.getByText(PLAN_LIST_HEADINGS.freeAlways)).toBeTruthy();
    expect(
      screen.getByText(
        "Plans and billing are managed on the Overload website.",
      ),
    ).toBeTruthy();
    // No plan-state words are on screen, so the whole screen is held to the
    // full purchase set.
    guard();
  };

  it("refresh failed with a cached plan: the plan-check line, no label or banner; Retry recovers", async () => {
    const served = plan();
    serve({ "/me/plan": OFFLINE });
    await showPlan(cached(ACCOUNT_KEYS.plan, served));
    expect(await screen.findByTestId("plan-check-failed")).toBeTruthy();
    expectUnknown(served);

    serve({ "/me/plan": served });
    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(served.label)).toBeTruthy();
    expect(
      screen.getByText("We couldn't take your last payment."),
    ).toBeTruthy();
    expect(screen.queryByTestId("plan-check-failed")).toBeNull();
  });

  it("Retry held open: Retrying… and disabled, still no label; then the plan", async () => {
    const served = plan();
    serve({ "/me/plan": OFFLINE });
    await showPlan(cached(ACCOUNT_KEYS.plan, served));
    await screen.findByTestId("plan-check-failed");
    const open = held<MePlanDto>();
    serve({ "/me/plan": open.route });
    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    const busy = await within(
      screen.getByTestId("plan-check-failed"),
    ).findByRole("button", { name: PLAN_CHECK_COPY.retrying });
    expect(busy.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByText(served.label)).toBeNull();
    guard();

    await act(async () => open.answer(served));
    expect(await screen.findByText(served.label)).toBeTruthy();
    expect(screen.queryByTestId("plan-check-failed")).toBeNull();
  });

  it("refresh paused with a cached plan: the plan-check line", async () => {
    onlineManager.setOnline(false);
    const served = plan();
    serve({ "/me/plan": served });
    await showPlan(cached(ACCOUNT_KEYS.plan, served));
    expect(await screen.findByTestId("plan-check-failed")).toBeTruthy();
    expectUnknown(served);
  });

  it("a cached Free plan whose refresh failed never says Free", async () => {
    const served = plan({
      displayState: "free",
      label: "Free",
      shortLabel: "Free",
      explanation:
        "You have the full training tracker. Pro adds Overload's reading of your training.",
      problem: false,
    });
    serve({ "/me/plan": OFFLINE });
    await showPlan(cached(ACCOUNT_KEYS.plan, served));
    expect(await screen.findByTestId("plan-check-failed")).toBeTruthy();
    expectUnknown(served);
  });

  it("failed with no cached plan: the shipped load error", async () => {
    serve({ "/me/plan": OFFLINE });
    await showPlan();
    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeTruthy();
    expect(screen.queryByTestId("plan-check-failed")).toBeNull();
  });
});

// ---------------------------------------------------------------- Settings

describe("the Settings plan row (RD-A6-43)", () => {
  async function showSettings(seed?: (client: QueryClient) => void) {
    await render(
      <Providers seed={seed}>
        <SettingsScreen />
      </Providers>,
    );
  }
  const planRow = () => screen.getByRole("button", { name: /^Plan & access/ });

  it("a cached me whose refetch failed shows no plan value", async () => {
    serve({ "/me": OFFLINE });
    await showSettings(cached(QUERY_KEYS.me, meDto()));
    await screen.findByText(/Plan & access/);
    // Let the failed refetch land.
    await screen.findByRole("button", { name: "Plan & access" });
    expect(planRow().props.accessibilityLabel).toBe("Plan & access");
    expect(screen.queryByText("Pro — trial · 9d")).toBeNull();
    expect(screen.queryByText("—")).toBeNull();
    guard();
  });

  it("a cached me whose refetch is paused shows no plan value", async () => {
    onlineManager.setOnline(false);
    serve({ "/me": meDto() });
    await showSettings(cached(QUERY_KEYS.me, meDto()));
    expect(
      await screen.findByRole("button", { name: "Plan & access" }),
    ).toBeTruthy();
    expect(screen.queryByText("Pro — trial · 9d")).toBeNull();
    guard();
  });

  it("me not loaded: no value, not a dash", async () => {
    serve({ "/me": OFFLINE });
    await showSettings((c) => c.removeQueries({ queryKey: QUERY_KEYS.me }));
    expect(
      await screen.findByRole("button", { name: "Plan & access" }),
    ).toBeTruthy();
    expect(planRow().props.accessibilityLabel).toBe("Plan & access");
    guard();
  });

  it("an answered me shows its label, as shipped", async () => {
    serve({});
    await showSettings();
    expect(
      await screen.findByRole("button", {
        name: "Plan & access, Pro — trial · 9d",
      }),
    ).toBeTruthy();
    // The row holds a plan-state label: the plan-state set, as §15 says.
    assertIphoneWords(renderedText(), IPHONE_PLAN_STATE_FORBIDDEN);
    guard();
  });
});

// ------------------------------------------------- A6 PR 4: the state matrix

/**
 * Overload 2.0 A6 PR 4 (spec §15 "The iPhone state matrix"; RD-A6-4,
 * RD-A6-47, RD-A6-49, RD-A6-52): every entitlement column on every iPhone
 * surface, from served fixtures. The server's gate reads capabilities only, so
 * every Pro-access column receives the same gated answer; each is still
 * rendered with its own `me`. Every cell runs the screen scan: the purchase
 * set, or the plan-state set over the plan words on Plan & access and the
 * Settings row (with the rest of the screen held to the purchase set).
 */
describe("the iPhone state matrix (A6 PR 4, spec §15)", () => {
  const PRO_ACCESS = [
    "paid_monthly",
    "paid_annual",
    "trial",
    "comp",
    "included",
    "canceling",
    "grace",
  ] as const satisfies readonly DisplayState[];
  const ALL: readonly DisplayState[] = ["free", ...PRO_ACCESS];
  const meIn = (state: DisplayState) =>
    meDto({
      entitlement: {
        plan: state === "free" ? "free" : "pro",
        capabilities: [],
        sources: [],
        displayState: state,
        trialDaysLeft: state === "trial" ? 9 : null,
      } as never,
    });
  /** The symbols the icon map names for a lock and for the Pro note. */
  const SF_LOCK = `sf-${icons.locked.sf}`;
  const SF_SPARKLES = `sf-${icons.proNote.sf}`;
  it("the icon map: a lock is SF lock, the Pro note's mark is SF sparkles", () => {
    expect(icons.locked.sf).toBe("lock");
    expect(icons.proNote.sf).toBe("sparkles");
  });
  /** The plan-state words pass their set; everything else, the purchase set. */
  const guardBeside = (stateWords: string[]) => {
    for (const w of stateWords)
      assertIphoneWords(w, IPHONE_PLAN_STATE_FORBIDDEN);
    assertIphoneWords(
      stateWords.reduce((rest, w) => rest.split(w).join(""), renderedText()),
    );
  };

  describe("Today: calls, note and the Spotlight", () => {
    const showToday = async (me = meDto()) => {
      await render(
        <Providers me={me}>
          <TodayView />
        </Providers>,
      );
      await screen.findByText("3 × 6–8");
    };

    it("Free: the shared note, and the lock (not sparkles) inside the Spotlight's box", async () => {
      serve({ "/today?fields=core": CORE, "/today": FREE_TODAY });
      await showToday(meIn("free"));
      expect(await screen.findByText(PRO_NOTE.todayPlan.message)).toBeTruthy();
      // The note explains, so it carries the sparkles and no lock.
      const note = screen.getByTestId("pro-note");
      expect(within(note).getByTestId(SF_SPARKLES)).toBeTruthy();
      expect(within(note).queryByTestId(SF_LOCK)).toBeNull();
      const box = await screen.findByTestId("spotlight-locked");
      expect(within(box).getByText(LOCK_COPY.spotlight)).toBeTruthy();
      // The box withholds, so it carries the lock where the sparkles were
      // (RD-A6-4, RD-A6-47).
      expect(within(box).getByTestId(SF_LOCK)).toBeTruthy();
      expect(within(box).queryByTestId(SF_SPARKLES)).toBeNull();
      // The box is the shipped raised, ringed one (RD-A6-47).
      const style = Object.assign({}, ...[box.props.style].flat());
      expect(style.borderWidth).toBe(1);
      expect(style.backgroundColor).toBeTruthy();
      expect(screen.queryByText("Try 185 lb today (+5 lb)")).toBeNull();
      expect(screen.queryByText("Add 5 lb next time")).toBeNull();
      guard();
    });

    it.each(PRO_ACCESS)(
      "%s: the calls and the card, no note or lock",
      async (state) => {
        serve({ "/today?fields=core": CORE, "/today": PRO_TODAY });
        await showToday(meIn(state));
        expect(
          await screen.findByText("Try 185 lb today (+5 lb)"),
        ).toBeTruthy();
        expect(screen.getByTestId("spotlight-card")).toBeTruthy();
        expect(screen.queryByTestId("pro-note")).toBeNull();
        expect(screen.queryByTestId("spotlight-locked")).toBeNull();
        guard();
      },
    );

    it("loading: no call, no note, no lock", async () => {
      const open = held<TodayDto>();
      serve({ "/today?fields=core": CORE, "/today": open.route });
      await showToday(meIn("free"));
      expectNoProOnToday();
      guard();
    });
  });

  describe("the workout's exercise card (InsightBlock)", () => {
    const block = (view: InsightView) =>
      render(
        <Providers>
          <InsightBlock
            view={view}
            expanded={false}
            onToggle={() => {}}
            onRetry={() => {}}
          />
        </Providers>,
      );

    it("Free: the shared exerciseCard note", async () => {
      await block({ kind: "locked" });
      expect(screen.getByTestId("pro-note")).toBeTruthy();
      expect(screen.getByText(PRO_NOTE.exerciseCard.message)).toBeTruthy();
      guard();
    });

    it.each(PRO_ACCESS)("%s: the call, no note", async () => {
      await block({
        kind: "call",
        chip: { label: "Progress", tone: "progress" },
        strong: true,
        action: "Try 185 lb today (+5 lb)",
        evidence: "8 reps on every set",
        spokenWord: "Progress",
      });
      expect(screen.getByText("Try 185 lb today (+5 lb)")).toBeTruthy();
      expect(screen.queryByTestId("pro-note")).toBeNull();
      guard();
    });

    it("loading: the skeleton, no note", async () => {
      await block({ kind: "loading" });
      expect(screen.getByTestId("insight-loading")).toBeTruthy();
      expect(screen.queryByTestId("pro-note")).toBeNull();
    });

    it("unknown: the card line, no note", async () => {
      await block({ kind: "error" });
      expect(screen.getByText(PLAN_CHECK_COPY.card)).toBeTruthy();
      expect(screen.queryByTestId("pro-note")).toBeNull();
      guard();
    });
  });

  describe("the summary (day complete)", () => {
    const DETAIL: LoggedWorkoutDetailDto = {
      loggedSessionId: "ls-1",
      sessionName: "Upper A",
      dateIso: "2026-12-09",
      dateLabel: "Wed, Dec 9",
      gymName: null,
      exercises: [
        {
          loggedExerciseId: "le-bench",
          exerciseId: "ex-bench",
          historyHref: "",
          performedName: "Barbell Bench Press",
          plannedName: "Barbell Bench Press",
          swapped: false,
          archived: false,
          skipped: false,
          requiresExternalWeight: true,
          plannedSets: 3,
          sets: [1, 2, 3].map((setNumber) => ({
            loggedSetId: `s-${setNumber}`,
            setNumber,
            weightLbs: 185,
            reps: 8,
            rir: null,
            extra: false,
          })),
        },
      ],
    };
    const NEXT_TIME = "Try 190 lb next time (+5 lb)";
    const PRO_SUMMARY: SessionProgressionSummaryDto = {
      loggedSessionId: "ls-1",
      scheduledDeloadWeek: false,
      locked: null,
      exercises: [
        {
          performedExerciseId: "ex-bench",
          performedExerciseName: "Barbell Bench Press",
          tag: "progress",
          rirEffect: null,
          suggestion: { lbs: 190, kind: "progress_increment" },
          historyHref: null,
          recommendation: {
            kind: "progress",
            tone: "strong",
            action: NEXT_TIME,
            evidence: "8 reps on every set, 2 sessions running",
          },
          plannedSets: 3,
          loggedWorkingSets: 3,
        },
      ],
    };
    const FREE_SUMMARY: SessionProgressionSummaryDto = {
      ...PRO_SUMMARY,
      locked: "progression_insights",
      exercises: PRO_SUMMARY.exercises.map((e) => ({
        ...e,
        tag: null,
        suggestion: null,
        recommendation: null,
      })),
    };
    const view = (
      summary: SessionProgressionSummaryDto | null,
    ): LoggedWorkoutDetailViewDto => ({ detail: DETAIL, summary, goals: [] });
    const CORE_PATH = "/history/ls-1?fields=core";
    const FULL_PATH = "/history/ls-1";
    const showSummary = async (me = meDto()) => {
      await render(
        <Providers me={me}>
          <SummaryScreen loggedSessionId="ls-1" />
        </Providers>,
      );
      await screen.findByText("Upper A complete");
    };

    it("Free: the shared dayComplete note with the sparkles and no call; dismissed under day-complete", async () => {
      serve({ [CORE_PATH]: view(null), [FULL_PATH]: view(FREE_SUMMARY) });
      await showSummary(meIn("free"));
      expect(
        await screen.findByText(PRO_NOTE.dayComplete.message),
      ).toBeTruthy();
      const note = screen.getByTestId("pro-note");
      expect(within(note).getByTestId(SF_SPARKLES)).toBeTruthy();
      expect(within(note).queryByTestId(SF_LOCK)).toBeNull();
      expect(screen.queryByText(NEXT_TIME)).toBeNull();
      expect(screen.queryByText("Progress")).toBeNull();
      // The saved sets stay.
      expect(screen.getByText("1  185 lbs × 8")).toBeTruthy();
      guard();

      // Dismissible, under the shared `day-complete` key (RD-A6-88): the
      // note goes, and stays gone for the surface Today's finished day
      // shares with it.
      expect(PRO_NOTE_DISMISS_KEY.dayComplete).toBe("day-complete");
      await fireEvent.press(
        screen.getByRole("button", {
          name: `Dismiss: ${PRO_NOTE.dayComplete.message}`,
        }),
      );
      expect(screen.queryByTestId("pro-note")).toBeNull();
      expect(screen.queryByText(PRO_NOTE.dayComplete.message)).toBeNull();
      guard();
    });

    it("Free, dismissed earlier in this run: no note", async () => {
      dismissProNote("dayComplete");
      serve({ [CORE_PATH]: view(null), [FULL_PATH]: view(FREE_SUMMARY) });
      await showSummary(meIn("free"));
      // The gated read has landed: the saved sets and no call.
      await act(async () => {});
      expect(screen.queryByTestId("pro-note")).toBeNull();
      expect(screen.queryByText(NEXT_TIME)).toBeNull();
      guard();
    });

    // The server's gate reads capabilities only, so every Pro-access column
    // receives the same gated summary and the screen never reads the
    // display state; each column is still rendered with its own `me`.
    it.each(PRO_ACCESS)("%s: the call, no note", async (state) => {
      serve({ [CORE_PATH]: view(null), [FULL_PATH]: view(PRO_SUMMARY) });
      await showSummary(meIn(state));
      expect(await screen.findByText(NEXT_TIME)).toBeTruthy();
      expect(screen.getByText("Progress")).toBeTruthy();
      expect(screen.queryByTestId("pro-note")).toBeNull();
      expect(screen.queryByText(PRO_NOTE.dayComplete.message)).toBeNull();
      guard();
    });

    it("loading: the saved sets, no call and no note", async () => {
      const open = held<LoggedWorkoutDetailViewDto>();
      serve({ [CORE_PATH]: view(null), [FULL_PATH]: open.route });
      await showSummary(meIn("free"));
      expect(screen.getByText("1  185 lbs × 8")).toBeTruthy();
      expect(screen.queryByText(NEXT_TIME)).toBeNull();
      expect(screen.queryByTestId("pro-note")).toBeNull();
      expect(screen.queryByText(PLAN_CHECK_COPY.summary)).toBeNull();
      guard();
    });

    it("unknown (the calls read failed): the saved sets and the calls line, no call or note", async () => {
      serve({ [CORE_PATH]: view(null), [FULL_PATH]: OFFLINE });
      await showSummary(meIn("free"));
      expect(await screen.findByText(PLAN_CHECK_COPY.summary)).toBeTruthy();
      expect(screen.getByText("1  185 lbs × 8")).toBeTruthy();
      expect(screen.queryByText(NEXT_TIME)).toBeNull();
      expect(screen.queryByTestId("pro-note")).toBeNull();
      expect(screen.queryByText(PRO_NOTE.dayComplete.message)).toBeNull();
      guard();
    });
  });

  describe("History → Exercises", () => {
    const showList = async (me = meDto()) => {
      await render(
        <Providers
          me={me}
          seed={(c) =>
            c.setQueryData(TRAINING_KEYS.today, { today: "2026-12-09" })
          }
        >
          <HistoryScreen />
        </Providers>,
      );
    };

    it("Free: the shared note, with its title, and no tag", async () => {
      serve({ "/history/exercises": FREE_LIST });
      await showList(meIn("free"));
      expect(await screen.findByTestId("pro-note")).toBeTruthy();
      expect(screen.getByText(PRO_NOTE.historyExercises.title!)).toBeTruthy();
      expect(screen.getByText(PRO_NOTE.historyExercises.message)).toBeTruthy();
      expect(screen.queryByText("Progress")).toBeNull();
      guard();
    });

    it.each(PRO_ACCESS)("%s: the tags, no note", async (state) => {
      serve({ "/history/exercises": PRO_LIST });
      await showList(meIn(state));
      expect((await screen.findAllByText("Progress")).length).toBeGreaterThan(
        0,
      );
      expect(screen.queryByTestId("pro-note")).toBeNull();
      guard();
    });
  });

  describe("the exercise page", () => {
    const showPage = async (me = meDto()) => {
      await render(
        <Providers me={me}>
          <ExerciseHistoryScreen
            exerciseId="ex-bench"
            initialScope={null}
            stack="history"
          />
        </Providers>,
      );
    };

    it("Free: the shared note, locked tiles in the shared words, the trend lock line", async () => {
      serve({
        "/exercises/ex-bench": EXERCISE,
        "/exercises/ex-bench/history": historyView(FREE_HISTORY),
      });
      await showPage(meIn("free"));
      expect(
        await screen.findByText(PRO_NOTE.exerciseHistory.message),
      ).toBeTruthy();
      expect(
        within(screen.getByTestId("pro-note")).getByTestId(SF_SPARKLES),
      ).toBeTruthy();
      expect(screen.getAllByText(LOCK_COPY.tile)).toHaveLength(2);
      const e1rm = screen.getByRole("button", {
        name: `e1RM${LOCK_COPY.spokenSuffix}`,
      });
      expect(screen.queryByText(/234/)).toBeNull();
      // Choosing a locked segment shows the plain trend lock line, in the
      // shared words, with the lock and no sparkles (RD-A6-87).
      expect(screen.queryByTestId("lock-line")).toBeNull();
      await fireEvent.press(e1rm);
      const line = await screen.findByTestId("lock-line");
      expect(within(line).getByText(LOCK_COPY.trend)).toBeTruthy();
      expect(within(line).getByTestId(SF_LOCK)).toBeTruthy();
      expect(within(line).queryByTestId(SF_SPARKLES)).toBeNull();
      expect(screen.queryByText(/234/)).toBeNull();
      guard();
    });

    it.each(PRO_ACCESS)("%s: the values, no note or lock", async (state) => {
      serve({
        "/exercises/ex-bench": EXERCISE,
        "/exercises/ex-bench/history": historyView(PRO_HISTORY),
      });
      await showPage(meIn(state));
      expect((await screen.findAllByText(/234/)).length).toBeGreaterThan(0);
      expect(screen.queryByTestId("pro-note")).toBeNull();
      expect(screen.queryByTestId("record-tile-locked")).toBeNull();
      expect(screen.queryByText(LOCK_COPY.trend)).toBeNull();
      guard();
    });

    it("loading: no note, no locked tile", async () => {
      const open = held<ExerciseHistoryViewDto>();
      serve({
        "/exercises/ex-bench": EXERCISE,
        "/exercises/ex-bench/history": open.route,
      });
      await showPage(meIn("free"));
      expect(screen.queryByTestId("pro-note")).toBeNull();
      expect(screen.queryByTestId("record-tile-locked")).toBeNull();
      guard();
    });
  });

  describe("Plan & access", () => {
    const LINES = proFeatures({ client: "app", planImport: false });
    const served = (state: DisplayState, proIncludes = LINES): MePlanDto => {
      const endsOn = state === "canceling" ? "January 7, 2027" : null;
      const copy = billingCopy(state, {
        trialDaysLeft: state === "trial" ? 9 : null,
        endsOn,
      });
      return {
        displayState: state,
        label: copy.label,
        shortLabel: copy.shortLabel,
        explanation: copy.explanation,
        trialDaysLeft: state === "trial" ? 9 : null,
        problem: state === "grace",
        cancelAtPeriodEnd: state === "canceling",
        endsOn,
        proIncludes,
      };
    };
    const showPlan = async () => {
      await render(
        <Providers>
          <PlanAccessScreen />
        </Providers>,
      );
    };

    it.each(ALL)(
      "%s: its label and explanation, the heading, the shared lines and the three Free rows; no button",
      async (state) => {
        const p = served(state);
        serve({ "/me/plan": p });
        await showPlan();
        expect(await screen.findByText(p.explanation)).toBeTruthy();
        expect(screen.getByRole("header", { name: p.label })).toBeTruthy();
        expect(
          screen.getByText(
            state === "free"
              ? PLAN_LIST_HEADINGS.proAdds
              : PLAN_LIST_HEADINGS.included,
          ),
        ).toBeTruthy();
        expect(screen.getByText(PLAN_LIST_HEADINGS.freeAlways)).toBeTruthy();
        expect(
          screen
            .getAllByTestId("list-row-title")
            .map((n) => within(n).getByText(/./).props.children),
        ).toEqual([...LINES, ...FREE_ALWAYS]);
        // "No ads, ever" is the web's alone (design §9).
        expect(screen.queryByText("No ads, ever")).toBeNull();
        // Grace's problem banner, and only grace's.
        expect(
          screen.queryAllByText("We couldn't take your last payment.").length >
            0,
        ).toBe(state === "grace");
        expect(screen.queryAllByRole("button")).toHaveLength(0);
        expect(screen.queryAllByRole("link")).toHaveLength(0);
        guardBeside([p.label, p.explanation]);
      },
    );

    it("included (unavailable): the free-Pro note names paid plans as unavailable, with no way to buy", async () => {
      const p = served("included");
      serve({ "/me/plan": p });
      await showPlan();
      expect(
        await screen.findByText(
          /Paid subscriptions are temporarily unavailable\./,
        ),
      ).toBeTruthy();
      guardBeside([p.label, p.explanation]);
    });

    it("import on: the server's import line shows as a plain string; old builds read the same array", async () => {
      const lines = proFeatures({ client: "app", planImport: true });
      expect(lines).toContain("Import a written plan, on the web");
      serve({ "/me/plan": served("free", lines) });
      await showPlan();
      expect(
        await screen.findByText("Import a written plan, on the web"),
      ).toBeTruthy();
      guardBeside([served("free").label, served("free").explanation]);
    });

    it("a line this build has never seen still renders as served (spec §12)", async () => {
      serve({ "/me/plan": served("trial", ["A line from a later server"]) });
      await showPlan();
      expect(
        await screen.findByText("A line from a later server"),
      ).toBeTruthy();
    });

    it("loading: no label, no heading, no list", async () => {
      const open = held<MePlanDto>();
      serve({ "/me/plan": open.route });
      await showPlan();
      for (const s of ALL) {
        expect(screen.queryByText(served(s).label)).toBeNull();
      }
      expect(screen.queryByText(PLAN_LIST_HEADINGS.proAdds)).toBeNull();
      expect(screen.queryByText(PLAN_LIST_HEADINGS.included)).toBeNull();
      guard();
    });
  });

  describe("the Settings plan row", () => {
    it.each(ALL)("%s: the shipped short label", async (state) => {
      serve({});
      await render(
        <Providers me={meIn(state)}>
          <SettingsScreen />
        </Providers>,
      );
      const short = billingCopy(state, {
        trialDaysLeft: state === "trial" ? 9 : null,
        endsOn: null,
      }).shortLabel;
      expect(
        await screen.findByRole("button", { name: `Plan & access, ${short}` }),
      ).toBeTruthy();
      guardBeside([short]);
    });
  });
});
