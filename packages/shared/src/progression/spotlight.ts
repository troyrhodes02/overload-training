/**
 * Overload 2.0 A3 — the Progress Spotlight's rules (design.md §10.2, §10.5;
 * spec §12; RD-A3-27, RD-A3-30). Pure: which lift to feature, whether a set
 * is a new best, the trend change and the accessible sentence. Every value is
 * derived on read from logged sets and the gated reads; nothing is stored.
 *
 * It defines no e1RM formula, best-set rule or record population of its own:
 * a new best set is judged on Exercise history's `recordPopulation` with its
 * `bestRecordSet`, and its estimate is `estimateOneRepMax`.
 */
import type { SpotlightDto } from "../contracts/views";
import { estimateOneRepMax } from "./e1rm";
import {
  bestRecordSet,
  recordPopulation,
  type HistoryRow,
  type RecordSet,
} from "./history";
import { SPOTLIGHT_COPY } from "./spotlight-display";
import type { ProgressionTag } from "./types";

/** The sparkline's window: the last eight trend points (design.md §10.3). */
export const SPOTLIGHT_POINTS = 8;

export type SpotlightRule = 1 | 2 | 3 | 4;

export type SpotlightChoiceInput = {
  /** Today's planned exercises in workout order, with their gated calls. */
  today: { exerciseId: string; tag: ProgressionTag | null }[];
  /**
   * The last finished workout's performed exercises that have a set, in
   * workout order (Wing-It and added exercises included), each flagged when
   * its best set beat every earlier one.
   */
  lastWorkout: { exerciseId: string; newBest: boolean }[];
};

/**
 * The featured lift (design.md §10.2): the first rule with a candidate, ties
 * to the workout's order.
 *
 * 1. A lift in today's workout whose call is Deload or Hold — trend flat.
 * 2. A lift whose best set was set in the last finished workout.
 * 3. A lift in today's workout whose call is Progress.
 * 4. The first lift of the last finished workout.
 *
 * Without `insights` (a Free account) rules 1 and 3 are skipped before any
 * tag is read, so a Free result never depends on a call (RD-A3-27).
 */
export function chooseSpotlight(
  input: SpotlightChoiceInput,
  opts: { insights: boolean },
): { exerciseId: string; rule: SpotlightRule } | null {
  if (opts.insights) {
    const flagged = input.today.find(
      (e) => e.tag === "deload" || e.tag === "stalled",
    );
    if (flagged) return { exerciseId: flagged.exerciseId, rule: 1 };
  }
  const best = input.lastWorkout.find((e) => e.newBest);
  if (best) return { exerciseId: best.exerciseId, rule: 2 };
  if (opts.insights) {
    const progress = input.today.find((e) => e.tag === "progress");
    if (progress) return { exerciseId: progress.exerciseId, rule: 3 };
  }
  const recent = input.lastWorkout[0];
  return recent ? { exerciseId: recent.exerciseId, rule: 4 } : null;
}

export type BestSetCandidate = { weightLbs: number | null; reps: number };

/**
 * Whether a lift's last finished workout set a new best set (RD-A3-30), on
 * exactly the terms Exercise history's records use: the same population
 * (`recordPopulation`: planned working sets of finished workouts outside
 * scheduled-deload weeks) and the same best-set rule (`bestRecordSet`). The
 * caller passes one scope's rows (one gym for a machine or cable), split into
 * the last workout's and every earlier finished workout's.
 */
export function newBestOf(
  rows: { last: HistoryRow[]; prior: HistoryRow[] },
  opts: { externalLoad: boolean },
): {
  newBest: boolean;
  lastBest: RecordSet | null;
  previousBest: RecordSet | null;
} {
  const lastBest = bestRecordSet(
    recordPopulation(rows.last),
    opts.externalLoad,
  );
  const previousBest = bestRecordSet(
    recordPopulation(rows.prior),
    opts.externalLoad,
  );
  return {
    newBest: isNewBest(lastBest, previousBest, {
      bodyweight: !opts.externalLoad,
    }),
    lastBest,
    previousBest,
  };
}

/**
 * True when the last workout's best set beats every earlier finished
 * performance's (RD-A3-30): a strictly higher e1RM, or strictly more reps for
 * a bodyweight lift. Equal is not new, and a first performance (nothing
 * earlier) never is.
 */
export function isNewBest(
  lastBest: BestSetCandidate | null,
  priorBest: BestSetCandidate | null,
  opts: { bodyweight: boolean } = { bodyweight: false },
): boolean {
  if (!lastBest || !priorBest) return false;
  if (opts.bodyweight) return lastBest.reps > priorBest.reps;
  if (lastBest.weightLbs === null || priorBest.weightLbs === null) return false;
  return (
    estimateOneRepMax(lastBest.weightLbs, lastBest.reps) >
    estimateOneRepMax(priorBest.weightLbs, priorBest.reps)
  );
}

