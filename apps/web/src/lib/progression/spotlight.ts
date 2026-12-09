import "server-only";
import type { Account } from "@/lib/data/account";
import {
  can,
  entitlementFor,
  type RequestEntitlement,
} from "@/lib/entitlements/resolve";
import { getExerciseHistory } from "./history-queries";
import { exerciseHistoryHref } from "./history-href";
import { isGymVariable } from "@overload/shared/exercises/gym-variable";
import { requiresExternalWeight } from "@overload/shared/exercises/loading-mode";
import type { EquipmentValue } from "@overload/shared/exercises/taxonomy";
import {
  formatMonthDay,
  mesocycleWeekForDate,
  toIsoDate,
} from "@overload/shared/plan/calendar";
import { isScheduledDeloadWeek } from "@overload/shared/progression/deload";
import {
  bestSetOf,
  chooseSpotlight,
  isNewBest,
  SPOTLIGHT_POINTS,
  spotlightChange,
  spotlightSentence,
  type SpotlightRule,
} from "@overload/shared/progression/spotlight";
import type {
  SpotlightDto,
  SpotlightSetDto,
  TodayDto,
} from "@overload/shared/contracts/views";
import type {
  ExerciseHistoryDto,
  HistoryNextDto,
} from "@overload/shared/progression/history-types";

/**
 * Overload 2.0 A3 — the Progress Spotlight's one read (design.md §10; spec
 * §13; RD-A3-26 to RD-A3-31). Called from the Today view after the day's
 * calls are computed. Read-only, scoped to the acting account, and nothing it
 * returns is stored.
 *
 * Gating (RD-A3-27): every Pro number comes from a GATED reader —
 * `getExerciseHistory` (gateHistory) and the Today view's
 * `plannedProgression` (getPlannedProgression) — and is copied only when the
 * account has `progression_insights`. A Free account's ranking skips rules 1
 * and 3 before any tag is read, so nothing on its card depends on a call.
 * The best-set flags are the lifter's own logged sets, which Free keeps.
 * No ungated builder is used here (progression-gate-guards.test.ts).
 *
 * Cost: one read of the last finished workout, one of those exercises'
 * finished sets, at most one exercise-name read, and one history read.
 */

type Planned = TodayDto["plannedProgression"];

type WorkingSet = {
  weightLbs: number | null;
  reps: number;
  setNumber: number;
};

/** A best set and when it was lifted (its workout's date, as records use). */
type DatedSet = WorkingSet & { dateIso: string };

type LastExercise = {
  exerciseId: string;
  name: string;
  gymId: string | null;
  gymVariable: boolean;
  bodyweight: boolean;
  newBest: boolean;
  previousBest: DatedSet | null;
  /** Finished performances with a set, in this lift's scope. */
  finishedCount: number;
};

/**
 * The Spotlight for the acting account: null when it has no finished workout
 * with a logged set; undefined when the read failed (logged with no personal
 * data), so Today never fails because of it (RD-A3-31).
 */
export async function getSpotlight(
  account: Account,
  today: string,
  plannedProgression: Planned,
  entitlement?: RequestEntitlement,
): Promise<SpotlightDto | null | undefined> {
  try {
    return await buildSpotlight(
      account,
      today,
      plannedProgression,
      entitlement,
    );
  } catch (error) {
    console.error(
      "Progress spotlight read failed",
      error instanceof Error ? error.name : "unknown",
    );
    return undefined;
  }
}

