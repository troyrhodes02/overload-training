/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Overload 2.0 A6 (spec §8.3 and §15; design §4 and §7; RD-A6-6, RD-A6-37,
 * RD-A6-45, RD-A6-48): the parts the unknown state is drawn with.
 *
 * - `PlanCheckFailed`: the approved words, no icon and no plan word, a
 *   `status` region, and a Retry that re-reads the page (`router.refresh()`).
 * - The exercise page with `planUnknown`: no Best e1RM or Rep records tile,
 *   no e1RM or Weight segment, nothing reads "Part of Pro" or locked; the
 *   line stands in the note's place only when asked (one line per page).
 *   A resolved Free read still shows its locks (RD-A6-6).
 * - `loadLoggedExercisesAction` loads the list without calls while unknown,
 *   instead of an error (RD-A6-45).
 * - The error page has one `h1` (RD-A6-27).
 */

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: jest.fn(),
    replace: jest.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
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
jest.mock("@/app/(app)/exercises/actions", () => ({
  toggleFavoriteAction: jest.fn(),
  archiveCustomExerciseAction: jest.fn(),
}));
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

const mockResolve = jest.fn();
const mockList = jest.fn();
jest.mock("@/lib/entitlements/resolve", () => ({
  resolveRequestEntitlement: (...a: unknown[]) => mockResolve(...a),
}));
jest.mock("@/lib/progression/logged-exercise-list", () => ({
  listLoggedExercises: (...a: unknown[]) => mockList(...a),
}));
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => mockAccount,
}));
jest.mock("next/cache", () => ({ refresh: jest.fn() }));

import {
  CallsFailedLine,
  PlanCheckFailed,
} from "@/components/billing/plan-check-failed";
import { ExerciseRecords } from "@/components/exercises/history/exercise-records";
import { ExerciseTrend } from "@/components/exercises/history/exercise-trend";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { loadLoggedExercisesAction } from "@/app/(app)/history/actions";
import AppError from "@/app/(app)/error";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import type { ExerciseHistoryDto } from "@overload/shared/progression/history-types";
import type { Account } from "@/lib/data/account";

const mockAccount = { userId: "u-1", timeZone: "UTC" } as unknown as Account;

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

beforeEach(() => {
  jest.clearAllMocks();
});

describe("PlanCheckFailed", () => {
  it("says what happened and what still works, names no plan, and has no icon", () => {
    const html = renderToStaticMarkup(<PlanCheckFailed />);
    expect(text(html)).toBe(
      `${PLAN_CHECK_COPY.title} ${PLAN_CHECK_COPY.body} ${PLAN_CHECK_COPY.retry}`,
    );
    expect(html).toContain('role="status"');
    expect(html).not.toContain("<svg");
    expect(text(html)).not.toMatch(/Free|Pro|locked/);
    // The contract's Note: raised, a strong edge, no accent tint or glow.
    expect(html).toContain("bg-surface-raised");
    expect(html).toContain("ring-edge-strong");
    expect(html).not.toMatch(/accent-soft|shadow-/);
  });

  it("Retry re-reads the page and changes nothing on the server", async () => {
    const host = document.createElement("div");
    document.body.replaceChildren(host);
    const root = createRoot(host);
    await act(async () => root.render(<PlanCheckFailed />));
    const retry = host.querySelector("button")!;
    expect(retry.textContent).toBe("Retry");
    expect(retry.className).toContain("h-11"); // 44 px
    await act(async () => retry.click());
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
  });

  it("the calls-failed line has its own words and the same Retry", async () => {
    const html = renderToStaticMarkup(<CallsFailedLine />);
    expect(text(html)).toBe(
      `${PLAN_CHECK_COPY.workoutCalls} ${PLAN_CHECK_COPY.retry}`,
    );
    const host = document.createElement("div");
    document.body.replaceChildren(host);
    const root = createRoot(host);
    await act(async () => root.render(<CallsFailedLine />));
    await act(async () => host.querySelector("button")!.click());
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
  });
});

// ---------------------------------------------------------------------------
// The exercise page while the plan is unknown
// ---------------------------------------------------------------------------

const set = (weightLbs: number, reps: number, dateLabel: string) => ({
  weightLbs,
  reps,
  dateIso: "2026-10-09",
  dateLabel,
});
/** What `gateHistory(dto, WITHHOLD_ALL)` leaves: every Pro field null. */
const withheldRecords = {
  kind: "loaded" as const,
  bestSet: set(185, 10, "Oct 9"),
  bestE1rm: null,
  heaviest: set(205, 5, "Aug 28"),
  repRecords: null,
};
const reps = {
  points: [
    { dateIso: "2026-11-01", dateLabel: "Nov 1", value: 8 },
    { dateIso: "2026-11-08", dateLabel: "Nov 8", value: 10 },
  ],
  latest: 10,
};

