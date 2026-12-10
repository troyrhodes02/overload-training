/**
 * Pitch 21i design X2 (spec §12 "Mobile"): an exercise's history renders the
 * server's gated answer — sessions as logged, records, the trend's points,
 * the calls on Pro — and a Free account sees the plain history with one Pro
 * note. Links stay in the stack the lifter is in; over a workout, session
 * dates are not links.
 */
import { ActionSheetIOS } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { CALL_HELP } from "@overload/shared/help/contextual";
import { plainHelpText } from "@overload/shared/help/values";
import type {
  ExerciseHistoryDto,
  ExerciseHistoryViewDto,
  SessionRowDto,
} from "@overload/shared/contracts/exercise-history";
import type { ExerciseDetailDto } from "@overload/shared/contracts/exercises";
import { ApiError } from "../src/api/errors";
import { ExerciseHistoryScreen } from "../src/exercise-history/ExerciseHistoryScreen";
import {
  exerciseDetailHrefIn,
  exerciseHistoryHref,
  loggedWorkoutHrefIn,
  nextLines,
  recordTiles,
  sessionCall,
  sessionLines,
  trendFootnote,
  trendSentence,
  trendSegments,
  trendViewOf,
} from "../src/exercise-history/history-model";
import { resetProNotes } from "../src/insights/pro-note-store";
import { Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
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

function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(async (path: string) => {
    const r = routes[path];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return r;
  });
}

const EXERCISE: ExerciseDetailDto = {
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

const row = (over: Partial<SessionRowDto> = {}): SessionRowDto => ({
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
  ...over,
});

const PRO: ExerciseHistoryDto = {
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
      { weightLbs: 185, reps: 8, dateIso: "2026-11-18", dateLabel: "Nov 18" },
    ],
  },
  trend: {
    e1rm: {
      points: [
        {
          dateIso: "2026-11-11",
          dateLabel: "Nov 11",
          value: 228,
          scheduledDeload: false,
          setsLabel: "180 × 8 · 8 · 8",
          projected: null,
        },
        {
          dateIso: "2026-11-18",
          dateLabel: "Nov 18",
          value: 234,
          scheduledDeload: false,
          setsLabel: "185 × 8 · 8 · 7",
          projected: null,
        },
      ],
      latest: 234,
    },
    weight: {
      points: [
        {
          dateIso: "2026-11-11",
          dateLabel: "Nov 11",
          value: 180,
          scheduledDeload: false,
          setsLabel: "180 × 8 · 8 · 8",
          projected: null,
        },
        {
          dateIso: "2026-11-18",
          dateLabel: "Nov 18",
          value: 185,
          scheduledDeload: false,
          setsLabel: "185 × 8 · 8 · 7",
          projected: null,
        },
      ],
      latest: 185,
    },
    reps: null,
  },
  sessions: {
    rows: [
      row(),
      row({
        loggedExerciseId: "le-2",
        loggedSessionId: "ls-2",
        dateLabel: "Nov 11",
        call: "hold",
        swappedFromName: "Incline Bench Press",
        workingSets: [{ weightLbs: 180, reps: 8, rir: null }],
      }),
    ],
    total: 14,
    showingAll: false,
  },
  locked: null,
};

/** The same lift on Free: the server withheld every Pro field. */
const FREE: ExerciseHistoryDto = {
  ...PRO,
  next: {
    kind: "call",
    tag: null,
    recommendation: null,
    insufficientNote: null,
  },
  records: {
    ...(PRO.records as Extract<
      ExerciseHistoryDto["records"],
      { kind: "loaded" }
    >),
    bestE1rm: null,
    repRecords: null,
  },
  trend: { e1rm: null, weight: null, reps: null },
  sessions: {
    ...PRO.sessions,
    rows: PRO.sessions.rows.map((r) => ({ ...r, call: "none" as const })),
  },
  locked: "progression_insights",
};

