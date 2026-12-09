/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Pitch 26 (OVE-278) on the web: the History Calendar island (preview.tsx).
 * Grid roles and one tab stop, selection that updates the panel and the URL
 * in place, arrows/Home/End inside the month and PageUp/PageDown to the next
 * month, rows that open only logged workouts with the way back, the empty
 * date, empty month, and nothing-selected panels, and the switch.
 */
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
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

import { HistoryCalendar } from "@/components/history/history-calendar";
import { HistoryHeader } from "@/components/history/history-header";
import { historyBackHref } from "@/components/history/calendar-links";
import type {
  CalendarEntryDto,
  HistoryMonthDto,
} from "@overload/shared/contracts/history";
import { monthDays } from "@overload/shared/history/month";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const planned = (
  over: Partial<Extract<CalendarEntryDto, { type: "workout" }>> = {},
): CalendarEntryDto => ({
  type: "workout",
  loggedSessionId: "ls-up",
  sessionName: "Upper B",
  kind: "planned",
  state: "complete",
  blockName: "Hypertrophy Block 3",
  gymName: "Downtown Gym",
  exerciseCount: 5,
  ...over,
});

function month(
  entries: Record<string, CalendarEntryDto[]>,
  over: Partial<HistoryMonthDto> = {},
): HistoryMonthDto {
  return {
    month: "2026-11",
    monthLabel: "November 2026",
    todayIso: "2026-11-28",
    thisMonth: "2026-11",
    isThisMonth: true,
    prevMonth: "2026-10",
    nextMonth: "2026-12",
    days: monthDays("2026-11").map((dateIso) => ({
      dateIso,
      entries: entries[dateIso] ?? [],
    })),
    hasAnyHistory: true,
    ...over,
  };
}

const NOV = month({
  "2026-11-27": [
    planned({
      state: "upcoming",
      loggedSessionId: null,
      gymName: null,
      exerciseCount: null,
    }),
    planned({
      loggedSessionId: "ls-wi",
      kind: "wing_it",
      sessionName: "Wing-It workout",
      blockName: null,
      gymName: "Harbor Barbell",
      exerciseCount: 4,
    }),
  ],
  "2026-11-06": [planned({ state: "skipped", loggedSessionId: null })],
  "2026-11-02": [planned({ loggedSessionId: "ls-2", sessionName: "Upper A" })],
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  mockPush.mockReset();
  window.history.replaceState(null, "", "/history?view=calendar");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const mount = (m: HistoryMonthDto, requestedDate: string | null = null) =>
  act(() =>
    root.render(<HistoryCalendar month={m} requestedDate={requestedDate} />),
  );
const cell = (iso: string) =>
  host.querySelector<HTMLButtonElement>(
    `button[aria-label^="${new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`))}:"]`,
  )!;
const key = (el: Element, k: string) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  });

