/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  ActiveGoalDto,
  GoalDetailDto,
  GoalHistoryDto,
  GoalReachedDto,
} from "@overload/shared/contracts/goals";

/**
 * Overload 2.0 A4 Goals (spec §15 slice 3, RD-A4-14, RD-A4-15; design.md §8
 * G1–G2): the Goals tab shows GoalCards whose ring keeps the whole percent on
 * one line ("86%", "—" before any performance, never 0%) instead of flat
 * bars, the calm Goal reached card, the Goal history row and New goal, the
 * empty state, two columns from 1024, long names and archived tags; the
 * detail leads with a 104 ring and keeps every shipped action; Goal history
 * and the picker are Layered rows. Goals are Free: nothing here is gated.
 */

const mockPush = jest.fn();
const mockAcknowledge = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock("@/app/(app)/goals/actions", () => ({
  acknowledgeGoalCompletionAction: (...args: unknown[]) =>
    mockAcknowledge(...args),
  archiveGoalAction: jest.fn(),
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { error: jest.fn() }),
}));
jest.mock("@/lib/tour/steps", () => ({
  tourAnchor: (id: string) => ({ "data-tour-anchor": id }),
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

import { GoalCard } from "@/components/goals/goal-card";
import { GoalsOverview } from "@/components/goals/goals-overview";
import { GoalDetailView } from "@/components/goals/goal-detail";
import { GoalHistoryList } from "@/components/goals/goal-history-list";
import { GoalExercisePicker } from "@/components/goals/goal-exercise-picker";
import { TodayGoals } from "@/components/today/today-goals";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const context = {
  exerciseArchived: false,
  gymId: null,
  gymName: null,
  gymArchived: false,
  createdAtIso: "2026-11-02T15:00:00.000Z",
  createdLabel: "Nov 2, 2026",
};
const BENCH: ActiveGoalDto = {
  ...context,
  goalId: "goal-bench",
  exerciseId: "ex-bench",
  exerciseName: "Barbell Bench Press",
  targetWeightLbs: 225,
  targetReps: 5,
  targetLabel: "225 lb × 5",
  percent: 86,
  targetE1rm: 263,
  best: {
    e1rm: 228,
    weightLbs: 180,
    reps: 8,
    dateIso: "2026-12-03",
    dateLabel: "Dec 3",
  },
};
const CHEST: ActiveGoalDto = {
  ...context,
  goalId: "goal-chest",
  exerciseId: "ex-chest",
  exerciseName: "Leverage Chest Press",
  gymId: "gym-north",
  gymName: "Northside Strength",
  targetWeightLbs: 180,
  targetReps: 10,
  targetLabel: "180 lb × 10",
  percent: null,
  targetE1rm: 240,
  best: null,
};
const SQUAT: GoalReachedDto = {
  ...context,
  goalId: "goal-squat",
  exerciseId: "ex-squat",
  exerciseName: "Barbell Back Squat",
  targetWeightLbs: 275,
  targetReps: 5,
  targetLabel: "275 lb × 5",
  alreadyReached: false,
  newGoalHref: "/goals/new/ex-squat",
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  mockPush.mockReset();
  mockAcknowledge.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (node: React.ReactNode) => act(() => root.render(node));

describe("GoalCard (RD-A4-14)", () => {
  it("the ring keeps the whole percent on one line and says it in words", () => {
    render(<GoalCard goal={BENCH} />);
    const ring = host.querySelector('[role="progressbar"]')!;
    expect(ring.getAttribute("aria-label")).toBe("86 percent of goal");
    expect(ring.getAttribute("aria-valuenow")).toBe("86");
    const label = [...ring.querySelectorAll("span")].find(
      (s) => s.textContent === "86%",
    )!;
    // One string, never wrapped ("86" over "%" was the pre-Layered ring).
    expect(label.className).toContain("whitespace-nowrap");
    const link = host.querySelector('a[href="/goals/goal-bench"]')!;
    expect(link.getAttribute("aria-label")).toBe(
      "Goal, Barbell Bench Press, 225 pounds for 5, 86 percent of goal, e1RM 228 of 263 lb",
    );
    const text = host.textContent ?? "";
    expect(text).toContain("Goal · Barbell Bench Press");
    expect(text).toContain("225 lb × 5");
    expect(text).toContain("e1RM 228 of 263 lb");
  });

  it("before any performance: '—' and the words, never 0%", () => {
    render(<GoalCard goal={CHEST} />);
    const text = host.textContent ?? "";
    expect(text).toContain("—");
    expect(text).not.toContain("0%");
    expect(text).toContain("No performance recorded yet · Northside Strength");
    const ring = host.querySelector('[role="progressbar"]')!;
    expect(ring.getAttribute("aria-label")).toBe("No performance recorded yet");
    // Never "0 percent" in speech either (review of #488).
    expect(ring.hasAttribute("aria-valuenow")).toBe(false);
    // The track only: no arc is drawn.
    expect(ring.querySelectorAll("circle")).toHaveLength(1);
  });

  it("an archived exercise or gym is one neutral tag; a long name truncates", () => {
    const long = {
      ...BENCH,
      exerciseName:
        "Single-Arm Half-Kneeling Landmine Press With Pause At The Bottom",
      exerciseArchived: true,
    };
    render(<GoalCard goal={long} />);
    expect(host.textContent).toContain("Archived");
    const label = [...host.querySelectorAll("span")].find(
      (s) => s.textContent === `Goal · ${long.exerciseName}`,
    )!;
    expect(label.className).toContain("truncate");
    expect(host.querySelector("a")!.getAttribute("aria-label")).toContain(
      "exercise archived",
    );
  });

  it("Today renders the same card", () => {
    const html = renderToStaticMarkup(
      <TodayGoals goals={{ reached: [], active: [BENCH], activeTotal: 1 }} />,
    );
    expect(html).toContain('data-testid="goal-card"');
    expect(html).toContain("86%");
  });
});

describe("G1 Goals", () => {
  it("reached card, GoalCards in two columns from 1024, history row, New goal", () => {
    render(
      <GoalsOverview
        reached={[SQUAT]}
        goals={[BENCH, CHEST]}
        historyCount={4}
      />,
    );
    const h1 = host.querySelector("h1")!;
    expect(h1.textContent).toBe("Goals");
    // The Goals step left the tours with A5 (OVE-365), and its anchor too.
    expect(h1.getAttribute("data-tour-anchor")).toBeNull();
    const text = host.textContent ?? "";
    expect(text).toContain("Goal reached");
    expect(text).toContain("Barbell Back Squat · 275 lb × 5");
    // The reached card comes first, then the GoalCards.
    expect(text.indexOf("Goal reached")).toBeLessThan(
      text.indexOf("Goal · Barbell Bench Press"),
    );
    const list = host.querySelector('ul[aria-label="Active goals"]')!;
    expect(list.className).toContain("lg:grid-cols-2");
    expect(list.querySelectorAll('[data-testid="goal-card"]')).toHaveLength(2);
    // No flat bars anywhere.
    expect(host.querySelectorAll('[role="progressbar"]')).toHaveLength(2);
    const history = host.querySelector('a[href="/goals/history"]')!;
    expect(history.getAttribute("aria-label")).toBe("Goal history, 4");
    // New goal in the title row (md+) and at thumb reach on phones.
    expect(host.querySelectorAll('a[href="/goals/new"]')).toHaveLength(2);
  });

  it("the reached card is calm (the card surface, no tint) and acknowledges", async () => {
    mockAcknowledge.mockResolvedValue({ ok: true, data: null });
    render(<GoalsOverview reached={[SQUAT]} goals={[]} historyCount={0} />);
    const card = host.querySelector('[role="status"]')!;
    expect(card.className).toContain("layered-card");
    expect(card.className).not.toMatch(/bg-primary|border-primary/);
    const setNew = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Set a new goal",
    )!;
    await act(async () => {
      setNew.click();
    });
    expect(mockAcknowledge).toHaveBeenCalledWith("goal-squat");
    expect(mockPush).toHaveBeenCalledWith("/goals/new/ex-squat");
  });

  it("no goals: one card that says so, with New goal; no history row", () => {
    render(<GoalsOverview reached={[]} goals={[]} historyCount={0} />);
    const text = host.textContent ?? "";
    expect(text).toContain("No goals yet.");
    expect(text).toContain(
      "Set a weight × reps target for a lift to track it here.",
    );
    expect(host.querySelectorAll('a[href="/goals/new"]')).toHaveLength(1);
    expect(host.querySelector('a[href="/goals/history"]')).toBeNull();
  });
});

describe("G2 Goal detail", () => {
  const ACTIVE: GoalDetailDto = { kind: "active", ...BENCH };

  it("active: 104 ring, target, Best and Target rows, scope, history, Archive", () => {
    render(<GoalDetailView goal={ACTIVE} />);
    expect(host.querySelector("h1")!.textContent).toBe(
      "Barbell Bench Press · set Nov 2, 2026",
    );
    const ring = host.querySelector('[role="progressbar"]') as HTMLElement;
    expect(ring.style.width).toBe("104px");
    expect(ring.getAttribute("aria-label")).toBe("86 percent of goal");
    const text = host.textContent ?? "";
    expect(text).toContain("225 lb × 5");
    expect(text).toContain("228 lb e1RM · from 180 × 8 · Dec 3");
    expect(text).toContain("263 lb e1RM");
    expect(text).toContain("Best session across all gyms.");
    expect(
      host.querySelector('a[href="/history/exercises/ex-bench"]')!.textContent,
    ).toContain("Exercise history");
    const archive = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Archive goal",
    )!;
    expect(archive.className).toContain("text-destructive-text");
  });

  it("a machine goal before any performance: '—', its gym, and its history at that gym", () => {
    render(<GoalDetailView goal={{ kind: "active", ...CHEST }} />);
    const text = host.textContent ?? "";
    expect(text).toContain("—");
    expect(text).not.toContain("0%");
    expect(text).toContain(
      "No performance recorded yet at Northside Strength.",
    );
    expect(text).not.toContain("Best");
    // The detail ring is focused alone: it announces no value (review of #488).
    const ring = host.querySelector('[role="progressbar"]')!;
    expect(ring.getAttribute("aria-label")).toBe("No performance recorded yet");
    expect(ring.hasAttribute("aria-valuenow")).toBe(false);
    expect(
      host.querySelector('a[href="/history/exercises/ex-chest?gym=gym-north"]'),
    ).not.toBeNull();
  });

  const archived = (
    over: Partial<Extract<GoalDetailDto, { kind: "archived" }>> = {},
  ): GoalDetailDto => ({
    kind: "archived",
    ...BENCH,
    outcome: "completed",
    archivedAtIso: "2026-12-04T15:00:00.000Z",
    archivedLabel: "Dec 4, 2026",
    unacknowledged: false,
    alreadyReached: false,
    newGoalHref: "/goals/new/ex-bench",
    ...over,
  });

  it("reached: outcome, target, dates, Share achievement, Set a new goal; no ring", () => {
    render(<GoalDetailView goal={archived()} />);
    const text = host.textContent ?? "";
    expect(text).toContain("Reached Dec 4, 2026");
    expect(text).toContain("Set Nov 2, 2026");
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
    expect(
      host.querySelector('a[href="/cards/goal/goal-bench"]'),
    ).not.toBeNull();
    expect(
      host.querySelector('a[href="/goals/new/ex-bench"]')!.textContent,
    ).toBe("Set a new goal");
  });

  it("archived by hand: no Share achievement; no new goal when the server says none", () => {
    render(
      <GoalDetailView
        goal={archived({ outcome: "manual", newGoalHref: null })}
      />,
    );
    const text = host.textContent ?? "";
    expect(text).toContain("Archived Dec 4, 2026");
    expect(host.querySelector('a[href^="/cards/"]')).toBeNull();
    expect(text).not.toContain("Set a new goal");
  });
});

describe("Goal history and the picker", () => {
  const PAST: GoalHistoryDto = {
    ...CHEST,
    gymArchived: true,
    outcome: "completed",
    archivedAtIso: "2026-11-20T15:00:00.000Z",
    archivedLabel: "Nov 20, 2026",
  };

  it("history rows read Exercise · target · outcome, archived marked", () => {
    render(<GoalHistoryList goals={[PAST]} />);
    const row = host.querySelector('a[href="/goals/goal-chest"]')!;
    expect(row.textContent).toContain(
      "Leverage Chest Press · Northside Strength",
    );
    expect(row.textContent).toContain("180 lb × 10 · Reached Nov 20, 2026");
    expect(row.textContent).toContain("Archived");
    expect(row.getAttribute("aria-label")).toContain("archived");
  });

  it("an empty history says so", () => {
    render(<GoalHistoryList goals={[]} />);
    expect(host.textContent).toContain("No goal history yet.");
  });

  it("the picker marks a lift with an active goal and links to that goal", () => {
    const item = (id: string, name: string) => ({
      id,
      name,
      imageUrl: null,
      isCustom: false,
      primaryMuscleLabel: "Chest",
      equipmentLabel: "Barbell",
    });
    render(
      <GoalExercisePicker
        items={
          [
            item("ex-bench", "Barbell Bench Press"),
            item("ex-incline", "Incline Bench Press"),
          ] as never
        }
        activeGoalByExercise={new Map([["ex-bench", "goal-bench"]])}
      />,
    );
    const set = host.querySelector('a[href="/goals/goal-bench"]')!;
    expect(set.textContent).toContain("Goal set");
    expect(
      host.querySelector('a[href="/goals/new/ex-incline"]'),
    ).not.toBeNull();
  });
});