/** The reps of each session's best set: the server sends it on Free too. */
const BEST_SET_REPS = {
  points: [
    {
      dateIso: "2026-11-11",
      dateLabel: "Nov 11",
      value: 8,
      scheduledDeload: false,
      setsLabel: "180 × 8 · 8 · 8",
      projected: null,
    },
    {
      dateIso: "2026-11-18",
      dateLabel: "Nov 18",
      value: 8,
      scheduledDeload: false,
      setsLabel: "185 × 8 · 8 · 7",
      projected: null,
    },
  ],
  latest: 8,
};

const BODYWEIGHT: ExerciseHistoryDto = {
  ...FREE,
  externalLoad: false,
  records: {
    kind: "bodyweight",
    mostReps: { reps: 12, dateIso: "2026-11-18", dateLabel: "Nov 18" },
  },
  trend: { e1rm: null, weight: null, reps: BEST_SET_REPS },
  locked: null,
};

const GOALS = {
  active: null,
  past: [],
  newGoalEligible: true,
  bodyweight: false,
};

const view = (history: ExerciseHistoryDto): ExerciseHistoryViewDto => ({
  history,
  goals: GOALS,
});

beforeEach(() => {
  jest.clearAllMocks();
  resetProNotes();
});

describe("history model", () => {
  it("keeps every link in its stack; over a workout dates aren't links", () => {
    expect(exerciseHistoryHref("plan", "e1")).toBe("/plan/exercise-history/e1");
    expect(exerciseHistoryHref("root", "e1", "g1")).toBe(
      "/exercise-history/e1?scope=g1",
    );
    expect(loggedWorkoutHrefIn("goals", "ls")).toBe("/goals/logged/ls");
    expect(loggedWorkoutHrefIn("root", "ls")).toBeNull();
    expect(exerciseDetailHrefIn("more", "e1")).toBe("/more/exercises/e1");
  });

  it("prints a session exactly as logged, RIR only when recorded", () => {
    expect(sessionLines(row(), true)).toMatchObject({
      head: "Nov 18 · Push · Downtown Gym",
      sets: "185 × 8 · 8 · 7",
      rir: "RIR 2 · 1 · –",
      swap: null,
    });
    const plain = sessionLines(
      row({ workingSets: [{ weightLbs: 185, reps: 8, rir: null }] }),
      true,
    );
    expect(plain.rir).toBeNull();
    expect(
      sessionLines(row({ call: "not_counted", plannedSets: 4 }), true)
        .notCounted,
    ).toBe("3 of 4 planned sets");
  });

  it("shows the engine's chips and the web's muted words, nothing on Free", () => {
    expect(sessionCall("progress")).toEqual({
      kind: "chip",
      chip: { label: "Progress", tone: "progress" },
    });
    expect(sessionCall("hold")).toEqual({ kind: "word", word: "Hold" });
    expect(sessionCall("none")).toBeNull();
  });

  it("picks one series: e1RM on Pro, locked on Free, reps for bodyweight", () => {
    expect(trendViewOf(PRO)).toMatchObject({ kind: "series", series: "e1rm" });
    expect(trendViewOf(FREE)).toEqual({ kind: "locked" });
    const bw: ExerciseHistoryDto = {
      ...FREE,
      externalLoad: false,
      trend: {
        e1rm: null,
        weight: null,
        reps: { points: [], latest: null },
      },
    };
    expect(trendViewOf(bw)).toMatchObject({ series: "reps", unit: "reps" });
    expect(trendViewOf({ ...PRO, hasHistory: false })).toBeNull();
  });

  it("trend segments: e1RM · Weight on Pro, locked on Free, Reps when sent, none for bodyweight", () => {
    const pro = trendSegments(PRO)!;
    expect(pro.segments.map((x) => [x.key, x.locked])).toEqual([
      ["e1rm", false],
      ["weight", false],
    ]);
    expect(pro.initial).toBe("e1rm");
    // An older server: no reps for a loaded lift, so both locked, no Reps.
    const old = trendSegments(FREE)!;
    expect(old.segments.map((x) => [x.key, x.locked])).toEqual([
      ["e1rm", true],
      ["weight", true],
    ]);
    expect(old.segments.every((x) => x.view === null)).toBe(true);
    const free = trendSegments({
      ...FREE,
      trend: { ...FREE.trend, reps: BEST_SET_REPS },
    })!;
    expect(free.segments.map((x) => [x.key, x.locked])).toEqual([
      ["e1rm", true],
      ["weight", true],
      ["reps", false],
    ]);
    expect(free.initial).toBe("reps");
    expect(free.segments[2].view).toMatchObject({
      title: "Reps (best set)",
      bestSetReps: true,
    });
    const bw = trendSegments(BODYWEIGHT)!;
    expect(bw.segments.map((x) => x.key)).toEqual(["reps"]);
    expect(bw.segments[0].view?.title).toBe("Most reps in a set");
  });

  it("record tiles: a withheld value is a locked tile with no number", () => {
    const pro = recordTiles(PRO.records!);
    expect(pro.map((t) => [t.label, t.value, t.note])).toEqual([
      ["Best set", "185 × 8", "Nov 18"],
      ["Best e1RM", "234", "estimate · Nov 18"],
      ["Heaviest", "195", "for 3 · Oct 30"],
      ["Rep records", "2", "185–195 lb"],
    ]);
    const free = recordTiles(FREE.records!);
    const locked = free.filter((t) => t.locked);
    expect(locked.map((t) => t.label)).toEqual(["Best e1RM", "Rep records"]);
    for (const t of locked) {
      expect(t.value).toBeNull();
      expect(t.note).toBeNull();
      // "1RM" is a name; no weight, count, or date is spoken.
      expect(t.spoken).not.toMatch(/pounds|\d{2,}/);
    }
    expect(recordTiles(BODYWEIGHT.records!)).toEqual([
      expect.objectContaining({ label: "Most reps in a set", value: "12" }),
    ]);
  });

  it("the History stack keeps its links in History", () => {
    expect(exerciseHistoryHref("history", "e1", "g1")).toBe(
      "/history/exercise-history/e1?scope=g1",
    );
    expect(loggedWorkoutHrefIn("history", "ls")).toBe("/history/ls");
    expect(exerciseDetailHrefIn("history", "e1")).toBe("/history/exercise/e1");
  });

  it("fewer than two points is a sentence, never a chart", () => {
    const one = trendViewOf({
      ...PRO,
      trend: {
        ...PRO.trend,
        e1rm: { points: [PRO.trend.e1rm!.points[0]], latest: 228 },
      },
    });
    expect(trendSentence(one as never)).toBe(
      "One session so far: e1RM 228 lb. The trend starts at two.",
    );
    const two = trendViewOf(PRO);
    expect(trendSentence(two as never)).toBeNull();
    expect(trendFootnote(two as never, "Downtown Gym", false)).toBe(
      "2 sessions at Downtown Gym · Epley estimate",
    );
  });

  it("Next time: one call, or one labeled line per recurring workout", () => {
    expect(nextLines(PRO)).toHaveLength(1);
    expect(nextLines(FREE)).toEqual([]);
    const two: ExerciseHistoryDto = {
      ...PRO,
      next: null,
      nextByWorkout: [
        { sessionName: "Push", repRange: { min: 6, max: 8 }, next: PRO.next! },
        {
          sessionName: "Upper",
          repRange: { min: 5, max: 5 },
          next: {
            kind: "call",
            tag: null,
            recommendation: null,
            insufficientNote: "Not enough history yet.",
          },
        },
      ],
    };
    expect(nextLines(two).map((l) => l.label)).toEqual([
      "Push · 6–8 reps",
      "Upper · 5 reps",
    ]);
  });
});

