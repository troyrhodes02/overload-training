/**
 * Pitch 21g design §6 (the card's insight block) and spec §7, §12: the call
 * is a SEPARATE read of the gated workout; it never fills the weight box,
 * never moves focus or the keyboard, never blocks a save, and a failed or
 * in-flight read never shows an older call. A Free account's card shows the
 * quiet Pro note with no link.
 */
import { goNext, goPrevious } from "./workout-nav";
import { Keyboard } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { QueryClient } from "@tanstack/react-query";
import type { OccurrenceProgressionDto } from "@overload/shared/contracts/progression";
import type {
  LoggedSetDto,
  WorkoutViewDto,
} from "@overload/shared/contracts/views";
import { ApiError } from "../src/api/errors";
import { invalidateInsights } from "../src/api/training";
import {
  dismissProNote,
  resetProNotes,
  useProNoteDismissed,
} from "../src/insights/pro-note-store";
import { clearAccountQueries } from "../src/api/queries";
import { WorkoutScreen } from "../src/workout/WorkoutScreen";
import { Providers } from "./harness";
import { card, view, workout } from "./fixtures/workout";
import {
  assertIphoneWords,
  IPHONE_PURCHASE_FORBIDDEN,
} from "@overload/shared/billing/iphone-words";
import { renderedText } from "./support/rendered-text";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: "s", Warning: "w" },
  ImpactFeedbackStyle: { Light: "l" },
}));

const ID = "ls-1";
const CORE = `/workouts/${ID}?fields=core`;
const FULL = `/workouts/${ID}`;

const twoCards = () =>
  workout({
    exercises: [
      card(),
      card({
        loggedExerciseId: "le-row",
        performedExerciseId: "ex-row",
        performedExerciseName: "Seated Cable Row",
        plannedExerciseName: "Seated Cable Row",
      }),
    ],
  });

const progress = (
  over: Partial<OccurrenceProgressionDto> = {},
): OccurrenceProgressionDto => ({
  loggedExerciseId: "le-bench",
  scheduledDeloadWeek: false,
  tag: "progress",
  rirEffect: null,
  suggestion: { lbs: 260, kind: "progress_increment" },
  historyHref: null,
  recommendation: {
    kind: "progress",
    tone: "strong",
    action: "Try 260 lb today (+5 lb)",
    evidence: "5 reps on every set, 2 sessions running",
  },
  locked: null,
  insufficientNote: null,
  ...over,
});

const locked = (loggedExerciseId: string): OccurrenceProgressionDto => ({
  loggedExerciseId,
  scheduledDeloadWeek: false,
  tag: null,
  rirEffect: null,
  suggestion: null,
  historyHref: null,
  recommendation: null,
  locked: "progression_insights",
  insufficientNote: null,
});

const withCalls = (
  calls: OccurrenceProgressionDto[],
  w = twoCards(),
): WorkoutViewDto => ({
  workout: w,
  progression: calls.map((p) => ({
    loggedExerciseId: p.loggedExerciseId,
    progression: p,
  })),
});

type Route = unknown | (() => unknown);
function serve(routes: Record<string, Route>) {
  mockApi.request.mockImplementation(async (path: string) => {
    const r = routes[path];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    const value = typeof r === "function" ? (r as () => unknown)() : r;
    if (value instanceof Error) throw value;
    return value;
  });
}

const requested = (path: string) =>
  mockApi.request.mock.calls.filter(([p]) => p === path).length;

let client: QueryClient;
async function open() {
  await render(
    <Providers seed={(c) => (client = c)}>
      <WorkoutScreen loggedSessionId={ID} />
    </Providers>,
  );
  await screen.findByText("Barbell Bench Press");
}

beforeEach(() => {
  jest.clearAllMocks();
  resetProNotes();
});

