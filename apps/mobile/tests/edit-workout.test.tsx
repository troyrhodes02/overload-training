/**
 * Workout Corrections & Recovery (OVE-320) on the iPhone: Edit workout. A
 * finished record offers Edit; the editor holds a draft and sends nothing
 * until Save, which is one keyed POST of the whole draft; Cancel with changes
 * asks first; a conflict says nothing was saved and offers Reload; the
 * Change sheet only changes the draft.
 */
import { Alert } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { HELP_CONTEXTS } from "@overload/shared/help/contextual";
import type {
  CorrectionContextDto,
  LoggedWorkoutDetailDto,
} from "@overload/shared/contracts/logging";
import type { LoggedWorkoutDetailViewDto } from "@overload/shared/contracts/views";
import { ApiError } from "../src/api/errors";
import { LoggedWorkoutScreen } from "../src/history/LoggedWorkoutScreen";
import { EditWorkoutScreen } from "../src/workout/EditWorkoutScreen";
import { Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => {
  const { createElement, Fragment } =
    jest.requireActual<typeof import("react")>("react");
  return {
    // The header's Cancel, Save, and Edit: render them.
    Stack: {
      Screen: ({
        options,
      }: {
        options?: {
          unstable_headerLeftItems?: (
            p: object,
          ) => { element?: import("react").ReactNode }[];
          unstable_headerRightItems?: (
            p: object,
          ) => { element?: import("react").ReactNode }[];
        };
      }) =>
        createElement(
          Fragment,
          null,
          options?.unstable_headerLeftItems?.({})[0]?.element,
          options?.unstable_headerRightItems?.({})[0]?.element,
        ),
    },
    get router() {
      return mockRouter;
    },
    useLocalSearchParams: () => ({}),
    useFocusEffect: () => {},
  };
});
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: "s", Warning: "w" },
  ImpactFeedbackStyle: { Light: "l" },
}));

type Opts = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
};
type Handler = (opts: Opts) => unknown;
function serve(routes: Record<string, unknown | Handler>) {
  mockApi.request.mockImplementation(async (raw: string, opts: Opts = {}) => {
    const r = routes[raw.replace(/\?fields=core$/, "")];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return typeof r === "function" ? (r as Handler)(opts) : r;
  });
}
const writes = () =>
  mockApi.request.mock.calls
    .filter(([, opts]) => opts?.method && opts.method !== "GET")
    .map(([path, opts]) => [opts.method, path, opts.body]);

const detail = (
  over: Partial<LoggedWorkoutDetailDto> = {},
): LoggedWorkoutDetailViewDto => ({
  detail: {
    loggedSessionId: "ls-1",
    kind: "planned",
    finished: true,
    sessionName: "Upper A",
    dateIso: "2026-12-04",
    dateLabel: "Thu, Dec 4",
    gymName: "Downtown Gym",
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
        plannedSets: 2,
        openEnded: false,
        primaryMuscle: "chest",
        sets: [
          {
            loggedSetId: "s-1",
            setNumber: 1,
            weightLbs: 185,
            reps: 8,
            rir: 2,
            extra: false,
          },
          {
            loggedSetId: "s-2",
            setNumber: 2,
            weightLbs: 185,
            reps: 8,
            rir: null,
            extra: false,
          },
        ],
      },
    ],
    ...over,
  },
  summary: null,
  goals: [],
});

const candidates = (): CorrectionContextDto => ({
  loggedExerciseId: "le-bench",
  loggedSessionId: "ls-1",
  finished: true,
  currentExerciseName: "Barbell Bench Press",
  currentMuscle: "chest",
  currentMuscleLabel: "Chest",
  loggedSetCount: 2,
  selectedMuscle: "chest",
  selectedMuscleLabel: "Chest",
  candidates: [
    {
      id: "ex-incline",
      name: "Incline Dumbbell Press",
      isFavorite: true,
      requiresExternalWeight: true,
    },
  ],
});

type AlertButton = { text: string; style?: string; onPress?: () => void };

async function openEditor() {
  await render(
    <Providers>
      <EditWorkoutScreen loggedSessionId="ls-1" />
    </Providers>,
  );
  await screen.findByText("Nothing changes until you save.");
}