describe("X2 Exercise history", () => {
  it("Pro: Next time, records with rep records, the trend, sessions, and goals", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view(PRO),
      "/exercises/ex-bench/history?sessions=all": view({
        ...PRO,
        sessions: { ...PRO.sessions, showingAll: true },
      }),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="more"
        />
      </Providers>,
    );
    expect(
      await screen.findByText("Try 190 lb next time (+5 lb)"),
    ).toBeTruthy();
    // Four tiles, Pro values included.
    expect(
      screen.getByLabelText("Best set, 185 pounds for 8, Nov 18"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(
        "Best estimated 1RM, 234 pounds, estimate from Nov 18",
      ),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("Heaviest, 195 pounds for 3, Oct 30"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("Rep records, 2, from 185 to 195 pounds"),
    ).toBeTruthy();
    expect(screen.queryByTestId("record-tile-locked")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "All rep records" }),
    );
    expect(screen.getByText("× 3")).toBeTruthy();
    // The trend card: e1RM first, then Weight; no locks.
    const e1rm = screen.getByRole("button", { name: "e1RM" });
    expect(e1rm.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText("2 sessions · Epley estimate")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Weight" }));
    expect(screen.getByText("2 sessions · heaviest working set")).toBeTruthy();
    expect(
      screen.queryByText("The e1RM and weight trends are part of Pro."),
    ).toBeNull();
    expect(screen.getByText("RIR 2 · 1 · –")).toBeTruthy();
    expect(screen.getByText("In place of Incline Bench Press")).toBeTruthy();
    expect(screen.queryByTestId("pro-note")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: /^Nov 18 · Push · Downtown Gym/ }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/more/logged/ls-1");
    await fireEvent.press(
      screen.getByRole("button", { name: "View all 14 sessions" }),
    );
    await waitFor(() =>
      expect(mockApi.request).toHaveBeenCalledWith(
        "/exercises/ex-bench/history?sessions=all",
        expect.anything(),
      ),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Set a goal" }));
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/goal-new?exerciseId=ex-bench&from=history",
    );
  });

  it("Free: the plain history and one Pro note; nothing withheld is shown", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view({
        ...FREE,
        trend: { ...FREE.trend, reps: BEST_SET_REPS },
      }),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="plan"
        />
      </Providers>,
    );
    expect(await screen.findByTestId("pro-note")).toBeTruthy();
    // Best e1RM and Rep records are locked tiles: never a number.
    const locked = screen.getAllByTestId("record-tile-locked");
    expect(locked).toHaveLength(2);
    expect(screen.getAllByText("Part of Pro")).toHaveLength(2);
    expect(
      screen.getByLabelText("Best estimated 1RM, part of Pro"),
    ).toBeTruthy();
    expect(screen.getByLabelText("Rep records, part of Pro")).toBeTruthy();
    expect(screen.queryByText(/234/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "All rep records" }),
    ).toBeNull();
    // The trend: e1RM and Weight locked, Reps (best set) selected and drawn.
    expect(
      screen.getByRole("button", { name: "Reps" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(screen.getByText("Reps (best set)")).toBeTruthy();
    expect(
      screen.getByText("2 sessions · reps of each session's best set"),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "e1RM, part of Pro" }),
    );
    expect(
      screen.getByText("The e1RM and weight trends are part of Pro."),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Weight, part of Pro" }),
    );
    expect(
      screen.getByText("The e1RM and weight trends are part of Pro."),
    ).toBeTruthy();
    expect(screen.queryByText("Next time")).toBeNull();
    expect(screen.queryByText("Progress")).toBeNull();
    expect(screen.queryByText("Hold")).toBeNull();
    expect(screen.getByText("185 × 8 · 8 · 7")).toBeTruthy();
  });

  it("Free on an older server (no reps for a loaded lift): the locked e1RM", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view(FREE),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="plan"
        />
      </Providers>,
    );
    expect(
      await screen.findByText("The e1RM and weight trends are part of Pro."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reps" })).toBeNull();
    expect(screen.queryByText(/234/)).toBeNull();
  });

  it("bodyweight: one Most reps tile and the Reps trend without segments", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view(BODYWEIGHT),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="history"
        />
      </Providers>,
    );
    expect(
      await screen.findByLabelText("Most reps in a set, 12 reps, Nov 18"),
    ).toBeTruthy();
    expect(screen.getAllByTestId("record-tile")).toHaveLength(1);
    expect(screen.queryByTestId("record-tile-locked")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reps" })).toBeNull();
    expect(screen.queryByRole("button", { name: /e1RM/ })).toBeNull();
    expect(
      screen.getByText("2 sessions · most reps in a working set"),
    ).toBeTruthy();
    // In the History stack a session opens the record there.
    await fireEvent.press(
      screen.getByRole("button", { name: /^Nov 18 · Push · Downtown Gym/ }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/history/ls-1");
  });

  it("over a workout, goal rows aren't links and Set a goal links nowhere else (review 5b)", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": {
        history: PRO,
        goals: {
          active: {
            goalId: "g-1",
            exerciseId: "ex-bench",
            exerciseName: "Barbell Bench Press",
            exerciseArchived: false,
            gymId: null,
            gymName: null,
            gymArchived: false,
            targetWeightLbs: 225,
            targetReps: 5,
            targetLabel: "225 lb × 5",
            createdAtIso: "2026-10-12T00:00:00.000Z",
            createdLabel: "Oct 12, 2026",
            percent: 85,
            targetE1rm: 263,
            best: null,
          },
          past: [],
          newGoalEligible: false,
          bodyweight: false,
        },
      },
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="root"
        />
      </Providers>,
    );
    expect(await screen.findByText("225 lb × 5")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /225 lb × 5/ })).toBeNull();
  });

  it("over a workout, session dates are plain text", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view(PRO),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="root"
        />
      </Providers>,
    );
    await screen.findByTestId("trend-card");
    expect(
      screen.queryByRole("button", { name: /^Nov 18 · Push · Downtown Gym/ }),
    ).toBeNull();
  });

  it("a machine switches gyms through the server's scopes", async () => {
    const machine: ExerciseHistoryDto = {
      ...PRO,
      gymVariable: true,
      scopes: [
        { key: "g-harbor", label: "Harbor Barbell", archived: false },
        { key: "g-down", label: "Downtown Gym (archived)", archived: true },
      ],
      selectedScope: {
        key: "g-harbor",
        label: "Harbor Barbell",
        archived: false,
      },
    };
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view(machine),
      "/exercises/ex-bench/history?scope=g-down": view({
        ...machine,
        selectedScope: machine.scopes[1],
      }),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="goals"
        />
      </Providers>,
    );
    const sheet = jest
      .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
      .mockImplementation((_opts, cb) => cb(1));
    await fireEvent.press(
      await screen.findByRole("button", { name: "Gym: Harbor Barbell" }),
    );
    expect(screen.getByText("Records and trend for this gym")).toBeTruthy();
    expect(sheet).toHaveBeenCalledWith(
      expect.objectContaining({
        options: ["Harbor Barbell", "Downtown Gym (archived)", "Cancel"],
      }),
      expect.any(Function),
    );
    expect(
      await screen.findByRole("button", {
        name: "Gym: Downtown Gym (archived)",
      }),
    ).toBeTruthy();
    sheet.mockRestore();
    // An archived gym is never preselected for a new goal.
    await fireEvent.press(screen.getByRole("button", { name: "Set a goal" }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/goal-new?exerciseId=ex-bench&from=history",
    );
  });

  it("no logged sets: one sentence, and the goals still show", async () => {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view({
        ...FREE,
        hasHistory: false,
        records: null,
        selectedScope: null,
        sessions: { rows: [], total: 0, showingAll: true },
        locked: null,
      }),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="more"
        />
      </Providers>,
    );
    expect(await screen.findByText("No sets logged yet.")).toBeTruthy();
    expect(screen.queryByText(/^Trend/)).toBeNull();
    expect(screen.getByText("Set a goal")).toBeTruthy();
  });
});