describe("a Pro account's card", () => {
  it("shows the server's chip and action; the evidence is one tap away", async () => {
    serve({ [CORE]: view(twoCards()), [FULL]: withCalls([progress()]) });
    await open();
    expect(await screen.findByText("Try 260 lb today (+5 lb)")).toBeTruthy();
    expect(screen.getByText("Progress")).toBeTruthy();
    expect(
      screen.queryByText("5 reps on every set, 2 sessions running"),
    ).toBeNull();
    const block = screen.getByLabelText("Progress: Try 260 lb today (+5 lb).");
    expect(block.props.accessibilityState).toMatchObject({ expanded: false });
    await fireEvent.press(block);
    expect(
      screen.getByText("5 reps on every set, 2 sessions running"),
    ).toBeTruthy();
    // Collapses again.
    await fireEvent.press(
      screen.getByLabelText(
        "Progress: Try 260 lb today (+5 lb). 5 reps on every set, 2 sessions running",
      ),
    );
    expect(
      screen.queryByText("5 reps on every set, 2 sessions running"),
    ).toBeNull();
  });

  it("the suggestion never fills the weight box (RD-8): it keeps the trusted 255", async () => {
    serve({ [CORE]: view(twoCards()), [FULL]: withCalls([progress()]) });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    expect(screen.getByLabelText("Set 1 weight in pounds").props.value).toBe(
      "255",
    );
  });

  it("a hold has no chip, and VoiceOver still hears 'Hold'", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([
        progress({
          tag: null,
          suggestion: null,
          recommendation: {
            kind: "hold",
            tone: "quiet",
            action: "Stay at 255 lb today",
            evidence: "Last time: 5, 5, 4 of 3–5",
          },
        }),
      ]),
    });
    await open();
    expect(
      await screen.findByLabelText("Hold: Stay at 255 lb today."),
    ).toBeTruthy();
    expect(screen.queryByText("Progress")).toBeNull();
    expect(screen.queryByText("Deload")).toBeNull();
  });

  it("not enough history is the server's own sentence", async () => {
    const note = "Not enough history yet: 1 of 2 complete sessions.";
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([
        progress({
          tag: null,
          suggestion: null,
          recommendation: null,
          insufficientNote: note,
        }),
      ]),
    });
    await open();
    expect(await screen.findByText(note)).toBeTruthy();
  });

  it("the evidence choice is remembered per exercise across Next and Previous", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([progress(), progress({ loggedExerciseId: "le-row" })]),
    });
    await open();
    await fireEvent.press(
      await screen.findByLabelText("Progress: Try 260 lb today (+5 lb)."),
    );
    await goNext();
    await screen.findByText("Seated Cable Row");
    expect(
      screen.queryByText("5 reps on every set, 2 sessions running"),
    ).toBeNull();
    await goPrevious();
    expect(
      await screen.findByText("5 reps on every set, 2 sessions running"),
    ).toBeTruthy();
  });
});

