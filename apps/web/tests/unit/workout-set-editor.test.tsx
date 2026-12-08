/**
 * @jest-environment jsdom
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { ExerciseCardDto } from "@overload/shared/contracts/logging";

/**
 * Overload 2.0 A3 workout (design §9.4, §9.7; OD-13; RD-A3-11..13): the
 * inline editor's steppers and step chip only change the unsaved boxes;
 * reps are never offered until the lifter taps; the pinned Log set says
 * what it will save and sends exactly that through the shipped action.
 */
const mockLogSet = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn() }),
}));
jest.mock("@/app/(app)/log/actions", () => ({
  logSetAction: (...a: unknown[]) => mockLogSet(...a),
  setExerciseSkippedAction: jest.fn(),
}));
jest.mock("@/app/(app)/history/actions", () => ({
  editLoggedSetAction: jest.fn(),
}));

import { ExerciseCard } from "@/components/logging/exercise-card";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const open = (n: number) => ({
  setNumber: n,
  loggedSetId: null,
  weightLbs: null,
  reps: null,
  rir: null,
  saved: false,
  extra: false,
});

const card: ExerciseCardDto = {
  loggedExerciseId: "le-1",
  performedExerciseName: "Barbell Bench Press",
  plannedExerciseName: "Barbell Bench Press",
  performedExerciseId: "ex-1",
  plannedPrimaryMuscle: "chest",
  swapped: false,
  performedArchived: false,
  isGymVariable: false,
  requiresExternalWeight: true,
  equipmentType: "barbell",
  gymName: null,
  plannedSets: 3,
  plannedRepRange: { min: 6, max: 8 },
  suggestedWeightLbs: 185,
  workingWeightFromBaseline: false,
  previousPerformance: null,
  referencePerformance: null,
  weightContext: "trusted",
  skipped: false,
  sets: [open(1), open(2), open(3)],
};

function Harness() {
  const [step, setStep] = useState(5);
  return (
    <ExerciseCard
      exercise={card}
      gymLocked={false}
      step={step}
      onStepChange={setStep}
    />
  );
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  mockLogSet.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<Harness />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const q = (label: string) =>
  document.querySelector(`[aria-label="${label}"]`) as HTMLElement | null;
const input = (label: string) => q(label) as HTMLInputElement;
const logButton = () =>
  [...document.querySelectorAll("button")].find((b) =>
    b.getAttribute("aria-label")?.startsWith("Log set"),
  )!;

describe("the inline set editor", () => {
  it("starts from the offer with reps empty, and the step suits the equipment", () => {
    expect(input("Set 1 weight in pounds").value).toBe("185");
    expect(input("Set 1 reps").value).toBe("");
    expect(document.body.textContent).toContain("Pre-filled from last time");
    // OVE-340: "± 5" and "± 1" on the steppers; the units are spoken.
    expect(document.body.textContent).toContain("± 5");
    expect(document.body.textContent).not.toContain("± 5 lb");
    expect(document.body.textContent).toContain("± 1");
    expect(document.body.textContent).not.toContain("± 1 rep");
    expect(q("Weight step, 5 pounds. Change step")).toBeTruthy();
    expect(logButton().getAttribute("aria-label")).toBe("Log set 1");
  });

  it("− and + move the weight by the step; reps start at the range's bottom", async () => {
    await act(async () => q("Increase weight by 5 pounds")!.click());
    expect(input("Set 1 weight in pounds").value).toBe("190");
    await act(async () => q("One rep more")!.click());
    expect(input("Set 1 reps").value).toBe("6");
    await act(async () => q("One rep more")!.click());
    expect(input("Set 1 reps").value).toBe("7");
    expect(logButton().getAttribute("aria-label")).toBe(
      "Log set 1, 190 pounds for 7 reps",
    );
    expect(logButton().textContent).toContain("190 × 7");
  });

  it("choosing 2.5 lb changes the steppers, not the value", async () => {
    await act(async () => q("Weight step, 5 pounds. Change step")!.click());
    const option = [...document.querySelectorAll('[role="radio"]')].find((b) =>
      b.textContent?.startsWith("2.5"),
    ) as HTMLElement;
    expect(document.body.textContent).toContain("Barbell: 5 lb suggested");
    await act(async () => option.click());
    expect(input("Set 1 weight in pounds").value).toBe("185");
    await act(async () => q("Increase weight by 2.5 pounds")!.click());
    expect(input("Set 1 weight in pounds").value).toBe("187.5");
  });

  it("Log set sends exactly the boxes through the shipped action", async () => {
    mockLogSet.mockResolvedValue({ ok: true, data: {} });
    await act(async () => q("Increase weight by 5 pounds")!.click());
    await act(async () => q("One rep more")!.click());
    await act(async () => logButton().click());
    expect(mockLogSet).toHaveBeenCalledWith({
      loggedExerciseId: "le-1",
      setNumber: 1,
      weightLbs: 190,
      reps: 6,
      rir: null,
    });
  });

  it("a comma weight is read as the label shows it (review fix)", async () => {
    mockLogSet.mockResolvedValue({ ok: true, data: {} });
    const w = input("Set 1 weight in pounds");
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!;
      set.call(w, "187,5");
      w.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => q("One rep more")!.click());
    expect(logButton().textContent).toContain("187.5 × 6");
    await act(async () => logButton().click());
    expect(mockLogSet).toHaveBeenCalledWith(
      expect.objectContaining({ weightLbs: 187.5, reps: 6 }),
    );
  });

  it("with reps empty, Log set refuses on the client and sends nothing", async () => {
    await act(async () => logButton().click());
    expect(mockLogSet).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alert"]')).not.toBeNull();
  });
});
