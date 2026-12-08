/**
 * Overload 2.0 A3 workout on iPhone (design §9, spec §9): the inline set
 * editor's steppers and step chip (OD-13, RD-A3-11..13), the pinned Log set
 * bar and its forward action, the actions row (RD-A3-15), Up next, All
 * exercises, Previous/Next as VoiceOver actions, the swipe's rules, and the
 * Layered summary header. Every write still goes through the same API calls.
 */
import { ActionSheetIOS, Alert } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import type { LoggedSetDto } from "@overload/shared/contracts/views";
import { ApiError } from "../src/api/errors";
import { claimsSwipe, swipeOutcome } from "../src/workout/card-swipe";
import { moreActions } from "../src/workout/exercise-actions";
import { stepSheetOptions } from "../src/workout/StepChip";
import { SummaryScreen } from "../src/workout/SummaryScreen";
import { forwardAction, WorkoutScreen } from "../src/workout/WorkoutScreen";
import { card, rows, view, workout } from "./fixtures/workout";
import { autoConfirmFinish, Providers } from "./harness";
import {
  cardTitle,
  closeAllExercises,
  goNext,
  goPrevious,
  openAllExercises,
} from "./workout-nav";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
  dismissAll: jest.fn(),
};
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: "s", Warning: "w" },
  ImpactFeedbackStyle: { Light: "l" },
}));

type Handler = (opts: { method?: string; body?: unknown }) => unknown;
function serve(routes: Record<string, unknown | Handler>) {
  mockApi.request.mockImplementation(
    async (raw: string, opts: { method?: string; body?: unknown } = {}) => {
      const path = raw.replace(/\?fields=core$/, "");
      const r = routes[path];
      if (r === undefined) throw new ApiError("not_found", "nope", 404);
      if (r instanceof Error) throw r;
      return typeof r === "function" ? (r as Handler)(opts) : r;
    },
  );
}

const writes = () =>
  mockApi.request.mock.calls
    .filter(([, o]) => o?.method)
    .map(([p, o]) => [o.method, p, o.body]);

const savedRows = (n: number, weightLbs = 255, reps = 5) =>
  rows(n).map((r, i) => ({
    ...r,
    loggedSetId: `s${i + 1}`,
    weightLbs,
    reps,
    saved: true,
  }));

const ROW = card({
  loggedExerciseId: "le-row",
  performedExerciseName: "Seated Cable Row",
  plannedExerciseName: "Seated Cable Row",
  equipmentType: "machine",
  suggestedWeightLbs: 140,
  plannedRepRange: { min: 8, max: 12 },
});

async function open(first = "Barbell Bench Press") {
  await render(
    <Providers>
      <WorkoutScreen loggedSessionId="ls-1" />
    </Providers>,
  );
  await screen.findByRole("header", { name: first });
}

const weightBox = () => screen.getByLabelText(/^Set \d+ weight in pounds$/);
const repsBox = () => screen.getByLabelText(/^Set \d+ reps$/);
const bar = () => screen.getByTestId("log-set-bar");
const barButton = () => within(bar()).getByRole("button");

let finishConfirm: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  finishConfirm = autoConfirmFinish();
});
afterEach(() => {
  finishConfirm.mockRestore();
  jest.restoreAllMocks();
});