describe("the call never gets in the way of logging", () => {
  it("loading and tapping the call never dismiss the keyboard", async () => {
    const dismiss = jest.spyOn(Keyboard, "dismiss");
    serve({ [CORE]: view(twoCards()), [FULL]: withCalls([progress()]) });
    await open();
    const block = await screen.findByLabelText(
      "Progress: Try 260 lb today (+5 lb).",
    );
    await fireEvent.press(block);
    expect(dismiss).not.toHaveBeenCalled();
    dismiss.mockRestore();
  });

  it("a call that arrives late leaves typed numbers alone", async () => {
    let answer!: (v: WorkoutViewDto) => void;
    serve({
      [CORE]: view(twoCards()),
      [FULL]: () => new Promise<WorkoutViewDto>((r) => (answer = r)),
    });
    await open();
    expect(screen.getByTestId("insight-loading")).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText("Set 1 weight in pounds"),
      "250",
    );
    await fireEvent.changeText(screen.getByLabelText("Set 1 reps"), "5");
    await act(async () => answer(withCalls([progress()])));
    await screen.findByText("Try 260 lb today (+5 lb)");
    expect(screen.getByLabelText("Set 1 weight in pounds").props.value).toBe(
      "250",
    );
    expect(screen.getByLabelText("Set 1 reps").props.value).toBe("5");
  });

  it("a failed call shows a retry line, and set 1 still saves", async () => {
    const stored: LoggedSetDto = {
      id: "set-1",
      loggedExerciseId: "le-bench",
      setNumber: 1,
      weightLbs: 255,
      reps: 5,
      rir: null,
      createdAt: "2026-11-14T15:00:00.000Z",
      updatedAt: "2026-11-14T15:00:00.000Z",
    };
    let fail = true;
    serve({
      [CORE]: view(twoCards()),
      [FULL]: () =>
        fail ? new ApiError("network", "offline", 0) : withCalls([progress()]),
      "/logged-exercises/le-bench/sets/1": stored,
    });
    await open();
    expect(
      await screen.findByText("Couldn't load the call for this lift."),
    ).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Set 1 reps"), "5");
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Log set 1" })[0],
    );
    expect(
      await screen.findByLabelText("Set 1, 255 pounds, 5 reps, logged"),
    ).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByText("Retry"));
    expect(await screen.findByText("Try 260 lb today (+5 lb)")).toBeTruthy();
  });

  it("logging a set does not ask for the calls again (RD-5)", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([progress()]),
      "/logged-exercises/le-bench/sets/1": {
        id: "set-1",
        loggedExerciseId: "le-bench",
        setNumber: 1,
        weightLbs: 255,
        reps: 5,
        rir: null,
        createdAt: "2026-11-14T15:00:00.000Z",
        updatedAt: "2026-11-14T15:00:00.000Z",
      },
    });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    const before = requested(FULL);
    await fireEvent.changeText(screen.getByLabelText("Set 1 reps"), "5");
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Log set 1" })[0],
    );
    await screen.findByLabelText("Set 1, 255 pounds, 5 reps, logged");
    expect(requested(FULL)).toBe(before);
  });

  it("after a change that can move the call, the old call is replaced by loading, then the new one", async () => {
    let calls = withCalls([progress()]);
    serve({ [CORE]: view(twoCards()), [FULL]: () => calls });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    calls = withCalls([
      progress({
        tag: null,
        suggestion: null,
        recommendation: {
          kind: "hold",
          tone: "quiet",
          action: "Stay at 255 lb today",
          evidence: "Last time: 5, 5, 4 of 3–5",
        },
      }),
    ]);
    await act(async () => {
      await invalidateInsights(client);
    });
    expect(await screen.findByText("Stay at 255 lb today")).toBeTruthy();
    expect(screen.queryByText("Try 260 lb today (+5 lb)")).toBeNull();
  });

  it("a card marked Not done shows no call", async () => {
    serve({
      [CORE]: view(workout({ exercises: [card({ skipped: true })] })),
      [FULL]: withCalls([progress()]),
    });
    await open();
    await screen.findByText(
      "Not done today. It won't count toward progression.",
    );
    await waitFor(() => expect(requested(FULL)).toBe(1));
    expect(screen.queryByText("Try 260 lb today (+5 lb)")).toBeNull();
  });
});

describe("a Free account's card", () => {
  it("shows the quiet Pro note with no link, and Log set works", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([locked("le-bench"), locked("le-row")]),
    });
    await open();
    const note = await screen.findByText(
      "Progress, hold, and deload calls for this lift are part of Pro.",
    );
    expect(note).toBeTruthy();
    // "Explore Pro" is web-only, and no purchase word is on the screen (A6
    // spec §7.3).
    expect(screen.queryByText(/Explore Pro/)).toBeNull();
    assertIphoneWords(renderedText(), IPHONE_PURCHASE_FORBIDDEN);
    expect(screen.queryByRole("link")).toBeNull();
    expect(
      screen.getAllByRole("button", { name: "Log set 1" }).length,
    ).toBeGreaterThan(0);
  });

  it("dismissing the note hides it on every card for this run of the app", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([locked("le-bench"), locked("le-row")]),
    });
    await open();
    await fireEvent.press(
      await screen.findByLabelText(
        "Dismiss: Progress, hold, and deload calls for this lift are part of Pro.",
      ),
    );
    expect(screen.queryByTestId("pro-note")).toBeNull();
    await goNext();
    await screen.findByText("Seated Cable Row");
    expect(screen.queryByTestId("pro-note")).toBeNull();
  });

  it("Pro → Free: the next read's locked answer replaces the call", async () => {
    let calls = withCalls([progress()]);
    serve({ [CORE]: view(twoCards()), [FULL]: () => calls });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    calls = withCalls([locked("le-bench")]);
    await act(async () => {
      await invalidateInsights(client);
    });
    expect(
      await screen.findByText(
        "Progress, hold, and deload calls for this lift are part of Pro.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Try 260 lb today (+5 lb)")).toBeNull();
  });
});

