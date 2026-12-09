/**
 * Pitch 21e design H1 / H2 (spec §11 "history"): History renders the
 * server's week, moves only where the server allows, reaches earlier blocks,
 * and shows a logged workout exactly as recorded.
 */
import { Appearance } from "react-native";
import {
  act,
  render,
  screen,
  waitFor,
  within,
  fireEvent,
} from "@testing-library/react-native";
import type { HistoryWeekDto } from "@overload/shared/contracts/history";
import type { LoggedWorkoutDetailViewDto } from "@overload/shared/contracts/views";
import { ApiError } from "../src/api/errors";
import { TRAINING_KEYS } from "../src/api/training";
import { Providers } from "./harness";
import {
  dateColumn,
  HistoryScreen,
  historyRows,
  tourWeekIndex,
} from "../src/history/HistoryScreen";
import { LoggedWorkoutScreen } from "../src/history/LoggedWorkoutScreen";
import {
  resetHistoryViewForTests,
  useHistoryView,
} from "../src/history/view-store";
import type { QueryClient } from "@tanstack/react-query";

/** The account's today, as the Today read the app already holds says it. */
const seedToday = (today: string) => (client: QueryClient) =>
  client.setQueryData(TRAINING_KEYS.today, { today });

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
}));

// The tour's anchors, made findable: each wraps its control in a testID.
jest.mock("../src/tour/anchors", () => {
  const actual = jest.requireActual("../src/tour/anchors");
  const { View } = jest.requireActual("react-native");
  return {
    ...actual,
    TourAnchor: ({
      name,
      children,
    }: {
      name: string;
      children: React.ReactNode;
    }) => <View testID={`tour-anchor-${name}`}>{children}</View>,
  };
});

const block = (id: string, name: string) => ({
  mesocycleId: id,
  name,
  status: "archived" as const,
});

const activeWeek = (): HistoryWeekDto => ({
  weekStart: "2026-11-09",
  weekEnd: "2026-11-15",
  rangeLabel: "Nov 9 – 15",
  thisWeekStart: "2026-11-09",
  isThisWeek: true,
  prevWeekStart: "2026-11-02",
  nextWeekStart: null,
  view: {
    kind: "active",
    blockName: "Block 3",
    weekNumber: 2,
    lengthWeeks: 5,
    days: [
      {
        dateIso: "2026-11-11",
        dayLabel: "Wed, Nov 11",
        sessionName: "Upper",
        state: "complete",
        loggedSessionId: "ls-upper",
      },
      {
        dateIso: "2026-11-14",
        dayLabel: "Sat, Nov 14",
        sessionName: "Push",
        state: "in_progress",
        loggedSessionId: "ls-push",
      },
      {
        dateIso: "2026-11-15",
        dayLabel: "Sun, Nov 15",
        sessionName: "Legs",
        state: "upcoming",
        loggedSessionId: null,
      },
    ],
    cardio: [],
  },
  earlierBlocks: [
    {
      ...block("m1", "Block 1"),
      weekStart: "2026-07-06",
      rangeLabel: "Jul 6 – Aug 9",
    },
  ],
  hasAnyHistory: true,
});

const block1Week = (): HistoryWeekDto => ({
  weekStart: "2026-07-06",
  weekEnd: "2026-07-12",
  rangeLabel: "Jul 6 – 12",
  thisWeekStart: "2026-11-09",
  isThisWeek: false,
  prevWeekStart: null,
  nextWeekStart: "2026-07-13",
  view: {
    kind: "logged",
    blocks: [block("m1", "Block 1")],
    days: [
      {
        dateIso: "2026-07-08",
        dayLabel: "Wed, Jul 8",
        workouts: [
          {
            ...block("m1", "Block 1"),
            loggedSessionId: "ls-old",
            sessionName: "Upper",
            state: "complete",
          },
        ],
        cardio: [
          {
            ...block("m1", "Block 1"),
            cardioLogId: "c1",
            type: "Run",
            durationMin: 30,
          },
        ],
      },
    ],
  },
  earlierBlocks: [],
  hasAnyHistory: true,
});

