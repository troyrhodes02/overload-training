import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { WEB_SRC } from "../support/code-roots";

/**
 * Overload 2.0 A6 PR 5, web headings and labels (spec §10.1 items 4, 6, 11
 * and 12, §15 "Keyboard"; RD-A6-26, RD-A6-27). Every page has one `h1` (the
 * visible title, so nothing changes on screen), and every plan-import field
 * has an accessible name that says which row it belongs to.
 */
const mockUnfinished = jest.fn();
const mockWingIt = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => "/log/ls-1/le-1/swap",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => ({ userId: "u-1" }),
  accountToday: () => "2026-12-09",
}));
jest.mock("@/lib/gyms/queries", () => ({
  listActiveGyms: async () => [{ id: "g-1", name: "Downtown Gym" }],
}));
jest.mock("@/lib/logging/queries", () => ({
  listUnfinishedWorkouts: () => mockUnfinished(),
}));
jest.mock("@/lib/logging/this-week", () => ({
  movedDayOf: async () => null,
}));
jest.mock("@/lib/logging/wing-it", () => ({
  getWingItToday: () => mockWingIt(),
}));
jest.mock("@/components/logging/gym-picker", () => ({
  GymPicker: () => <div>gym choice</div>,
}));
jest.mock("@/app/(app)/log/actions", () => ({
  swapExerciseAction: jest.fn(),
  correctExerciseAction: jest.fn(),
}));
jest.mock("@/app/(app)/history/actions", () => ({
  saveWorkoutEditsAction: jest.fn(),
}));
jest.mock("@/app/(app)/plan/import/actions", () => ({
  getImportStatusAction: jest.fn(),
  retryExtractionAction: jest.fn(),
  discardImportAction: jest.fn(),
  saveDraftEditAction: jest.fn(),
  resolveMatchAction: jest.fn(),
  stageCustomExerciseAction: jest.fn(),
  confirmImportAction: jest.fn(),
  pickLibraryExerciseAction: jest.fn(),
  searchImportLibraryAction: jest.fn(),
}));

import StartWorkoutPage from "@/app/(app)/log/start/page";
import StartWingItPage from "@/app/(app)/log/wing-it/page";
import AppError from "@/app/(app)/error";
import { SwapPicker } from "@/components/logging/swap-picker";
import { ChangeExercisePicker } from "@/components/logging/change-exercise-picker";
import { WorkoutEditor } from "@/components/history/workout-editor";
import { ImportFlow } from "@/components/plan/import/import-flow";
import type { DraftExercise, DraftField } from "@/lib/import/draft/types";

const h1s = (html: string) => [
  ...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g),
];
const text = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");

function expectOneH1(html: string, title: string) {
  const found = h1s(html);
  expect(found).toHaveLength(1);
  expect(text(found[0][1])).toContain(title);
}

describe("one h1 per page (A6 §10.1 item 4)", () => {
  beforeEach(() => {
    mockUnfinished.mockResolvedValue([]);
    mockWingIt.mockResolvedValue({ open: null, blockedBy: null });
  });

  it("/log/start: the gym choice", async () => {
    const page = await StartWorkoutPage({
      searchParams: Promise.resolve({
        sessionId: "s-1",
        scheduledFor: "2026-12-09",
      }),
    });
    expectOneH1(renderToStaticMarkup(page), "Where are you training?");
  });

  it("/log/start: the unfinished-workout warning names its title as the heading", async () => {
    mockUnfinished.mockResolvedValue([
      {
        loggedSessionId: "ls-0",
        sessionName: "Upper A",
        scheduledFor: "2026-12-08",
        gymName: "Downtown Gym",
        setsLogged: 4,
      },
    ]);
    const html = renderToStaticMarkup(
      await StartWorkoutPage({
        searchParams: Promise.resolve({
          sessionId: "s-1",
          scheduledFor: "2026-12-09",
        }),
      }),
    );
    expect(h1s(html)).toHaveLength(1);
    expect(html).toMatch(/<h1 id="unfinished-warning"/);
    expect(html).toContain('aria-labelledby="unfinished-warning"');
  });

  it("/log/wing-it: the gym choice, and the blocked state", async () => {
    expectOneH1(
      renderToStaticMarkup(await StartWingItPage()),
      "Where are you training?",
    );
    mockWingIt.mockResolvedValue({
      open: null,
      blockedBy: { loggedSessionId: "ls-0", sessionName: "Upper A" },
    });
    expect(h1s(renderToStaticMarkup(await StartWingItPage()))).toHaveLength(1);
  });

  it("the swap picker", () => {
    const html = renderToStaticMarkup(
      <SwapPicker
        loggedSessionId="ls-1"
        context={{
          loggedExerciseId: "le-1",
          plannedExerciseName: "Cable Fly",
          plannedMuscle: "chest",
          primaryMuscleLabel: "Chest",
          selectedMuscle: "chest",
          selectedMuscleLabel: "Chest",
          swapLocked: false,
          candidates: [{ id: "a", name: "Push-Up", isFavorite: false }],
        }}
      />,
    );
    expectOneH1(html, "Swap: Cable Fly");
  });

  it("the change-exercise picker", () => {
    const html = renderToStaticMarkup(
      <ChangeExercisePicker
        context={{
          loggedExerciseId: "le-1",
          loggedSessionId: "ls-1",
          finished: false,
          currentExerciseName: "Barbell Bench Press",
          currentMuscle: "chest",
          currentMuscleLabel: "Chest",
          loggedSetCount: 3,
          selectedMuscle: "chest",
          selectedMuscleLabel: "Chest",
          candidates: [{ id: "x", name: "Push-Up", isFavorite: false }],
        }}
      />,
    );
    expect(h1s(html)).toHaveLength(1);
  });

  it("the workout editor", () => {
    const html = renderToStaticMarkup(
      <WorkoutEditor
        candidates={[]}
        detail={{
          loggedSessionId: "ls-1",
          kind: "planned",
          finished: true,
          sessionName: "Upper A",
          dateIso: "2026-12-04",
          dateLabel: "Thu, Dec 4",
          gymName: "Downtown Gym",
          exercises: [],
        }}
      />,
    );
    expectOneH1(html, "Editing Upper A · Thu, Dec 4 · Downtown Gym");
  });

  it("the signed-in error page", () => {
    expectOneH1(
      renderToStaticMarkup(
        <AppError error={new Error("x")} reset={() => {}} />,
      ),
      "Something went wrong.",
    );
  });

  it("the workout title wraps to two lines before it truncates (item 11)", () => {
    const runner = fs.readFileSync(
      path.join(WEB_SRC, "components/logging/workout-runner.tsx"),
      "utf8",
    );
    expect(runner).toMatch(/<h1 className="line-clamp-2 [^"]*">/);
  });
});

