/**
 * Overload 2.0 A4 (design.md P1; RD-A4-12, RD-A4-30, RD-A4-31): Plan's
 * Change this week row and sheet over the shipped week controls (the same
 * `GET /this-week` and schedule writes as Today, nothing new), and Open a
 * shared workout under Plan Library.
 */
import { Alert } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type {
  PlanBlockDto,
  PlanOverviewDto,
} from "@overload/shared/contracts/plan";
import type {
  ThisWeekDay,
  ThisWeekDto,
  ThisWeekWorkout,
} from "@overload/shared/contracts/schedule";
import { ApiError } from "../src/api/errors";
import { PlanScreen } from "../src/plan/PlanScreen";
import { ThisWeekSheet } from "../src/plan/ThisWeekSheet";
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
const workout = (
  name: string,
  scheduledFor: string,
  over: Partial<ThisWeekWorkout> = {},
): ThisWeekWorkout => ({
  sessionId: `s-${name.toLowerCase().replace(/\s/g, "-")}`,
  scheduledFor,
  sessionName: name,
  state: "upcoming",
  loggedSessionId: null,
  movedFrom: null,
  adjustable: scheduledFor >= TODAY,
  exercises: [{ name: "Barbell Bench Press", scheme: "3 × 6–8" }],
  ...over,
});
const LABELS: [string, string, string][] = [
  ["2026-11-23", "Mon", "23"],
  ["2026-11-24", "Tue", "24"],
  ["2026-11-25", "Wed", "25"],
  ["2026-11-26", "Thu", "26"],
  ["2026-11-27", "Fri", "27"],
  ["2026-11-28", "Sat", "28"],
  ["2026-11-29", "Sun", "29"],
];
function weekOf(
  workouts: Record<string, ThisWeekWorkout | null>,
  over: Partial<ThisWeekDto> = {},
): ThisWeekDto {
  const days: ThisWeekDay[] = LABELS.map(([iso, wd, n]) => ({
    dateIso: iso,
    weekday: wd,
    dayOfMonth: n,
    dayLabel: `${wd}, Nov ${n}`,
    isToday: iso === TODAY,
    isPast: iso < TODAY,
    workout: workouts[iso] ?? null,
    skipped: [],
  }));
  return {
    mesocycleId: "m1",
    weekNumber: 3,
    lengthWeeks: 5,
    rangeLabel: "Nov 23 – 29",
    scheduledDeloadWeek: false,
    today: TODAY,
    days,
    blockedReason: null,
    ...over,
  };
}
const LOWER_A = workout("Lower A", "2026-11-25");
// Today is a rest day; the first day that can change is Wednesday.
const FREE_TODAY = weekOf({
  "2026-11-23": workout("Upper A", "2026-11-23", {
    state: "complete",
    loggedSessionId: "ls-done",
    adjustable: false,
  }),
  "2026-11-25": LOWER_A,
});
const NOTHING_TO_CHANGE = weekOf({
  "2026-11-23": workout("Upper A", "2026-11-23", {
    state: "complete",
    loggedSessionId: "ls-done",
    adjustable: false,
  }),
});

