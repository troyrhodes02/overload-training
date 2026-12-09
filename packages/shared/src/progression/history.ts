/**
 * Exercise History & PR Intelligence — the pure projections of one scope of
 * an exercise's history (spec §4, §6, §11.3; Resolved Decisions R7–R15,
 * R21, R22). Records, the call each session led to, and the trend points are
 * all derived here, on every read, from the same rows the progression engine
 * judges; nothing is stored, so a corrected set changes every value on the
 * next read.
 *
 * Pure and client-safe: no Prisma, React, or server-only import. It defines
 * no e1RM formula, ordering, or threshold of its own — it reuses
 * `estimateOneRepMax` / `bestWorkingSet` / `sessionE1rm` (e1rm.ts) and the
 * engine's `evaluateReactiveDecision` / `byDate` (engine.ts).
 *
 * Callers pass the rows of ONE scope only (every gym for a gym-consistent
 * exercise, one gym for a machine or cable): nothing here can combine two
 * gyms' rows unless a caller hands them over, and the read layer never does.
 */
import {
  byDate,
  evaluateReactiveDecision,
  type Performance,
  type WorkingSet,
} from "./engine";
import {
  bestWorkingSet,
  estimateOneRepMax,
  loadedSets,
  sessionE1rm,
} from "./e1rm";
import { isScheduledDeloadWeek } from "./deload";
import { mesocycleWeekForDate } from "../plan/calendar";
import { RIR_MAX } from "../logging/rir";

/** Rows shown in Sessions before "View all" (R16). Display constant, Bucket C. */
export const RECENT_SESSIONS = 10;

/** Rep records listed, heaviest first (R10). Display constant, Bucket C. */
export const REP_RECORDS_MAX = 6;

/**
 * What records, trends, and the Sessions list read from a performance: its
 * identity, date, gym, deload flag, and working sets. A Wing-It workout's
 * performance (Pitch 25) has these and nothing more — no planned range, no
 * week — so it can be a record or a point but never be judged.
 */
export type StrengthPerformance = Pick<
  Performance,
  "loggedExerciseId" | "dateIso" | "scheduledDeload" | "gymId" | "workingSets"
>;

/** One performance of the scope, as the history page needs it. */
export type HistoryRow = {
  /** Its strength facts (a planned row passes its full engine performance). */
  perf: StrengthPerformance;
  /** The workout was finished (complete), whether or not every set was logged. */
  finished: boolean;
  /** Sets beyond the plan: shown in Sessions, never a record or a point. */
  extraSets: WorkingSet[];
};

/** A working set that may hold a record, with when it was lifted. */
export type RecordSet = {
  weightLbs: number | null;
  reps: number;
  dateIso: string;
  loggedExerciseId: string;
  setNumber: number;
};
export type LoadedRecordSet = RecordSet & { weightLbs: number };

export type ExerciseRecords =
  | {
      kind: "loaded";
      bestSet: LoadedRecordSet;
      /** Precise estimate of the best set (callers round for display). */
      bestE1rm: number;
      heaviest: LoadedRecordSet;
      repRecords: LoadedRecordSet[];
    }
  | { kind: "bodyweight"; mostReps: RecordSet };

export type SessionCallKind =
  | "progress"
  | "deload"
  | "stalled"
  | "hold"
  | "insufficient"
  | "deload_week"
  | "not_counted"
  | "in_progress"
  | "none";

export type TrendPoint = {
  loggedExerciseId: string;
  dateIso: string;
  value: number;
  scheduledDeload: boolean;
  workingSets: WorkingSet[];
};

/**
 * A row the engine can judge: a planned performance, with its plan range and
 * week (Pitch 25: only these reach callsBySession).
 */
export type JudgedHistoryRow = HistoryRow & { perf: Performance };

/** Chronological (the engine's order), so "earliest" ties are well defined. */
function chronological<
  T extends { perf: Pick<Performance, "dateIso" | "loggedExerciseId"> },
>(rows: T[]): T[] {
  return rows.slice().sort((a, b) => byDate(a.perf, b.perf));
}

const bySetNumber = (a: WorkingSet, b: WorkingSet) => a.setNumber - b.setNumber;