function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(async (raw: string) => {
    // The app asks for the core fields (RD-28); routes are keyed without it.
    const path = raw.replace(/\?fields=core$/, "");
    const r = routes[path];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return r;
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  resetHistoryViewForTests();
});

const lastWeek = (): HistoryWeekDto => ({
  ...activeWeek(),
  weekStart: "2026-11-02",
  weekEnd: "2026-11-08",
  rangeLabel: "Nov 2 – 8",
  isThisWeek: false,
  prevWeekStart: null,
  nextWeekStart: "2026-11-09",
  view: {
    kind: "active",
    blockName: "Block 3",
    weekNumber: 1,
    lengthWeeks: 5,
    days: [
      {
        dateIso: "2026-11-04",
        dayLabel: "Wed, Nov 4",
        sessionName: "Upper",
        state: "complete",
        loggedSessionId: "ls-upper-1",
      },
    ],
    cardio: [],
  },
});

describe.each(["light", "dark"] as const)("History in %s", (scheme) => {
  beforeAll(() => {
    jest.spyOn(Appearance, "getColorScheme").mockReturnValue(scheme);
  });

  it("shows this week, newest date first, with the server's states", async () => {
    serve({ "/history": activeWeek() });
    await render(
      <Providers seed={seedToday("2026-11-12")}>
        <HistoryScreen />
      </Providers>,
    );
    expect(await screen.findByText("This week")).toBeTruthy();
    expect(screen.getByText("Block 3 · Week 2 of 5")).toBeTruthy();
    // An older server (no rowFacts): the name and state only.
    const labels = [
      "Legs, Sun, Nov 15, Upcoming",
      "Push, Sat, Nov 14, In progress",
      "Upper, Wed, Nov 11, Done",
    ];
    for (const l of labels) expect(screen.getByLabelText(l)).toBeTruthy();
    const order = screen
      .getAllByLabelText(/, (Upcoming|In progress|Done)$/)
      .map((n) => n.props.accessibilityLabel);
    expect(order).toEqual(labels);
    // Done shows no chip; the others do.
    expect(screen.queryByText("Done")).toBeNull();
    expect(screen.getByText("In progress")).toBeTruthy();
    expect(screen.queryByTestId("new-best-tag")).toBeNull();
    // The week before loads on demand: no ‹ › week paging any more.
    expect(
      screen.getByRole("button", { name: "Show the week before" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Previous week" })).toBeNull();
  });
});

describe("History rows with the server's facts (A4 design H1)", () => {
  it("shows the gym and set count, New best instead of a chip, and today's plan", async () => {
    serve({
      "/history": {
        ...activeWeek(),
        rowFacts: {
          "ls-upper": {
            gymName: "Northside Strength",
            workingSetCount: 9,
            newBest: true,
          },
          "ls-push": { gymName: null, workingSetCount: 1, newBest: false },
        },
      },
    });
    await render(
      <Providers seed={seedToday("2026-11-15")}>
        <HistoryScreen />
      </Providers>,
    );
    expect(
      await screen.findByLabelText(
        "Upper, Wed, Nov 11, Northside Strength · 9 sets, new best set, Done",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Northside Strength · 9 sets")).toBeTruthy();
    expect(screen.getByText("New best")).toBeTruthy();
    expect(
      screen.getByLabelText("Push, Sat, Nov 14, 1 set, In progress"),
    ).toBeTruthy();
    // Today's planned workout: "Planned today", no chip.
    expect(
      screen.getByLabelText("Legs, Sun, Nov 15, Planned today, Upcoming"),
    ).toBeTruthy();
    expect(screen.queryByText("Upcoming")).toBeNull();
  });

  it("a cardio row is titled Cardio with its type and minutes", async () => {
    serve({ "/history": block1Week() });
    await render(
      <Providers seed={seedToday("2026-11-12")}>
        <HistoryScreen />
      </Providers>,
    );
    expect(
      await screen.findByLabelText("Run · 30 min, Wed, Jul 8, Done"),
    ).toBeTruthy();
    expect(screen.getByText("Cardio")).toBeTruthy();
    expect(screen.getByText("Run · 30 min")).toBeTruthy();
  });
});

describe("History's segments (A4 RD-A4-1)", () => {
  it("Workouts · Calendar · Exercises, with Workouts first", async () => {
    serve({ "/history": activeWeek() });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    await screen.findByText("This week");
    for (const name of ["Workouts", "Calendar", "Exercises"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    expect(
      screen.getByRole("button", { name: "Workouts" }).props.accessibilityState
        .selected,
    ).toBe(true);
  });

  it("?view=exercises opens Exercises", async () => {
    mockParams = { view: "exercises" };
    serve({
      "/history": activeWeek(),
      "/history/exercises": { exercises: [] },
    });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    expect(await screen.findByText("No lifts logged yet.")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Exercises" }).props.accessibilityState
        .selected,
    ).toBe(true);
  });

  it("the header search opens Exercises", async () => {
    serve({
      "/history": activeWeek(),
      "/history/exercises": { exercises: [] },
    });
    let seen: string | null = null;
    function Probe() {
      seen = useHistoryView();
      return null;
    }
    await render(
      <Providers>
        <Probe />
        <HistoryScreen />
      </Providers>,
    );
    await screen.findByText("This week");
    await fireEvent.press(
      screen.getByRole("button", { name: "Search exercises" }),
    );
    expect(seen).toBe("exercises");
    expect(await screen.findByText("No lifts logged yet.")).toBeTruthy();
  });
});

describe("the tour's Open a workout target (Overload 2.0 A5, RD-A5-125)", () => {
  const anchors = () =>
    screen.queryAllByTestId("tour-anchor-history-first-row");

  it("is the newest finished workout of this week when it has one", async () => {
    serve({ "/history": activeWeek() });
    await render(
      <Providers seed={seedToday("2026-11-12")}>
        <HistoryScreen />
      </Providers>,
    );
    await screen.findByText("This week");
    expect(anchors()).toHaveLength(1);
    expect(
      within(anchors()[0]).getByLabelText("Upper, Wed, Nov 11, Done"),
    ).toBeTruthy();
  });

  it("is found in an earlier loaded week when this week has none, as on the web", async () => {
    const unfinished = activeWeek();
    if (unfinished.view.kind === "active") {
      unfinished.view.days = unfinished.view.days.filter(
        (d) => d.state !== "complete",
      );
    }
    serve({
      "/history": unfinished,
      "/history?week=2026-11-02": lastWeek(),
    });
    await render(
      <Providers seed={seedToday("2026-11-12")}>
        <HistoryScreen />
      </Providers>,
    );
    await screen.findByText("This week");
    expect(anchors()).toHaveLength(0);
    await fireEvent.press(
      screen.getByRole("button", { name: "Show the week before" }),
    );
    expect(await screen.findByText("Last week")).toBeTruthy();
    await waitFor(() => expect(anchors()).toHaveLength(1));
    expect(
      within(anchors()[0]).getByLabelText("Upper, Wed, Nov 4, Done"),
    ).toBeTruthy();
  });

  it("waits for every week above to be known (pure rule)", () => {
    expect(tourWeekIndex([true, true])).toBe(0);
    expect(tourWeekIndex([false, true])).toBe(1);
    expect(tourWeekIndex([null, true])).toBe(-1);
    expect(tourWeekIndex([undefined, true])).toBe(-1);
    expect(tourWeekIndex([false, false])).toBe(-1);
    expect(tourWeekIndex([])).toBe(-1);
  });
});

describe("moving through all-time history", () => {
  it("loads the week before into one list, ends with That's everything., and Earlier blocks restarts it", async () => {
    serve({
      "/history": activeWeek(),
      "/history?week=2026-11-02": lastWeek(),
      "/history?week=2026-07-06": block1Week(),
    });
    await render(
      <Providers seed={seedToday("2026-11-12")}>
        <HistoryScreen />
      </Providers>,
    );
    await screen.findByText("This week");
    expect(screen.queryByText("That's everything.")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Show the week before" }),
    );
    // Both weeks in one list; the earliest one ends it.
    expect(await screen.findByText("Last week")).toBeTruthy();
    expect(screen.getByText("This week")).toBeTruthy();
    expect(screen.getByLabelText("Upper, Wed, Nov 4, Done")).toBeTruthy();
    expect(screen.getByLabelText("Upper, Wed, Nov 11, Done")).toBeTruthy();
    expect(await screen.findByText("That's everything.")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Show the week before" }),
    ).toBeNull();
    expect(mockApi.request).toHaveBeenCalledWith(
      "/history?week=2026-11-02",
      expect.anything(),
    );

    await fireEvent.press(screen.getByLabelText("Block 1, Jul 6 – Aug 9"));
    expect(await screen.findByText("Jul 6 – 12")).toBeTruthy();
    // The old block's workout and cardio, as logged.
    expect(screen.getByLabelText("Upper, Wed, Jul 8, Done")).toBeTruthy();
    expect(
      screen.getByLabelText("Run · 30 min, Wed, Jul 8, Done"),
    ).toBeTruthy();
    expect(screen.queryByText("This week")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Back to this week" }),
    );
    expect(await screen.findByText("This week")).toBeTruthy();
  });

  it("a refetch across a week boundary starts the list over from the new week, losing none", async () => {
    // Loaded: this week (Nov 9) and the week before (Nov 2).
    serve({
      "/history": activeWeek(),
      "/history?week=2026-11-02": lastWeek(),
    });
    let client!: QueryClient;
    await render(
      <Providers
        seed={(c) => {
          client = c;
          seedToday("2026-11-12")(c);
        }}
      >
        <HistoryScreen />
      </Providers>,
    );
    await screen.findByText("This week");
    await fireEvent.press(
      screen.getByRole("button", { name: "Show the week before" }),
    );
    expect(await screen.findByText("That's everything.")).toBeTruthy();
    expect(screen.getByLabelText("Upper, Wed, Nov 4, Done")).toBeTruthy();

    // The app stayed open into the next week: "this week" is now Nov 16,
    // and Nov 9 is the week before it.
    const nextWeek: HistoryWeekDto = {
      ...activeWeek(),
      weekStart: "2026-11-16",
      weekEnd: "2026-11-22",
      rangeLabel: "Nov 16 – 22",
      thisWeekStart: "2026-11-16",
      prevWeekStart: "2026-11-09",
      view: {
        kind: "active",
        blockName: "Block 3",
        weekNumber: 3,
        lengthWeeks: 5,
        days: [
          {
            dateIso: "2026-11-18",
            dayLabel: "Wed, Nov 18",
            sessionName: "Upper",
            state: "upcoming",
            loggedSessionId: null,
          },
        ],
        cardio: [],
      },
    };
    serve({
      "/history": nextWeek,
      "/history?week=2026-11-09": {
        ...activeWeek(),
        thisWeekStart: "2026-11-16",
        isThisWeek: false,
        nextWeekStart: "2026-11-16",
      },
      "/history?week=2026-11-02": {
        ...lastWeek(),
        thisWeekStart: "2026-11-16",
      },
    });
    await act(async () => {
      await client.refetchQueries({ queryKey: ["history-week"] });
    });

    // The list starts over from the new week; the week in between is not
    // skipped, it loads next as the week before.
    await waitFor(() =>
      expect(screen.queryByLabelText("Upper, Wed, Nov 4, Done")).toBeNull(),
    );
    expect(screen.getByText("This week")).toBeTruthy();
    expect(screen.queryByLabelText("Upper, Wed, Nov 11, Done")).toBeNull();
    expect(screen.queryByText("That's everything.")).toBeNull();
    await fireEvent.press(
      await screen.findByRole("button", { name: "Show the week before" }),
    );
    expect(
      await screen.findByLabelText("Upper, Wed, Nov 11, Done"),
    ).toBeTruthy();
    expect(mockApi.request).toHaveBeenCalledWith(
      "/history?week=2026-11-09",
      expect.anything(),
    );
  });

  it("opens a logged workout; an in-progress one is marked for Resume", async () => {
    serve({ "/history": activeWeek() });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    await fireEvent.press(
      await screen.findByLabelText("Upper, Wed, Nov 11, Done"),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/history/ls-upper");
    await fireEvent.press(
      screen.getByLabelText("Push, Sat, Nov 14, In progress"),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/history/ls-push?inProgress=1",
    );
  });

  it("an earlier week that fails to load says so inline with Retry", async () => {
    let fail = true;
    mockApi.request.mockImplementation(async (raw: string) => {
      const path = raw.replace(/\?fields=core$/, "");
      if (path === "/history") return activeWeek();
      if (path === "/history?week=2026-11-02") {
        if (fail) throw new ApiError("network", "offline");
        return lastWeek();
      }
      throw new ApiError("not_found", "nope", 404);
    });
    await render(
      <Providers seed={seedToday("2026-11-12")}>
        <HistoryScreen />
      </Providers>,
    );
    await screen.findByText("This week");
    await fireEvent.press(
      screen.getByRole("button", { name: "Show the week before" }),
    );
    expect(
      await screen.findByText("Couldn't load the earlier week."),
    ).toBeTruthy();
    // This week stays.
    expect(screen.getByLabelText("Upper, Wed, Nov 11, Done")).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Last week")).toBeTruthy();
  });

  it("a first week that fails to load offers a retry (review #3)", async () => {
    serve({ "/history": new ApiError("network", "offline") });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    expect(await screen.findByText("Can't reach Overload")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("a server without the History route says so, never 'There's nothing here.' (OVE-203)", async () => {
    serve({
      "/history": new ApiError("not_found", "There's nothing here.", 404),
    });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    expect(
      await screen.findByText("History isn't available from this server"),
    ).toBeTruthy();
    expect(screen.queryByText("There's nothing here.")).toBeNull();
    expect(screen.queryByText("No workouts yet.")).toBeNull();
  });

  it("an account with nothing logged sees the empty state", async () => {
    serve({ "/history": { ...activeWeek(), hasAnyHistory: false } });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
  });

  it("the date column is the server's date, never shifted by the device zone", () => {
    expect(dateColumn("2026-11-09")).toEqual({ weekday: "MON", day: "9" });
    expect(dateColumn("2026-07-08")).toEqual({ weekday: "WED", day: "8" });
  });

  it("an empty account reads as empty, with the shared header", async () => {
    serve({
      "/history": { ...activeWeek(), hasAnyHistory: false, earlierBlocks: [] },
    });
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
    expect(screen.getByRole("header", { name: "History" })).toBeTruthy();
    // A4: the title stands alone (no eyebrow), with the search capsule.
    expect(screen.queryByText("Every workout you've logged")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Search exercises" }),
    ).toBeTruthy();
  });

  it("rows keep lifting before cardio on the same date", () => {
    const rows = historyRows(block1Week());
    expect(rows.map((r) => r.kind)).toEqual(["workout", "cardio"]);
  });
});

const detail = (): LoggedWorkoutDetailViewDto => ({
  detail: {
    loggedSessionId: "ls-old",
    sessionName: "Upper",
    dateIso: "2026-07-08",
    dateLabel: "Wed, Jul 8",
    gymName: "Old Gym",
    exercises: [
      {
        loggedExerciseId: "a",
        exerciseId: "e1",
        historyHref: "",
        performedName: "Barbell Bench Press",
        plannedName: "Barbell Bench Press",
        swapped: false,
        archived: true,
        skipped: false,
        requiresExternalWeight: true,
        plannedSets: 2,
        sets: [
          {
            loggedSetId: "s1",
            setNumber: 1,
            weightLbs: 205,
            reps: 8,
            rir: 2,
            extra: false,
          },
          {
            loggedSetId: "s2",
            setNumber: 2,
            weightLbs: 205,
            reps: 7,
            rir: null,
            extra: false,
          },
          {
            loggedSetId: "s3",
            setNumber: 3,
            weightLbs: 185,
            reps: 10,
            rir: null,
            extra: true,
          },
        ],
      },
      {
        loggedExerciseId: "b",
        exerciseId: "e2",
        historyHref: "",
        performedName: "Chin-Up",
        plannedName: "Pull-Up",
        swapped: true,
        archived: false,
        skipped: true,
        requiresExternalWeight: false,
        plannedSets: 3,
        sets: [],
      },
    ],
  },
  summary: null,
  goals: [],
});

describe("a logged workout (H2)", () => {
  it("a workout finished since the row was opened offers no Resume (review #2)", async () => {
    serve({
      "/history/ls-old": detail(),
      "/workouts/ls-old": { workout: { status: "complete" }, progression: [] },
    });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress />
      </Providers>,
    );
    await screen.findByText("Wednesday, July 8 · Old Gym");
    await waitFor(() =>
      expect(
        mockApi.request.mock.calls.some(
          ([p]) => p === "/workouts/ls-old?fields=core",
        ),
      ).toBe(true),
    );
    expect(screen.queryByRole("button", { name: "Resume workout" })).toBeNull();
    expect(screen.queryByText("In progress")).toBeNull();
  });

  it("a cached in-progress copy never offers Resume (Checkpoint A round 2)", async () => {
    // What the owner hit: the cache still held the workout as it was before
    // the finish. Without a fresh answer from the server, there is no Resume.
    serve({ "/history/ls-old": detail() });
    await render(
      <Providers
        seed={(client) =>
          client.setQueryData(TRAINING_KEYS.workout("ls-old"), {
            workout: { status: "in_progress" },
            progression: [],
          })
        }
      >
        <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress={false} />
      </Providers>,
    );
    await screen.findByText("Wednesday, July 8 · Old Gym");
    expect(screen.queryByRole("button", { name: "Resume workout" })).toBeNull();
    expect(screen.queryByText("In progress")).toBeNull();
  });

  it.each([
    ["still on its way", () => new Promise(() => {})],
    ["failed", () => Promise.reject(new ApiError("network", "offline"))],
  ])(
    "opened as in progress, a cached in-progress copy offers no Resume while the server's answer is %s",
    async (_label, answer) => {
      mockApi.request.mockImplementation(async (path: string) =>
        path === "/history/ls-old?fields=core" ? detail() : answer(),
      );
      await render(
        <Providers
          seed={(client) => {
            client.setQueryData(TRAINING_KEYS.workout("ls-old"), {
              workout: { status: "in_progress" },
              progression: [],
            });
            // Cached from earlier, so it is read again on open.
            void client.invalidateQueries({ refetchType: "none" });
          }}
        >
          <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress />
        </Providers>,
      );
      await screen.findByText("Wednesday, July 8 · Old Gym");
      await waitFor(() =>
        expect(
          mockApi.request.mock.calls.some(
            ([p]) => p === "/workouts/ls-old?fields=core",
          ),
        ).toBe(true),
      );
      await act(async () => {});
      expect(
        screen.queryByRole("button", { name: "Resume workout" }),
      ).toBeNull();
    },
  );

  it("shows every set as recorded, archived and swapped exercises included", async () => {
    serve({ "/history/ls-old": detail() });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress={false} />
      </Providers>,
    );
    expect(await screen.findByText("Wednesday, July 8 · Old Gym")).toBeTruthy();
    expect(screen.getByText("Barbell Bench Press · archived")).toBeTruthy();
    expect(screen.getByLabelText("Set 1, 205 lbs × 8 · 2 RIR")).toBeTruthy();
    expect(screen.getByLabelText("Set 3, 185 lbs × 10 · extra")).toBeTruthy();
    expect(screen.getByText("Chin-Up · swapped from Pull-Up")).toBeTruthy();
    expect(screen.getByLabelText("Not done")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Resume workout" })).toBeNull();
    // Pitch 21f (RD-21): sets are corrected here, so the web hand-off is gone.
    expect(
      screen.queryByRole("button", { name: "Edit on the web" }),
    ).toBeNull();
    expect(
      screen.getByText(
        // OVE-319/320: exercises can be corrected now; a record without
        // `finished` (an older server) says only what stays fixed.
        "Corrections change this record only. Gym and date can’t be changed.",
      ),
    ).toBeTruthy();
  });

  it("an in-progress workout offers Resume — only when the server says so", async () => {
    serve({
      "/history/ls-old": detail(),
      "/workouts/ls-old": {
        workout: { status: "in_progress" },
        progression: [],
      },
    });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress />
      </Providers>,
    );
    await fireEvent.press(
      await screen.findByRole("button", { name: "Resume workout" }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/workout/ls-old");
  });

  it("an exercise name opens its page in the same stack, on the workout's gym", async () => {
    const d = detail();
    d.detail.exercises[0].historyHref = "/exercises/e1?gym=g-north";
    serve({ "/history/ls-old": d });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress={false} />
      </Providers>,
    );
    await fireEvent.press(
      await screen.findByRole("link", {
        name: "Barbell Bench Press · archived",
      }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/history/exercise-history/e1?scope=g-north",
    );
  });

  it("in the Goals stack the name stays in Goals", async () => {
    serve({ "/history/ls-old": detail() });
    await render(
      <Providers>
        <LoggedWorkoutScreen
          loggedSessionId="ls-old"
          inProgress={false}
          stack="goals"
        />
      </Providers>,
    );
    await fireEvent.press(
      await screen.findByRole("link", {
        name: "Chin-Up · swapped from Pull-Up",
      }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/goals/exercise-history/e2");
  });

  it("a new best set shows the tag, the best it beat, and Make a progress card", async () => {
    const d = detail();
    d.detail.exercises[0].newBestSet = {
      loggedSetId: "s1",
      weightLbs: 205,
      reps: 8,
      previousBest: { weightLbs: 195, reps: 8, dateIso: "2026-06-24" },
    };
    serve({ "/history/ls-old": d });
    await render(
      <Providers seed={seedToday("2026-07-10")}>
        <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress={false} />
      </Providers>,
    );
    expect(await screen.findByText("New best set")).toBeTruthy();
    expect(screen.getByText("Your best was 195 × 8 on Jun 24")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Make a progress card of your new best Barbell Bench Press set",
      }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/progress-card?kind=set&id=s1",
    );
  });

  it("without a new best set there is no tag and no card button", async () => {
    serve({ "/history/ls-old": detail() });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-old" inProgress={false} />
      </Providers>,
    );
    await screen.findByText("Wednesday, July 8 · Old Gym");
    expect(screen.queryByText("New best set")).toBeNull();
    expect(screen.queryByText("Make a progress card")).toBeNull();
  });

  it("another account's or a missing workout reads as unavailable", async () => {
    serve({});
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="nope" inProgress={false} />
      </Providers>,
    );
    await waitFor(() =>
      expect(screen.getByText("This workout isn't available.")).toBeTruthy(),
    );
  });
});
