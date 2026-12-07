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
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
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

  it("confirming finishes once and goes to Today", async () => {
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
    expect(mockPush).toHaveBeenCalledWith("/");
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
    await act(async () => byText("Finish workout")!.click());
    const text = document.body.textContent ?? "";
    expect(text).toContain("Finish with unfinished exercises?");
    expect(text).toContain("Seated Cable Row");
    expect(text).toContain("1 of 3 sets");
  });
});

describe("the Wing-It footer (OVE-318, OVE-275 parity)", () => {
  it("Previous and Add exercise share a row; Finish sits alone below", () => {
    render(workout());
    const prev = byText("Previous")!;
    const add = byText("Add exercise")!;
    const finish = byText("Finish workout")!;
    expect(prev.parentElement).toBe(add.parentElement);
    expect(finish.parentElement).not.toBe(prev.parentElement);
    expect(finish.parentElement?.children).toHaveLength(1);
    // Add exercise comes before Finish in the page order.
    expect(
      add.compareDocumentPosition(finish) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("a planned workout keeps Previous beside Next/Finish and has no Add exercise", () => {
    render(
      workout({ kind: "planned", exercises: [card({ openEnded: false })] }),
    );
    const prev = byText("Previous")!;
    const finish = byText("Finish workout")!;
    expect(prev.parentElement).toBe(finish.parentElement);
    expect(byText("Add exercise")).toBeUndefined();
  });
});

describe("Change exercise on the card (OVE-319)", () => {
  const href = (t: string) =>
    (
      [...document.querySelectorAll("a")].find(
        (a) => a.textContent?.trim() === t,
      ) as HTMLAnchorElement | undefined
    )?.getAttribute("href");

  it("a card with logged sets offers Change exercise (Wing-It and planned), never a locked Swap", () => {
    render(workout());
    expect(href("Change exercise")).toBe("/log/ls-1/le-1/change");
    act(() => root.unmount());
    root = createRoot(host);
    render(
      workout({ kind: "planned", exercises: [card({ openEnded: false })] }),
    );
    expect(href("Change exercise")).toBe("/log/ls-1/le-1/change");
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
    expect(href("Change exercise")).toBeUndefined();
    act(() => root.unmount());
    root = createRoot(host);
    render(workout({ exercises: [card({ sets: [empty] })] }));
    expect(href("Swap exercise")).toBeUndefined();
    expect(href("Change exercise")).toBeUndefined();
  });
});
