/**
 * @jest-environment jsdom
 */
import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { PlanBlockDto } from "@overload/shared/contracts/plan";

/**
 * OVE-341 (the owner's device acceptance): Plan reads block card → This
 * week → Sessions → Training resources → Plan Library on the web as on the
 * phone, and Share block sits inside the block card.
 */
jest.mock("@/components/sharing/share-workout-button", () => ({
  ShareWorkoutButton: ({ title }: { title?: string }) => (
    <button type="button" data-share-block={title}>
      Share block
    </button>
  ),
}));

import {
  ActiveBlockCard,
  PlanSessions,
  PlanThisWeek,
} from "@/components/plan/plan-overview";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const session = (
  id: string,
  name: string,
  exerciseCount = 4,
  plannedSetCount?: number,
) => ({
  id,
  name,
  exerciseCount,
  archivedCount: 0,
  dayOfWeek: null,
  ...(plannedSetCount === undefined ? {} : { plannedSetCount }),
});

const BLOCK = {
  summary: {
    id: "m1",
    name: "Upper/Lower — 4 Days",
    status: "active",
    splitType: "custom",
    splitLabel: "Custom",
    startDate: "2026-11-29",
    endDate: "2027-01-02",
    lengthWeeks: 5,
    deloadEveryWeeks: 5,
    sessionCount: 4,
    issueCount: 0,
  },
  position: { kind: "running", week: 2, scheduledDeloadWeek: false },
  deloadWeeks: [5],
  template: [
    null,
    session("s-ua", "Upper A", 4, 12),
    session("s-la", "Lower A", 2, 6),
    null,
    null,
    session("s-ub", "Upper B", 3),
    session("s-lb", "Lower B", 2),
  ],
  templateCardio: [null, null, null, null, null, null, null],
  unscheduled: [],
  week: {
    weekNumber: 2,
    lengthWeeks: 5,
    rangeLabel: "Sun, Dec 6 – Sat, Dec 12",
    scheduledDeloadWeek: false,
    isCurrentWeek: true,
    days: [
      {
        dateIso: "2026-12-06",
        dayLabel: "Sun, Dec 6",
        isToday: false,
        sessions: [
          {
            sessionId: "s-lb",
            sessionName: "Lower B",
            state: "upcoming",
            loggedSessionId: null,
          },
        ],
        cardio: [],
      },
      {
        dateIso: "2026-12-07",
        dayLabel: "Mon, Dec 7",
        isToday: true,
        sessions: [],
        cardio: [],
      },
    ],
  },
} as unknown as PlanBlockDto;