describe("the steppers and the step chip (OD-13, RD-A3-11..13)", () => {
  it("lists the equipment's steps with the current one ticked, then Cancel", () => {
    expect(stepSheetOptions("machine", 10)).toEqual({
      steps: [5, 10, 15, 20],
      options: ["5 lb", "10 lb ✓", "15 lb", "20 lb", "Cancel"],
    });
    // An older server sends no equipment: the free-bar steps.
    expect(stepSheetOptions(undefined, 5).options).toEqual([
      "2.5 lb",
      "5 lb ✓",
      "10 lb",
      "Cancel",
    ]);
  });

  it("− and + move the offered weight by the step and save nothing", async () => {
    serve({ "/workouts/ls-1": view() });
    await open();
    expect(weightBox().props.value).toBe("255");
    expect(
      screen.getByRole("button", { name: "Weight step, 5 pounds" }),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Increase weight by 5 pounds" }),
    );
    expect(weightBox().props.value).toBe("260");
    await fireEvent.press(
      screen.getByRole("button", { name: "Decrease weight by 5 pounds" }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Decrease weight by 5 pounds" }),
    );
    expect(weightBox().props.value).toBe("250");
    expect(writes()).toEqual([]);
  });

  it("the chip changes the step, never the weight, and the step stays with its exercise", async () => {
    const sheet = jest
      .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
      .mockImplementation((options, callback) =>
        callback(options.options.indexOf("10 lb")),
      );
    serve({ "/workouts/ls-1": view(workout({ exercises: [card(), ROW] })) });
    await open();
    await fireEvent.press(
      screen.getByRole("button", { name: "Weight step, 5 pounds" }),
    );
    expect(sheet.mock.calls[0]![0]).toMatchObject({
      title: "Step for − and +",
      cancelButtonIndex: 3,
    });
    expect(weightBox().props.value).toBe("255");
    await fireEvent.press(
      screen.getByRole("button", { name: "Increase weight by 10 pounds" }),
    );
    expect(weightBox().props.value).toBe("265");
    // A machine starts at its own suggested step.
    await goNext();
    await screen.findByRole("header", { name: "Seated Cable Row" });
    expect(
      screen.getByRole("button", { name: "Weight step, 10 pounds" }),
    ).toBeTruthy();
    sheet.mockImplementation((options, callback) =>
      callback(options.options.indexOf("5 lb")),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Weight step, 10 pounds" }),
    );
    expect(
      screen.getByRole("button", { name: "Weight step, 5 pounds" }),
    ).toBeTruthy();
    // Back on the bench, its own choice is still there.
    await goPrevious();
    await screen.findByRole("header", { name: "Barbell Bench Press" });
    expect(
      screen.getByRole("button", { name: "Weight step, 10 pounds" }),
    ).toBeTruthy();
  });

  it("reps are never pre-filled; + starts at the bottom of the range, − can't go below 1", async () => {
    serve({ "/workouts/ls-1": view() });
    await open();
    expect(repsBox().props.value).toBe("");
    const fewer = screen.getByRole("button", { name: "One rep fewer" });
    expect(fewer.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "One rep more" }));
    expect(repsBox().props.value).toBe("3");
    await fireEvent.press(screen.getByRole("button", { name: "One rep more" }));
    expect(repsBox().props.value).toBe("4");
    await fireEvent.press(
      screen.getByRole("button", { name: "One rep fewer" }),
    );
    expect(repsBox().props.value).toBe("3");
    expect(writes()).toEqual([]);
  });
});

