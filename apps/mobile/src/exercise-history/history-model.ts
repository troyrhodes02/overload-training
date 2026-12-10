import { LOCK_COPY } from "@overload/shared/entitlements/copy";
import type {
  ExerciseHistoryDto,
  ExerciseHistoryViewDto,
  ExerciseRecordsDto,
  HistoryNextDto,
  SessionCallKind,
  SessionRowDto,
  TrendDto,
} from "@overload/shared/contracts/exercise-history";
import {
  formatLoad,
  formatRirLine,
  formatSetLine,
} from "@overload/shared/progression/history-format";
import { chipFor, type InsightChip } from "../workout/insight-model";

/**
 * Exercise history's pure presentation (Pitch 21i design X2). The answer is
 * the web page's gated read: every set, record, trend point, and call is the
 * server's. This module only decides what to show and prints logged values
 * with the shared formatters. It never estimates, compares, or fills a gap.
 */

/**
 * Which stack a history screen lives in (RD-12): its links stay there.
 * Overload 2.0 A4 adds the History tab's own stack (RD-A4-11).
 */
export type HistoryStack = "goals" | "plan" | "more" | "history" | "root";

const BASE: Record<Exclude<HistoryStack, "root">, string> = {
  goals: "/goals",
  plan: "/plan",
  more: "/more",
  history: "/history",
};

/** X2 in a stack (root: over the workout). */
export function exerciseHistoryHref(
  stack: HistoryStack,
  exerciseId: string,
  scope: string | null = null,
): string {
  const base =
    stack === "root"
      ? `/exercise-history/${encodeURIComponent(exerciseId)}`
      : `${BASE[stack]}/exercise-history/${encodeURIComponent(exerciseId)}`;
  return scope ? `${base}?scope=${encodeURIComponent(scope)}` : base;
}

/**
 * The machine scope a server `historyHref` carries (`?gym=`), so the exercise
 * page opens on that gym; null for a lift without one.
 */
