/**
 * Overload 2.0 B — Highlights (spec §7.2, RD-B-7): which best-set tiles your
 * own profile shows, and the words on a tile (design §6.3, §10). Pure and
 * shared so the web and the iPhone agree. The server runs `selectHighlights`
 * inside the profile summary (RD-B-43); the clients render its answer.
 *
 * Its input is History → Exercises' list items only: they hold the lifter's
 * own Free values (best set, new best, recency). A call or lock lives in a
 * separate map that never reaches this module.
 */
import type { LoggedExerciseListItemDto } from "../contracts/exercise-history";
import { formatWeightLbs } from "../logging/weight";
import { formatMonthDay } from "../plan/calendar";
import { plural } from "../words";

export const HIGHLIGHTS_MAX = 4;

const KIND_ORDER: Record<LoggedExerciseListItemDto["kind"], number> = {
  loaded: 0,
  machine: 1,
  bodyweight: 2,
};

/**
 * At most four non-archived lifts with a best set: new best first, then
 * loaded, machine, bodyweight, then most recently trained, then name
 * (locale-independent). A new array; the input is not changed.
 */
export function selectHighlights(
  list: readonly LoggedExerciseListItemDto[],
): LoggedExerciseListItemDto[] {
  return list
    .filter((item) => item.bestSet !== null && !item.isArchived)
    .sort((a, b) => {
      if (a.newBest !== b.newBest) return a.newBest ? -1 : 1;
      const kind = KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
      if (kind !== 0) return kind;
      if (a.lastIso !== b.lastIso) return a.lastIso > b.lastIso ? -1 : 1;
      if (a.name !== b.name) return a.name < b.name ? -1 : 1;
      return a.exerciseId < b.exerciseId
        ? -1
        : a.exerciseId > b.exerciseId
          ? 1
          : 0;
    })
    .slice(0, HIGHLIGHTS_MAX);
}

/** What a Highlights tile shows (design §6.3) and reads aloud (§10). */
export type HighlightTileWords = {
  /** "180 × 8", or "BW × 15" for bodyweight. */
  value: string;
  /** "Best set · Dec 3" (the "New · " prefix is `isNew`, drawn bold). */
  meta: string;
  isNew: boolean;
  /** A machine's "at Northside Strength" (owner-only, RD-B-46); else null. */
  gymLine: string | null;
  /** "Barbell Bench Press, best set 180 pounds for 8 reps, Dec 3, new best set". */
  a11y: string;
};

/** The tile's words, or null for a lift with no best set (never a tile). */
export function highlightTileWords(
  item: LoggedExerciseListItemDto,
  todayIso: string,
): HighlightTileWords | null {
  const best = item.bestSet;
  if (!best) return null;
  const date = formatMonthDay(best.dateIso, todayIso);
  const weight =
    best.weightLbs === null ? null : formatWeightLbs(best.weightLbs);
  const reps = plural(best.reps, "rep", "reps");
  const spoken =
    weight === null ? `bodyweight for ${reps}` : `${weight} pounds for ${reps}`;
  const gym = item.kind === "machine" ? (item.machine?.gymName ?? null) : null;
  return {
    value: `${weight ?? "BW"} × ${best.reps}`,
    meta: `Best set · ${date}`,
    isNew: item.newBest,
    gymLine: gym ? `at ${gym}` : null,
    a11y: [
      item.name,
      `best set ${spoken}`,
      ...(gym ? [`at ${gym}`] : []),
      date,
      ...(item.newBest ? ["new best set"] : []),
    ].join(", "),
  };
}
