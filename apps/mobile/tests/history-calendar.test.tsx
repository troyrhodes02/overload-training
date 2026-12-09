/**
 * Pitch 26 (OVE-279) design §15: History's Calendar on the iPhone. The
 * switch (kept while the app runs), the server's month with marks and spoken
 * labels, the whole date cell as the target, today selected, rows that open
 * only logged workouts, the month bounds, the empty, no-history, and error
 * states, and the month marked stale by every training write — never
 * rewritten by the week's shape.
 */
import { Appearance } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient } from "@tanstack/react-query";
import type {
  CalendarEntryDto,
  HistoryMonthDto,
  HistoryWeekDto,
} from "@overload/shared/contracts/history";
import { monthDays } from "@overload/shared/history/month";
import { ApiError } from "../src/api/errors";
import {
  applyConfirmedCompletion,
  invalidateTraining,
  markTrainingStale,
  TRAINING_KEYS,
} from "../src/api/training";
import { Providers } from "./harness";
import { HistoryScreen } from "../src/history/HistoryScreen";
import { resetHistoryViewForTests } from "../src/history/view-store";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));

const workout = (
  over: Partial<Extract<CalendarEntryDto, { type: "workout" }>> = {},
): CalendarEntryDto => ({
  type: "workout",
  loggedSessionId: "ls-up",
  sessionName: "Upper B",
  kind: "planned",
  state: "complete",
  blockName: "Hypertrophy Block 3",
  gymName: "Downtown Gym",
  exerciseCount: 5,
  ...over,
});

function month(
  m: string,
  entries: Record<string, CalendarEntryDto[]>,
  over: Partial<HistoryMonthDto> = {},
): HistoryMonthDto {
  return {
    month: m,
    monthLabel: m === "2026-11" ? "November 2026" : "October 2026",
    todayIso: "2026-11-28",
    thisMonth: "2026-11",
    isThisMonth: m === "2026-11",
    prevMonth: m === "2026-11" ? "2026-10" : null,
    nextMonth: m === "2026-11" ? null : "2026-11",
    days: monthDays(m).map((dateIso) => ({
      dateIso,
      entries: entries[dateIso] ?? [],
    })),
    hasAnyHistory: true,
    ...over,
  };
}

const NOV = month("2026-11", {
  "2026-11-27": [
    workout({
      state: "upcoming",
      loggedSessionId: null,
      gymName: null,
      exerciseCount: null,
    }),
    workout({
      loggedSessionId: "ls-wi",
      kind: "wing_it",
      sessionName: "Wing-It workout",
      blockName: null,
      gymName: "Harbor Barbell",
      exerciseCount: 4,
    }),
  ],
  "2026-11-28": [
    workout({
      loggedSessionId: "ls-today",
      sessionName: "Lower B",
      state: "in_progress",
      exerciseCount: 2,
    }),
  ],
});
const OCT = month("2026-10", {
  "2026-10-14": [
    workout({ loggedSessionId: "ls-oct", sessionName: "Upper A" }),
  ],
});

