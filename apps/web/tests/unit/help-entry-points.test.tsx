import { renderToStaticMarkup } from "react-dom/server";

/**
 * Overload 2.0 A5 PR 4 (design §12 CX1, CX3; spec §15, AC 7–8): where the
 * web's "?" buttons sit, and that a call's "?" renders only where a call is
 * rendered. A Free account's call arrives withheld (`recommendation: null`,
 * `locked`), so it has no "?"; nothing on the client computes a call.
 * Opening each context's sheet is covered in help-sheet.test.tsx.
 */
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock("@/app/(app)/log/actions", () => ({
  logSetAction: jest.fn(),
  setExerciseSkippedAction: jest.fn(),
  resolveMissedDayAction: jest.fn(),
}));
jest.mock("@/app/(app)/history/actions", () => ({
  editLoggedSetAction: jest.fn(),
}));
jest.mock("@/app/(app)/exercises/actions", () => ({
  toggleFavoriteAction: jest.fn(),
  archiveCustomExerciseAction: jest.fn(),
}));
jest.mock("@/app/(app)/people/actions", () => ({
  updateSocialAction: jest.fn(),
}));
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => ({ userId: "u-1" }),
}));
jest.mock("@/lib/social/profiles", () => ({
  getMySocial: async () => ({
    username: "lifter",
    displayName: null,
    bio: null,
    discoverable: false,
    incomingShares: "friends",
  }),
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

import {
  ExerciseCard,
  type CardProgression,
} from "@/components/logging/exercise-card";
import { MissedDayPrompt } from "@/components/logging/missed-day-prompt";
import { ScheduledDeloadBanner } from "@/components/progression/scheduled-deload-banner";
import { ExerciseTrend } from "@/components/exercises/history/exercise-trend";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import ProfilePrivacyPage from "@/app/(app)/settings/privacy/page";
import type { ExerciseCardDto } from "@/lib/logging/queries";
import type { ExerciseHistoryDto } from "@/lib/progression/history-queries";
import type { RecommendationDto } from "@overload/shared/progression/types";

const contexts = (html: string) =>
  [...html.matchAll(/data-help-context="([^"]+)"/g)].map((m) => m[1]);

const REC: RecommendationDto = {
  kind: "progress",
  tone: "strong",
  action: "Try 185 lb today (+5 lb)",
  evidence: "8 reps on every set, 2 sessions running",
};

function card(over: Partial<ExerciseCardDto> = {}): ExerciseCardDto {
  const open = (n: number) => ({
    setNumber: n,
    loggedSetId: null,
    weightLbs: null,
    reps: null,
    rir: null,
    saved: false,
    extra: false,
  });
  return {
    loggedExerciseId: "le-1",
    performedExerciseName: "Barbell Bench Press",
    plannedExerciseName: "Barbell Bench Press",
    performedExerciseId: "ex-1",
    plannedPrimaryMuscle: "chest",
    swapped: false,
    performedArchived: false,
    isGymVariable: false,
    requiresExternalWeight: true,
    gymName: null,
    plannedSets: 3,
    plannedRepRange: { min: 6, max: 8 },
    suggestedWeightLbs: 185,
    workingWeightFromBaseline: false,
    referencePerformance: null,
    weightContext: "trusted",
    previousPerformance: null,
    skipped: false,
    sets: [open(1), open(2), open(3)],
    ...over,
  } as ExerciseCardDto;
}

const progression = (over: Partial<CardProgression> = {}): CardProgression => ({
  tag: "progress",
  recommendation: REC,
  rirEffect: null,
  scheduledDeloadWeek: false,
  historyHref: null,
  ...over,
});

const renderCard = (p: CardProgression | undefined, c = card()) =>
  renderToStaticMarkup(
    <ExerciseCard exercise={c} gymLocked={false} progression={p} />,
  );

describe("the workout card (CX1 and CX3)", () => {
  it("a Pro call has its ? beside the call, and the RIR control has one", () => {
    const html = renderCard(progression());
    expect(contexts(html)).toEqual(["workout.call", "workout.rir"]);
    expect(html).toContain('aria-label="Why this call?"');
    expect(html).toContain('aria-label="What is RIR?"');
  });

  it("a Free account's withheld call has no ?", () => {
    const html = renderCard(
      progression({ tag: null, recommendation: null, locked: true }),
    );
    expect(contexts(html)).not.toContain("workout.call");
  });

  it("no call (not enough history, or none sent) means no ?", () => {
    expect(
      contexts(
        renderCard(
          progression({
            tag: null,
            recommendation: null,
            insufficientNote:
              "Not enough history yet: 1 of 2 complete sessions.",
          }),
        ),
      ),
    ).not.toContain("workout.call");
    expect(contexts(renderCard(undefined))).not.toContain("workout.call");
  });

  it("a machine or cable lift has the gym weight ? on its context line; a free weight has none", () => {
    const machine = card({
      isGymVariable: true,
      gymName: "Northside Strength",
    });
    expect(contexts(renderCard(undefined, machine))).toContain(
      "workout.gymWeight",
    );
    expect(contexts(renderCard(undefined))).not.toContain("workout.gymWeight");
  });
});

describe("the other web entry points (CX3)", () => {
  it("the deload week banner, on the workout and on Today", () => {
    expect(contexts(renderToStaticMarkup(<ScheduledDeloadBanner />))).toEqual([
      "workout.deloadWeek",
    ]);
    expect(
      contexts(renderToStaticMarkup(<ScheduledDeloadBanner place="page" />)),
    ).toEqual(["workout.deloadWeek"]);
  });

  it("the missed-day prompt's title row", () => {
    const html = renderToStaticMarkup(
      <MissedDayPrompt
        missed={
          {
            sessionId: "s-1",
            sessionName: "Upper A",
            missedOn: "2026-12-07",
            daysAgo: 2,
          } as never
        }
      />,
    );
    expect(contexts(html)).toEqual(["today.missedDay"]);
  });

  it("the exercise page's trend card", () => {
    const trend = {
      points: [
        { dateIso: "2026-11-01", dateLabel: "Nov 1", value: 200 },
        { dateIso: "2026-11-08", dateLabel: "Nov 8", value: 205 },
      ],
      latest: 205,
    };
    const html = renderToStaticMarkup(
      <ExerciseTrend
        e1rm={trend as never}
        weight={null}
        reps={null}
        scopeName={null}
        noGymScope={false}
        externalLoad
      />,
    );
    expect(contexts(html)).toEqual(["exercise.trend"]);
    // A bodyweight lift's trend is reps, with no estimate to explain.
    const reps = renderToStaticMarkup(
      <ExerciseTrend
        e1rm={null}
        weight={null}
        reps={trend as never}
        scopeName={null}
        noGymScope={false}
        externalLoad={false}
      />,
    );
    expect(reps).toContain("Most reps in a set");
    expect(contexts(reps)).toEqual([]);
  });
});

describe("Settings → Profile & privacy (CX3)", () => {
  it("the footer's ? opens Profile & privacy's article", async () => {
    const html = renderToStaticMarkup(await ProfilePrivacyPage());
    expect(contexts(html)).toEqual(["settings.privacy"]);
    expect(html).toContain('aria-label="About Profile &amp; privacy"');
  });
});

describe("the exercise page (CX1 and CX3)", () => {
  const history = (
    next: ExerciseHistoryDto["next"],
    locked: ExerciseHistoryDto["locked"] = null,
  ): ExerciseHistoryDto => ({
    exerciseId: "ex-1",
    gymVariable: false,
    externalLoad: true,
    hasHistory: true,
    scopes: [],
    selectedScope: null,
    next,
    nextByWorkout: [
      { sessionName: "Upper A", repRange: { min: 6, max: 8 }, next: next! },
    ],
    records: null,
    trend: { e1rm: null, weight: null, reps: null },
    sessions: { rows: [], total: 0, showingAll: false },
    locked,
  });
  const page = (h: ExerciseHistoryDto) =>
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
    );

  it("Pro: the header ? and the Next time call's ?", () => {
    const html = page(
      history({
        kind: "call",
        tag: "progress",
        recommendation: { ...REC, action: "Try 185 lb next time (+5 lb)" },
        insufficientNote: null,
      }),
    );
    expect(contexts(html)).toEqual(["exercise.header", "exercise.call"]);
  });

  it("Free: the call is withheld, so the page has the header ? only", () => {
    const html = page(
      history(
        {
          kind: "call",
          tag: null,
          recommendation: null,
          insufficientNote: null,
        },
        "progression_insights",
      ),
    );
    expect(contexts(html)).toEqual(["exercise.header"]);
    expect(html).not.toContain('aria-label="Why this call?"');
  });
});
