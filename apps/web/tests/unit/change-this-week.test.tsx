/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type {
  ThisWeekDay,
  ThisWeekDto,
  ThisWeekWorkout,
} from "@overload/shared/contracts/schedule";

/**
 * Overload 2.0 A4 (design.md P1; RD-A4-12): Plan → Change this week opens the
 * shipped week controls (Today's day cells, preview and confirmations) in a
 * dialog that is a bottom sheet under 768 px, and calls only the shipped
 * schedule server actions. The row shows only while a workout this week can
 * still change.
 */
const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    refresh: mockRefresh,
  }),
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  }),
}));
const mockSkip = jest.fn();
const mockMove = jest.fn();
jest.mock("@/app/(app)/log/actions", () => ({
  skipUpcomingWorkoutAction: (...a: unknown[]) => mockSkip(...a),
  rescheduleWorkoutAction: (...a: unknown[]) => mockMove(...a),
}));

import { ChangeThisWeek } from "@/components/plan/change-this-week";

const TODAY = "2026-11-24";
const workout = (
  name: string,
  scheduledFor: string,
  over: Partial<ThisWeekWorkout> = {},
): ThisWeekWorkout => ({
  sessionId: `s-${name.toLowerCase().replace(/\s/g, "-")}`,
  scheduledFor,
  sessionName: name,
  state: "upcoming",
  loggedSessionId: null,
  movedFrom: null,
  adjustable: scheduledFor >= TODAY,
  exercises: [{ name: "Barbell Bench Press", scheme: "3 × 6–8" }],
  ...over,
});
const LABELS: [string, string, string][] = [
  ["2026-11-23", "Mon", "23"],
  ["2026-11-24", "Tue", "24"],
  ["2026-11-25", "Wed", "25"],
  ["2026-11-26", "Thu", "26"],
  ["2026-11-27", "Fri", "27"],
  ["2026-11-28", "Sat", "28"],
  ["2026-11-29", "Sun", "29"],
];
function weekOf(
  workouts: Record<string, ThisWeekWorkout | null>,
  over: Partial<ThisWeekDto> = {},
): ThisWeekDto {
  const days: ThisWeekDay[] = LABELS.map(([iso, wd, n]) => ({
    dateIso: iso,
    weekday: wd,
    dayOfMonth: n,
    dayLabel: `${wd}, Nov ${n}`,
    isToday: iso === TODAY,
    isPast: iso < TODAY,
    workout: workouts[iso] ?? null,
    skipped: [],
  }));
  return {
    mesocycleId: "m1",
    weekNumber: 3,
    lengthWeeks: 5,
    rangeLabel: "Nov 23 – 29",
    scheduledDeloadWeek: false,
    today: TODAY,
    days,
    blockedReason: null,
    ...over,
  };
}
const DONE_MONDAY = workout("Upper A", "2026-11-23", {
  state: "complete",
  loggedSessionId: "ls-done",
  adjustable: false,
});
// Today is a rest day; Wednesday's Lower A is the first that can change.
const WEEK = weekOf({
  "2026-11-23": DONE_MONDAY,
  "2026-11-25": workout("Lower A", "2026-11-25"),
});

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  jest.clearAllMocks();
  mockSkip.mockResolvedValue({
    ok: true,
    data: { missedOn: "2026-11-25", outcome: "skipped" },
  });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

/** The last matching button: inside an open dialog, its own button. */
const button = (text: string) =>
  [...document.querySelectorAll("button")]
    .filter((b) => b.textContent?.trim() === text)
    .at(-1);
const sheet = () => document.querySelector('[data-testid="change-this-week"]');
const changeRow = () =>
  [...container.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("Change this week"),
  );

describe("Change this week on the web (A4)", () => {
  it("renders nothing when no workout this week can change", () => {
    act(() =>
      root.render(
        <ChangeThisWeek week={weekOf({ "2026-11-23": DONE_MONDAY })} />,
      ),
    );
    expect(container.innerHTML).toBe("");
  });

  it("the row opens the sheet on the first day that can change, with the shipped actions", async () => {
    act(() => root.render(<ChangeThisWeek week={WEEK} />));
    const row = changeRow();
    expect(row).toBeTruthy();
    expect(container.querySelector('[data-slot="icon-tile"]')).not.toBeNull();
    expect(sheet()).toBeNull();
    await act(async () => row!.click());
    const dialog = sheet();
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain("This week");
    expect(dialog!.textContent).toContain("Week 3 of 5 · Nov 23 – 29");
    expect(dialog!.textContent).toContain("Changes apply to this week only.");
    // The shipped day cells, Wednesday selected.
    const tabs = [...dialog!.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(7);
    const selected = tabs.find(
      (t) => t.getAttribute("aria-selected") === "true",
    );
    expect(selected?.getAttribute("aria-label")).toBe(
      "Wed, Nov 25, Lower A, planned",
    );
    expect(button("Swap day")).toBeTruthy();
    expect(button("Skip workout")).toBeTruthy();
    expect(button("Train today")).toBeTruthy();
    // No Back to today inside the sheet.
    expect(button("Back to today")).toBeUndefined();
    expect(mockSkip).not.toHaveBeenCalled();
    expect(mockMove).not.toHaveBeenCalled();
  });

  it("Skip confirms first, then calls the shipped skip action once", async () => {
    act(() => root.render(<ChangeThisWeek week={WEEK} />));
    const row = changeRow();
    await act(async () => row!.click());
    await act(async () => button("Skip workout")!.click());
    expect(document.body.textContent).toContain("Skip Lower A this week?");
    expect(mockSkip).not.toHaveBeenCalled();
    await act(async () => button("Skip workout")!.click());
    expect(mockSkip).toHaveBeenCalledTimes(1);
    expect(mockSkip.mock.calls[0][0]).toMatchObject({
      mesocycleId: "m1",
      sessionId: "s-lower-a",
      scheduledFor: "2026-11-25",
    });
    expect(mockMove).not.toHaveBeenCalled();
  });

  it("a week waiting on a missed day still shows the row, and the sheet says why", async () => {
    const blocked = { ...WEEK, blockedReason: "Answer the missed day first." };
    act(() => root.render(<ChangeThisWeek week={blocked} />));
    const row = changeRow();
    await act(async () => row!.click());
    expect(sheet()!.textContent).toContain("Answer the missed day first.");
    expect(button("Skip workout")).toBeUndefined();
  });
});
