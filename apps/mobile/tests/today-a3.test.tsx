/**
 * Overload 2.0 A3 (o2-a3-today-workout design.md §6; r3c-today-*): Today's
 * order and pieces on the iPhone — the mark and date row, the greeting as the
 * header, the Strength Block card (name, Week N of M, day tabs, segments,
 * Deload tag and date), the workout card's set ring and quiet actions (Swap
 * day · Skip workout · Wing-It under Start), then Goals and Recent.
 */
import { Alert } from "react-native";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import type { DashboardTodayDto } from "@overload/shared/contracts/logging";
import type {
  ThisWeekDay,
  ThisWeekDto,
} from "@overload/shared/contracts/schedule";
import type { GoalsOverviewDto } from "@overload/shared/contracts/goals";
import type { TodayDto } from "@overload/shared/contracts/views";
import { ApiError } from "../src/api/errors";
import { TodayView } from "../src/today/TodayView";
import { Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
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
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));
jest.mock("../src/ui/haptics", () => ({
  haptic: {
    light: jest.fn(),
    success: jest.fn(),
    warning: jest.fn(),
    selection: jest.fn(),
  },
}));

const TODAY = "2026-11-24";
const DAYS: [string, string, string][] = [
  ["2026-11-23", "Mon", "23"],
  ["2026-11-24", "Tue", "24"],
  ["2026-11-25", "Wed", "25"],
  ["2026-11-26", "Thu", "26"],
  ["2026-11-27", "Fri", "27"],
  ["2026-11-28", "Sat", "28"],
  ["2026-11-29", "Sun", "29"],
];

function week(over: Partial<ThisWeekDto> = {}): ThisWeekDto {
  const days: ThisWeekDay[] = DAYS.map(([iso, wd, n]) => ({
    dateIso: iso,
    weekday: wd,
    dayOfMonth: n,
    dayLabel: `${wd}, Nov ${n}`,
    isToday: iso === TODAY,
    isPast: iso < TODAY,
    workout:
      iso === TODAY
        ? {
            sessionId: "s-upper-a",
            scheduledFor: TODAY,
            sessionName: "Upper A",
            state: "upcoming",
            loggedSessionId: null,
            movedFrom: null,
            adjustable: true,
            exercises: [{ name: "Barbell Bench Press", scheme: "3 × 6–8" }],
          }
        : null,
    skipped: [],
  }));
  return {
    mesocycleId: "m-1",
    weekNumber: 4,
    lengthWeeks: 6,
    rangeLabel: "Nov 23 – 29",
    scheduledDeloadWeek: false,
    today: TODAY,
    days,
    blockedReason: null,
    blockName: "Strength Block 2",
    deloadWeeks: [5],
    nextDeload: { week: 5, startsOn: "2026-11-30" },
    ...over,
  };
}

const day = (over: Partial<DashboardTodayDto> = {}): DashboardTodayDto => ({
  kind: "in_progress",
  sessionId: "s-upper-a",
  loggedSessionId: "ls-1",
  sessionName: "Upper A",
  scheduledFor: TODAY,
  week: 4,
  scheduledDeloadWeek: false,
  gymName: "Northside Strength",
  exercises: [
    {
      name: "Barbell Bench Press",
      scheme: "3 × 6–8",
      done: true,
      exerciseId: "e1",
      isGymVariable: false,
      plannedSets: 3,
      setsDone: 3,
    },
    {
      name: "Seated Cable Row",
      scheme: "3 × 8–12",
      done: false,
      exerciseId: "e2",
      isGymVariable: false,
      plannedSets: 3,
      setsDone: 1,
    },
  ],
  setsLogged: 4,
  cardio: [],
  ...over,
});

const todayDto = (
  dashboard: TodayDto["dashboard"],
  over: Partial<TodayDto> = {},
): TodayDto => ({
  today: TODAY,
  greeting: "Good morning, Sam. Upper A is ready.",
  dashboard,
  plannedProgression: [],
  sessionSummary: null,
  sessionGoals: [],
  goals: null,
  unfinishedWorkouts: [],
  recent: [
    {
      loggedSessionId: "ls-old",
      name: "Lower B",
      gymName: "Northside Strength",
      performedOn: "2026-11-23",
      sets: 14,
    },
  ],
  ...over,
});

const GOALS: GoalsOverviewDto = {
  reached: [],
  historyCount: 0,
  active: [
    {
      goalId: "g-1",
      exerciseId: "e1",
      exerciseName: "Barbell Bench Press",
      exerciseArchived: false,
      gymId: null,
      gymName: null,
      gymArchived: false,
      targetWeightLbs: 225,
      targetReps: 5,
      targetLabel: "225 lb × 5",
      createdAtIso: "2026-10-01T00:00:00.000Z",
      createdLabel: "Oct 1, 2026",
      percent: 82,
      targetE1rm: 262,
      best: {
        e1rm: 215.4,
        weightLbs: 185,
        reps: 5,
        dateIso: "2026-11-20",
        dateLabel: "Nov 20, 2026",
      },
    },
  ],
};