const saveButton = () => screen.getByRole("button", { name: "Save changes" });

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe("Edit workout (OVE-320)", () => {
  it("a finished record offers Edit, which opens the editor", async () => {
    serve({ "/history/ls-1": detail() });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-1" inProgress={false} />
      </Providers>,
    );
    await fireEvent.press(
      await screen.findByRole("button", { name: "Edit workout" }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/workout/ls-1/edit");
    expect(
      screen.getByText(
        "Edit workout corrects exercises and adds sets. Nothing is deleted.",
      ),
    ).toBeTruthy();
  });

  it("History tags an exercise added to a planned workout, read once (A3b)", async () => {
    const base = detail().detail;
    serve({
      "/history/ls-1": detail({
        exercises: [
          ...base.exercises,
          {
            ...base.exercises[0]!,
            loggedExerciseId: "le-curl",
            exerciseId: "ex-curl",
            performedName: "Hammer Curl",
            plannedName: "Hammer Curl",
            openEnded: true,
            added: true,
          },
        ],
      }),
    });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-1" inProgress={false} />
      </Providers>,
    );
    await screen.findByText("Hammer Curl");
    const tags = screen.getAllByTestId("added-tag");
    expect(tags).toHaveLength(1);
    expect(tags[0]!.props.accessibilityLabel).toBe("Added to this workout");
  });

  it("a record without `finished` (an older server) offers no Edit", async () => {
    serve({ "/history/ls-1": detail({ finished: undefined }) });
    await render(
      <Providers>
        <LoggedWorkoutScreen loggedSessionId="ls-1" inProgress={false} />
      </Providers>,
    );
    await screen.findByText("Barbell Bench Press");
    expect(screen.queryByRole("button", { name: "Edit workout" })).toBeNull();
  });

  it("Save is off until something changes; Save sends the whole draft once, keyed, and closes", async () => {
    const post = jest.fn(() => ({ loggedSessionId: "ls-1", changed: true }));
    serve({ "/history/ls-1": detail(), "/workouts/ls-1/edits": post });
    await openEditor();
    expect(
      screen.getByText("Editing Upper A · Friday, December 4 · Downtown Gym"),
    ).toBeTruthy();
    expect(saveButton().props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.changeText(screen.getByLabelText("Set 2 reps"), "7");
    expect(saveButton().props.accessibilityState).toMatchObject({
      disabled: false,
    });
    await act(async () => {
      fireEvent.press(saveButton());
      fireEvent.press(saveButton()); // a double tap sends one request
    });
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    expect(writes()).toEqual([
      [
        "POST",
        "/workouts/ls-1/edits",
        {
          edits: [
            {
              kind: "edit_set",
              loggedSetId: "s-2",
              weightLbs: 185,
              reps: 7,
              rir: null,
            },
          ],
        },
      ],
    ]);
    const headers = mockApi.request.mock.calls.find(
      ([path]) => path === "/workouts/ls-1/edits",
    )![1].headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toMatch(/^ovl-/);
  });

  it("Cancel with changes asks first; Keep editing sends nothing and stays", async () => {
    serve({ "/history/ls-1": detail() });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await openEditor();
    await fireEvent.changeText(screen.getByLabelText("Set 1 reps"), "9");
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(alert).toHaveBeenCalledWith(
      "Discard your changes?",
      "Nothing you changed here will be saved.",
      expect.any(Array),
    );
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    expect(buttons.map((b) => [b.text, b.style])).toEqual([
      ["Keep editing", "cancel"],
      ["Discard changes", "destructive"],
    ]);
    expect(mockRouter.back).not.toHaveBeenCalled();
    await act(async () => buttons[1]!.onPress?.());
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(writes()).toEqual([]);
  });

  it("Cancel with no changes closes at once", async () => {
    serve({ "/history/ls-1": detail() });
    const alert = jest.spyOn(Alert, "alert");
    await openEditor();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(alert).not.toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it("a conflict says nothing was saved, keeps the draft, and Reload starts over from the server", async () => {
    // The record another device changed: a third set is there on Reload.
    let reads = 0;
    const latest = detail();
    latest.detail.exercises[0]!.sets.push({
      loggedSetId: "s-3",
      setNumber: 3,
      weightLbs: 175,
      reps: 9,
      rir: null,
      extra: true,
    });
    serve({
      "/history/ls-1": () => (++reads === 1 ? detail() : latest),
      "/workouts/ls-1/edits": new ApiError(
        "conflict",
        "That set is already logged.",
        409,
        { setNumber: "Already logged." },
      ),
    });
    await openEditor();
    await fireEvent.changeText(screen.getByLabelText("Set 2 reps"), "7");
    await fireEvent.press(saveButton());
    expect(
      await screen.findByText(
        "This workout changed somewhere else. Nothing was saved. Reload to see the latest, then make your changes again.",
      ),
    ).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Set 2 reps").props.value).toBe("7");
    await fireEvent.press(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Set 2 reps").props.value).toBe("8"),
    );
    // Rebuilt from the record as it is now (review finding 2).
    expect(screen.getByLabelText("Set 3 reps").props.value).toBe("9");
  });

  it("a refusal that isn't a taken set number says its own reason, with no Reload", async () => {
    serve({
      "/history/ls-1": detail(),
      "/workouts/ls-1/edits": new ApiError(
        "conflict",
        "Incline Dumbbell Press is already in this workout.",
        409,
      ),
    });
    await openEditor();
    await fireEvent.changeText(screen.getByLabelText("Set 2 reps"), "7");
    await fireEvent.press(saveButton());
    expect(
      await screen.findByText(
        "Incline Dumbbell Press is already in this workout. Nothing was saved.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reload" })).toBeNull();
  });

  it("after a change in the draft, the sheet offers the original back (review finding 4)", async () => {
    serve({
      "/history/ls-1": detail(),
      "/logged-exercises/le-bench/correction-candidates": candidates(),
    });
    await openEditor();
    const change = () =>
      fireEvent.press(
        screen.getByRole("button", {
          name: /^Change exercise: /,
        }),
      );
    await change();
    await fireEvent.press(
      await screen.findByRole("button", {
        name: "Incline Dumbbell Press, favorite",
      }),
    );
    await screen.findByText("Changed from Barbell Bench Press");
    await change();
    await fireEvent.press(
      await screen.findByRole("button", { name: "Barbell Bench Press" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Changed from Barbell Bench Press")).toBeNull(),
    );
    expect(saveButton().props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it("Change only changes the draft; the sheet says how many sets move", async () => {
    serve({
      "/history/ls-1": detail(),
      "/logged-exercises/le-bench/correction-candidates": candidates(),
    });
    await openEditor();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Change exercise: Barbell Bench Press",
      }),
    );
    expect(await screen.findByText("2 logged sets move with it")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Incline Dumbbell Press, favorite" }),
    );
    expect(
      await screen.findByText("Changed from Barbell Bench Press"),
    ).toBeTruthy();
    expect(writes()).toEqual([]);
    expect(saveButton().props.accessibilityState).toMatchObject({
      disabled: false,
    });
  });

  it("Add set gives the next set number; an empty new row alone changes nothing", async () => {
    serve({ "/history/ls-1": detail() });
    await openEditor();
    await fireEvent.press(
      screen.getByRole("button", { name: "Add set to Barbell Bench Press" }),
    );
    expect(screen.getByLabelText("Set 3 reps")).toBeTruthy();
    expect(saveButton().props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByRole("button", { name: "Remove set 3" }));
    expect(screen.queryByLabelText("Set 3 reps")).toBeNull();
  });

  it("a Wing-It workout offers Add exercise", async () => {
    serve({ "/history/ls-1": detail({ kind: "wing_it" }) });
    await openEditor();
    expect(screen.getByRole("button", { name: "Add exercise" })).toBeTruthy();
  });

  it("a finished planned workout offers Add exercise too (A3b)", async () => {
    serve({ "/history/ls-1": detail({ kind: "planned" }) });
    await openEditor();
    expect(screen.getByRole("button", { name: "Add exercise" })).toBeTruthy();
  });
});

describe("Edit workout help (Overload 2.0 A5 CX3)", () => {
  it("the editing note's ? explains Edit workout and leaves the draft alone", async () => {
    serve({ "/history/ls-1": detail() });
    await openEditor();
    const b = screen.getByTestId("help-button-history.editWorkout");
    expect(b.props.accessibilityLabel).toBe(
      HELP_CONTEXTS["history.editWorkout"].label,
    );
    await act(async () => fireEvent.press(b));
    const sheet = screen.getByTestId("help-sheet");
    await act(async () =>
      fireEvent.press(within(sheet).getByRole("button", { name: "Close" })),
    );
    expect(screen.queryByTestId("help-sheet")).toBeNull();
    expect(screen.getByText("Nothing changes until you save.")).toBeTruthy();
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(
      mockApi.request.mock.calls.filter(
        ([, o]) => o?.method && o.method !== "GET",
      ),
    ).toEqual([]);
  });
});
