/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * OVE-319 (RD-8): Change exercise on a card with logged sets. Choosing an
 * exercise never saves on its own: the confirmation names both exercises and
 * how many sets move, Cancel changes nothing, and only "Change exercise"
 * saves — once. With nothing logged there is nothing to confirm.
 */
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
  usePathname: () => "/log/ls-1/le-1/change",
}));
const mockCorrect = jest.fn();
jest.mock("@/app/(app)/log/actions", () => ({
  correctExerciseAction: (...a: unknown[]) => mockCorrect(...a),
}));

import { ChangeExercisePicker } from "@/components/logging/change-exercise-picker";
import type { CorrectionContextDto } from "@overload/shared/contracts/logging";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const context = (
  over: Partial<CorrectionContextDto> = {},
): CorrectionContextDto => ({
  loggedExerciseId: "le-1",
  loggedSessionId: "ls-1",
  finished: false,
  currentExerciseName: "Barbell Bench Press",
  currentMuscle: "chest",
  currentMuscleLabel: "Chest",
  loggedSetCount: 3,
  selectedMuscle: "chest",
  selectedMuscleLabel: "Chest",
  candidates: [
    { id: "x-incline", name: "Incline Dumbbell Press", isFavorite: true },
    { id: "x-machine", name: "Chest Press Machine", isFavorite: false },
  ],
  ...over,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  mockCorrect.mockReset();
  mockPush.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const button = (t: string) =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === t,
  ) as HTMLButtonElement | undefined;

describe("Change exercise picker (OVE-319)", () => {
  it("says what it replaces and how many sets move", () => {
    act(() => root.render(<ChangeExercisePicker context={context()} />));
    expect(host.textContent).toContain(
      "Instead of Barbell Bench Press · 3 logged sets move with it",
    );
  });

  it("choosing asks first; Cancel saves nothing", async () => {
    act(() => root.render(<ChangeExercisePicker context={context()} />));
    await act(async () => button("Incline Dumbbell Press")!.click());
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain(
      "Change Barbell Bench Press to Incline Dumbbell Press?",
    );
    expect(dialog?.textContent).toContain(
      "Your 3 logged sets move to Incline Dumbbell Press. Weights, reps, RIR, and times stay exactly as logged.",
    );
    expect(mockCorrect).not.toHaveBeenCalled();
    await act(async () => button("Cancel")!.click());
    expect(mockCorrect).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it("Change exercise saves once and returns to the same card", async () => {
    mockCorrect.mockResolvedValue({
      ok: true,
      data: { movedSets: 3, changed: true },
    });
    act(() => root.render(<ChangeExercisePicker context={context()} />));
    await act(async () => button("Incline Dumbbell Press")!.click());
    await act(async () => button("Change exercise")!.click());
    expect(mockCorrect).toHaveBeenCalledTimes(1);
    expect(mockCorrect).toHaveBeenCalledWith({
      loggedExerciseId: "le-1",
      exerciseId: "x-incline",
    });
    expect(mockPush).toHaveBeenCalledWith("/log/ls-1?exercise=le-1");
  });

  it("a refusal shows the server's words and moves nothing", async () => {
    mockCorrect.mockResolvedValue({
      ok: false,
      error: {
        code: "conflict",
        message: "Incline Dumbbell Press is already in this workout.",
      },
    });
    act(() => root.render(<ChangeExercisePicker context={context()} />));
    await act(async () => button("Incline Dumbbell Press")!.click());
    await act(async () => button("Change exercise")!.click());
    expect(host.textContent).toContain(
      "Incline Dumbbell Press is already in this workout.",
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("with nothing logged, choosing saves straight away (nothing moves)", async () => {
    mockCorrect.mockResolvedValue({
      ok: true,
      data: { movedSets: 0, changed: true },
    });
    act(() =>
      root.render(
        <ChangeExercisePicker context={context({ loggedSetCount: 0 })} />,
      ),
    );
    await act(async () => button("Chest Press Machine")!.click());
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(mockCorrect).toHaveBeenCalledTimes(1);
  });
});

describe("A5 contextual help (design §12 CX3)", () => {
  it("the header's ? opens Correct's article", () => {
    act(() => root.render(<ChangeExercisePicker context={context()} />));
    const b = host.querySelector("[data-help-context]");
    expect(b?.getAttribute("data-help-context")).toBe("workout.correct");
    expect(b?.getAttribute("aria-label")).toBe("About Correct");
  });
});
