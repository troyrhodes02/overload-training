/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * OVE-318: every Finish asks first (planned and Wing-It, with or without
 * unfinished exercises), Keep logging changes nothing, and the Wing-It footer
 * is the iPhone's OVE-275 layout: Previous and Add exercise share a row, Next
 * or Finish sits alone below.
 */
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: jest.fn(),
  }),
  usePathname: () => "/log/ls-1",
}));
const mockComplete = jest.fn();
jest.mock("@/app/(app)/log/actions", () => ({
  completeWorkoutAction: (...a: unknown[]) => mockComplete(...a),
  setExerciseSkippedAction: jest.fn(),
  logSetAction: jest.fn(),
  changeGymAction: jest.fn(),
}));
jest.mock("@/app/(app)/history/actions", () => ({
  editLoggedSetAction: jest.fn(),
}));
jest.mock("next/link", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: ({
      href,
      children,
      ...rest
    }: { href: string; children: React.ReactNode } & Record<string, unknown>) =>
      createElement("a", { href, ...rest }, children),
  };
});

import { WorkoutRunner } from "@/components/logging/workout-runner";
import type {
  ExerciseCardDto,
  WorkoutDto,
} from "@overload/shared/contracts/logging";
import { LEGACY_OPEN_REP_RANGE } from "@overload/shared/logging/wing-it";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const savedSet = (n: number) => ({
  setNumber: n,
  loggedSetId: `s${n}`,
  weightLbs: 60,
  reps: 10,
  rir: null,
  saved: true,
  extra: false,
});

const card = (over: Partial<ExerciseCardDto> = {}): ExerciseCardDto => ({
  loggedExerciseId: "le-1",
  performedExerciseName: "Incline Dumbbell Press",
  plannedExerciseName: "Incline Dumbbell Press",
  performedExerciseId: "x-1",
  plannedPrimaryMuscle: "chest",
  swapped: false,
  performedArchived: false,
  isGymVariable: false,
  requiresExternalWeight: true,
  gymName: "Downtown Gym",
  plannedSets: 1,
  plannedRepRange: { ...LEGACY_OPEN_REP_RANGE },
  openEnded: true,
  suggestedWeightLbs: null,
  workingWeightFromBaseline: false,
  previousPerformance: null,
  referencePerformance: null,
  weightContext: "reference_only",
  skipped: false,
  sets: [savedSet(1)],
  ...over,
});

