/**
 * Workout Corrections & Recovery (OVE-319) on the iPhone: Change exercise
 * for a card whose sets are logged. The card's More sheet opens it; choosing
 * an exercise asks first (RD-8: both names and the set count, sets kept as
 * logged); Cancel sends nothing; "Change exercise" sends one PUT and closes on
 * its 200; a refusal keeps the picker open and says why.
 */
import { ActionSheetIOS, Alert } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { helpArticle } from "@overload/shared/help/catalog";
import { HELP_CONTEXTS } from "@overload/shared/help/contextual";
import type { CorrectionContextDto } from "@overload/shared/contracts/logging";
import { ApiError } from "../src/api/errors";
import { ChangeExerciseScreen } from "../src/workout/ChangeExerciseScreen";
import { WorkoutScreen } from "../src/workout/WorkoutScreen";
import { Providers } from "./harness";
import { card, view, workout } from "./fixtures/workout";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
// The header's right item, kept for the A5 "?" checks (still drawn as nothing).
let mockHeaderRight: React.ReactNode = null;
jest.mock("expo-router", () => ({
  Stack: {
    Screen: ({
      options,
    }: {
      options?: {
        unstable_headerRightItems?: (
          p: object,
        ) => { element?: React.ReactNode }[];
      };
    }) => {
      mockHeaderRight =
        options?.unstable_headerRightItems?.({})[0]?.element ?? null;
      return null;
    },
  },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: "s", Warning: "w" },
  ImpactFeedbackStyle: { Light: "l" },
}));

type Handler = (opts: { method?: string; body?: unknown }) => unknown;
function serve(routes: Record<string, unknown | Handler>) {
  mockApi.request.mockImplementation(
    async (raw: string, opts: { method?: string; body?: unknown } = {}) => {
      const r = routes[raw.replace(/\?fields=core$/, "")];
      if (r === undefined) throw new ApiError("not_found", "nope", 404);
      if (r instanceof Error) throw r;
      return typeof r === "function" ? (r as Handler)(opts) : r;
    },
  );
}

const writes = () =>
  mockApi.request.mock.calls
    .filter(([, opts]) => opts?.method && opts.method !== "GET")
    .map(([path, opts]) => [opts.method, path, opts.body]);

const CANDIDATES = "/logged-exercises/le-bench/correction-candidates";
const CORRECTION = "/logged-exercises/le-bench/correction";

const context = (
  over: Partial<CorrectionContextDto> = {},
): CorrectionContextDto => ({
  loggedExerciseId: "le-bench",
  loggedSessionId: "ls-1",
  finished: false,
  currentExerciseName: "Barbell Bench Press",
  currentMuscle: "chest",
  currentMuscleLabel: "Chest",
  loggedSetCount: 3,
  selectedMuscle: "chest",
  selectedMuscleLabel: "Chest",
  candidates: [
    { id: "ex-incline", name: "Incline Dumbbell Press", isFavorite: true },
    { id: "ex-machine", name: "Chest Press Machine", isFavorite: false },
  ],
  ...over,
});

type AlertButton = { text: string; style?: string; onPress?: () => void };