function block(): PlanBlockDto {
  return {
    summary: {
      id: "m1",
      name: "Spring Strength",
      status: "active",
      splitType: "custom",
      splitLabel: "Custom split",
      startDate: "2026-11-09",
      endDate: "2026-12-13",
      lengthWeeks: 5,
      deloadEveryWeeks: 5,
      sessionCount: 2,
      issueCount: 0,
    },
    position: { kind: "running", week: 3, scheduledDeloadWeek: false },
    deloadWeeks: [5],
    template: [
      {
        id: "s-upper-a",
        name: "Upper A",
        dayOfWeek: 1,
        exerciseCount: 4,
        archivedCount: 0,
        plannedSetCount: 12,
      },
      null,
      {
        id: "s-lower-a",
        name: "Lower A",
        dayOfWeek: 3,
        exerciseCount: 0,
        archivedCount: 0,
        plannedSetCount: 0,
      },
      null,
      null,
      null,
      null,
    ],
    templateCardio: [null, null, null, null, null, null, null],
    unscheduled: [
      {
        id: "s-arms",
        name: "Arms",
        dayOfWeek: null,
        exerciseCount: 2,
        archivedCount: 0,
        plannedSetCount: 6,
      },
    ],
    week: {
      weekNumber: 3,
      lengthWeeks: 5,
      rangeLabel: "Mon, Nov 23 – Sun, Nov 29",
      scheduledDeloadWeek: false,
      isCurrentWeek: true,
      days: LABELS.map(([iso, wd, n]) => ({
        dateIso: iso,
        dayLabel: `${wd}, Nov ${n}`,
        isToday: iso === TODAY,
        sessions: [],
        cardio: [],
      })),
    },
  };
}
const overview = (): PlanOverviewDto => ({
  today: TODAY,
  block: block(),
  otherBlocks: { drafts: 0, previous: 0 },
});

type Opts = { method?: string; body?: unknown };
function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(async (path: string, opts: Opts = {}) => {
    const key = `${opts.method ?? "GET"} ${path}`;
    const r = key in routes ? routes[key] : routes[path];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return r;
  });
}
const writes = () =>
  mockApi.request.mock.calls
    .filter(([, o]) => o?.method && o.method !== "GET")
    .map(([p, o]) => ({ path: p as string, body: (o as Opts).body }));
function pressAlertButton(text: string) {
  const alert = Alert.alert as jest.Mock;
  const buttons = alert.mock.calls[alert.mock.calls.length - 1][2] as {
    text: string;
    onPress?: () => void;
  }[];
  buttons.find((b) => b.text === text)!.onPress!();
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

async function renderPlan(routes: Record<string, unknown>) {
  serve({ "/plan": overview(), ...routes });
  await render(
    <Providers>
      <PlanScreen />
    </Providers>,
  );
  await screen.findByText("Spring Strength");
}

describe("Plan rows (A4)", () => {
  it("session rows carry the day, exercises and planned sets, unscheduled last", async () => {
    await renderPlan({ "/this-week": { week: FREE_TODAY } });
    expect(
      screen.getByRole("button", {
        name: "Upper A, Mon · 4 exercises · 12 sets",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Lower A, Wed · No exercises yet" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Arms, Not on the schedule · 2 exercises · 6 sets",
      }),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Arms, Not on the schedule · 2 exercises · 6 sets",
      }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/plan/session/s-arms?mesocycleId=m1",
    );
  });

  it("Change this week shows while a workout can change and opens the sheet", async () => {
    await renderPlan({ "/this-week": { week: FREE_TODAY } });
    const row = await screen.findByRole("button", {
      name: "Change this week, Swap a day or skip a workout",
    });
    await fireEvent.press(row);
    expect(mockRouter.push).toHaveBeenLastCalledWith("/plan-this-week");
    expect(writes()).toEqual([]);
  });

  it("Change this week is hidden when nothing this week can change, or with no week", async () => {
    await renderPlan({ "/this-week": { week: NOTHING_TO_CHANGE } });
    await waitFor(() =>
      expect(mockApi.request).toHaveBeenCalledWith(
        "/this-week",
        expect.anything(),
      ),
    );
    expect(screen.queryByText("Change this week")).toBeNull();
  });

  it("Open a shared workout sits under Plan Library and opens the code screen", async () => {
    await renderPlan({ "/this-week": { week: null } });
    expect(screen.queryByText("Change this week")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Open a shared workout, Paste a link or code someone sent you",
      }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith("/plan/open-share");
  });
});

async function renderSheet(routes: Record<string, unknown>) {
  serve(routes);
  await render(
    <Providers>
      <ThisWeekSheet />
    </Providers>,
  );
}