describe("plan-import fields are labelled (A6 §10.1 item 6)", () => {
  const num = (value: number): DraftField<number> => ({
    value,
    raw: String(value),
    status: "explicit",
    evidence: null,
  });
  const str = (value: string): DraftField<string> => ({
    value,
    raw: value,
    status: "explicit",
    evidence: null,
  });
  const row = (key: string, match: DraftExercise["match"]): DraftExercise => ({
    key,
    match,
    sets: num(3),
    repMin: num(8),
    repMax: num(10),
    context: [],
  });

  const html = renderToStaticMarkup(
    <ImportFlow
      sessionId="s1"
      initialStatus={{
        sessionId: "s1",
        status: "review",
        step: "review",
        errorCode: null,
      }}
      initialDraft={{
        version: 1,
        title: str("Push Pull Legs"),
        days: [
          {
            key: "d1",
            label: str("Push Day 1"),
            exercises: [
              row("e1", {
                kind: "matched",
                exerciseId: "x1",
                name: "Barbell Bench Press",
              }),
              row("e2", { kind: "unknown", raw: "Zottman curl" }),
            ],
          },
        ],
        issues: [],
      }}
      source={[
        {
          position: 0,
          text: "Push\nBench 3x8",
          url: null,
          contentType: null,
          pageCount: null,
        },
      ]}
      mesocycleId={null}
    />,
  );

  const decode = (s: string) =>
    s.replace(/&#x27;/g, "'").replace(/&amp;/g, "&");

  /** Every input, select and textarea's accessible name. */
  function names(): { tag: string; name: string | null }[] {
    const labelFor = new Map(
      [
        ...html.matchAll(
          /<label\b[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/label>/g,
        ),
      ].map((m) => [decode(m[1]), text(m[2]).trim()]),
    );
    return [...html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)]
      .filter((m) => !/type="(hidden|file)"/.test(m[2]))
      .map((m) => {
        const aria = m[2].match(/aria-label="([^"]*)"/)?.[1];
        const id = m[2].match(/\bid="([^"]*)"/)?.[1];
        return {
          tag: m[1],
          name: aria
            ? decode(aria)
            : id
              ? (labelFor.get(decode(id)) ?? null)
              : null,
        };
      });
  }

  it("every field has an accessible name", () => {
    const fields = names();
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.filter((f) => !f.name)).toEqual([]);
  });

  it("the plan and day names are bound to their visible labels", () => {
    const all = names().map((f) => f.name);
    expect(all).toContain("Plan name");
    expect(all).toContain("Day");
  });

  it("sets and reps name their row", () => {
    const all = names().map((f) => f.name);
    for (const n of [
      "Sets for Barbell Bench Press",
      "Rep min for Barbell Bench Press",
      "Rep max for Barbell Bench Press",
      "Sets for Zottman curl",
    ]) {
      expect(all).toContain(n);
    }
  });
});