describe("review fixes (Pitch 21g audit)", () => {
  it("a re-check (back to the screen, back from the background) keeps the call on screen until the answer lands", async () => {
    let answer: ((v: WorkoutViewDto) => void) | null = null;
    let first = true;
    serve({
      [CORE]: view(twoCards()),
      [FULL]: () => {
        if (first) {
          first = false;
          return withCalls([progress()]);
        }
        return new Promise<WorkoutViewDto>((r) => (answer = r));
      },
    });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    // A refetch that isn't an invalidation (what focus and foreground do).
    void client.refetchQueries({ queryKey: ["workout-insights", ID] });
    await waitFor(() => expect(answer).not.toBeNull());
    expect(screen.getByText("Try 260 lb today (+5 lb)")).toBeTruthy();
    expect(screen.queryByTestId("insight-loading")).toBeNull();
    await act(async () => answer!(withCalls([locked("le-bench")])));
    expect(
      await screen.findByText(
        "Progress, hold, and deload calls for this lift are part of Pro.",
      ),
    ).toBeTruthy();
  });

  it("signing out forgets a dismissed Pro note, so the next account sees it", async () => {
    const seen: boolean[] = [];
    function Probe() {
      seen.push(useProNoteDismissed("exercise-card"));
      return null;
    }
    await render(<Probe />);
    await act(async () => dismissProNote("exercise-card"));
    expect(seen.at(-1)).toBe(true);
    await act(async () => clearAccountQueries(new QueryClient()));
    expect(seen.at(-1)).toBe(false);
  });
});

describe("the weight box and the call (OVE-229)", () => {
  it("Progress: the box says last time's weight isn't adjusted, and Use fills only the box", async () => {
    serve({ [CORE]: view(twoCards()), [FULL]: withCalls([progress()]) });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    expect(screen.getByText("last time's weight, not adjusted")).toBeTruthy();
    const before = mockApi.request.mock.calls.length;
    await fireEvent.press(screen.getByRole("button", { name: "Use 260 lb" }));
    expect(screen.getByLabelText("Set 1 weight in pounds").props.value).toBe(
      "260",
    );
    // Nothing was sent: no set, no write of any kind.
    expect(mockApi.request.mock.calls.length).toBe(before);
    expect(screen.queryByRole("button", { name: "Use 260 lb" })).toBeNull();
  });

  it("over a typed weight it says what it replaces", async () => {
    serve({ [CORE]: view(twoCards()), [FULL]: withCalls([progress()]) });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    await fireEvent.changeText(
      screen.getByLabelText("Set 1 weight in pounds"),
      "250",
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Replace 250 with 260 lb" }),
    );
    expect(screen.getByLabelText("Set 1 weight in pounds").props.value).toBe(
      "260",
    );
  });

  it("a reactive Deload: not adjusted, and no number to apply", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([
        progress({
          tag: "deload",
          suggestion: null,
          recommendation: {
            kind: "deload",
            tone: "strong",
            action: "Lower the weight today",
            evidence: "A set below 3 reps, 2 sessions running",
          },
        }),
      ]),
    });
    await open();
    await screen.findByText("Lower the weight today");
    expect(screen.getByText("last time's weight, not adjusted")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Use / })).toBeNull();
  });

  it("Free (locked): the plain 'last time' caption and no number", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([locked("le-bench"), locked("le-row")]),
    });
    await open();
    await screen.findByTestId("pro-note");
    expect(screen.getByText("last time")).toBeTruthy();
    expect(screen.queryByText("last time's weight, not adjusted")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Use / })).toBeNull();
  });

  it("a failed call read offers no number (never a stale one)", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: () => new ApiError("network", "offline", 0),
    });
    await open();
    await screen.findByText("Couldn't load the call for this lift.");
    expect(screen.getByText("last time")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Use / })).toBeNull();
  });
});