/** The block a performance's workout belongs to (none for a Wing-It workout). */
export type PerformanceBlock = {
  startDateIso: string | null;
  deloadEveryWeeks: number;
} | null;

/**
 * A performance's effective mesocycle week and whether it falls in a
 * scheduled-deload week — the one rule every strength read uses (the
 * engine's rows, the open-ended rows, and the Spotlight's new-best flags).
 * A planned performance in a block with no start date reads as week 1; an
 * open-ended one (a Wing-It workout's, or one added to a planned workout) is
 * then never a deload week, and a Wing-It workout has no block at all.
 */
export function performanceWeek(
  block: PerformanceBlock,
  dateIso: string,
  opts: { openEnded: boolean },
): { week: number; scheduledDeload: boolean } {
  const start = block?.startDateIso ?? null;
  const week = start ? (mesocycleWeekForDate(start, dateIso) ?? 1) : 1;
  const scheduledDeload =
    start || !opts.openEnded
      ? isScheduledDeloadWeek(week, block?.deloadEveryWeeks ?? 0)
      : false;
  return { week, scheduledDeload };
}

/**
 * A performance's sets as working and extra sets (R7, R21): with a plan,
 * sets 1 to `plannedSets` are working sets and later ones are extras (shown,
 * never judged or a record); an open-ended performance (`plannedSets` null)
 * has no plan, so every set is a working set. Order is kept.
 */
export function splitWorkingSets<S extends { setNumber: number }>(
  sets: S[],
  plannedSets: number | null,
): { workingSets: S[]; extraSets: S[] } {
  if (plannedSets === null) return { workingSets: sets.slice(), extraSets: [] };
  return {
    workingSets: sets.filter(
      (s) => s.setNumber >= 1 && s.setNumber <= plannedSets,
    ),
    extraSets: sets.filter((s) => s.setNumber > plannedSets),
  };
}

/**
 * The sets that can hold a record (R7, R21, R22): the planned working sets of
 * FINISHED workouts outside scheduled-deload weeks — the same population Goals
 * measures ("demonstrated strength"), so the page's best and a goal's best
 * are always the same set. Chronological, then by set number.
 */
export function recordPopulation(rows: HistoryRow[]): RecordSet[] {
  return chronological(
    rows.filter((r) => r.finished && !r.perf.scheduledDeload),
  ).flatMap((r) =>
    r.perf.workingSets
      .slice()
      .sort(bySetNumber)
      .map((s) => ({
        weightLbs: s.weightLbs,
        reps: s.reps,
        dateIso: r.perf.dateIso,
        loggedExerciseId: r.perf.loggedExerciseId,
        setNumber: s.setNumber,
      })),
  );
}

/**
 * The rep-max frontier (R10): for each load, heaviest first, the most reps
 * done at that load — listed only when it beats the best reps at every
 * heavier load. A lighter set therefore appears only for doing MORE reps
 * than anything heavier, never "above" it, and no two loads are scored
 * against each other. Each entry is the earliest set reaching it. `sets`
 * must be chronological (as recordPopulation returns them).
 */
export function repRecordFrontier(
  sets: LoadedRecordSet[],
  max: number = REP_RECORDS_MAX,
): LoadedRecordSet[] {
  const topAtLoad = new Map<number, LoadedRecordSet>();
  for (const s of sets) {
    const top = topAtLoad.get(s.weightLbs);
    if (!top || s.reps > top.reps) topAtLoad.set(s.weightLbs, s);
  }
  const out: LoadedRecordSet[] = [];
  let bestHeavier = 0;
  for (const load of [...topAtLoad.keys()].sort((a, b) => b - a)) {
    const top = topAtLoad.get(load) as LoadedRecordSet;
    if (top.reps > bestHeavier) {
      out.push(top);
      bestHeavier = top.reps;
    }
  }
  return out.slice(0, max);
}

/**
 * The best set of a record population (R8, R11), the one rule the records,
 * every goal and the Spotlight's new best set share: loaded, `bestWorkingSet`
 * (highest e1RM, earliest on a tie; bodyweight sets never count); bodyweight,
 * the most reps in one set (earliest on a tie). `sets` must be chronological
 * (as recordPopulation returns them).
 */
