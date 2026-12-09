/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Overload 2.0 A5 PR 4, independent review fixes (RD-A5-108 to RD-A5-113):
 * the RIR "?" sits on the label's own line, never in the chip row; the
 * exercise page's call "?" explains a call whose RIR qualifier the page
 * doesn't carry in words true of every sub-case, and names its line when
 * there are several; a drag that starts on a help sheet's scrim never pages
 * the workout's card.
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
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock("@/app/(app)/log/actions", () => ({
  completeWorkoutAction: jest.fn(),
  setExerciseSkippedAction: jest.fn(),
  logSetAction: jest.fn(),
  changeGymAction: jest.fn(),
}));
jest.mock("@/app/(app)/history/actions", () => ({
  editLoggedSetAction: jest.fn(),
}));
jest.mock("@/app/(app)/exercises/actions", () => ({
  toggleFavoriteAction: jest.fn(),
  archiveCustomExerciseAction: jest.fn(),
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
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

import { CALL_HELP } from "@overload/shared/help/contextual";
import { plainHelpText } from "@overload/shared/help/values";
import type {
  ExerciseCardDto,
  WorkoutDto,
} from "@overload/shared/contracts/logging";
import type { RecommendationDto } from "@overload/shared/progression/types";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { resetHelpCatalogForTests } from "@/components/help/help-catalog-loader";
import { RirPicker } from "@/components/logging/rir-picker";
import { WorkoutRunner } from "@/components/logging/workout-runner";
import type { ExerciseHistoryDto } from "@/lib/progression/history-queries";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  jest.clearAllMocks();
  resetHelpCatalogForTests();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const sheet = () => document.querySelector<HTMLElement>("[data-help-sheet]");
const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  });

describe("the RIR ? has its own line, never in the chip row (RD-A5-108)", () => {
  it("on the workout card the label and ? sit above a row of only the five chips", () => {
    act(() =>
      root.render(
        <RirPicker
          help
          label="Set 1 RIR (reps in reserve, optional)"
          value={null}
          onChange={() => {}}
        />,
      ),
    );
    const picker = container.querySelector("[data-rir-picker]")!;
    const labelRow = picker.querySelector("[data-rir-label-row]")!;
    const chips = picker.querySelector("[data-rir-chips]")!;
    // Two rows, stacked: the label row, then the chips.
    expect([...picker.children]).toEqual([labelRow, chips]);
    expect(picker.className).toContain("grid");
    expect(picker.className).not.toContain("flex-wrap");
    expect(
      labelRow.querySelector('[data-help-context="workout.rir"]'),
    ).not.toBeNull();
    // The chip row holds the five chips and nothing else.
    expect(chips.querySelector("[data-help-context]")).toBeNull();
    expect([...chips.children].map((c) => c.textContent)).toEqual([
      "0",
      "1",
      "2",
      "3",
      "4+",
    ]);
  });

  it("without help the picker is unchanged: one wrapping row, no ?", () => {
    act(() =>
      root.render(
        <RirPicker
          label="Set 1 RIR (reps in reserve, optional)"
          value={null}
          onChange={() => {}}
        />,
      ),
    );
    const picker = container.querySelector("[data-rir-picker]")!;
    expect(picker.className).toContain("flex-wrap");
    expect(picker.querySelector("[data-rir-label-row]")).toBeNull();
    expect(picker.querySelector("[data-help-context]")).toBeNull();
  });
});

describe("the exercise page's call ? (RD-A5-109, RD-A5-112)", () => {
  const HELD_AT_LIMIT: RecommendationDto = {
    kind: "hold",
    tone: "quiet",
    action: "Stay at 185 lb next time",
    evidence: "Top of range, but a set was at 0 RIR",
  };
  const next = (recommendation: RecommendationDto) => ({
    kind: "call" as const,
    tag: null,
    recommendation,
    insufficientNote: null,
  });
  const history = (
    lines: { sessionName: string; recommendation: RecommendationDto }[],
  ): ExerciseHistoryDto => ({
    exerciseId: "ex-1",
    gymVariable: false,
    externalLoad: true,
    hasHistory: true,
    scopes: [],
    selectedScope: null,
    next: next(lines[0].recommendation),
    nextByWorkout: lines.map((l) => ({
      sessionName: l.sessionName,
      repRange: { min: 6, max: 8 },
      next: next(l.recommendation),
    })),
    records: null,
    trend: { e1rm: null, weight: null, reps: null },
    sessions: { rows: [], total: 0, showingAll: false },
    locked: null,
  });
  const renderPage = (h: ExerciseHistoryDto) =>
    act(() =>
      root.render(
        <ExerciseHistoryPage
          exercise={{
            id: "ex-1",
            name: "Barbell Bench Press",
            primaryMuscle: "chest",
            primaryMuscleLabel: "Chest",
            equipmentLabel: "Barbell",
            isCustom: false,
            isFavorite: false,
            imageUrl: null,
            equipmentType: "barbell",
            secondaryMuscleLabels: [],
            isArchived: false,
            canArchive: false,
          }}
          history={h}
          goals={{
            active: null,
            past: [],
            newGoalEligible: false,
            bodyweight: false,
          }}
          sp={{}}
          basePath="/history/exercises/ex-1"
          back={null}
          archiveBackHref="/history/exercises"
        />,
      ),
    );
  const callButtons = () => [
    ...container.querySelectorAll<HTMLButtonElement>(
      '[data-help-context="exercise.call"]',
    ),
  ];

  it("a Hold held at the limit gets the general words, never the plain Hold's", async () => {
    renderPage(
      history([{ sessionName: "Upper A", recommendation: HELD_AT_LIMIT }]),
    );
    const [b] = callButtons();
    expect(b.getAttribute("aria-label")).toBe("Why this call?");
    await act(async () => b.click());
    await settle();
    const text = sheet()!.textContent!;
    expect(text).toContain(plainHelpText(CALL_HELP.holdGeneral.explanation));
    expect(text).not.toMatch(
      /Until then, the weight stays|once you reach the top/,
    );
    expect(text).toContain("Your plan says 6–8 reps.");
  });

  it("with several recurring workouts each ? names its own line", () => {
    renderPage(
      history([
        { sessionName: "Upper A", recommendation: HELD_AT_LIMIT },
        { sessionName: "Upper B", recommendation: HELD_AT_LIMIT },
      ]),
    );
    expect(callButtons().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Why this call? Upper A, 6–8 reps",
      "Why this call? Upper B, 6–8 reps",
    ]);
  });
});