const workout = (over: Partial<WorkoutDto> = {}): WorkoutDto => ({
  loggedSessionId: "ls-1",
  kind: "wing_it",
  sessionName: "Wing-It workout",
  scheduledFor: "2026-12-06",
  status: "in_progress",
  gymName: "Downtown Gym",
  gymLocked: true,
  isHistoricalDate: false,
  scheduledDeloadWeek: false,
  exercises: [card()],
  complete: false,
  ...over,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  mockComplete.mockReset();
  mockPush.mockReset();
  mockReplace.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function render(w: WorkoutDto) {
  act(() =>
    root.render(<WorkoutRunner workout={w} activeGyms={[]} progression={{}} />),
  );
}

const buttons = () =>
  [...document.querySelectorAll("button, a")] as HTMLElement[];
const byText = (t: string) =>
  buttons().find((b) => b.textContent?.trim().includes(t));

describe("Finish always asks (OVE-318)", () => {
  it("a Wing-It workout with every exercise logged still confirms; Keep logging finishes nothing", async () => {
    render(workout());
    await act(async () => byText("Finish workout")!.click());
    expect(document.body.textContent).toContain("Finish workout?");
    expect(document.body.textContent).toContain(
      "You can still correct it later from History.",
    );
    expect(mockComplete).not.toHaveBeenCalled();
    await act(async () => byText("Keep logging")!.click());
    expect(mockComplete).not.toHaveBeenCalled();
  });

  it("confirming finishes once and opens the summary (A3 workout RD-A3-17)", async () => {
    mockComplete.mockResolvedValue({ ok: true, data: {} });
    render(workout());
    await act(async () => byText("Finish workout")!.click());
    const confirm = [
      ...document.querySelectorAll('[role="alertdialog"] button'),
    ]
      .map((b) => b as HTMLButtonElement)
      .find((b) => b.textContent === "Finish workout")!;
    await act(async () => confirm.click());
    expect(mockComplete).toHaveBeenCalledTimes(1);
    expect(mockComplete).toHaveBeenCalledWith({ loggedSessionId: "ls-1" });
    expect(mockReplace).toHaveBeenCalledWith("/log/ls-1/summary");
  });

  it("a planned workout with unfinished exercises lists them", async () => {
    render(
      workout({
        kind: "planned",
        sessionName: "Upper A",
        exercises: [
          card({
            openEnded: false,
            plannedSets: 3,
            performedExerciseName: "Seated Cable Row",
          }),
        ],
      }),
    );
    // A3 workout §9.1: Finish is in the header while sets remain to log.
    const header = [...document.querySelectorAll("header button")].find(
      (b) => b.textContent === "Finish",
    ) as HTMLButtonElement;
    await act(async () => header.click());
    const text = document.body.textContent ?? "";
    expect(text).toContain("Finish with unfinished exercises?");
    expect(text).toContain("Seated Cable Row");
    expect(text).toContain("1 of 3 sets");
  });
});

describe("moving and adding (A3 workout design §9.2, §9.5)", () => {
  const label = (l: string) =>
    document.querySelector(`[aria-label="${l}"]`) as HTMLElement | null;

  it("Previous and Next are in the pager; Add exercise is an action on Wing-It", () => {
    render(
      workout({ exercises: [card(), card({ loggedExerciseId: "le-2" })] }),
    );
    const nav = document.querySelector('nav[aria-label="Exercises"]')!;
    expect(nav.contains(label("Previous exercise"))).toBe(true);
    expect(nav.contains(label("Next exercise"))).toBe(true);
    const actions = document.querySelector('[aria-label="Exercise actions"]')!;
    expect(
      actions
        .querySelector('[aria-label="Add exercise"]')
        ?.getAttribute("href"),
    ).toBe("/log/ls-1/add");
    expect(byText("All exercises")).toBeDefined();
  });

  it("a planned workout offers Add exercise on the card and in All exercises (A3b)", () => {
    render(
      workout({ kind: "planned", exercises: [card({ openEnded: false })] }),
    );
    expect(
      host.querySelector('[aria-label="Add exercise"]')?.getAttribute("href"),
    ).toBe("/log/ls-1/add");
  });

  it("an empty planned workout offers Add exercise (RD-A3b-10)", () => {
    render(workout({ kind: "planned", exercises: [] }));
    expect(host.textContent).toContain("No exercises in this workout.");
    expect(host.textContent).toContain(
      "Added to this workout only. Your plan stays the same.",
    );
    expect(
      [...host.querySelectorAll("a")]
        .find((a) => a.textContent?.includes("Add exercise"))
        ?.getAttribute("href"),
    ).toBe("/log/ls-1/add");
  });

  it("a removed added exercise isn't a card; an added one shows its tag", () => {
    render(
      workout({
        kind: "planned",
        exercises: [
          card({
            loggedExerciseId: "le-gone",
            performedExerciseName: "Gone Curl",
            openEnded: true,
            added: true,
            skipped: true,
            sets: [],
          }),
          card({
            loggedExerciseId: "le-added",
            performedExerciseName: "Hammer Curl",
            openEnded: true,
            added: true,
          }),
        ],
      }),
    );
    // The removed one is gone, so the added one is the first card.
    expect(host.textContent).not.toContain("Gone Curl");
    expect(host.textContent).toContain("Hammer Curl");
    expect(host.querySelector('[data-testid="added-tag"]')?.textContent).toBe(
      "AddedAdded to this workout",
    );
  });

  it("everything logged opens on the last card (as on iPhone); ← and Next move", async () => {
    render(
      workout({
        kind: "planned",
        exercises: [
          card({ openEnded: false }),
          card({
            openEnded: false,
            loggedExerciseId: "le-2",
            performedExerciseName: "Lat Pulldown",
          }),
        ],
      }),
    );
    expect(document.body.textContent).toContain("Exercise 2 of 2");
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    });
    expect(document.body.textContent).toContain("Exercise 1 of 2");
    await act(async () => label("Next exercise")!.click());
    expect(document.body.textContent).toContain("Exercise 2 of 2");
  });
});