describe("ExerciseRecords", () => {
  it("planUnknown: Best set and Heaviest only; no Pro tile, nothing 'Part of Pro'", () => {
    const t = text(
      renderToStaticMarkup(
        <ExerciseRecords
          records={withheldRecords}
          scopeName={null}
          planUnknown
        />,
      ),
    );
    expect(t).toContain("Best set 185 × 10 lb Oct 9");
    expect(t).toContain("Heaviest weight 205 × 5 Aug 28");
    expect(t).not.toMatch(/Best e1RM|Rep records|Part of Pro/);
  });

  it("a resolved Free read still shows its locked tiles (RD-A6-6)", () => {
    const t = text(
      renderToStaticMarkup(
        <ExerciseRecords records={withheldRecords} scopeName={null} />,
      ),
    );
    expect(t).toContain("Best e1RM · estimate");
    expect(t.match(/Part of Pro/g)).toHaveLength(2);
  });
});

describe("ExerciseTrend", () => {
  it("planUnknown: the Reps view alone, no segment and nothing locked", () => {
    const html = renderToStaticMarkup(
      <ExerciseTrend
        e1rm={null}
        weight={null}
        reps={reps as never}
        scopeName={null}
        externalLoad
        planUnknown
      />,
    );
    const t = text(html);
    expect(t).toContain("Reps (best set)");
    expect(t).not.toMatch(/e1RM|Weight|part of Pro/i);
    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain("lucide-lock");
  });

  it("a resolved Free read still draws the locked segments", () => {
    const html = renderToStaticMarkup(
      <ExerciseTrend
        e1rm={null}
        weight={null}
        reps={reps as never}
        scopeName={null}
        externalLoad
      />,
    );
    expect(text(html)).toMatch(/e1RM.*Weight.*Reps/);
    expect(html).toContain("lucide-lock");
  });

  it("planUnknown with no reps trend draws nothing", () => {
    expect(
      renderToStaticMarkup(
        <ExerciseTrend
          e1rm={null}
          weight={null}
          reps={null}
          scopeName={null}
          externalLoad
          planUnknown
        />,
      ),
    ).toBe("");
  });
});

describe("ExerciseHistoryPage", () => {
  const history: ExerciseHistoryDto = {
    exerciseId: "ex-1",
    gymVariable: false,
    externalLoad: true,
    hasHistory: true,
    scopes: [],
    selectedScope: null,
    next: null,
    nextByWorkout: [],
    records: withheldRecords,
    trend: { e1rm: null, weight: null, reps: reps as never },
    sessions: { rows: [], total: 0, showingAll: false },
    locked: null,
  };
  const page = (props: { planUnknown?: boolean; planCheckLine?: boolean }) =>
    text(
      renderToStaticMarkup(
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
          history={history}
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
          {...props}
        />,
      ),
    );

  it("planUnknown with the line: Free parts, the line in the note's place, nothing locked", () => {
    const t = page({ planUnknown: true, planCheckLine: true });
    expect(t).toContain("Best set 185 × 10");
    expect(t).toContain("Reps (best set)");
    expect(t.split(PLAN_CHECK_COPY.title)).toHaveLength(2);
    expect(t).not.toMatch(
      /Part of Pro|part of Pro|Explore Pro|Best e1RM|\bFree\b/,
    );
  });

  it("planUnknown without the line (the desktop detail pane): no second line", () => {
    const t = page({ planUnknown: true });
    expect(t).not.toContain(PLAN_CHECK_COPY.title);
    expect(t).not.toMatch(/Part of Pro|part of Pro|Best e1RM/);
  });
});

// ---------------------------------------------------------------------------
// The exercise page's desktop list pane
// ---------------------------------------------------------------------------

describe("loadLoggedExercisesAction", () => {
  let errorSpy: jest.SpyInstance;
  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => errorSpy.mockRestore());

  it("unknown: the list without calls, never an error", async () => {
    const e = new Error("unreachable");
    e.name = "PlanReadError";
    mockResolve.mockRejectedValue(e);
    mockList.mockResolvedValue({ exercises: [], locked: null });
    const result = await loadLoggedExercisesAction();
    expect(result).toEqual({ ok: true, data: { exercises: [], locked: null } });
    expect(mockList).toHaveBeenCalledWith(mockAccount, { calls: false });
    expect(errorSpy).toHaveBeenCalledWith(
      "[a6] plan_check exercise-list-pane PlanReadError",
    );
  });

  it("resolved: the gated list with the checked entitlement", async () => {
    const entitlement = { account: mockAccount, resolved: {} };
    mockResolve.mockResolvedValue(entitlement);
    mockList.mockResolvedValue({ exercises: [], calls: {} });
    const result = await loadLoggedExercisesAction();
    expect(result.ok).toBe(true);
    expect(mockList).toHaveBeenCalledWith(mockAccount, { entitlement });
  });
});

describe("the error page", () => {
  it("is a Layered card with one h1 and Try again", () => {
    const reset = jest.fn();
    const html = renderToStaticMarkup(
      <AppError error={new Error("x")} reset={reset} />,
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("layered-card");
    expect(text(html)).toBe(
      "Something went wrong. That wasn't supposed to happen. Try again. Try again",
    );
  });
});