async function openChange() {
  await render(
    <Providers>
      <ChangeExerciseScreen
        loggedSessionId="ls-1"
        loggedExerciseId="le-bench"
      />
    </Providers>,
  );
  await screen.findByText("Instead of Barbell Bench Press");
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe("Change exercise (OVE-319)", () => {
  it("Correct on a card with logged sets opens Change exercise for that occurrence", async () => {
    const sheet = jest
      .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
      .mockImplementation(() => {});
    serve({
      "/workouts/ls-1": view(
        workout({
          exercises: [
            card({
              sets: [1, 2, 3].map((n) => ({
                setNumber: n,
                loggedSetId: `set-${n}`,
                weightLbs: 255,
                reps: 5,
                rir: null,
                saved: true,
                extra: false,
              })),
            }),
          ],
        }),
      ),
    });
    await render(
      <Providers>
        <WorkoutScreen loggedSessionId="ls-1" />
      </Providers>,
    );
    // A3 (RD-A3-15): Correct is the card's own action now, not in More.
    await fireEvent.press(
      await screen.findByRole("button", { name: "Correct exercise" }),
    );
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith(
        "/workout/ls-1/change?loggedExerciseId=le-bench",
      ),
    );
    expect(sheet).not.toHaveBeenCalled();
  });

  it("says what it replaces and how many sets move", async () => {
    serve({ [CANDIDATES]: context() });
    await openChange();
    expect(screen.getByText("3 logged sets move with it")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Incline Dumbbell Press, favorite" }),
    ).toBeTruthy();
  });

  it("choosing asks first, naming both exercises and the set count; Cancel sends nothing", async () => {
    serve({ [CANDIDATES]: context() });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await openChange();
    await fireEvent.press(
      screen.getByRole("button", { name: "Incline Dumbbell Press, favorite" }),
    );
    expect(alert).toHaveBeenCalledWith(
      "Change Barbell Bench Press to Incline Dumbbell Press?",
      "Your 3 logged sets move to Incline Dumbbell Press. Weights, reps, RIR, and times stay exactly as logged.",
      expect.any(Array),
    );
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    expect(buttons.map((b) => [b.text, b.style])).toEqual([
      ["Cancel", "cancel"],
      ["Change exercise", undefined],
    ]);
    await act(async () => buttons[0]!.onPress?.());
    expect(writes()).toEqual([]);
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("Change exercise sends one PUT and closes on its 200", async () => {
    const put = jest.fn(() => ({
      loggedExerciseId: "le-bench",
      exerciseId: "ex-incline",
      changed: true,
      movedSets: 3,
    }));
    serve({
      [CANDIDATES]: context(),
      [CORRECTION]: put,
      "/workouts/ls-1": view(),
    });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await openChange();
    await fireEvent.press(
      screen.getByRole("button", { name: "Incline Dumbbell Press, favorite" }),
    );
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => {
      buttons[1]!.onPress?.();
      buttons[1]!.onPress?.(); // a double tap sends one request
    });
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(writes()).toEqual([
      ["PUT", CORRECTION, { exerciseId: "ex-incline" }],
    ]);
  });

  it("a refusal keeps the picker open and says why", async () => {
    serve({
      [CANDIDATES]: context(),
      [CORRECTION]: new ApiError(
        "validation_error",
        "Choose an exercise logged the same way (with weight, or bodyweight).",
        400,
      ),
    });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await openChange();
    await fireEvent.press(
      screen.getByRole("button", { name: "Chest Press Machine" }),
    );
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => buttons[1]!.onPress?.());
    expect(
      await screen.findByText(
        "Choose an exercise logged the same way (with weight, or bodyweight).",
      ),
    ).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("with nothing logged, choosing changes it straight away (nothing moves)", async () => {
    serve({
      [CANDIDATES]: context({ loggedSetCount: 0 }),
      [CORRECTION]: {
        loggedExerciseId: "le-bench",
        exerciseId: "ex-machine",
        changed: true,
        movedSets: 0,
      },
      "/workouts/ls-1": view(),
    });
    const alert = jest.spyOn(Alert, "alert");
    await openChange();
    await fireEvent.press(
      screen.getByRole("button", { name: "Chest Press Machine" }),
    );
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(alert).not.toHaveBeenCalled();
  });
});

describe("Change exercise help (Overload 2.0 A5 CX3)", () => {
  it("the header's ? explains Correct over the picker", async () => {
    serve({ [CANDIDATES]: context() });
    await openChange();
    await screen.findByText("Instead of Barbell Bench Press");
    const header = mockHeaderRight;
    expect(header).toBeTruthy();
    await render(<Providers>{header}</Providers>);
    const b = screen.getByTestId("help-button-workout.correct");
    expect(b.props.accessibilityLabel).toBe(
      HELP_CONTEXTS["workout.correct"].label,
    );
    await act(async () => fireEvent.press(b));
    const sheet = within(screen.getByTestId("help-sheet"));
    await act(async () => {
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(
      sheet.getByRole("header", {
        name: helpArticle(HELP_CONTEXTS["workout.correct"].articleId, "ios")!
          .title,
      }),
    ).toBeTruthy();
    expect(
      sheet.getByRole("button", { name: "Read the full guide" }),
    ).toBeTruthy();
    expect(sheet.getByRole("button", { name: "Close" })).toBeTruthy();
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});