describe("the page's ? (Overload 2.0 A5 CX1, CX3)", () => {
  async function openPage(history: ExerciseHistoryDto) {
    serve({
      "/exercises/ex-bench": EXERCISE,
      "/exercises/ex-bench/history": view(history),
    });
    await render(
      <Providers>
        <ExerciseHistoryScreen
          exerciseId="ex-bench"
          initialScope={null}
          stack="more"
        />
      </Providers>,
    );
    await screen.findAllByText("Barbell Bench Press");
  }

  it("Pro: Next time's call has a ? that explains it as next time's call", async () => {
    await openPage(PRO);
    await screen.findByText("Try 190 lb next time (+5 lb)");
    const b = screen.getByTestId("help-button-exercise.call");
    expect(b.props.accessibilityLabel).toBe("Why this call?");
    await act(async () => fireEvent.press(b));
    const sheet = within(screen.getByTestId("help-sheet"));
    expect(sheet.getByTestId("call-help-action")).toHaveTextContent(
      "Try 190 lb next time (+5 lb)",
    );
    expect(sheet.getByTestId("call-help-evidence")).toHaveTextContent(
      "Top of 6–8 two sessions running.",
    );
    // Off the workout the sheet closes with Done, and nothing navigates.
    await act(async () =>
      fireEvent.press(sheet.getByRole("button", { name: "Done" })),
    );
    expect(screen.queryByTestId("help-sheet")).toBeNull();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("Free: no call, so no call ?; the page and trend ? remain", async () => {
    await openPage(FREE);
    await screen.findByTestId("pro-note");
    expect(screen.queryByTestId("help-button-exercise.call")).toBeNull();
    expect(screen.getByTestId("help-button-exercise.header")).toBeTruthy();
    expect(screen.getByTestId("help-button-exercise.trend")).toBeTruthy();
  });

  it("the header and the trend open their own articles", async () => {
    await openPage(PRO);
    expect(
      screen.getByTestId("help-button-exercise.header").props
        .accessibilityLabel,
    ).toBe("About this page");
    expect(
      screen.getByTestId("help-button-exercise.trend").props.accessibilityLabel,
    ).toBe("How e1RM is estimated");
  });

  it("a bodyweight lift's Reps trend has no e1RM ?", async () => {
    await openPage(BODYWEIGHT);
    await screen.findByLabelText("Most reps in a set, 12 reps, Nov 18");
    expect(screen.queryByTestId("help-button-exercise.trend")).toBeNull();
  });

  it("a single recurring workout's call names its plan range", () => {
    const one = {
      ...PRO,
      nextByWorkout: [
        {
          sessionName: "Push",
          repRange: { min: 6, max: 8 },
          next: PRO.next!,
        },
      ],
    } as unknown as ExerciseHistoryDto;
    const [line] = nextLines(one);
    expect(line.kind === "call" && line.repRange).toEqual({ min: 6, max: 8 });
    const [plain] = nextLines(PRO);
    expect(plain.kind === "call" && plain.repRange).toBeNull();
  });

  // A5 PR 4 review (RD-A5-109): the page's call carries no RIR qualifier,
  // so a Hold held at the limit must not get the plain Hold's words.
  const HELD_AT_LIMIT = {
    kind: "call" as const,
    tag: null,
    recommendation: {
      kind: "hold",
      tone: "quiet",
      action: "Stay at 185 lb next time",
      evidence: "Top of range, but a set was at 0 RIR",
    } as never,
    insufficientNote: null,
  };

  it("a Hold held at the limit gets the general words, never the plain Hold's", async () => {
    await openPage({ ...PRO, next: HELD_AT_LIMIT });
    await screen.findByText("Stay at 185 lb next time");
    await act(async () =>
      fireEvent.press(screen.getByTestId("help-button-exercise.call")),
    );
    const sheet = screen.getByTestId("help-sheet");
    expect(sheet).toHaveTextContent(
      plainHelpText(CALL_HELP.holdGeneral.explanation),
      { exact: false },
    );
    expect(sheet).not.toHaveTextContent(
      /Until then, the weight stays|once you reach the top/,
    );
  });

  it("with several recurring workouts each ? names its own line (RD-A5-112)", async () => {
    await openPage({
      ...PRO,
      next: null,
      nextByWorkout: [
        {
          sessionName: "Push",
          repRange: { min: 6, max: 8 },
          next: HELD_AT_LIMIT,
        },
        {
          sessionName: "Upper",
          repRange: { min: 5, max: 5 },
          next: HELD_AT_LIMIT,
        },
      ],
    });
    await screen.findAllByText("Stay at 185 lb next time");
    expect(
      screen
        .getAllByTestId("help-button-exercise.call")
        .map((b) => b.props.accessibilityLabel),
    ).toEqual([
      "Why this call? Push, 6–8 reps",
      "Why this call? Upper, 5 reps",
    ]);
  });
});