async function buildSpotlight(
  account: Account,
  today: string,
  plannedProgression: Planned,
  entitlement?: RequestEntitlement,
): Promise<SpotlightDto | null> {
  // 1. The last finished workout with a logged set (Recent's order).
  const last = await account.db.loggedSession.findFirst({
    where: {
      status: "complete",
      loggedExercises: { some: { sets: { some: {} } } },
    },
    orderBy: [{ performedOn: "desc" }, { completedAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      performedOn: true,
      session: { select: { name: true } },
      loggedExercises: {
        where: { sets: { some: {} } },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: {
          exerciseId: true,
          gymId: true,
          exercise: { select: { name: true, equipmentType: true } },
        },
      },
    },
  });
  if (!last || last.loggedExercises.length === 0) return null;

  // 2. Best-set flags for the last workout's lifts only.
  const lastExercises = await bestSetFlags(account, last);

  // 3. Choose. A Free account never hands a tag to the ranking.
  const resolved = await entitlementFor(account, entitlement);
  const insights = can(resolved, "progression_insights");
  const choice = chooseSpotlight(
    {
      today: insights
        ? plannedProgression.map((p) => ({
            exerciseId: p.exerciseId,
            tag: p.progression.tag,
          }))
        : [],
      lastWorkout: lastExercises.map((e) => ({
        exerciseId: e.exerciseId,
        newBest: e.newBest,
      })),
    },
    { insights },
  );
  if (!choice) return null;
  const fromLast =
    choice.rule === 2 || choice.rule === 4
      ? (lastExercises.find((e) => e.exerciseId === choice.exerciseId) ?? null)
      : null;

  // 4. Fill from the gated history read, on the last workout's gym for a
  // machine chosen from it (its records are kept per gym).
  const history = await getExerciseHistory(account, choice.exerciseId, {
    scope: fromLast && fromLast.gymVariable ? (fromLast.gymId ?? "none") : null,
    entitlement,
  });
  if (!history) return null;
  const exerciseName =
    fromLast?.name ??
    (
      await account.db.exercise.findUnique({
        where: { id: choice.exerciseId },
        select: { name: true },
      })
    )?.name;
  if (!exerciseName) return null;

  const lastDate = toIsoDate(last.performedOn);
  const label = (iso: string) => formatMonthDay(iso, today);
  const bodyweight = !history.externalLoad;
  const trend = bodyweight ? history.trend.reps : history.trend.e1rm;
  const finishedCount = fromLast
    ? fromLast.finishedCount
    : (trend?.points.length ?? 0);
  const insufficient = choice.rule !== 2 && finishedCount < 2;
  const showPro = insights && !insufficient;

  const window = showPro && trend ? trend.points.slice(-SPOTLIGHT_POINTS) : [];
  const change = showPro ? spotlightChange(window) : null;
  const call = showPro
    ? callFor(choice.rule, choice.exerciseId, plannedProgression, history, {
        sessionName: last.session?.name ?? null,
      })
    : null;

  const dto: Omit<SpotlightDto, "accessibilityLabel"> = {
    exerciseId: choice.exerciseId,
    exerciseName,
    historyHref: exerciseHistoryHref(
      choice.exerciseId,
      history.gymVariable && history.selectedScope
        ? {
            gymId:
              history.selectedScope.key === "none"
                ? null
                : history.selectedScope.key,
          }
        : null,
    ),
    rule: choice.rule,
    source:
      choice.rule === 1 || choice.rule === 3
        ? { kind: "today", dateIso: today, dateLabel: label(today) }
        : {
            kind: choice.rule === 2 ? "last_workout" : "recent",
            dateIso: lastDate,
            dateLabel: label(lastDate),
          },
    state: stateOf(choice.rule, { insufficient, insights, tag: call?.tag }),
    bodyweight,
    bestSet: recordBest(history),
    previousBest:
      choice.rule === 2 && fromLast?.previousBest
        ? {
            weightLbs: fromLast.previousBest.weightLbs,
            reps: fromLast.previousBest.reps,
            dateIso: fromLast.previousBest.dateIso,
            dateLabel: label(fromLast.previousBest.dateIso),
          }
        : null,
    value:
      showPro && trend && trend.latest !== null
        ? {
            amount: trend.latest,
            unit: bodyweight ? "reps" : "lb",
            caption: bodyweight ? "Most reps" : "Estimated 1RM",
          }
        : null,
    change: change
      ? {
          amount: change.amount,
          sinceDateIso: change.sinceDateIso,
          sinceLabel: label(change.sinceDateIso),
        }
      : null,
    sparkline:
      window.length >= 2
        ? window.map((p) => ({
            value: p.value,
            scheduledDeload: p.scheduledDeload,
          }))
        : null,
    call,
    // Something was withheld only when the lift has a trend to withhold
    // (the Entitlement Audit: no upgrade note standing in for missing data).
    locked: !insights && !insufficient ? "progression_insights" : null,
  };
  return { ...dto, accessibilityLabel: spotlightSentence(dto) };
}

function stateOf(
  rule: SpotlightRule,
  f: {
    insufficient: boolean;
    insights: boolean;
    tag: string | null | undefined;
  },
): SpotlightDto["state"] {
  if (rule === 2) return "new_best";
  if (f.insufficient) return "insufficient";
  if (!f.insights) return "free";
  if (f.tag === "progress") return "progress";
  if (f.tag === "deload") return "deload";
  if (f.tag === "stalled") return "hold_flat";
  return "hold";
}

/** The records' best set (Free): loaded best set, or a bodyweight lift's most reps. */
function recordBest(history: ExerciseHistoryDto): SpotlightSetDto | null {
  const r = history.records;
  if (!r) return null;
  if (r.kind === "bodyweight") {
    return {
      weightLbs: null,
      reps: r.mostReps.reps,
      dateIso: r.mostReps.dateIso,
      dateLabel: r.mostReps.dateLabel,
    };
  }
  return {
    weightLbs: r.bestSet.weightLbs,
    reps: r.bestSet.reps,
    dateIso: r.bestSet.dateIso,
    dateLabel: r.bestSet.dateLabel,
  };
}

/**
 * The call line: today's call for rules 1 and 3 (already gated), else the
 * history's next-time call for the last workout's own recurring workout.
 */
function callFor(
  rule: SpotlightRule,
  exerciseId: string,
  planned: Planned,
  history: ExerciseHistoryDto,
  last: { sessionName: string | null },
): SpotlightDto["call"] {
  if (rule === 1 || rule === 3) {
    const p = planned.find((x) => x.exerciseId === exerciseId)?.progression;
    return p && (p.tag !== null || p.recommendation !== null)
      ? { tag: p.tag, recommendation: p.recommendation }
      : null;
  }
  const next: HistoryNextDto | null =
    history.next ??
    history.nextByWorkout.find((w) => w.sessionName === last.sessionName)
      ?.next ??
    null;
  if (!next || next.kind !== "call") return null;
  return next.tag !== null || next.recommendation !== null
    ? { tag: next.tag, recommendation: next.recommendation }
    : null;
}

/**
 * For each lift of the last workout (first card per exercise), whether its
 * best set there beats every earlier finished performance's, in the same
 * scope Exercise history keeps its records in (one gym for a machine or
 * cable) and over the same population: planned working sets of finished
 * workouts outside scheduled-deload weeks (`recordPopulation`).
 */
async function bestSetFlags(
  account: Account,
  last: {
    id: string;
    loggedExercises: {
      exerciseId: string;
      gymId: string | null;
      exercise: { name: string; equipmentType: EquipmentValue };
    }[];
  },
): Promise<LastExercise[]> {
  const seen = new Set<string>();
  const lifts = last.loggedExercises.filter((le) => {
    if (seen.has(le.exerciseId)) return false;
    seen.add(le.exerciseId);
    return true;
  });
  const rows = await account.db.loggedExercise.findMany({
    where: {
      exerciseId: { in: lifts.map((l) => l.exerciseId) },
      loggedSession: { status: "complete" },
      sets: { some: {} },
    },
    select: {
      exerciseId: true,
      gymId: true,
      plannedSets: true,
      loggedSessionId: true,
      sets: { select: { setNumber: true, weightLbs: true, reps: true } },
      loggedSession: {
        select: {
          scheduledFor: true,
          mesocycle: { select: { startDate: true, deloadEveryWeeks: true } },
        },
      },
    },
  });

  return lifts.map((lift) => {
    const gymVariable = isGymVariable(lift.exercise);
    const bodyweight = !requiresExternalWeight(lift.exercise);
    const inScope = rows.filter(
      (r) =>
        r.exerciseId === lift.exerciseId &&
        (!gymVariable || r.gymId === lift.gymId),
    );
    const lastSets: DatedSet[] = [];
    const priorSets: DatedSet[] = [];
    for (const r of inScope) {
      const dateIso = toIsoDate(r.loggedSession.scheduledFor);
      const meso = r.loggedSession.mesocycle;
      // The week rule gatherRows uses: no start date reads as week 1.
      const week = meso?.startDate
        ? (mesocycleWeekForDate(toIsoDate(meso.startDate), dateIso) ?? 1)
        : 1;
      const deload = meso
        ? isScheduledDeloadWeek(week, meso.deloadEveryWeeks)
        : false;
      if (deload) continue;
      // Planned working sets (extras never hold a record); an open-ended
      // exercise (Wing-It, added) has no plan, so all its sets are working.
      const working = r.sets
        .filter(
          (s) =>
            r.plannedSets === null ||
            (s.setNumber >= 1 && s.setNumber <= r.plannedSets),
        )
        .map((s) => ({
          setNumber: s.setNumber,
          weightLbs: s.weightLbs === null ? null : Number(s.weightLbs),
          reps: s.reps,
          dateIso,
        }));
      (r.loggedSessionId === last.id ? lastSets : priorSets).push(...working);
    }
    // Chronological, then by set number: ties keep the earliest set.
    priorSets.sort((a, b) =>
      a.dateIso !== b.dateIso
        ? a.dateIso < b.dateIso
          ? -1
          : 1
        : a.setNumber - b.setNumber,
    );
    lastSets.sort((a, b) => a.setNumber - b.setNumber);
    const lastBest = bestSetOf(lastSets, { bodyweight });
    const priorBest = bestSetOf(priorSets, { bodyweight });
    return {
      exerciseId: lift.exerciseId,
      name: lift.exercise.name,
      gymId: lift.gymId,
      gymVariable,
      bodyweight,
      newBest: isNewBest(lastBest, priorBest, { bodyweight }),
      previousBest: priorBest,
      finishedCount: new Set(inScope.map((r) => r.loggedSessionId)).size,
    };
  });
}
