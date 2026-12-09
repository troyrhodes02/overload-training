/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { LoggedWorkoutDetailDto } from "@overload/shared/contracts/logging";

/**
 * OVE-317: web History's record of a workout. In progress, it says so and
 * offers Resume workout (never a dead end); finished, it offers no Resume.
 * A Wing-It exercise is never "(as planned)" — there is no plan.
 */
const mockDetail = jest.fn<Promise<LoggedWorkoutDetailDto | null>, []>();
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => ({ userId: "u-1" }),
  accountToday: () => "2026-12-09",
}));
// A4: the desktop pane's week list (its own suite covers it).
jest.mock("@/lib/logging/history-week", () => ({
  getHistoryWeek: async () => ({ weekStart: "2026-12-07" }),
}));
jest.mock("@/components/history/history-weeks", () => ({
  HistoryWeeks: ({ selectedId }: { selectedId: string }) => (
    <span>{`week-list:${selectedId}`}</span>
  ),
}));
jest.mock("@/lib/logging/queries", () => ({
  getLoggedWorkoutDetail: () => mockDetail(),
}));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn() }),
}));
jest.mock("@/app/(app)/history/actions", () => ({
  editLoggedSetAction: jest.fn(),
  editPlannedSetsAction: jest.fn(),
}));
jest.mock("@/components/sharing/workout-share-menu", () => ({
  WorkoutShareMenu: () => <span>share-menu</span>,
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

import LoggedWorkoutPage from "@/app/(app)/history/[loggedSessionId]/page";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function exercise(
  over: Partial<LoggedWorkoutDetailDto["exercises"][number]> = {},
): LoggedWorkoutDetailDto["exercises"][number] {
  return {
    loggedExerciseId: "le-1",
    exerciseId: "ex-1",
    historyHref: "/exercises/ex-1/history",
    performedName: "Incline Dumbbell Press",
    plannedName: "Incline Dumbbell Press",
    swapped: false,
    archived: false,
    skipped: false,
    requiresExternalWeight: true,
    plannedSets: 1,
    openEnded: true,
    sets: [
      {
        loggedSetId: "s-1",
        setNumber: 1,
        weightLbs: 60,
        reps: 10,
        rir: null,
        extra: false,
      },
    ],
    ...over,
  };
}

function detail(over: Partial<LoggedWorkoutDetailDto>): LoggedWorkoutDetailDto {
  return {
    loggedSessionId: "ls-1",
    kind: "wing_it",
    finished: false,
    sessionName: "Wing-It workout",
    dateIso: "2026-12-06",
    dateLabel: "Sun, Dec 6",
    gymName: "Downtown Gym",
    exercises: [exercise()],
    ...over,
  };
}

async function render(d: LoggedWorkoutDetailDto): Promise<string> {
  mockDetail.mockResolvedValue(d);
  const el = await LoggedWorkoutPage({
    params: Promise.resolve({ loggedSessionId: d.loggedSessionId }),
    searchParams: Promise.resolve({}),
  });
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(el));
  const out = `${host.innerHTML}\n${host.textContent}`;
  act(() => root.unmount());
  return out;
}

describe("History record (OVE-317)", () => {
  it("in progress: says so and resumes in the workout; no share", async () => {
    const html = await render(detail({ finished: false }));
    expect(html).toContain("In progress");
    expect(html).toMatch(/<a[^>]*href="\/log\/ls-1"[^>]*>Resume workout<\/a>/);
    expect(html).not.toContain("share-menu");
  });

  it("finished: no Resume and no in-progress line", async () => {
    const html = await render(detail({ finished: true }));
    expect(html).not.toContain("Resume workout");
    expect(html).not.toContain("In progress");
    expect(html).toContain("share-menu");
  });

  it("finished: Edit workout and the footer note (OVE-320); in progress offers neither", async () => {
    const html = await render(detail({ finished: true }));
    expect(html).toMatch(/href="\/history\/ls-1\/edit"/);
    expect(html).toContain(
      "Edit workout corrects exercises and adds sets. Nothing is deleted.",
    );
    const open = await render(detail({ finished: false }));
    expect(open).not.toContain("/edit");
    expect(open).not.toContain("Nothing is deleted");
  });

  it("a Wing-It exercise is never '(as planned)' or 'swapped'", async () => {
    const html = await render(
      detail({ exercises: [exercise({ archived: true })] }),
    );
    expect(html).not.toContain("(as planned)");
    expect(html).not.toContain("swapped from");
    expect(html).toContain(">Archived<");
  });

  it("a planned exercise keeps its plan qualifier", async () => {
    const html = await render(
      detail({
        kind: "planned",
        sessionName: "Upper A",
        exercises: [
          exercise({ openEnded: false, plannedSets: 1 }),
          exercise({
            loggedExerciseId: "le-2",
            openEnded: false,
            plannedSets: 1,
            swapped: true,
            performedName: "Chest Press Machine",
            plannedName: "Barbell Bench Press",
          }),
        ],
      }),
    );
    expect(html).toContain("(as planned)");
    expect(html).toContain("(swapped from Barbell Bench Press)");
  });

  it("A4: the exercise name opens the exercise page; the week list marks this workout", async () => {
    const html = await render(
      detail({
        exercises: [exercise({ historyHref: "/history/exercises/ex-1" })],
      }),
    );
    expect(html).toMatch(/href="\/history\/exercises\/ex-1"/);
    expect(html).toContain("week-list:ls-1");
    expect(html).toMatch(/href="\/history\?week=2026-12-06"/);
  });

  it("A4 (RD-A4-22): a new best set carries the tag, the best it beat, and a card for that set", async () => {
    const html = await render(
      detail({
        kind: "planned",
        finished: true,
        exercises: [
          exercise({
            openEnded: false,
            newBestSet: {
              loggedSetId: "s-1",
              weightLbs: 60,
              reps: 10,
              previousBest: {
                weightLbs: 55,
                reps: 10,
                dateIso: "2026-11-19",
              },
            },
          }),
        ],
      }),
    );
    expect(html).toContain("New best set");
    expect(html).toContain("Your best was 55 × 10 on Nov 19");
    expect(html).toMatch(
      /<a[^>]*href="\/cards\/set\/s-1\?from=workout"[^>]*>(?:(?!<\/a>).)*Make a progress card/,
    );
    // No new best, no tag and no card button.
    const plain = await render(detail({ finished: true }));
    expect(plain).not.toContain("New best");
    expect(plain).not.toContain("Make a progress card");
  });

  it("A4: an unfinished workout never offers the new best card", async () => {
    const html = await render(
      detail({
        finished: false,
        exercises: [
          exercise({
            newBestSet: {
              loggedSetId: "s-1",
              weightLbs: 60,
              reps: 10,
              previousBest: { weightLbs: 55, reps: 10, dateIso: "2026-11-19" },
            },
          }),
        ],
      }),
    );
    expect(html).not.toContain("Make a progress card");
  });
});