describe("the pinned Log set bar (design §9.7)", () => {
  const stored = (over: Partial<LoggedSetDto>): LoggedSetDto => ({
    id: "set-1",
    loggedExerciseId: "le-bench",
    setNumber: 1,
    weightLbs: 255,
    reps: 5,
    rir: null,
    createdAt: "2026-11-14T15:00:00.000Z",
    updatedAt: "2026-11-14T15:00:00.000Z",
    ...over,
  });

  it("names the set, shows the value once there is one, and saves the card's set", async () => {
    serve({
      "/workouts/ls-1": view(),
      "/logged-exercises/le-bench/sets/1": ({ body }: { body?: unknown }) =>
        stored(body as Partial<LoggedSetDto>),
    });
    await open();
    expect(barButton().props.accessibilityLabel).toBe("Log set 1");
    expect(within(bar()).getByText("Log set 1")).toBeTruthy();
    await fireEvent.changeText(repsBox(), "5");
    expect(within(bar()).getByText("Log set 1  |  255 × 5")).toBeTruthy();
    // VoiceOver: "Log set 1, 255 pounds for 5 reps".
    expect(barButton().props.accessibilityLabel).toBe("Log set 1");
    expect(barButton().props.accessibilityValue).toEqual({
      text: "255 pounds for 5 reps",
    });
    await fireEvent.press(barButton());
    await waitFor(() =>
      expect(writes()).toEqual([
        [
          "PUT",
          "/logged-exercises/le-bench/sets/1",
          { weightLbs: 255, reps: 5 },
        ],
      ]),
    );
  });

  it("with the card done it goes to Up next, and on the last one it finishes", async () => {
    const complete = jest.fn(() => ({
      loggedSessionId: "ls-1",
      status: "complete",
    }));
    const done = card({ sets: savedRows(3) });
    serve({
      "/workouts/ls-1": view(
        workout({
          exercises: [done, { ...ROW, sets: savedRows(3, 140, 10) }],
        }),
      ),
      "/workouts/ls-1/complete": complete,
    });
    // Everything is logged, so it opens on the last card: Finish.
    await open("Seated Cable Row");
    expect(barButton().props.accessibilityLabel).toBe("Finish workout");
    await fireEvent.press(barButton());
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/workout/ls-1/summary"),
    );
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it("names the next exercise to log when this one is done", () => {
    const list = [card({ sets: savedRows(3) }), ROW];
    expect(forwardAction(list, 0, false)).toEqual({
      kind: "next",
      index: 1,
      label: "Next: Seated Cable Row",
    });
    // Nothing left to log: Finish. Wing-It has no plan to follow.
    expect(forwardAction([list[0]!], 0, false)).toEqual({ kind: "finish" });
    expect(forwardAction(list, 0, true)).toEqual({ kind: "finish" });
  });
});

describe("the actions row (RD-A3-15)", () => {
  it("before a set: Swap and Didn't do apply, Correct says why not, Add exercise (A3b)", async () => {
    serve({ "/workouts/ls-1": view() });
    await open();
    const row = within(screen.getByTestId("exercise-actions"));
    expect(
      row.getAllByRole("button").map((b) => b.props.accessibilityLabel),
    ).toEqual([
      "Swap exercise",
      "Correct exercise",
      "Didn't do this exercise",
      "Add exercise",
    ]);
    expect(row.getByText("Didn't do")).toBeTruthy();
    const correct = row.getByRole("button", { name: "Correct exercise" });
    expect(correct.props.accessibilityState.disabled).toBe(true);
    expect(correct.props.accessibilityHint).toBe(
      "Correct is for an exercise with logged sets. Use Swap before the first set.",
    );
    await fireEvent.press(correct);
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(
      row.getByRole("button", { name: "Swap exercise" }).props
        .accessibilityState.disabled,
    ).toBe(false);
  });

  it("More keeps About, and fewer sets once some are logged short of the plan", () => {
    const inProgress = { status: "in_progress" as const };
    expect(moreActions(card(), inProgress)).toEqual(["details"]);
    expect(
      moreActions(
        card({ sets: [...savedRows(1), ...rows(3).slice(1)] }),
        inProgress,
      ),
    ).toEqual(["details", "fewer_sets"]);
    expect(moreActions(card({ sets: savedRows(3) }), inProgress)).toEqual([
      "details",
    ]);
  });
});

describe("moving between exercises (design §9.2, §9.6)", () => {
  it("Up next names the next exercise with its target and offer, and opens it", async () => {
    serve({ "/workouts/ls-1": view(workout({ exercises: [card(), ROW] })) });
    await open();
    const up = screen.getByRole("button", {
      name: "Up next, Seated Cable Row, 3 × 8–12 · 140 lb last time",
    });
    await fireEvent.press(up);
    expect(
      await screen.findByRole("header", { name: "Seated Cable Row" }),
    ).toBeTruthy();
    expect(screen.getByText("Exercise 2 of 2")).toBeTruthy();
    // OVE-340: the last card never wraps back to exercise 1. It says the
    // workout ends here and what is still to log, and All exercises goes
    // back; it never finishes on its own.
    expect(screen.queryByRole("button", { name: /^Up next/ })).toBeNull();
    const end = screen.getByTestId("end-of-workout");
    expect(within(end).getByText("End of workout")).toBeTruthy();
    expect(
      within(end).getByText(
        "1 other exercise still has sets to log: Barbell Bench Press. Go back from All exercises, or finish when you're ready.",
      ),
    ).toBeTruthy();
    await fireEvent.press(
      within(end).getByRole("button", { name: "Go back to an exercise" }),
    );
    expect(
      await screen.findByRole("button", {
        name: "1. Barbell Bench Press, 3 × 3–5, 0 of 3 sets",
      }),
    ).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  it("the last card with everything logged says so, and Finish is the next action", async () => {
    serve({
      "/workouts/ls-1": view(
        workout({
          exercises: [
            card({ sets: savedRows(3) }),
            { ...ROW, sets: savedRows(3, 140, 10) },
          ],
        }),
      ),
    });
    // Everything logged: it opens on the last card.
    await open("Seated Cable Row");
    const end = screen.getByTestId("end-of-workout");
    expect(
      within(end).getByText("Everything is logged. Finish when you're ready."),
    ).toBeTruthy();
    expect(within(end).queryByRole("button")).toBeNull();
    expect(barButton().props.accessibilityLabel).toBe("Finish workout");
    expect(writes()).toEqual([]);
  });

  it("VoiceOver's Previous and Next are on the card title, only where they go somewhere", async () => {
    serve({ "/workouts/ls-1": view(workout({ exercises: [card(), ROW] })) });
    await open();
    const names = () =>
      (cardTitle().props.accessibilityActions as { name: string }[]).map(
        (a) => a.name,
      );
    expect(names()).toEqual(["next"]);
    await goNext();
    await screen.findByRole("header", { name: "Seated Cable Row" });
    expect(names()).toEqual(["previous"]);
    await goPrevious();
    expect(
      await screen.findByRole("header", { name: "Barbell Bench Press" }),
    ).toBeTruthy();
  });

  it("All exercises lists each with its target and where it stands, and jumps", async () => {
    serve({
      "/workouts/ls-1": view(
        workout({
          exercises: [
            card({ sets: [...savedRows(1), ...rows(3).slice(1)] }),
            ROW,
          ],
        }),
      ),
    });
    await open();
    await openAllExercises();
    expect(
      screen.getByRole("button", {
        name: "1. Barbell Bench Press, 3 × 3–5, 1 of 3 sets, current",
      }).props.accessibilityState.selected,
    ).toBe(true);
    const second = screen.getByRole("button", {
      name: "2. Seated Cable Row, 3 × 8–12, 0 of 3 sets",
    });
    // A set is logged, so Finish is open here.
    expect(
      screen.getByRole("button", { name: "Finish workout" }).props
        .accessibilityState.disabled,
    ).toBe(false);
    await fireEvent.press(second);
    expect(
      await screen.findByRole("header", { name: "Seated Cable Row" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /^2\. Seated Cable Row/ }),
    ).toBeNull();
    // Closing without a choice changes nothing.
    await openAllExercises();
    await closeAllExercises();
    expect(
      screen.getByRole("header", { name: "Seated Cable Row" }),
    ).toBeTruthy();
    expect(writes()).toEqual([]);
  });
});

describe("review fixes (A3 workout independent review)", () => {
  it("typed values survive moving to another exercise and back", async () => {
    serve({ "/workouts/ls-1": view(workout({ exercises: [card(), ROW] })) });
    await open();
    await fireEvent.changeText(weightBox(), "262.5");
    await fireEvent.changeText(repsBox(), "4");
    await goNext();
    await screen.findByRole("header", { name: "Seated Cable Row" });
    await goPrevious();
    await screen.findByRole("header", { name: "Barbell Bench Press" });
    expect(weightBox().props.value).toBe("262.5");
    expect(repsBox().props.value).toBe("4");
    expect(writes()).toEqual([]);
  });

  it("Finish from All exercises asks over the open sheet; it closes only once answered", async () => {
    finishConfirm.mockRestore();
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    serve({
      "/workouts/ls-1": view(
        workout({
          exercises: [card({ sets: [...savedRows(1), ...rows(3).slice(1)] })],
        }),
      ),
    });
    await open();
    await openAllExercises();
    await fireEvent.press(
      screen.getByRole("button", { name: "Finish workout" }),
    );
    expect(alert).toHaveBeenCalledTimes(1);
    // Still open while the question is up.
    expect(
      screen.getByRole("button", { name: /^1\. Barbell Bench Press/ }),
    ).toBeTruthy();
    finishConfirm = alert;
  });
});

describe("the swipe's rules (design-system §8.3)", () => {
  it("claims a move only past 24 pt and more than 20° off vertical", () => {
    expect(claimsSwipe(24, 0)).toBe(false);
    expect(claimsSwipe(25, 0)).toBe(true);
    expect(claimsSwipe(-40, 10)).toBe(true);
    // Mostly vertical: the scroll view keeps it.
    expect(claimsSwipe(30, 100)).toBe(false);
  });

  it("pages past 35% of the width or on a flick, never past the ends", () => {
    const both = { previous: true, next: true };
    expect(swipeOutcome({ dx: -140, vx: 0 }, 390, both)).toBe(1);
    expect(swipeOutcome({ dx: 140, vx: 0 }, 390, both)).toBe(-1);
    expect(swipeOutcome({ dx: -100, vx: 0 }, 390, both)).toBe(0);
    expect(swipeOutcome({ dx: -60, vx: -1 }, 390, both)).toBe(1);
    expect(
      swipeOutcome({ dx: -200, vx: 0 }, 390, { previous: true, next: false }),
    ).toBe(0);
    expect(
      swipeOutcome({ dx: 200, vx: 0 }, 390, { previous: false, next: true }),
    ).toBe(0);
  });
});

describe("the summary header (design §9.8)", () => {
  it("shows the ring of logged sets against the plan, the title, and gym · date · sets", async () => {
    const set = (n: number, reps: number) => ({
      loggedSetId: `s${n}`,
      setNumber: n,
      weightLbs: 255,
      reps,
      rir: null,
      extra: false,
    });
    serve({
      "/history/ls-1": {
        detail: {
          loggedSessionId: "ls-1",
          sessionName: "Push",
          dateIso: "2026-11-14",
          dateLabel: "Sat, Nov 14",
          gymName: "Downtown Gym",
          exercises: [
            {
              loggedExerciseId: "a",
              exerciseId: "e",
              historyHref: "",
              performedName: "Barbell Bench Press",
              plannedName: "Barbell Bench Press",
              swapped: false,
              archived: false,
              skipped: false,
              requiresExternalWeight: true,
              plannedSets: 3,
              sets: [set(1, 5), set(2, 4)],
            },
            {
              loggedExerciseId: "b",
              exerciseId: "f",
              historyHref: "",
              performedName: "Lateral Raise",
              plannedName: "Lateral Raise",
              swapped: false,
              archived: false,
              skipped: true,
              requiresExternalWeight: true,
              plannedSets: 3,
              sets: [],
            },
          ],
        },
        summary: null,
        goals: [],
      },
    });
    await render(
      <Providers>
        <SummaryScreen loggedSessionId="ls-1" />
      </Providers>,
    );
    expect(
      await screen.findByRole("header", { name: "Push complete" }),
    ).toBeTruthy();
    expect(
      screen.getByText("Downtown Gym · Sat, Nov 14 · 2 sets"),
    ).toBeTruthy();
    // The skipped exercise isn't counted short.
    expect(screen.getByLabelText("2 of 3 sets logged")).toBeTruthy();
  });
});