export function bestRecordSet<T extends RecordSet>(
  sets: T[],
  externalLoad: true,
): (T & { weightLbs: number }) | null;
export function bestRecordSet<T extends RecordSet>(
  sets: T[],
  externalLoad: boolean,
): T | null;
export function bestRecordSet<T extends RecordSet>(
  sets: T[],
  externalLoad: boolean,
): T | null {
  if (externalLoad) return bestWorkingSet(loadedSets(sets));
  let most: T | null = null;
  for (const s of sets) if (!most || s.reps > most.reps) most = s;
  return most;
}

/**
 * The records of one scope (spec §4), or null when no set can hold one.
 * Loaded: Best set = `bestWorkingSet` (highest e1RM, earliest tie — the same
 * "best set" every session e1RM and every goal uses, R8); Best e1RM = its
 * estimate; Heaviest = greatest load, then most reps, then earliest (R9);
 * Rep records = the frontier (R10). Bodyweight: most reps in one set (R11).
 */
export function computeRecords(
  rows: HistoryRow[],
  externalLoad: boolean,
): ExerciseRecords | null {
  const population = recordPopulation(rows);
  if (!externalLoad) {
    const most = bestRecordSet(population, false);
    return most ? { kind: "bodyweight", mostReps: most } : null;
  }
  const loaded = loadedSets(population);
  const bestSet = bestRecordSet(loaded, true);
  if (!bestSet) return null;
  let heaviest = loaded[0];
  for (const s of loaded) {
    if (
      s.weightLbs > heaviest.weightLbs ||
      (s.weightLbs === heaviest.weightLbs && s.reps > heaviest.reps)
    ) {
      heaviest = s;
    }
  }
  return {
    kind: "loaded",
    bestSet,
    bestE1rm: estimateOneRepMax(bestSet.weightLbs, bestSet.reps),
    heaviest,
    repRecords: repRecordFrontier(loaded),
  };
}

/**
 * The call each session led to (spec §6, R12): for a counted session, the
 * engine's call on the scope's history up to and including it — the same
 * function, rules, and order as the current call, run on the sets as they are
 * now. Sessions the engine doesn't count say why instead; a scheduled-deload
 * week is never evaluated (suppression). With `noGymScope` (machine rows with
 * no gym) there are no calls at all: machine calls are made per gym (R6).
 *
 * A short workout with a set below the minimum is judged too (Workout Logging
 * Refinements RD-3): the engine reads it until the next counted session.
 *
 * The newest judged session's call is, by construction, the engine's call on
 * the whole scope — the current call.
 */
export function callsBySession(
  rows: JudgedHistoryRow[],
  opts: {
    externalLoad: boolean;
    noGymScope: boolean;
    /**
     * The evidence a session was judged on (Prescription-Aware Intelligence
     * §7.5): its recurring workout's comparable run ending at it. Omitted,
     * every earlier row in scope counts (the single-context history).
     */
    segmentEndingAt?: (row: JudgedHistoryRow) => JudgedHistoryRow[];
  },
): Map<string, SessionCallKind> {
  const ordered = chronological(rows);
  const calls = new Map<string, SessionCallKind>();
  ordered.forEach((r, i) => {
    const id = r.perf.loggedExerciseId;
    if (opts.noGymScope) return calls.set(id, "none");
    if (!r.finished) return calls.set(id, "in_progress");
    if (r.perf.scheduledDeload) return calls.set(id, "deload_week");
    const prefix = (
      opts.segmentEndingAt ? opts.segmentEndingAt(r) : ordered.slice(0, i + 1)
    ).map((x) => x.perf);
    const { state, evidence } = evaluateReactiveDecision(prefix, {
      e1rmApplicable: opts.externalLoad,
    });
    // A short workout is not counted — unless it is the one that produced
    // the call: a reassess after a set below the minimum (Workout Logging
    // Refinements RD-3). When too little history or a reactive Deload
    // decided instead, it counted toward nothing and says so.
    if (
      !r.perf.complete &&
      !(
        evidence.kind === "reassess" &&
        evidence.latest.loggedExerciseId === r.perf.loggedExerciseId
      )
    )
      return calls.set(id, "not_counted");
    calls.set(id, state === "insufficient" ? "insufficient" : state);
  });
  return calls;
}