describe("a drag that starts on a help sheet's scrim never pages the card", () => {
  const open = (n: number) => ({
    setNumber: n,
    loggedSetId: null,
    weightLbs: null,
    reps: null,
    rir: null,
    saved: false,
    extra: false,
  });
  const card = (over: Partial<ExerciseCardDto>): ExerciseCardDto => ({
    loggedExerciseId: "le-1",
    performedExerciseName: "Barbell Bench Press",
    plannedExerciseName: "Barbell Bench Press",
    performedExerciseId: "x-1",
    plannedPrimaryMuscle: "chest",
    swapped: false,
    performedArchived: false,
    isGymVariable: false,
    requiresExternalWeight: true,
    gymName: "Downtown Gym",
    plannedSets: 2,
    plannedRepRange: { min: 6, max: 8 },
    suggestedWeightLbs: 185,
    workingWeightFromBaseline: false,
    previousPerformance: null,
    referencePerformance: null,
    weightContext: "trusted",
    skipped: false,
    sets: [open(1), open(2)],
    ...over,
  });
  const workout: WorkoutDto = {
    loggedSessionId: "ls-1",
    kind: "planned",
    sessionName: "Upper A",
    scheduledFor: "2026-12-06",
    status: "in_progress",
    gymName: "Downtown Gym",
    gymLocked: true,
    isHistoricalDate: false,
    scheduledDeloadWeek: false,
    exercises: [
      card({}),
      card({
        loggedExerciseId: "le-2",
        performedExerciseId: "x-2",
        performedExerciseName: "Seated Cable Row",
        plannedExerciseName: "Seated Cable Row",
      }),
    ],
    complete: false,
  };
  const pointer = (type: string, clientX: number) =>
    Object.assign(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX }),
      { pointerId: 1, pointerType: "touch" },
    );
  const position = () =>
    container.textContent?.match(/Exercise \d of \d/)?.[0] ?? null;

  it("a horizontal drag from the scrim leaves the same exercise in place", async () => {
    act(() =>
      root.render(
        <WorkoutRunner workout={workout} activeGyms={[]} progression={{}} />,
      ),
    );
    expect(position()).toBe("Exercise 1 of 2");
    const help = container.querySelector<HTMLButtonElement>(
      '[data-help-context="workout.rir"]',
    )!;
    await act(async () => help.click());
    await settle();
    const scrim = document.querySelector<HTMLElement>("[data-help-overlay]")!;
    expect(scrim).not.toBeNull();
    await act(async () => {
      scrim.dispatchEvent(pointer("pointerdown", 300));
      scrim.dispatchEvent(pointer("pointermove", 100));
      scrim.dispatchEvent(pointer("pointerup", 20));
    });
    expect(position()).toBe("Exercise 1 of 2");
  });
});
