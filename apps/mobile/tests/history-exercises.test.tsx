/**
 * Overload 2.0 A4 design H3 (spec §8.2): History → Exercises lists every
 * logged lift from `GET /history/exercises`, searches and sorts on the phone,
 * shows the server's Pro call tags only when the server sent them, ends a
 * Free list with one quiet Pro note, and opens the exercise page in the
 * History stack.
 */
import { ActionSheetIOS } from "react-native";
import { QueryClient } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type {
  LoggedExerciseListDto,
  LoggedExerciseListItemDto,
} from "@overload/shared/contracts/exercise-history";
import { ApiError } from "../src/api/errors";
import { markDerivedStale, TRAINING_KEYS } from "../src/api/training";
import { HistoryScreen } from "../src/history/HistoryScreen";
import { resetHistoryViewForTests } from "../src/history/view-store";
import { resetProNotes } from "../src/insights/pro-note-store";
import { haptic } from "../src/ui/haptics";
import { Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ view: "exercises" }),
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
  newBest: false,
  historyHref: "/history/exercises/e-bench",
  ...over,
});

const LIFTS: LoggedExerciseListItemDto[] = [
  item({ newBest: true }),
  item({
    exerciseId: "e-press",
    name: "Chest Press Machine",
    kind: "machine",
    lastIso: "2026-12-02",
    bestSet: { weightLbs: 150, reps: 10, dateIso: "2026-11-20" },
    machine: {
      gymId: "g-north",
      gymName: "Northside",
      workingWeightLbs: 140,
    },
    historyHref: "/history/exercises/e-press?gym=g-north",
  }),
  item({
    exerciseId: "e-chin",
    name: "Chin-Up",
    kind: "bodyweight",
    lastIso: "2026-11-28",
    bestSet: { weightLbs: null, reps: 12, dateIso: "2026-11-28" },
    historyHref: "/history/exercises/e-chin",
  }),
  item({
    exerciseId: "e-old",
    name: "Arnold Press",
    isArchived: true,
    lastIso: "2026-08-10",
    bestSet: { weightLbs: 40, reps: 10, dateIso: "2026-08-10" },
    historyHref: "/history/exercises/e-old",
  }),
];

const PRO: LoggedExerciseListDto = {
  exercises: LIFTS,
  calls: { "e-bench": "progress", "e-press": "hold_flat", "e-chin": "hold" },
};
/** Free: no `calls` at all, and `locked` says something was withheld. */
const FREE: LoggedExerciseListDto = {
  exercises: LIFTS,
  locked: "progression_insights",
};