/** One point per finished performance with a qualifying set, chronological. */
function points(
  rows: HistoryRow[],
  value: (sets: WorkingSet[]) => number | null,
): TrendPoint[] {
  const out: TrendPoint[] = [];
  for (const r of chronological(rows.filter((x) => x.finished))) {
    const v = value(r.perf.workingSets);
    if (v === null) continue;
    out.push({
      loggedExerciseId: r.perf.loggedExerciseId,
      dateIso: r.perf.dateIso,
      value: v,
      scheduledDeload: r.perf.scheduledDeload,
      workingSets: r.perf.workingSets.slice().sort(bySetNumber),
    });
  }
  return out;
}

/** e1RM view: the session e1RM (best working set's estimate), rounded — as the existing chart. */
export function e1rmPoints(rows: HistoryRow[]): TrendPoint[] {
  return points(rows, (sets) => {
    const loaded = loadedSets(sets);
    return loaded.length > 0 ? Math.round(sessionE1rm(loaded)) : null;
  });
}

/** Weight view (R14): the heaviest working-set load — a load that was on the bar. */
export function weightPoints(rows: HistoryRow[]): TrendPoint[] {
  return points(rows, (sets) => {
    const loaded = loadedSets(sets);
    return loaded.length > 0
      ? Math.max(...loaded.map((s) => s.weightLbs))
      : null;
  });
}

/** Reps view (bodyweight, R14): the most reps in a working set. */
export function repsPoints(rows: HistoryRow[]): TrendPoint[] {
  return points(rows, (sets) =>
    sets.length > 0 ? Math.max(...sets.map((s) => s.reps)) : null,
  );
}

/**
 * Reps view of a loaded lift (Overload 2.0 A4, RD-A4-9): the reps of each
 * session's best set (`bestWorkingSet`: highest e1RM, earliest on a tie), so
 * the line follows the same set the records and the e1RM view read. Free
 * (no estimate, no load): the lifter's own logged reps.
 */
export function bestSetRepsPoints(rows: HistoryRow[]): TrendPoint[] {
  return points(rows, (sets) => bestWorkingSet(loadedSets(sets))?.reps ?? null);
}

/**
 * Speculative "what-if" e1RM projected from reported RIR (OVE-80), for the
 * optional overlay on the e1RM view. A set's reserved reps are the lifter's
 * estimate of how many were left, so performed reps plus that reserve is the
 * reps-to-failure the set implies; its projected e1RM is that run through the
 * SAME `estimateOneRepMax` — there is never a second formula.
 *
 * This is the ONE place RIR is folded into reps, and R16 is narrowed to allow
 * it here only: the arithmetic line below carries the sanction marker the
 * invariant guard checks, and an isolation guard proves this function is never
 * imported by e1RM, the engine, goals, the weight offer, or baselines — the
 * surfaces that speak with authority, which still never see RIR. This overlay
 * is presentation-only and never stored.
 *
 * A set projects only when it carries an external load AND a recorded RIR
 * strictly below the 4+ cap: `4+` is a floor, not a number, so it can't place
 * a point, and a null RIR is "not recorded", never treated as 0. A session
 * with no projectable set yields no point, so this series is sparser than the
 * concrete one by design.
 */
export function projectedE1rmPoints(rows: HistoryRow[]): TrendPoint[] {
  return points(rows, (sets) => {
    const projectable = loadedSets(sets).filter(
      (s) => s.rir !== null && s.rir < RIR_MAX,
    );
    if (projectable.length === 0) return null;
    return Math.round(
      Math.max(
        ...projectable.map((s) =>
          // reps-to-failure-ok (R16/OVE-80): sanctioned only for this overlay.
          estimateOneRepMax(s.weightLbs, s.reps + (s.rir as number)),
        ),
      ),
    );
  });
}

/** The latest point outside a scheduled-deload week (R29), or null. */
export function latestValue(pts: TrendPoint[]): number | null {
  for (let i = pts.length - 1; i >= 0; i--) {
    if (!pts[i].scheduledDeload) return pts[i].value;
  }
  return null;
}