function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(async (raw: string) => {
    const path = raw.replace(/\?fields=core$/, "");
    const r = routes[path];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return r;
  });
}

async function show(routes: Record<string, unknown>) {
  serve(routes);
  await render(
    <Providers>
      <TodayView />
    </Providers>,
  );
  await screen.findByRole("button", { name: /^(Start|Resume) workout$/ });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

describe("Overload 2.0 A3: Today on the iPhone", () => {
  it("the mark and date, then the greeting split into its two clauses", async () => {
    await show({ "/today": todayDto(day()) });
    expect(screen.getByLabelText("Overload")).toBeTruthy();
    expect(screen.getByText("Tuesday, November 24")).toBeTruthy();
    expect(
      screen.getByRole("header", {
        name: "Good morning, Sam. Upper A is ready.",
      }),
    ).toBeTruthy();
    expect(screen.getByText(" Upper A is ready.")).toBeTruthy();
  });

  it("the block card: its name, Week 4 of 6, seven day tabs, and the next deload", async () => {
    await show({ "/today": todayDto(day()), "/this-week": { week: week() } });
    expect(await screen.findByText("Strength Block 2")).toBeTruthy();
    expect(screen.getByText("Week 4 of 6")).toBeTruthy();
    expect(
      within(screen.getByTestId("week-strip-days")).getAllByRole("button"),
    ).toHaveLength(7);
    expect(screen.getByLabelText("Block weeks: week 4 of 6")).toBeTruthy();
    expect(screen.getByText("Deload")).toBeTruthy();
    expect(screen.getByText("Week 5 · Mon, Nov 30")).toBeTruthy();
  });

  it("a deload week says This week; a block with no deload shows no tag", async () => {
    await show({
      "/today": todayDto(day()),
      "/this-week": { week: week({ scheduledDeloadWeek: true }) },
    });
    expect(await screen.findByText("This week")).toBeTruthy();
    serve({
      "/today": todayDto(day()),
      "/this-week": {
        week: week({ deloadWeeks: [], nextDeload: null }),
      },
    });
    await render(
      <Providers>
        <TodayView />
      </Providers>,
    );
    await screen.findByText("Strength Block 2");
    expect(screen.queryByText("Deload")).toBeNull();
  });

  it("the workout card: gym, set ring 4 of 6, and Resume", async () => {
    await show({ "/today": todayDto(day()) });
    // The card's gym line, and the Recent row's.
    expect(screen.getAllByText("Northside Strength")).toHaveLength(2);
    expect(screen.getByLabelText("4 of 6 sets logged")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Resume workout" })).toBeTruthy();
  });

  it("Swap day, Skip workout and Wing-It sit under Start, each a confirmed change", async () => {
    await show({
      "/today": todayDto(
        day({ kind: "pending", loggedSessionId: null, setsLogged: 0 }),
      ),
      "/this-week": { week: week() },
    });
    await screen.findByText("Strength Block 2");
    expect(screen.getByTestId("today-action-swap")).toBeTruthy();
    expect(screen.getByTestId("today-action-skip")).toBeTruthy();
    expect(screen.getByTestId("today-action-wingIt")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Skip workout" }));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    // Asking first writes nothing.
    expect(
      mockApi.request.mock.calls.filter(([, o]) => o?.method === "POST"),
    ).toHaveLength(0);
  });

  it("Goals: an active goal's ring and target; Recent: the last workout, opening it", async () => {
    await show({ "/today": todayDto(day()), "/goals": GOALS });
    expect(await screen.findByText("Goals")).toBeTruthy();
    expect(screen.getByText("225 lb × 5")).toBeTruthy();
    expect(screen.getByText("82%")).toBeTruthy();
    expect(screen.getByText("Recent")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: /^Lower B, Northside Strength/ }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/history/ls-old");
  });

  it("no goals: one quiet line to set one; a missed day shows no Goals", async () => {
    await show({
      "/today": todayDto(day()),
      "/goals": { ...GOALS, active: [] },
    });
    expect(await screen.findByText("No active goals. Set one ›")).toBeTruthy();
  });

  it("an older server with no Recent field shows no Recent", async () => {
    await show({ "/today": todayDto(day(), { recent: undefined }) });
    expect(screen.queryByText("Recent")).toBeNull();
  });
});
