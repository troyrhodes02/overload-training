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

const session = (id: string, name: string, exerciseCount = 4) => ({
  id,
  name,
  exerciseCount,
  archivedCount: 0,
  dayOfWeek: null,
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
    session("s-ua", "Upper A"),
    session("s-la", "Lower A", 2),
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

  it("Sessions lists the block's sessions by weekday", () => {
    act(() => root.render(<PlanSessions block={BLOCK} />));
    const rows = [...host.querySelectorAll("a")].map((a) => a.textContent);
    expect(rows).toEqual([
      "Tuesday · Upper A4 exercises",
      "Wednesday · Lower A2 exercises",
      "Saturday · Upper B3 exercises",
      "Sunday · Lower B2 exercises",
    ]);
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