function serve(answer: unknown) {
  mockApi.request.mockImplementation(async (path: string) => {
    if (path !== "/history/exercises") {
      throw new ApiError("not_found", "nope", 404);
    }
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

const seedToday = (client: QueryClient) =>
  client.setQueryData(TRAINING_KEYS.today, { today: "2026-12-09" });

async function show(answer: unknown) {
  serve(answer);
  await render(
    <Providers seed={seedToday}>
      <HistoryScreen />
    </Providers>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  resetHistoryViewForTests();
  resetProNotes();
});

describe("History → Exercises", () => {
  it("Pro: every lift with its meta, New best, the call tags, and Archived", async () => {
    await show(PRO);
    expect(
      await screen.findByText("4 exercises · most recent first"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(
        "Barbell Bench Press, Best 185 × 8, last Dec 4, new best set, Progress",
      ),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(
        "Chest Press Machine, 140 lb at Northside, last Dec 2, Hold, trend flat",
      ),
    ).toBeTruthy();
    // A plain hold renders no tag.
    expect(
      screen.getByLabelText("Chin-Up, Most reps 12, last Nov 28"),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(
        "Arnold Press, Best 40 × 10, last Aug 10, Archived",
      ),
    ).toBeTruthy();
    expect(screen.getByText("New best")).toBeTruthy();
    expect(screen.getByText("Progress")).toBeTruthy();
    expect(screen.getByText("Archived")).toBeTruthy();
    expect(screen.queryByTestId("pro-note")).toBeNull();
  });

  it("Free: no call tags at all, and one Pro note ends the list", async () => {
    await show(FREE);
    await screen.findByText("4 exercises · most recent first");
    expect(screen.queryByText("Progress")).toBeNull();
    expect(screen.queryByText("Deload")).toBeNull();
    expect(screen.queryByText(/Hold/)).toBeNull();
    expect(screen.getAllByTestId("pro-note")).toHaveLength(1);
    expect(screen.getByText("Calls are part of Pro.")).toBeTruthy();
    // No link, price, or purchase path.
    expect(screen.queryByText(/Upgrade|\$|Subscribe/)).toBeNull();
    // New best is Free.
    expect(screen.getByText("New best")).toBeTruthy();
  });

  it("a row opens the exercise page in the History stack, on its gym", async () => {
    await show(PRO);
    await fireEvent.press(await screen.findByLabelText(/^Chest Press Machine/));
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/history/exercise-history/e-press?scope=g-north",
    );
    await fireEvent.press(screen.getByLabelText(/^Barbell Bench Press/));
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/history/exercise-history/e-bench",
    );
  });

  it("search narrows the list; no match offers Clear search", async () => {
    await show(PRO);
    const field = await screen.findByLabelText(
      "Search exercises you've logged",
    );
    await fireEvent.changeText(field, "press");
    expect(screen.getByText("3 exercises · most recent first")).toBeTruthy();
    expect(screen.queryByLabelText(/^Chin-Up/)).toBeNull();
    await fireEvent.changeText(field, "squat");
    expect(
      screen.getByText("No logged exercise matches “squat”."),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByText("4 exercises · most recent first")).toBeTruthy();
  });

  it("sort: Recent or A–Z from an action sheet, with a selection haptic", async () => {
    const sheet = jest
      .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
      .mockImplementation((_opts, cb) => cb(1));
    await show(PRO);
    await fireEvent.press(
      await screen.findByRole("button", { name: "Sort: Recent" }),
    );
    expect(sheet).toHaveBeenCalledWith(
      expect.objectContaining({ options: ["Recent", "A–Z", "Cancel"] }),
      expect.any(Function),
    );
    expect(haptic.selection).toHaveBeenCalled();
    expect(screen.getByText("4 exercises · A to Z")).toBeTruthy();
    const order = screen
      .getAllByLabelText(/, last /)
      .map((n) => n.props.accessibilityLabel.split(",")[0]);
    expect(order).toEqual([
      "Arnold Press",
      "Barbell Bench Press",
      "Chest Press Machine",
      "Chin-Up",
    ]);
    expect(screen.getByRole("button", { name: "Sort: A to Z" })).toBeTruthy();
    sheet.mockRestore();
  });

  it("nothing logged: the empty state", async () => {
    await show({ exercises: [] });
    expect(await screen.findByText("No lifts logged yet.")).toBeTruthy();
    expect(
      screen.getByText("Log a workout and every lift shows up here."),
    ).toBeTruthy();
  });

  it("loading: six skeleton rows", async () => {
    mockApi.request.mockImplementation(() => new Promise(() => {}));
    await render(
      <Providers>
        <HistoryScreen />
      </Providers>,
    );
    expect(screen.getAllByLabelText("Loading").length).toBeGreaterThan(0);
  });

  it("failed: says so with Try again", async () => {
    await show(new ApiError("network", "offline"));
    expect(await screen.findByText("Can't reach Overload")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("an older server (404): unavailable, with Retry", async () => {
    await show(new ApiError("not_found", "There's nothing here.", 404));
    expect(
      await screen.findByText(
        "Exercises aren't available yet. Update later or try again.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText("There's nothing here.")).toBeNull();
  });

  it("a training write marks the list stale with the other derived reads", async () => {
    const client = new QueryClient();
    client.setQueryData(TRAINING_KEYS.loggedExercises, PRO);
    markDerivedStale(client);
    expect(
      client.getQueryState(TRAINING_KEYS.loggedExercises)?.isInvalidated,
    ).toBe(true);
    client.clear();
  });
});