describe("Change this week sheet (A4)", () => {
  it("opens on the first day that can change, with the shipped actions and the week-only note", async () => {
    await renderSheet({ "/this-week": { week: FREE_TODAY } });
    expect(
      await screen.findByText("Changes apply to this week only."),
    ).toBeTruthy();
    const wed = screen.getByRole("button", {
      name: "Wed, Nov 25, Lower A, planned",
    });
    expect(wed.props.accessibilityState?.selected).toBe(true);
    expect(screen.getByRole("button", { name: "Swap day" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip workout" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Train today" })).toBeTruthy();
    // No Back to today on the sheet.
    expect(screen.queryByRole("button", { name: "Back to today" })).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("Skip asks first, then sends the shipped skip once", async () => {
    await renderSheet({
      "/this-week": { week: FREE_TODAY },
      "POST /mesocycles/m1/schedule/skip": {
        missedOn: "2026-11-25",
        outcome: "skipped",
      },
    });
    await screen.findByText("Changes apply to this week only.");
    await fireEvent.press(screen.getByRole("button", { name: "Skip workout" }));
    expect(writes()).toEqual([]);
    pressAlertButton("Skip workout");
    expect(await screen.findByText("Lower A skipped this week.")).toBeTruthy();
    expect(writes()).toEqual([
      {
        path: "/mesocycles/m1/schedule/skip",
        body: { sessionId: "s-lower-a", scheduledFor: "2026-11-25" },
      },
    ]);
  });

  it("Train today moves the workout, then closes and opens Today to start it", async () => {
    await renderSheet({
      "/this-week": { week: FREE_TODAY },
      "POST /mesocycles/m1/schedule/move": { status: "moved" },
    });
    await screen.findByText("Changes apply to this week only.");
    await fireEvent.press(screen.getByRole("button", { name: "Train today" }));
    pressAlertButton("Move to today");
    await waitFor(() =>
      expect(mockRouter.navigate).toHaveBeenCalledWith("/today"),
    );
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    // Only the move: the start (gym, unfinished check) happens on Today.
    expect(writes()).toEqual([
      {
        path: "/mesocycles/m1/schedule/move",
        body: {
          sessionId: "s-lower-a",
          scheduledFor: "2026-11-25",
          from: "2026-11-25",
          to: TODAY,
          occupant: null,
        },
      },
    ]);
  });

  it("View workout closes the sheet before opening it, never inside the sheet (review)", async () => {
    await renderSheet({ "/this-week": { week: FREE_TODAY } });
    await screen.findByText("Changes apply to this week only.");
    await fireEvent.press(
      screen.getByRole("button", { name: /^Mon, Nov 23, Upper A/ }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "View workout" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.navigate).toHaveBeenCalledWith("/history/ls-done");
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("Resume workout closes the sheet before opening the workout (review)", async () => {
    const week = weekOf({
      [TODAY]: workout("Upper B", TODAY, {
        state: "in_progress",
        loggedSessionId: "ls-live",
      }),
      "2026-11-25": LOWER_A,
    });
    await renderSheet({ "/this-week": { week } });
    await screen.findByText("Changes apply to this week only.");
    await fireEvent.press(
      screen.getByRole("button", { name: /^Tue, Nov 24, today, Upper B/ }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Resume workout" }),
    );
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.navigate).toHaveBeenCalledWith("/workout/ls-live");
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("a week waiting on a missed day says why nothing can move", async () => {
    await renderSheet({
      "/this-week": {
        week: { ...FREE_TODAY, blockedReason: "Answer the missed day first." },
      },
    });
    // The shipped words, as on Today (under the strip and in the preview).
    expect(
      (await screen.findAllByText("Answer the missed day first.")).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Skip workout" })).toBeNull();
  });

  it("with no block week, says so and offers Done", async () => {
    await renderSheet({ "/this-week": { week: null } });
    expect(
      await screen.findByText("There's no block week to change right now."),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});