describe("the call's ? and the card's help (Overload 2.0 A5 CX1, CX3)", () => {
  const callHelpButton = () => screen.queryByTestId("help-button-workout.call");

  it("a Pro call has a ?; its sheet repeats the call verbatim and the logging stays put", async () => {
    serve({ [CORE]: view(twoCards()), [FULL]: withCalls([progress()]) });
    await open();
    await screen.findByText("Try 260 lb today (+5 lb)");
    const b = callHelpButton()!;
    expect(b.props.accessibilityLabel).toBe("Why this call?");
    const before = requested(FULL);
    await act(async () => fireEvent.press(b));
    const sheet = screen.getByTestId("help-sheet");
    expect(within(sheet).getByTestId("call-help-action")).toHaveTextContent(
      "Try 260 lb today (+5 lb)",
    );
    expect(within(sheet).getByTestId("call-help-evidence")).toHaveTextContent(
      "5 reps on every set, 2 sessions running.",
    );
    expect(within(sheet).getByText(/Your plan says 3–5 reps\./)).toBeTruthy();
    await act(async () =>
      fireEvent.press(
        within(sheet).getByRole("button", { name: "Back to the set" }),
      ),
    );
    expect(screen.queryByTestId("help-sheet")).toBeNull();
    // Nothing was requested and nothing navigated; the typed box is intact.
    expect(requested(FULL)).toBe(before);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Set 1 weight in pounds").props.value).toBe(
      "255",
    );
  });

  it("a Free account (call withheld) has no ?", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([locked("le-bench"), locked("le-row")]),
    });
    await open();
    await screen.findAllByText(/Pro/);
    expect(callHelpButton()).toBeNull();
  });

  it("no call (not enough history) has no ?", async () => {
    serve({
      [CORE]: view(twoCards()),
      [FULL]: withCalls([
        progress({
          tag: null,
          recommendation: null,
          suggestion: null,
          insufficientNote: "Not enough history yet: 1 of 2 complete sessions.",
        }),
      ]),
    });
    await open();
    await screen.findByText(/Not enough history yet/);
    expect(callHelpButton()).toBeNull();
  });

  it("the RIR label has What is RIR?, and a machine's line has the gym-weight ?", async () => {
    serve({ [CORE]: view(twoCards()), [FULL]: withCalls([]) });
    await open();
    expect(screen.getByTestId("help-button-workout.rir")).toBeTruthy();
    // A free-weight lift keeps one weight everywhere: no gym-weight ?.
    expect(screen.queryByTestId("help-button-workout.gymWeight")).toBeNull();

    serve({
      [CORE]: view(workout({ exercises: [card({ isGymVariable: true })] })),
      [FULL]: withCalls([]),
    });
    await open();
    expect(
      screen.getByTestId("help-button-workout.gymWeight").props
        .accessibilityLabel,
    ).toBe("About gym-specific weights");
  });

  it("a deload week's banner has its ?", async () => {
    serve({
      [CORE]: view(workout({ ...twoCards(), scheduledDeloadWeek: true })),
      [FULL]: withCalls([]),
    });
    await open();
    expect(screen.getByTestId("help-button-workout.deloadWeek")).toBeTruthy();
  });
  // A5 PR 4 review (RD-A5-113): React Native's responder system follows the
  // React tree, so a sheet rendered inside the card's swipe view would hand
  // a pan inside the sheet to the card and page the workout under it.
  describe("a pan inside an open sheet never pages the workout", () => {
    /** One finger moving from (300, 400) to (x, y) at time t. */
    const gesture = (x: number, y: number, t: number) => ({
      nativeEvent: {
        pageX: x,
        pageY: y,
        locationX: x,
        locationY: y,
        timestamp: t,
        touches: [{ pageX: x, pageY: y }],
        changedTouches: [{ pageX: x, pageY: y }],
      },
      touchHistory: {
        numberActiveTouches: 1,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: t,
        touchBank: [
          {
            touchActive: true,
            startPageX: 300,
            startPageY: 400,
            startTimeStamp: 0,
            currentPageX: x,
            currentPageY: y,
            currentTimeStamp: t,
            previousPageX: 300,
            previousPageY: 400,
            previousTimeStamp: 0,
          },
        ],
      },
    });
    type Node = {
      props: Record<string, unknown>;
      parent: Node | null;
    };
    /**
     * React Native's responder negotiation for one finger that touches down
     * on `target` and moves clearly sideways. The touch-start event bubbles
     * up the React ancestors. For the start, the capture handlers run from
     * the root down and the bubble handlers from the target up; the first
     * to accept becomes the responder (a button in the sheet, say). For the
     * move, the same runs over the responder's ancestors (or the whole path
     * when nothing took the start), and one that accepts takes the gesture
     * over unless the responder refuses to let go. The winner gets the move
     * and the release. Returns the view that ends up with it, or null.
     */
    function pan(target: Node): Node | null {
      const path: Node[] = [];
      for (let n: Node | null = target; n; n = n.parent) path.push(n);
      const handler = (n: Node, name: string) =>
        n.props[name] as ((e: unknown) => boolean | void) | undefined;
      const negotiate = (phase: "Start" | "Move", over: Node[], e: unknown) =>
        [...over]
          .reverse()
          .find((n) =>
            handler(n, `on${phase}ShouldSetResponderCapture`)?.(e),
          ) ??
        over.find((n) => handler(n, `on${phase}ShouldSetResponder`)?.(e)) ??
        null;
      const down = gesture(300, 400, 10);
      for (const n of path) handler(n, "onTouchStart")?.(down);
      let responder = negotiate("Start", path, down);
      const move = gesture(80, 402, 50);
      const over = responder ? path.slice(path.indexOf(responder) + 1) : path;
      const taker = negotiate("Move", over, move);
      if (
        taker &&
        (!responder ||
          handler(responder, "onResponderTerminationRequest")?.(move) !== false)
      ) {
        responder = taker;
        handler(responder, "onResponderGrant")?.(move);
        handler(responder, "onResponderMove")?.(gesture(40, 402, 60));
        handler(responder, "onResponderRelease")?.(gesture(20, 402, 80));
      }
      for (const n of path) handler(n, "onTouchEnd")?.(gesture(20, 402, 80));
      return responder;
    }
    /** True when `node` is `root` or inside it. */
    const within_ = (node: Node, root: Node) => {
      for (let n: Node | null = node; n; n = n.parent)
        if (n === root) return true;
      return false;
    };
    const position = () => screen.getByText(/^Exercise \d of \d$/);

    it.each(["workout.call", "workout.rir", "workout.gymWeight"] as const)(
      "%s: the sheet is outside the card's swipe, and a pan in it changes nothing",
      async (context) => {
        // A machine with a call: the call, RIR and gym-weight "?" all on it.
        const w = workout({
          exercises: [card({ isGymVariable: true }), twoCards().exercises[1]],
        });
        serve({ [CORE]: view(w), [FULL]: withCalls([progress()], w) });
        await render(
          <Providers>
            <WorkoutScreen loggedSessionId={ID} />
          </Providers>,
        );
        await screen.findByText("Try 260 lb today (+5 lb)");
        expect(position()).toHaveTextContent("Exercise 1 of 2");
        const b = await screen.findByTestId(`help-button-${context}`);
        await act(async () => fireEvent.press(b));
        const sheet = screen.getByTestId("help-sheet");
        // Somewhere inside the sheet: its body text and the sheet itself.
        const inside = [sheet, ...within(sheet).getAllByText(/./)];
        // Whatever takes the gesture (a button in the sheet, or nothing)
        // is inside the sheet: nothing outside it, the card least of all.
        for (const target of inside) {
          const taker = pan(target as unknown as Node);
          if (taker)
            expect(within_(taker, sheet as unknown as Node)).toBe(true);
        }
        await act(async () =>
          fireEvent.press(within(sheet).getByRole("button", { name: "Close" })),
        );
        await act(async () => {
          await new Promise((r) => setTimeout(r, 400));
        });
        expect(position()).toHaveTextContent("Exercise 1 of 2");
        expect(
          screen.getByRole("header", { name: "Barbell Bench Press" }),
        ).toBeTruthy();
      },
    );
  });
});