describe("HistoryCalendar", () => {
  it("focuses the grid's tab stop when a keyboard month change mounts it", () => {
    window.sessionStorage.setItem("overload.history-calendar.focus", "1");
    mount(NOV);
    expect(document.activeElement).toBe(cell("2026-11-28"));
    expect(
      window.sessionStorage.getItem("overload.history-calendar.focus"),
    ).toBeNull();
  });

  it("takes the selected date from the address when it has one", () => {
    window.history.replaceState(
      null,
      "",
      "/history?view=calendar&month=2026-11&date=2026-11-06",
    );
    mount(NOV, null);
    expect(host.querySelector("[data-day-title]")!.textContent).toBe(
      "Friday, November 6",
    );
  });

  it("is a labelled grid with weekday headers, one tab stop, and today selected", () => {
    mount(NOV);
    const grid = host.querySelector('[role="grid"]')!;
    const titleId = grid.getAttribute("aria-labelledby")!;
    expect(document.getElementById(titleId)!.textContent).toBe("November 2026");
    expect(host.querySelector("[data-month-title]")!.textContent).toBe(
      "November 2026",
    );
    const headers = [...host.querySelectorAll('[role="columnheader"]')].map(
      (h) => h.getAttribute("aria-label"),
    );
    expect(headers).toEqual([
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ]);
    const tabbable = [...host.querySelectorAll('[role="grid"] button')].filter(
      (b) => b.getAttribute("tabindex") === "0",
    );
    expect(tabbable).toHaveLength(1);
    expect(tabbable[0]).toBe(cell("2026-11-28"));
    expect(cell("2026-11-28").getAttribute("aria-current")).toBe("date");
    expect(cell("2026-11-28").getAttribute("aria-selected")).toBe("true");
    expect(host.querySelector("[data-day-title]")!.textContent).toBe(
      "Saturday, November 28",
    );
    expect(host.textContent).toContain(
      "Nothing logged or planned on this day.",
    );
  });

  it("speaks every entry of a date, and marks without color alone", () => {
    mount(NOV);
    expect(cell("2026-11-27").getAttribute("aria-label")).toBe(
      "Friday, November 27: Upper B, Upcoming; Wing-It workout, Done",
    );
    expect(cell("2026-11-26").getAttribute("aria-label")).toBe(
      "Thursday, November 26: nothing logged",
    );
    // Marks are decorative; the legend names each in words.
    expect(host.textContent).toContain("Skipped or shifted");
    expect(host.textContent).toContain("Wing-It");
  });

  it("selecting a date shows its entries, links only logged workouts, and writes ?date= in place", () => {
    mount(NOV);
    act(() => cell("2026-11-27").click());
    expect(window.location.search).toBe(
      "?view=calendar&month=2026-11&date=2026-11-27",
    );
    const panel = host.querySelector("[data-day-panel]")!;
    const rows = [...panel.querySelectorAll("li")];
    expect(rows.map((r) => r.textContent)).toEqual([
      "Upper BHypertrophy Block 3Upcoming",
      "Wing-It workoutHarbor Barbell · 4 exercisesDone",
    ]);
    // The planned day isn't a link; the Wing-It workout opens with the way back.
    expect(rows[0].querySelector("a")).toBeNull();
    expect(rows[1].querySelector("a")!.getAttribute("href")).toBe(
      "/history/ls-wi?from=calendar&month=2026-11&date=2026-11-27",
    );
  });

  it("moves with the arrows inside the month, Home/End in the week, and PageUp/PageDown by month", () => {
    mount(NOV, "2026-11-02");
    const start = cell("2026-11-02");
    key(start, "ArrowRight");
    expect(document.activeElement).toBe(cell("2026-11-03"));
    expect(window.location.search).toContain("date=2026-11-03");
    key(cell("2026-11-03"), "ArrowDown");
    expect(document.activeElement).toBe(cell("2026-11-10"));
    key(cell("2026-11-10"), "End");
    expect(document.activeElement).toBe(cell("2026-11-15"));
    key(cell("2026-11-15"), "Home");
    expect(document.activeElement).toBe(cell("2026-11-09"));
    // The ends stop at the month's first and last dates.
    key(cell("2026-11-09"), "ArrowUp");
    key(cell("2026-11-02"), "ArrowUp");
    expect(document.activeElement).toBe(cell("2026-11-01"));
    key(cell("2026-11-01"), "PageUp");
    // The next month's grid takes focus when it mounts (review #2).
    expect(
      window.sessionStorage.getItem("overload.history-calendar.focus"),
    ).toBe("1");
    expect(mockPush).toHaveBeenCalledWith(
      "/history?view=calendar&month=2026-10",
    );
    key(cell("2026-11-01"), "PageDown");
    expect(mockPush).toHaveBeenCalledWith(
      "/history?view=calendar&month=2026-12",
    );
  });

  it("keeps a requested date, and opens another month on its latest entry", () => {
    mount(NOV, "2026-11-06");
    expect(host.querySelector("[data-day-title]")!.textContent).toBe(
      "Friday, November 6",
    );
    act(() => root.render(<span />));
    mount(
      month(
        { "2026-10-14": [planned()] },
        {
          month: "2026-10",
          monthLabel: "October 2026",
          days: monthDays("2026-10").map((dateIso) => ({
            dateIso,
            entries: dateIso === "2026-10-14" ? [planned()] : [],
          })),
          isThisMonth: false,
        },
      ),
    );
    expect(host.querySelector("[data-day-title]")!.textContent).toBe(
      "Wednesday, October 14",
    );
    expect(host.textContent).toContain("This month");
  });

  it("an empty month says so plainly, and the ends have no arrow", () => {
    mount({
      ...month({}),
      month: "2026-10",
      monthLabel: "October 2026",
      days: monthDays("2026-10").map((dateIso) => ({ dateIso, entries: [] })),
      isThisMonth: false,
      prevMonth: null,
      nextMonth: "2026-11",
    });
    expect(host.textContent).toContain("Nothing logged or planned in October.");
    expect(host.querySelector('[aria-label="Previous month"]')).toBeNull();
    expect(
      host.querySelector('[aria-label="Next month"]')!.getAttribute("href"),
    ).toBe("/history?view=calendar&month=2026-11");
  });
});

describe("HistoryHeader and the way back", () => {
  it("marks the current segment (Overload 2.0 A4: Workouts · Calendar · Exercises)", () => {
    const html = renderToStaticMarkup(
      <HistoryHeader
        segment="calendar"
        calendarHref="/history?view=calendar"
      />,
    );
    expect(html).toContain('aria-label="History view"');
    expect(html).toMatch(/aria-current="page"[^>]*>Calendar/);
    expect(html).toContain('href="/history"');
    expect(html).toContain('href="/history/exercises"');
    expect(html).toMatch(/>Workouts</);
    expect(html).not.toMatch(/>List</);
  });

  it("returns to the calendar only from the calendar, echoing only real values", () => {
    expect(
      historyBackHref("2026-11-27", {
        from: "calendar",
        month: "2026-11",
        date: "2026-11-27",
      }),
    ).toBe("/history?view=calendar&month=2026-11&date=2026-11-27");
    expect(
      historyBackHref("2026-11-27", {
        from: "calendar",
        month: "2026-11",
        date: "<script>",
      }),
    ).toBe("/history?view=calendar&month=2026-11");
    expect(
      historyBackHref("2026-11-27", { from: "calendar", month: "junk" }),
    ).toBe("/history?week=2026-11-27");
    expect(historyBackHref("2026-11-27", {})).toBe("/history?week=2026-11-27");
    // A repeated parameter arrives as an array: never echoed, never a crash.
    expect(
      historyBackHref("2026-11-27", {
        from: "calendar",
        month: ["2026-11", "2026-10"],
        date: ["2026-11-01"],
      }),
    ).toBe("/history?week=2026-11-27");
  });
});