describe("the end of the workout (OVE-340)", () => {
  const planned = (over: Partial<ExerciseCardDto> = {}) =>
    card({ openEnded: false, plannedSets: 1, ...over });
  const end = () =>
    document.querySelector(
      '[data-testid="end-of-workout"]',
    ) as HTMLElement | null;

  it("the last card says what is left, never wraps to exercise 1, and goes back from All exercises", async () => {
    render(
      workout({
        kind: "planned",
        exercises: [
          planned({ performedExerciseName: "Squat", sets: [] }),
          planned({
            loggedExerciseId: "le-2",
            performedExerciseName: "Leg Curl",
            sets: [],
          }),
        ],
      }),
    );
    expect(document.body.textContent).toContain("Exercise 1 of 2");
    expect(end()).toBeNull();
    await act(async () =>
      (
        document.querySelector('[aria-label="Next exercise"]') as HTMLElement
      ).click(),
    );
    expect(document.body.textContent).toContain("Exercise 2 of 2");
    expect(document.body.textContent).not.toContain("Up next");
    expect(end()?.textContent).toContain(
      "1 other exercise still has sets to log: Squat.",
    );
    const back = [...end()!.querySelectorAll("button")].find(
      (b) => b.textContent === "Go back to an exercise",
    )!;
    await act(async () => back.click());
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(mockComplete).not.toHaveBeenCalled();
  });

  it("everything logged: the note says so, and the forward action is Finish workout", () => {
    render(
      workout({
        kind: "planned",
        exercises: [
          planned(),
          planned({ loggedExerciseId: "le-2", performedExerciseName: "Row" }),
        ],
      }),
    );
    expect(end()?.textContent).toContain(
      "Everything is logged. Finish when you're ready.",
    );
    expect(end()?.querySelector("button")).toBeNull();
    expect(byText("Finish workout")).toBeDefined();
    expect(byText("Next:")).toBeUndefined();
    expect(mockComplete).not.toHaveBeenCalled();
  });
});

describe("review fixes (A3 workout independent review)", () => {
  const label = (l: string) =>
    document.querySelector(`[aria-label="${l}"]`) as HTMLElement | null;
  const typeInto = (el: HTMLInputElement, v: string) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const empty = { ...card().sets[0]!, loggedSetId: null, saved: false };

  it("typed reps survive moving to another exercise and back", async () => {
    render(
      workout({
        kind: "planned",
        exercises: [
          card({ openEnded: false, sets: [empty] }),
          card({
            openEnded: false,
            loggedExerciseId: "le-2",
            performedExerciseName: "Lat Pulldown",
            sets: [empty],
          }),
        ],
      }),
    );
    await act(async () =>
      typeInto(label("Set 1 reps") as HTMLInputElement, "9"),
    );
    await act(async () => label("Next exercise")!.click());
    expect(document.body.textContent).toContain("Exercise 2 of 2");
    expect((label("Set 1 reps") as HTMLInputElement).value).toBe("");
    await act(async () => label("Previous exercise")!.click());
    expect((label("Set 1 reps") as HTMLInputElement).value).toBe("9");
  });

  it("an action that doesn't apply stays focusable, with its reason", () => {
    render(
      workout({ kind: "planned", exercises: [card({ openEnded: false })] }),
    );
    const swap = label("Swap exercise") as HTMLButtonElement;
    expect(swap.disabled).toBe(false);
    expect(swap.getAttribute("aria-disabled")).toBe("true");
    const reason = document.getElementById(
      swap.getAttribute("aria-describedby")!,
    );
    expect(reason?.textContent).toContain("Use Correct");
  });
});

describe("Change exercise on the card (OVE-319)", () => {
  // The soft actions are named for screen readers (A3 workout §9.5).
  const href = (t: string) =>
    document.querySelector(`a[aria-label="${t}"]`)?.getAttribute("href") ??
    undefined;

  it("a card with logged sets offers Change exercise (Wing-It and planned), never a locked Swap", () => {
    render(workout());
    expect(href("Correct exercise")).toBe("/log/ls-1/le-1/change");
    act(() => root.unmount());
    root = createRoot(host);
    render(
      workout({ kind: "planned", exercises: [card({ openEnded: false })] }),
    );
    expect(href("Correct exercise")).toBe("/log/ls-1/le-1/change");
    expect(document.body.textContent).not.toContain("locked");
  });

  it("with nothing logged: a planned card keeps the fast Swap; a Wing-It card has neither", () => {
    const empty = { ...card().sets[0]!, loggedSetId: null, saved: false };
    render(
      workout({
        kind: "planned",
        exercises: [card({ openEnded: false, sets: [empty] })],
      }),
    );
    expect(href("Swap exercise")).toBe("/log/ls-1/le-1/swap");
    expect(href("Correct exercise")).toBeUndefined();
    act(() => root.unmount());
    root = createRoot(host);
    render(workout({ exercises: [card({ sets: [empty] })] }));
    expect(href("Swap exercise")).toBeUndefined();
    expect(href("Correct exercise")).toBeUndefined();
  });
});