const WEEK: HistoryWeekDto = {
  weekStart: "2026-11-23",
  weekEnd: "2026-11-29",
  rangeLabel: "Nov 23 – 29",
  thisWeekStart: "2026-11-23",
  isThisWeek: true,
  prevWeekStart: null,
  nextWeekStart: null,
  view: { kind: "logged", blocks: [], days: [] },
  earlierBlocks: [],
  hasAnyHistory: true,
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

async function openCalendar() {
  await render(
    <Providers>
      <HistoryScreen />
    </Providers>,
  );
  await fireEvent.press(await screen.findByLabelText("Calendar"));
  await screen.findByText("November 2026");
}

beforeEach(() => {
  jest.clearAllMocks();
  resetHistoryViewForTests();
});

describe.each(["light", "dark"] as const)(
  "History Calendar in %s",
  (scheme) => {
    beforeAll(() => {
      jest.spyOn(Appearance, "getColorScheme").mockReturnValue(scheme);
    });

    it("switches from the list, reads this month, and selects today", async () => {
      serve({ "/history": WEEK, "/history/calendar": NOV });
      await render(
        <Providers>
          <HistoryScreen />
        </Providers>,
      );
      // A4: the Workouts segment (was "List") and the week's label.
      expect(await screen.findByText("This week")).toBeTruthy();
      expect(
        screen.getByLabelText("Workouts").props.accessibilityState,
      ).toMatchObject({ selected: true });
      await fireEvent.press(screen.getByLabelText("Calendar"));
      expect(await screen.findByText("November 2026")).toBeTruthy();
      expect(mockApi.request).toHaveBeenCalledWith(
        "/history/calendar",
        expect.anything(),
      );
      const today = screen.getByLabelText(
        "Saturday, November 28: Lower B, In progress",
      );
      expect(today.props.accessibilityState).toMatchObject({ selected: true });
      expect(screen.getByText("Saturday, November 28")).toBeTruthy();
    });

    it("speaks every entry of a date and opens only logged workouts", async () => {
      serve({ "/history": WEEK, "/history/calendar": NOV });
      await openCalendar();
      expect(
        screen.getByLabelText("Thursday, November 26: nothing logged"),
      ).toBeTruthy();
      await fireEvent.press(
        screen.getByLabelText(
          "Friday, November 27: Upper B, Upcoming; Wing-It workout, Done",
        ),
      );
      expect(screen.getByText("Friday, November 27")).toBeTruthy();
      // The planned day is a read-only row; the Wing-It workout opens H2.
      const planned = screen.getByLabelText(
        "Upper B, Upcoming, Hypertrophy Block 3",
      );
      expect(planned.props.accessibilityRole).toBeUndefined();
      await fireEvent.press(
        screen.getByLabelText(
          "Wing-It workout, Done, Harbor Barbell · 4 exercises",
        ),
      );
      expect(mockRouter.push).toHaveBeenCalledWith("/history/ls-wi");
      // An unfinished workout opens with Resume, as from the list.
      await fireEvent.press(
        screen.getByLabelText("Saturday, November 28: Lower B, In progress"),
      );
      await fireEvent.press(
        screen.getByLabelText(
          "Lower B, In progress, Hypertrophy Block 3 · Downtown Gym · 2 exercises",
        ),
      );
      expect(mockRouter.push).toHaveBeenCalledWith(
        "/history/ls-today?inProgress=1",
      );
    });

    it("moves between months where the server allows, and comes back to this month", async () => {
      serve({
        "/history": WEEK,
        "/history/calendar": NOV,
        "/history/calendar?month=2026-10": OCT,
      });
      await openCalendar();
      expect(
        screen.getByLabelText("Next month").props.accessibilityState,
      ).toMatchObject({ disabled: true });
      await fireEvent.press(screen.getByLabelText("Previous month"));
      expect(await screen.findByText("October 2026")).toBeTruthy();
      // Another month opens on its latest entry.
      expect(screen.getByText("Wednesday, October 14")).toBeTruthy();
      expect(
        screen.getByLabelText("Previous month").props.accessibilityState,
      ).toMatchObject({ disabled: true });
      await fireEvent.press(screen.getByText("This month"));
      expect(await screen.findByText("November 2026")).toBeTruthy();
    });

    it("keeps the view while the app runs", async () => {
      serve({ "/history": WEEK, "/history/calendar": NOV });
      await openCalendar();
      await render(
        <Providers>
          <HistoryScreen />
        </Providers>,
      );
      expect(await screen.findByText("November 2026")).toBeTruthy();
    });
  },
);

describe("History Calendar states", () => {
  it("an empty month says so plainly", async () => {
    serve({
      "/history": WEEK,
      "/history/calendar": month("2026-11", {}, { todayIso: "2026-12-01" }),
    });
    await openCalendar();
    expect(
      screen.getByText("Nothing logged or planned in November."),
    ).toBeTruthy();
  });

  it("no history shows the list's empty state", async () => {
    serve({
      "/history": { ...WEEK, hasAnyHistory: false },
      "/history/calendar": { ...NOV, hasAnyHistory: false },
    });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    await fireEvent.press(await screen.findByLabelText("Calendar"));
    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
  });

  it("a failed month says what failed and offers a way back", async () => {
    serve({
      "/history": WEEK,
      "/history/calendar": NOV,
      "/history/calendar?month=2026-10": new ApiError(
        "internal_error",
        "boom",
        500,
      ),
    });
    await openCalendar();
    await fireEvent.press(screen.getByLabelText("Previous month"));
    expect(await screen.findByText("Back to this month")).toBeTruthy();
  });
});

describe("History Calendar cache", () => {
  const seeded = () => {
    const client = new QueryClient();
    client.setQueryData(TRAINING_KEYS.historyMonth(null), NOV);
    client.setQueryData(TRAINING_KEYS.historyMonth("2026-10"), OCT);
    return client;
  };
  const allStale = (client: QueryClient) =>
    client
      .getQueryCache()
      .findAll({ queryKey: ["history-month"] })
      .every((q) => q.isStale());

  it("every training write marks the months stale", async () => {
    for (const write of [
      (c: QueryClient) => markTrainingStale(c, "ls-today"),
      (c: QueryClient) => invalidateTraining(c, "ls-today"),
      (c: QueryClient) => applyConfirmedCompletion(c, "ls-today"),
    ]) {
      const client = seeded();
      await write(client);
      await waitFor(() => expect(allStale(client)).toBe(true));
    }
  });

  it("a confirmed finish never rewrites a month by the week's shape", async () => {
    const client = seeded();
    await applyConfirmedCompletion(client, "ls-today");
    expect(client.getQueryData(TRAINING_KEYS.historyMonth(null))).toEqual(NOV);
  });
});
