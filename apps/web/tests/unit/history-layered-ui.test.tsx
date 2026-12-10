/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import type { HistoryWeekDto } from "@overload/shared/contracts/history";
import type {
  LoggedExerciseListDto,
  LoggedExerciseListItemDto,
} from "@overload/shared/contracts/exercise-history";
import type { TrendDto } from "@overload/shared/progression/history-types";

/**
 * Overload 2.0 A4 (spec §13, web components): History's segments are links
 * with `aria-current`; Workouts is one continuous scroll of weeks read one
 * week at a time; desktop selection marks `aria-current`; History →
 * Exercises searches, sorts, and shows its empty and no-match states, with
 * call tags only when the server sent `calls` (Pro) and one Pro note when it
 * withheld them (Free); the exercise page's trend locks e1RM and Weight on
 * Free and keeps Reps.
 */

const mockLoadWeek = jest.fn();
const mockLoadList = jest.fn();
jest.mock("@/app/(app)/history/actions", () => ({
  loadHistoryWeekAction: (...args: unknown[]) => mockLoadWeek(...args),
  loadLoggedExercisesAction: (...args: unknown[]) => mockLoadList(...args),
}));
jest.mock("@/components/cardio/cardio-history-line", () => ({
  CardioHistoryLine: () => <span>cardio-line</span>,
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

import { HistoryHeader } from "@/components/history/history-header";
import { HistoryWeeks } from "@/components/history/history-weeks";
import { LoggedExerciseList } from "@/components/history/logged-exercise-list";
import { LoggedExerciseListPane } from "@/components/history/logged-exercise-list-pane";
import { ExerciseTrend } from "@/components/exercises/history/exercise-trend";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const TODAY = "2026-12-09";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  mockLoadWeek.mockReset();
  mockLoadList.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

function week(over: Partial<HistoryWeekDto> = {}): HistoryWeekDto {
  return {
    weekStart: "2026-12-07",
    weekEnd: "2026-12-13",
    rangeLabel: "Dec 7 – 13",
    thisWeekStart: "2026-12-07",
    isThisWeek: true,
    prevWeekStart: "2026-11-30",
    nextWeekStart: null,
    view: {
      kind: "active",
      blockName: "Strength Block",
      weekNumber: 3,
      lengthWeeks: 6,
      days: [
        {
          dateIso: "2026-12-07",
          dayLabel: "Mon",
          sessionName: "Upper A",
          state: "complete",
          loggedSessionId: "ls-mon",
        },
        {
          dateIso: "2026-12-09",
          dayLabel: "Wed",
          sessionName: "Lower A",
          state: "upcoming",
          loggedSessionId: null,
        },
      ],
      cardio: [],
    },
    earlierBlocks: [],
    hasAnyHistory: true,
    rowFacts: {
      "ls-mon": { gymName: "Northside", workingSetCount: 12, newBest: true },
    },
    ...over,
  };
}

const lastWeek = (over: Partial<HistoryWeekDto> = {}): HistoryWeekDto =>
  week({
    weekStart: "2026-11-30",
    weekEnd: "2026-12-06",
    isThisWeek: false,
    prevWeekStart: null,
    view: {
      kind: "logged",
      blocks: [{ mesocycleId: "m-1", name: "Base Block", status: "active" }],
      days: [
        {
          dateIso: "2026-12-04",
          dayLabel: "Fri",
          workouts: [
            {
              mesocycleId: "m-1",
              name: "Base Block",
              status: "active",
              loggedSessionId: "ls-fri",
              sessionName: "Lower B",
              state: "complete",
            },
          ],
          cardio: [],
        },
      ],
    },
    rowFacts: {
      "ls-fri": { gymName: "Riverside", workingSetCount: 9, newBest: false },
    },
    ...over,
  });

describe("HistoryHeader", () => {
  it("the segments are links; the current one carries aria-current; search opens Exercises focused", () => {
    const html = renderToStaticMarkup(<HistoryHeader segment="exercises" />);
    expect(html).toMatch(/<nav[^>]*aria-label="History view"/);
    expect(html).toMatch(
      /<a[^>]*href="\/history\/exercises"[^>]*aria-current="page"[^>]*>Exercises<\/a>/,
    );
    expect(html).toMatch(/<a[^>]*href="\/history"[^>]*>Workouts<\/a>/);
    expect(html).not.toMatch(/href="\/history"[^>]*aria-current/);
    expect(html).toContain('href="/history/exercises?search=1"');
    expect(html).toContain('data-tour-anchor="page-history"');
  });
});

describe("HistoryWeeks (RD-A4-6: one continuous scroll)", () => {
  it("rows: date column, name, gym and working sets, New best, the planned-today row", () => {
    act(() => root.render(<HistoryWeeks initial={week()} todayIso={TODAY} />));
    const text = host.textContent ?? "";
    expect(text).toContain("This week");
    expect(text).toContain("Strength Block · Week 3 of 6");
    expect(text).toContain("Upper A");
    expect(text).toContain("Northside · 12 sets");
    expect(text).toContain("New best");
    const mon = host.querySelector('a[href="/history/ls-mon"]')!;
    expect(mon.getAttribute("aria-label")).toContain("Upper A");
    expect(mon.getAttribute("aria-label")).toContain("Monday, December 7");
    expect(mon.getAttribute("aria-label")).toContain("new best set");
    // Today's planned workout isn't a link (nothing logged yet).
    expect(host.querySelector('a[href^="/history/null"]')).toBeNull();
    // Newest first: Wednesday's row before Monday's.
    expect(text.indexOf("Lower A")).toBeLessThan(text.indexOf("Upper A"));
  });

  it("an older server (no rowFacts) shows the name and state only", () => {
    act(() =>
      root.render(
        <HistoryWeeks
          initial={week({ rowFacts: undefined })}
          todayIso={TODAY}
        />,
      ),
    );
    const text = host.textContent ?? "";
    expect(text).toContain("Upper A");
    expect(text).not.toContain("Northside");
    expect(text).not.toContain("New best");
  });

  it("loads each earlier week through the one-week read, then says that's everything", async () => {
    mockLoadWeek.mockResolvedValue({ ok: true, data: lastWeek() });
    act(() => root.render(<HistoryWeeks initial={week()} todayIso={TODAY} />));
    const more = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Show the week before",
    )!;
    await act(async () => {
      more.click();
    });
    await flush();
    expect(mockLoadWeek).toHaveBeenCalledWith({ weekStart: "2026-11-30" });
    const text = host.textContent ?? "";
    expect(text).toContain("Last week");
    expect(text).toContain("Lower B");
    expect(text).toContain("Riverside · 9 sets");
    expect(text).toContain("That's everything.");
    expect(
      [...host.querySelectorAll("button")].some(
        (b) => b.textContent === "Show the week before",
      ),
    ).toBe(false);
  });

  it("a week the server already sent stops the scroll instead of asking again", async () => {
    // An unusable start answers this week (the page's rule): the same week
    // as the head must end the scroll, not loop on it.
    mockLoadWeek.mockResolvedValue({ ok: true, data: week() });
    act(() => root.render(<HistoryWeeks initial={week()} todayIso={TODAY} />));
    await act(async () => {
      [...host.querySelectorAll("button")]
        .find((b) => b.textContent === "Show the week before")!
        .click();
    });
    await flush();
    expect(mockLoadWeek).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("That's everything.");
    expect(
      [...host.querySelectorAll("button")].some(
        (b) => b.textContent === "Show the week before",
      ),
    ).toBe(false);
    expect(host.textContent?.match(/Upper A/g)?.length).toBe(1);
  });

  it("a failed earlier week says so and retries; nothing already shown is lost", async () => {
    mockLoadWeek
      .mockResolvedValueOnce({
        ok: false,
        error: { code: "internal_error", message: "x" },
      })
      .mockResolvedValueOnce({ ok: true, data: lastWeek() });
    act(() => root.render(<HistoryWeeks initial={week()} todayIso={TODAY} />));
    await act(async () => {
      [...host.querySelectorAll("button")]
        .find((b) => b.textContent === "Show the week before")!
        .click();
    });
    await flush();
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(host.textContent).toContain("Upper A");
    await act(async () => {
      [...host.querySelectorAll("button")]
        .find((b) => b.textContent === "Retry")!
        .click();
    });
    await flush();
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(host.textContent).toContain("Lower B");
  });

  it("desktop selection: the shown workout's row is marked", () => {
    act(() =>
      root.render(
        <HistoryWeeks initial={week()} todayIso={TODAY} selectedId="ls-mon" />,
      ),
    );
    expect(
      host
        .querySelector('a[href="/history/ls-mon"]')!
        .getAttribute("aria-current"),
    ).toBe("page");
  });
});

function item(
  over: Partial<LoggedExerciseListItemDto>,
): LoggedExerciseListItemDto {
  return {
    exerciseId: "ex-bench",
    name: "Bench Press",
    isArchived: false,
    kind: "loaded",
    lastIso: "2026-12-07",
    bestSet: { weightLbs: 185, reps: 8, dateIso: "2026-12-03" },
    machine: null,
    newBest: false,
    historyHref: "/history/exercises/ex-bench",
    ...over,
  };
}

const LIST: LoggedExerciseListDto = {
  exercises: [
    item({ newBest: true }),
    item({
      exerciseId: "ex-curl",
      name: "Écarté Curl",
      lastIso: "2026-12-01",
      historyHref: "/history/exercises/ex-curl",
    }),
    item({
      exerciseId: "ex-press",
      name: "Leg Press",
      kind: "machine",
      lastIso: "2026-11-20",
      machine: { gymId: "g-1", gymName: "Northside", workingWeightLbs: 270 },
      isArchived: true,
      historyHref: "/history/exercises/ex-press?gym=g-1",
    }),
  ],
};

describe("LoggedExerciseList (History → Exercises)", () => {
  const typeInto = (input: HTMLInputElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!;
    act(() => {
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const names = () =>
    [...host.querySelectorAll("li a")].map((a) => a.getAttribute("href"));

  it("lists every lift most recent first with its meta line; archived is marked", () => {
    act(() => root.render(<LoggedExerciseList data={LIST} todayIso={TODAY} />));
    expect(names()).toEqual([
      "/history/exercises/ex-bench",
      "/history/exercises/ex-curl",
      "/history/exercises/ex-press?gym=g-1",
    ]);
    const text = host.textContent ?? "";
    expect(text).toContain("3 exercises · most recent first");
    expect(text).toContain("Best 185 × 8 · last Dec 7");
    expect(text).toContain("270 lb at Northside · last Nov 20");
    expect(text).toContain("Archived");
    expect(text).toContain("New best");
  });

  it("search is case- and accent-blind; no match offers Clear search", () => {
    act(() => root.render(<LoggedExerciseList data={LIST} todayIso={TODAY} />));
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    typeInto(input, "ECARTE");
    expect(names()).toEqual(["/history/exercises/ex-curl"]);
    typeInto(input, "deadlift");
    expect(host.textContent).toContain(
      "No logged exercise matches “deadlift”.",
    );
    const clear = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Clear search",
    )!;
    act(() => clear.click());
    expect(names()).toHaveLength(3);
  });

  it("the search capsule lands with the field focused", () => {
    act(() =>
      root.render(
        <LoggedExerciseList data={LIST} todayIso={TODAY} autoFocusSearch />,
      ),
    );
    expect(document.activeElement).toBe(
      host.querySelector('input[type="search"]'),
    );
  });

  it("empty: the never-logged state, no search", () => {
    act(() =>
      root.render(
        <LoggedExerciseList data={{ exercises: [] }} todayIso={TODAY} />,
      ),
    );
    expect(host.textContent).toContain("No lifts logged yet.");
    expect(host.querySelector('input[type="search"]')).toBeNull();
  });

  it("Pro: the call tag from `calls`; Free: no tag and one Pro note", () => {
    act(() =>
      root.render(
        <LoggedExerciseList
          data={{
            ...LIST,
            calls: { "ex-bench": "progress", "ex-curl": "hold_flat" },
          }}
          todayIso={TODAY}
        />,
      ),
    );
    expect(host.textContent).toContain("Progress");
    expect(host.textContent).toContain("Hold — trend flat");
    expect(host.querySelector('[data-testid="upgrade-note"]')).toBeNull();

    act(() =>
      root.render(
        <LoggedExerciseList
          data={{ ...LIST, locked: "progression_insights" }}
          todayIso={TODAY}
        />,
      ),
    );
    expect(host.textContent).not.toMatch(/Progress\b|Deload|trend flat/);
    expect(host.querySelectorAll('[data-testid="upgrade-note"]')).toHaveLength(
      1,
    );
    expect(host.textContent).toContain("Calls are part of Pro.");
  });

  it("desktop selection marks the shown exercise", () => {
    act(() =>
      root.render(
        <LoggedExerciseList
          data={LIST}
          todayIso={TODAY}
          selectedId="ex-curl"
        />,
      ),
    );
    expect(
      host
        .querySelector('a[href="/history/exercises/ex-curl"]')!
        .getAttribute("aria-current"),
    ).toBe("page");
  });
});

describe("LoggedExerciseListPane (the exercise page's desktop list)", () => {
  const listeners = new Set<() => void>();
  let wide = false;
  const original = window.matchMedia;
  beforeEach(() => {
    listeners.clear();
    window.matchMedia = ((query: string) => ({
      get matches() {
        return query === "(min-width: 1024px)" && wide;
      },
      media: query,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    window.matchMedia = original;
  });

  it("a phone view never reads the list", async () => {
    wide = false;
    act(() =>
      root.render(
        <LoggedExerciseListPane todayIso={TODAY} selectedId="ex-bench" />,
      ),
    );
    await flush();
    expect(mockLoadList).not.toHaveBeenCalled();
    expect(host.textContent).toBe("");
  });

  it("from 1024 px it reads the list once and marks the shown exercise", async () => {
    wide = true;
    mockLoadList.mockResolvedValue({ ok: true, data: LIST });
    act(() =>
      root.render(
        <LoggedExerciseListPane todayIso={TODAY} selectedId="ex-curl" />,
      ),
    );
    await flush();
    expect(mockLoadList).toHaveBeenCalledTimes(1);
    expect(mockLoadList).toHaveBeenCalledWith();
    expect(host.textContent).toContain("Leg Press");
    expect(
      host
        .querySelector('a[href="/history/exercises/ex-curl"]')!
        .getAttribute("aria-current"),
    ).toBe("page");
  });

  it("widening the window later reads it then", async () => {
    wide = false;
    mockLoadList.mockResolvedValue({ ok: true, data: LIST });
    act(() =>
      root.render(
        <LoggedExerciseListPane todayIso={TODAY} selectedId="ex-curl" />,
      ),
    );
    await flush();
    expect(mockLoadList).not.toHaveBeenCalled();
    wide = true;
    act(() => listeners.forEach((fn) => fn()));
    await flush();
    expect(mockLoadList).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Leg Press");
  });

  it("a failed read says so and retries", async () => {
    wide = true;
    mockLoadList
      .mockResolvedValueOnce({
        ok: false,
        error: { code: "internal_error", message: "x" },
      })
      .mockResolvedValueOnce({ ok: true, data: LIST });
    act(() =>
      root.render(
        <LoggedExerciseListPane todayIso={TODAY} selectedId="ex-curl" />,
      ),
    );
    await flush();
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    await act(async () => {
      [...host.querySelectorAll("button")]
        .find((b) => b.textContent === "Retry")!
        .click();
    });
    await flush();
    expect(mockLoadList).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain("Leg Press");
  });
});

describe("ExerciseTrend (RD-A4-9)", () => {
  const trend = (values: number[]): TrendDto => ({
    points: values.map((v, i) => ({
      dateIso: `2026-11-0${i + 1}`,
      dateLabel: `Nov ${i + 1}`,
      value: v,
      scheduledDeload: false,
      setsLabel: "",
    })),
    latest: values.at(-1) ?? null,
  });

  it("Pro loaded lift: e1RM · Weight · Reps, e1RM chosen", () => {
    act(() =>
      root.render(
        <ExerciseTrend
          e1rm={trend([240])}
          weight={trend([185])}
          reps={trend([8])}
          scopeName={null}
          externalLoad
        />,
      ),
    );
    const tabs = [...host.querySelectorAll('[role="tab"]')];
    expect(tabs.map((t) => t.textContent)).toEqual(["e1RM", "Weight", "Reps"]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
  });

  it("Free loaded lift: e1RM and Weight locked, Reps chosen with real points, no locked number", () => {
    act(() =>
      root.render(
        <ExerciseTrend
          e1rm={null}
          weight={null}
          reps={trend([8])}
          scopeName={null}
          externalLoad
        />,
      ),
    );
    const tabs = [...host.querySelectorAll('[role="tab"]')];
    expect(tabs.map((t) => t.textContent)).toEqual([
      "e1RM, part of Pro",
      "Weight, part of Pro",
      "Reps",
    ]);
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    expect(host.textContent).toContain("8 reps in the best set");
    act(() => (tabs[0] as HTMLButtonElement).click());
    const panel = host.querySelector('[role="tabpanel"]')!;
    // A6 (RD-A6-4): the shared trend lock line, with the lock, the same
    // words as the iPhone's.
    expect(panel.textContent).toBe(
      "The e1RM and weight trends are part of Pro.",
    );
    expect(
      panel.querySelector('[data-testid="lock-line"] .lucide-lock'),
    ).not.toBeNull();
  });

  it("bodyweight: Reps only, no segments", () => {
    act(() =>
      root.render(
        <ExerciseTrend
          e1rm={null}
          weight={null}
          reps={trend([18, 20])}
          scopeName={null}
          externalLoad={false}
        />,
      ),
    );
    expect(host.querySelector('[role="tablist"]')).toBeNull();
    expect(host.textContent).toContain("most reps in a working set");
  });
});