export function scopeFromHistoryHref(historyHref: string): string | null {
  const m = /[?&]gym=([^&#]+)/.exec(historyHref);
  return m ? decodeURIComponent(m[1]) : null;
}

/** H2 in the same stack, or null over a workout (RD-12: no second editor). */
export function loggedWorkoutHrefIn(
  stack: HistoryStack,
  loggedSessionId: string,
): string | null {
  if (stack === "root") return null;
  // The History stack's own record route (`history/[loggedSessionId]`).
  if (stack === "history") {
    return `/history/${encodeURIComponent(loggedSessionId)}`;
  }
  return `${BASE[stack]}/logged/${encodeURIComponent(loggedSessionId)}`;
}

/** X1 in the same stack. */
export function exerciseDetailHrefIn(
  stack: HistoryStack,
  exerciseId: string,
): string {
  const id = encodeURIComponent(exerciseId);
  switch (stack) {
    case "goals":
      return `/goals/exercise/${id}`;
    case "plan":
      return `/plan/exercise/${id}`;
    case "more":
      return `/more/exercises/${id}`;
    case "history":
      return `/history/exercise/${id}`;
    default:
      return `/exercise/${id}`;
  }
}

/** The muted words for every call that isn't one of the engine's tags (the web's). */
const MUTED_CALL: Partial<Record<SessionCallKind, string>> = {
  hold: "Hold",
  insufficient: "Not enough history",
  deload_week: "Deload week",
  not_counted: "Not counted",
  in_progress: "In progress",
};

export type SessionCall =
  { kind: "chip"; chip: InsightChip } | { kind: "word"; word: string } | null;

/** A session's call on the right (Pro; "none" on Free shows nothing). */
export function sessionCall(call: SessionCallKind): SessionCall {
  if (call === "progress" || call === "deload" || call === "stalled") {
    const chip = chipFor(call);
    return chip ? { kind: "chip", chip } : null;
  }
  const word = MUTED_CALL[call];
  return word ? { kind: "word", word } : null;
}

export type SessionLines = {
  head: string;
  sets: string;
  rir: string | null;
  notCounted: string | null;
  swap: string | null;
  label: string;
};

/** One session's lines, exactly as logged (the web's list). */
export function sessionLines(
  row: SessionRowDto,
  externalLoad: boolean,
): SessionLines {
  const head = [
    row.dateLabel,
    row.sessionName,
    row.gymName
      ? `${row.gymName}${row.gymArchived ? " (archived)" : ""}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const sets = formatSetLine(row, externalLoad);
  const rir = formatRirLine(row.workingSets);
  const notCounted =
    row.call === "not_counted"
      ? `${row.workingSets.length} of ${row.plannedSets} planned sets`
      : null;
  const swap = row.swappedFromName
    ? `In place of ${row.swappedFromName}`
    : null;
  const call = sessionCall(row.call);
  const callWords =
    call?.kind === "chip"
      ? call.chip.label
      : call?.kind === "word"
        ? call.word
        : null;
  const label = [head, sets, rir, notCounted, swap, callWords]
    .filter(Boolean)
    .join(", ");
  return { head, sets, rir, notCounted, swap, label };
}

/** The one chart's series (RD-6): e1RM for a loaded lift, reps otherwise. */
export type TrendView =
  | {
      kind: "series";
      series: "e1rm" | "weight" | "reps";
      /** A loaded lift's Reps trend: the reps of each session's best set. */
      bestSetReps?: boolean;
      trend: TrendDto;
      unit: "lb" | "reps";
      title: string;
      latestLabel: string;
    }
  /** Free: the server withheld the e1RM trend. */
  | { kind: "locked" }
  | null;

export function trendViewOf(h: ExerciseHistoryDto): TrendView {
  if (!h.hasHistory || !h.selectedScope) return null;
  if (h.externalLoad) {
    if (!h.trend.e1rm) return { kind: "locked" };
    return {
      kind: "series",
      series: "e1rm",
      trend: h.trend.e1rm,
      unit: "lb",
      title: "e1RM",
      latestLabel: "Current",
    };
  }
  if (!h.trend.reps) return null;
  return {
    kind: "series",
    series: "reps",
    trend: h.trend.reps,
    unit: "reps",
    title: "Most reps",
    latestLabel: "Last",
  };
}

/** The footnote under the chart (the web's words). */
export function trendFootnote(
  view: Extract<TrendView, { kind: "series" }>,
  scopeName: string | null,
  noGymScope: boolean,
): string {
  const n = view.trend.points.length;
  const sessions = `${n} session${n === 1 ? "" : "s"}`;
  const at = noGymScope
    ? " with no gym recorded"
    : scopeName
      ? ` at ${scopeName}`
      : "";
  const what =
    view.series === "e1rm"
      ? "Epley estimate"
      : view.series === "weight"
        ? "heaviest working set"
        : view.bestSetReps
          ? "reps of each session's best set"
          : "most reps in a working set";
  const deload = view.trend.points.some((p) => p.scheduledDeload)
    ? " · □ deload week"
    : "";
  return `${sessions}${at} · ${what}${deload}`;
}

/** Fewer than two points is a sentence, never a chart (the web's R15). */
export function trendSentence(
  view: Extract<TrendView, { kind: "series" }>,
): string | null {
  const pts = view.trend.points;
  if (pts.length === 0) return "No finished workouts yet.";
  if (pts.length === 1) {
    const v = pts[0].value;
    const single =
      view.series === "e1rm"
        ? `e1RM ${v} lb`
        : view.series === "weight"
          ? `${v} lb`
          : `${v} reps`;
    return `One session so far: ${single}. The trend starts at two.`;
  }
  return null;
}

/** "Next time" lines: one per recurring workout when there are two or more. */
export type NextLine =
  | {
      kind: "call";
      label: string | null;
      next: Extract<HistoryNextDto, { kind: "call" }>;
      /**
       * The planned range the call was made against, when the history names
       * one (A5 CX1's "Your plan says 6–8 reps."); null when it doesn't.
       */
      repRange: { min: number; max: number } | null;
      /**
       * The line's label as VoiceOver says it ("Push, 6–8 reps"), which the
       * call's "?" adds to its name when there are several lines (A5
       * RD-A5-112); null for the only line.
       */
      spokenLabel: string | null;
    }
  | { kind: "no_gym"; label: string | null };

export function nextLines(h: ExerciseHistoryDto): NextLine[] {
  const usable = (n: HistoryNextDto | null) =>
    n !== null &&
    (n.kind === "no_gym" ||
      n.tag !== null ||
      n.recommendation !== null ||
      n.insufficientNote !== null);
  if (h.nextByWorkout.length > 1) {
    return h.nextByWorkout
      .filter((w) => usable(w.next))
      .map((w) => {
        const range = `${w.repRange.min === w.repRange.max ? w.repRange.min : `${w.repRange.min}–${w.repRange.max}`} reps`;
        const label = `${w.sessionName} · ${range}`;
        return w.next.kind === "no_gym"
          ? { kind: "no_gym" as const, label }
          : {
              kind: "call" as const,
              label,
              next: w.next,
              repRange: w.repRange,
              spokenLabel: `${w.sessionName}, ${range}`,
            };
      });
  }
  const n = h.next;
  if (!usable(n) || !n) return [];
  return n.kind === "no_gym"
    ? [{ kind: "no_gym", label: null }]
    : [
        {
          kind: "call",
          label: null,
          next: n,
          repRange:
            h.nextByWorkout.length === 1 ? h.nextByWorkout[0].repRange : null,
          spokenLabel: null,
        },
      ];
}

/** The scope chips for a machine (gym ids, "none" for legacy rows). */
export function scopeOptions(
  h: ExerciseHistoryDto,
): { value: string; label: string }[] {
  return h.scopes.map((s) => ({ value: s.key, label: s.label }));
}

/** The machine's selected gym name, for section headings; null otherwise. */
export function scopeName(h: ExerciseHistoryDto): string | null {
  return h.gymVariable && h.selectedScope ? h.selectedScope.label : null;
}

/** Whether the selected machine scope is the legacy "No gym recorded" rows. */
export function isNoGymScope(h: ExerciseHistoryDto): boolean {
  return h.gymVariable && h.selectedScope?.key === "none";
}

/** Everything X2 shows, from one answer. */
export function historySections(view: ExerciseHistoryViewDto) {
  const h = view.history;
  return {
    empty: !h.hasHistory,
    next: nextLines(h),
    locked: h.locked !== null,
    records: h.records,
    trend: trendViewOf(h),
    sessions: h.sessions,
    goals: view.goals,
  };
}

/** One segment of the trend card (Overload 2.0 A4 RD-A4-9). */
export type TrendSegment = {
  key: "e1rm" | "weight" | "reps";
  label: string;
  /** Free: the server withheld this series; the segment shows a lock. */
  locked: boolean;
  view: Extract<TrendView, { kind: "series" }> | null;
};

/** The words shown in place of a chart when a locked segment is chosen. */
export const TREND_LOCKED_COPY = LOCK_COPY.trend;

/**
 * The trend card's segments (A4 RD-A4-9): a loaded lift has e1RM · Weight
 * (and Reps when the server sends a reps trend); each one the server withheld
 * (Free) is a locked segment that never shows a number. A bodyweight lift has
 * the Reps trend only, without segments. `initial` is the first segment with
 * a series (Free: Reps when sent, else the locked e1RM). Only what came is
 * drawn; nothing is estimated here.
 */
export function trendSegments(
  h: ExerciseHistoryDto,
  opts: { planUnknown?: boolean } = {},
): { segments: TrendSegment[]; initial: TrendSegment["key"] } | null {
  if (!h.hasHistory || !h.selectedScope) return null;
  const series = (
    key: TrendSegment["key"],
    trend: TrendDto,
  ): Extract<TrendView, { kind: "series" }> =>
    key === "e1rm"
      ? {
          kind: "series",
          series: "e1rm",
          trend,
          unit: "lb",
          title: "e1RM",
          latestLabel: "Current",
        }
      : key === "weight"
        ? {
            kind: "series",
            series: "weight",
            trend,
            unit: "lb",
            title: "Weight",
            latestLabel: "Last",
          }
        : {
            kind: "series",
            series: "reps",
            trend,
            unit: "reps",
            // A loaded lift's Reps is each session's best set (the server's
            // `bestSetRepsPoints`); a bodyweight lift's is its most reps.
            title: h.externalLoad ? "Reps (best set)" : "Most reps in a set",
            latestLabel: "Last",
            bestSetReps: h.externalLoad,
          };
  const segments: TrendSegment[] = [];
  // Overload 2.0 A6 (RD-A6-12): with the plan unknown (a failed or paused
  // refresh), the Pro segments are not drawn at all: never a cached series,
  // and never a lock, because nothing is known to be withheld.
  if (h.externalLoad && !opts.planUnknown) {
    segments.push({
      key: "e1rm",
      label: "e1RM",
      locked: h.trend.e1rm === null,
      view: h.trend.e1rm ? series("e1rm", h.trend.e1rm) : null,
    });
    segments.push({
      key: "weight",
      label: "Weight",
      locked: h.trend.weight === null,
      view: h.trend.weight ? series("weight", h.trend.weight) : null,
    });
  }
  if (h.trend.reps) {
    segments.push({
      key: "reps",
      label: "Reps",
      locked: false,
      view: series("reps", h.trend.reps),
    });
  }
  if (segments.length === 0) return null;
  const open = segments.find((sg) => !sg.locked);
  return { segments, initial: (open ?? segments[0]).key };
}

/** One record tile (A4 RD-A4-10). A locked tile carries no value at all. */
export type RecordTileView = {
  key: string;
  label: string;
  value: string | null;
  unit: string | null;
  note: string | null;
  locked: boolean;
  spoken: string;
};

const spokenSet = (weightLbs: number, reps: number) =>
  `${formatLoad(weightLbs)} pounds for ${reps}`;

/**
 * The records as tiles (A4 design H5, RD-A4-10): Best set, Best e1RM,
 * Heaviest, and Rep records as a count with its load range; a bodyweight
 * lift has one tile, Most reps in a set. A Pro value the server withheld
 * (null) is a locked tile: "Part of Pro", never a number.
 */
export function recordTiles(
  r: ExerciseRecordsDto,
  opts: { planUnknown?: boolean } = {},
): RecordTileView[] {
  if (r.kind === "bodyweight") {
    return [
      {
        key: "most-reps",
        label: "Most reps in a set",
        value: String(r.mostReps.reps),
        unit: "reps",
        note: r.mostReps.dateLabel,
        locked: false,
        spoken: `Most reps in a set, ${r.mostReps.reps} reps, ${r.mostReps.dateLabel}`,
      },
    ];
  }
  const best = r.bestSet;
  const heavy = r.heaviest;
  const tiles: RecordTileView[] = [
    {
      key: "best-set",
      label: "Best set",
      value: `${formatLoad(best.weightLbs)} × ${best.reps}`,
      unit: null,
      note: best.dateLabel,
      locked: false,
      spoken: `Best set, ${spokenSet(best.weightLbs, best.reps)}, ${best.dateLabel}`,
    },
    r.bestE1rm === null
      ? {
          key: "best-e1rm",
          label: "Best e1RM",
          value: null,
          unit: null,
          note: null,
          locked: true,
          spoken: "Best estimated 1RM, part of Pro",
        }
      : {
          key: "best-e1rm",
          label: "Best e1RM",
          value: String(r.bestE1rm),
          unit: "lb",
          note: `estimate · ${best.dateLabel}`,
          locked: false,
          spoken: `Best estimated 1RM, ${r.bestE1rm} pounds, estimate from ${best.dateLabel}`,
        },
    {
      key: "heaviest",
      label: "Heaviest",
      value: formatLoad(heavy.weightLbs),
      unit: "lb",
      note: `for ${heavy.reps} · ${heavy.dateLabel}`,
      locked: false,
      spoken: `Heaviest, ${spokenSet(heavy.weightLbs, heavy.reps)}, ${heavy.dateLabel}`,
    },
  ];
  if (r.repRecords === null) {
    tiles.push({
      key: "rep-records",
      label: "Rep records",
      value: null,
      unit: null,
      note: null,
      locked: true,
      spoken: "Rep records, part of Pro",
    });
  } else if (r.repRecords.length > 0) {
    const loads = r.repRecords.map((x) => x.weightLbs);
    const lo = Math.min(...loads);
    const hi = Math.max(...loads);
    const range =
      lo === hi
        ? `${formatLoad(hi)} lb`
        : `${formatLoad(lo)}–${formatLoad(hi)} lb`;
    tiles.push({
      key: "rep-records",
      label: "Rep records",
      value: String(r.repRecords.length),
      unit: null,
      note: range,
      locked: false,
      spoken: `Rep records, ${r.repRecords.length}, from ${range.replace("–", " to ").replace("lb", "pounds")}`,
    });
  }
  // Overload 2.0 A6 (RD-A6-12): with the plan unknown, the two Pro tiles
  // are not drawn: never a cached number, and never "Part of Pro".
  return opts.planUnknown
    ? tiles.filter((t) => !PRO_TILE_KEYS.has(t.key))
    : tiles;
}

/** The record tiles whose values are Pro (`e1rm_trends`, history intelligence). */
const PRO_TILE_KEYS = new Set(["best-e1rm", "rep-records"]);

/**
 * "Next time" with its Pro parts taken out: exactly the web's `gateNext`
 * without `progression_insights` (`lib/entitlements/gate.ts`, which the web's
 * plan-unknown read runs with `WITHHOLD_ALL`). The call's tag and
 * recommendation go; the not-enough-history line, which Free keeps, stays;
 * "Calls for machines are made per gym" goes, because it describes calls
 * Free never gets (RD-A6-78).
 */
function nextWithoutCall(n: HistoryNextDto | null): HistoryNextDto | null {
  if (n === null || n.kind === "no_gym") return null;
  return {
    kind: "call",
    tag: null,
    recommendation: null,
    insufficientNote: n.insufficientNote,
  };
}

/**
 * The exercise page's answer with every Pro part taken out (Overload 2.0 A6
 * spec §6.3, §9.1; RD-A6-12), for a cached answer whose latest refresh failed
 * or is waiting for a connection. Pure, no I/O. Removed: every "Next time"
 * call (its tag and recommendation, in `next` and `nextByWorkout`), the
 * per-gym line, the best e1RM and the rep records, the e1RM and weight
 * trends, every session's call (`none`), and `locked` (so no Pro note).
 * Kept, because they are Free: the not-enough-history line (RD-A6-78, the
 * web's `gateHistory`), every session as logged, the best set, the heaviest
 * set, a bodyweight lift's most reps, the reps trend, the scopes and the
 * goals. A null Pro field here means "not known", so the screen draws
 * neither its value nor a lock (`recordTiles` and `trendSegments` with
 * `planUnknown`).
 */
export function withoutProParts(
  view: ExerciseHistoryViewDto,
): ExerciseHistoryViewDto {
  const h = view.history;
  return {
    ...view,
    history: {
      ...h,
      next: nextWithoutCall(h.next),
      nextByWorkout: h.nextByWorkout.flatMap((w) => {
        const next = nextWithoutCall(w.next);
        return next ? [{ ...w, next }] : [];
      }),
      records:
        h.records && h.records.kind === "loaded"
          ? { ...h.records, bestE1rm: null, repRecords: null }
          : h.records,
      trend: { e1rm: null, weight: null, reps: h.trend.reps },
      sessions: {
        ...h.sessions,
        rows: h.sessions.rows.map((row) => ({ ...row, call: "none" })),
      },
      locked: null,
    },
  };
}

/**
 * Record tiles in rows (A4 design H5; A6 RD-A6-31): two across, or one per
 * row at accessibility text sizes, so a tile's value never truncates.
 */
export function tileRows<T>(tiles: readonly T[], large: boolean): T[][] {
  const per = large ? 1 : 2;
  const rows: T[][] = [];
  for (let i = 0; i < tiles.length; i += per)
    rows.push(tiles.slice(i, i + per));
  return rows;
}