export type SpotlightPoint = {
  value: number;
  scheduledDeload: boolean;
  dateIso: string;
};

/**
 * The trend's change over the Spotlight's window: the latest point minus the
 * first, both among the last eight points outside scheduled-deload weeks.
 * Null with fewer than two such points. Whether it reads as neutral (±1 lb,
 * or no change in reps) is `changeTone`'s call.
 */
export function spotlightChange(
  points: SpotlightPoint[],
): { amount: number; sinceDateIso: string } | null {
  const counted = points
    .slice(-SPOTLIGHT_POINTS)
    .filter((p) => !p.scheduledDeload);
  if (counted.length < 2) return null;
  const first = counted[0];
  const latest = counted[counted.length - 1];
  return {
    amount: Math.round((latest.value - first.value) * 100) / 100,
    sinceDateIso: first.dateIso,
  };
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2026-10-19" → "October 19" (with the year when its label has one). */
function spokenDate(iso: string, label: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return label ?? iso;
  const day = `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}`;
  return label && /, \d{4}$/.test(label) ? `${day}, ${m[1]}` : day;
}

const num = (n: number) =>
  Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);

/** A recommendation's action, spoken: units in words, no parenthetical. */
function spokenAction(action: string): string {
  return action
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/(\d)\s?lb\b/g, "$1 pounds")
    .trim()
    .replace(/[.]$/, "");
}

const TAG_WORDS: Record<ProgressionTag, string> = {
  progress: "Progress",
  stalled: "Hold, trend flat",
  deload: "Deload",
};

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function changeWords(dto: Omit<SpotlightDto, "accessibilityLabel">): string {
  const c = dto.change;
  if (!c) return "";
  const since = `since ${spokenDate(c.sinceDateIso, c.sinceLabel)}`;
  const neutral = dto.bodyweight ? c.amount === 0 : Math.abs(c.amount) <= 1;
  if (neutral) return `no change ${since}`;
  return `${c.amount > 0 ? "up" : "down"} ${num(Math.abs(c.amount))} ${since}`;
}

function callSentence(dto: Omit<SpotlightDto, "accessibilityLabel">): string {
  const rec = dto.call?.recommendation;
  if (!dto.call || !rec) return "";
  const action = spokenAction(rec.action);
  return dto.call.tag
    ? ` ${TAG_WORDS[dto.call.tag]}: ${lowerFirst(action)}.`
    : ` ${upperFirst(action)}.`;
}

/**
 * The card's one accessible sentence (design.md §10.5), built from the gated
 * fields only, so a Free sentence carries no Pro value.
 */
export function spotlightSentence(
  dto: Omit<SpotlightDto, "accessibilityLabel">,
): string {
  const head = `Progress spotlight: ${dto.exerciseName}`;
  const tail = " Opens exercise history.";
  if (dto.state === "insufficient") {
    return `${head}. ${SPOTLIGHT_COPY.insufficient}${tail}`;
  }
  const best = dto.bestSet;
  const bestDate = best ? spokenDate(best.dateIso, best.dateLabel) : "";

  if (dto.state === "new_best" && best) {
    const set =
      best.weightLbs === null
        ? `${best.reps} reps`
        : `${num(best.weightLbs)} pounds for ${best.reps}`;
    const prev = dto.previousBest;
    const prevWords = prev
      ? prev.weightLbs === null
        ? `, previous best ${prev.reps} reps`
        : `, previous best ${num(prev.weightLbs)} for ${prev.reps}`
      : "";
    const change = changeWords(dto);
    const changeLine = change
      ? ` ${dto.bodyweight ? "Most reps" : "Estimated 1RM"} ${change}.`
      : "";
    return `${head}, new best set ${set} on ${bestDate}${prevWords}.${changeLine}${callSentence(dto)}${tail}`;
  }

  if (!dto.value) {
    if (!best) return `${head}.${tail}`;
    const set =
      best.weightLbs === null
        ? `most reps ${best.reps}`
        : `best set ${num(best.weightLbs)} pounds for ${best.reps}`;
    return `${head}, ${set}, ${bestDate}.${tail}`;
  }

  const value =
    dto.value.unit === "reps"
      ? `most reps ${num(dto.value.amount)}`
      : `estimated 1RM ${num(dto.value.amount)} pounds`;
  const change = changeWords(dto);
  return `${head}, ${value}${change ? `, ${change}` : ""}.${callSentence(dto)}${tail}`;
}