const ACTIVE = {
  ...BLOCK.summary,
  id: "m1",
} as unknown as Parameters<typeof ActiveBlockCard>[0]["active"];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("Plan hierarchy on the web (OVE-341)", () => {
  it("the block card holds Share block and the way into the block", () => {
    act(() => root.render(<ActiveBlockCard active={ACTIVE} block={BLOCK} />));
    const card = host.querySelector('[data-slot="layered-card"]')!;
    expect(card.textContent).toContain("Upper/Lower — 4 Days");
    expect(card.textContent).toContain("Week 2 of 5");
    expect(card.textContent).toContain("Active");
    expect(
      card.querySelector('[data-share-block="Upper/Lower — 4 Days"]'),
    ).not.toBeNull();
    expect(
      [...card.querySelectorAll("a")].map((a) => a.getAttribute("href")),
    ).toContain("/plan/m1");
  });

  it("This week lists the dated days, today, rest and each session's state, linking to it", () => {
    act(() => root.render(<PlanThisWeek block={BLOCK} />));
    expect(host.querySelector("h2")?.textContent).toBe("This week");
    expect(host.textContent).toContain("Week 2 · Sun, Dec 6 – Sat, Dec 12");
    expect(host.textContent).toContain("Today");
    expect(host.textContent).toContain("Rest");
    expect(host.textContent).toContain("Upcoming");
    const lower = [...host.querySelectorAll("a")].find(
      (a) => a.textContent === "Lower B",
    )!;
    expect(lower.getAttribute("href")).toBe("/plan/m1/sessions/s-lb");
  });

  it("Sessions lists the block's sessions by weekday, with their planned sets (A4 RD-A4-30)", () => {
    act(() => root.render(<PlanSessions block={BLOCK} />));
    const rows = [...host.querySelectorAll("a")].map((a) => a.textContent);
    // An older payload without plannedSetCount reads as shipped.
    expect(rows).toEqual([
      "Upper ATue · 4 exercises · 12 sets",
      "Lower AWed · 2 exercises · 6 sets",
      "Upper BSat · 3 exercises",
      "Lower BSun · 2 exercises",
    ]);
    expect(host.querySelector("h2")?.textContent).toBe("Sessions");
    expect(host.querySelectorAll('[data-slot="icon-tile"]')).toHaveLength(4);
  });

  it("before the block starts: the start date, the phone's cadence words, and a plain Week heading (review #4, #6)", () => {
    const upcoming = {
      ...BLOCK,
      position: { kind: "upcoming", startsOn: "2026-12-14" },
      week: { ...BLOCK.week, isCurrentWeek: false, weekNumber: 1 },
    } as unknown as PlanBlockDto;
    act(() =>
      root.render(<ActiveBlockCard active={ACTIVE} block={upcoming} />),
    );
    expect(host.textContent).toContain("Starts Mon, Dec 14");
    expect(host.textContent).toContain("5 weeks · Custom · 4 sessions");
    expect(host.textContent).toContain("Deload every 5 weeks · week 5");
    act(() => root.render(<PlanThisWeek block={upcoming} />));
    expect(host.querySelector("h2")?.textContent).toBe("Week");
  });

  it("an active block without its overview still shows the card and Share", () => {
    act(() => root.render(<ActiveBlockCard active={ACTIVE} block={null} />));
    expect(host.textContent).toContain("Upper/Lower — 4 Days");
    expect(host.querySelector("[data-share-block]")).not.toBeNull();
    expect(host.textContent).not.toContain("Week 2 of 5");
  });

  it("two sessions on a shifted day and planned cardio each get their own line; the column comes from the ISO date", () => {
    const shifted = {
      ...BLOCK,
      week: {
        ...BLOCK.week,
        days: [
          {
            dateIso: "2026-12-08",
            dayLabel: "Tue, Dec 8",
            isToday: false,
            sessions: [
              {
                sessionId: "s-ua",
                sessionName: "Upper A",
                state: "complete",
                loggedSessionId: "l1",
              },
              {
                sessionId: "s-la",
                sessionName: "Lower A",
                state: "shifted",
                loggedSessionId: null,
              },
            ],
            cardio: [
              {
                scheduledFor: "2026-12-08",
                state: "upcoming",
                planned: { type: "Incline Walk", durationMin: 20 },
              },
            ],
          },
        ],
      },
    } as unknown as PlanBlockDto;
    act(() => root.render(<PlanThisWeek block={shifted} />));
    const links = [...host.querySelectorAll("a")];
    expect(links.map((a) => a.textContent)).toEqual(["Upper A", "Lower A"]);
    // 44 px targets (review #1).
    for (const a of links) expect(a.className).toContain("min-h-11");
    expect(host.textContent).toContain(
      "Cardio · Incline Walk · 20 minUpcoming",
    );
    expect(host.textContent).toContain("Shifted");
    expect(host.textContent).toMatch(/Tue\s*8/);
  });

  it("sessions not on the schedule follow the scheduled ones; none at all renders nothing", () => {
    const withUnscheduled = {
      ...BLOCK,
      unscheduled: [session("s-x", "Arms")],
    } as unknown as PlanBlockDto;
    act(() => root.render(<PlanSessions block={withUnscheduled} />));
    const rows = [...host.querySelectorAll("a")].map((a) => a.textContent);
    expect(rows[rows.length - 1]).toBe("ArmsNot on the schedule · 4 exercises");
    const empty = {
      ...BLOCK,
      template: [null, null, null, null, null, null, null],
      unscheduled: [],
    } as unknown as PlanBlockDto;
    act(() => root.render(<PlanSessions block={empty} />));
    expect(host.innerHTML).toBe("");
  });

  it("the page reads the overview only with an active block, and only for that block (review #2)", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/app/(app)/plan/page.tsx"),
      "utf8",
    );
    expect(page).toMatch(
      /home\.active \? await getPlanOverview\(account\) : null/,
    );
    expect(page).toMatch(/overview\.block\.summary\.id === home\.active\?\.id/);
  });

  it("the page reads block, This week, Sessions, Training resources, then Plan Library", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/app/(app)/plan/page.tsx"),
      "utf8",
    );
    const main = page.slice(page.indexOf("export default async function"));
    const order = [
      "<ActiveBlockCard",
      "<PlanThisWeek",
      "<PlanSessions",
      "<TrainingResources />",
      "{PLAN_LIBRARY_COPY.title}",
      "<StickyActions>",
    ].map((m) => main.lastIndexOf(m));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
