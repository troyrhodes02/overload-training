/**
 * Overload 2.0 B — achievements (spec §6.2, §7.3; RD-B-8, RD-B-9): quiet
 * milestones computed on read from the lifter's own rows. Nothing is stored:
 * a late-logged earlier workout, a corrected workout or an archived block
 * changes the next read. Goal completion is the one exception, because it is
 * stored and never reverts; this module only dates it.
 *
 * Pure: the server passes in the rows it read (finished workouts in training
 * order, completed goals dated in the account's time zone, finished blocks)
 * and the account's today.
 */
import type { AchievementDto } from "../contracts/profile";
import type { MesocycleStatusValue } from "../enums";
import { formatWeightLbs } from "../logging/weight";
import { addDays, formatMonthDay, parseIsoDate } from "../plan/calendar";

export const WORKOUT_MILESTONES = [10, 25, 50, 100, 250, 500, 1000] as const;
export const ACHIEVEMENTS_MAX = 50;

/** Tie order on one date (spec §7.3). */
const KIND_ORDER: Record<AchievementDto["kind"], number> = {
  block_finished: 0,
  goal_reached: 1,
  workouts: 2,
  first_workout: 3,
};

function idOf(a: AchievementDto): string {
  switch (a.kind) {
    case "first_workout":
      return a.loggedSessionId;
    case "workouts":
      return String(a.count);
    case "goal_reached":
      return a.goalId;
    case "block_finished":
      return a.mesocycleId;
  }
}

export function achievementsOf(input: {
  /** Finished workouts in training order (`scheduledFor`, `completedAt`, `id`). */
  finished: { id: string; dateIso: string }[];
  /** Completed goals, `dateIso` the date of `archivedAt` in the account's zone. */
  goalsReached: {
    goalId: string;
    exerciseName: string;
    gymName: string | null;
    targetWeightLbs: number;
    targetReps: number;
    dateIso: string;
  }[];
  /** Blocks `blockFinishedOn` dated. */
  blocksFinished: { mesocycleId: string; blockName: string; dateIso: string }[];
}): AchievementDto[] {
  // Training order is by date first; a stable sort keeps the server's
  // completedAt and id order within one date.
  const finished = [...input.finished].sort((a, b) =>
    a.dateIso < b.dateIso ? -1 : a.dateIso > b.dateIso ? 1 : 0,
  );
  const out: AchievementDto[] = [];
  const first = finished[0];
  if (first) {
    out.push({
      kind: "first_workout",
      dateIso: first.dateIso,
      loggedSessionId: first.id,
    });
  }
  for (const count of WORKOUT_MILESTONES) {
    const nth = finished[count - 1];
    if (nth) out.push({ kind: "workouts", count, dateIso: nth.dateIso });
  }
  for (const g of input.goalsReached) out.push({ kind: "goal_reached", ...g });
  for (const b of input.blocksFinished)
    out.push({ kind: "block_finished", ...b });

  return out
    .map((a) => ({ a, title: achievementTitle(a), id: idOf(a) }))
    .sort((x, y) => {
      if (x.a.dateIso !== y.a.dateIso)
        return x.a.dateIso > y.a.dateIso ? -1 : 1;
      const kind = KIND_ORDER[x.a.kind] - KIND_ORDER[y.a.kind];
      if (kind !== 0) return kind;
      if (x.title !== y.title) return x.title < y.title ? -1 : 1;
      return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
    })
    .slice(0, ACHIEVEMENTS_MAX)
    .map((x) => x.a);
}

/**
 * The date a block was finished, or null (spec §6.2, RD-B-9). A block is
 * finished when it is over (archived, or its final day
 * `startDate + 7·lengthWeeks − 1` is before `todayIso`, the account's today)
 * and at least one finished workout falls in its final week; it is dated by
 * the latest such workout. An active block still in its final week is not
 * finished. A draft, or a block with no start date, never is.
 */
export function blockFinishedOn(
  block: {
    status: MesocycleStatusValue;
    startDate: string | null;
    lengthWeeks: number;
  },
  finishedDates: readonly string[],
  todayIso: string,
): string | null {
  if (block.status !== "active" && block.status !== "archived") return null;
  if (block.startDate === null) return null;
  if (!parseIsoDate(block.startDate) || block.lengthWeeks < 1) return null;
  const finalStart = addDays(block.startDate, 7 * (block.lengthWeeks - 1));
  const finalDay = addDays(block.startDate, 7 * block.lengthWeeks - 1);
  const over = block.status === "archived" || finalDay < todayIso;
  if (!over) return null;
  let latest: string | null = null;
  for (const d of finishedDates) {
    if (d >= finalStart && d <= finalDay && (latest === null || d > latest))
      latest = d;
  }
  return latest;
}

/** "1,000" (locale-independent). */
function thousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** An achievement row's title (design §6.3). */
export function achievementTitle(a: AchievementDto): string {
  switch (a.kind) {
    case "first_workout":
      return "First workout";
    case "workouts":
      return `${thousands(a.count)} workouts`;
    case "goal_reached": {
      const target = `${a.exerciseName} ${formatWeightLbs(a.targetWeightLbs)} × ${a.targetReps}`;
      return a.gymName ? `${target} at ${a.gymName}` : target;
    }
    case "block_finished":
      return `Finished ${a.blockName}`;
  }
}

const FULL_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * An achievement row's date line (design §6.3): "Aug 24, 2026" for the first
 * workout (always with its year, as the design's table draws it); otherwise
 * "Reached Nov 20", "Goal reached Nov 2" or "Nov 15", with the year only when
 * it is not this year.
 */
export function achievementDateLine(
  a: AchievementDto,
  todayIso: string,
): string {
  if (a.kind === "first_workout") {
    const d = parseIsoDate(a.dateIso);
    return d ? FULL_DATE.format(d) : a.dateIso;
  }
  const date = formatMonthDay(a.dateIso, todayIso);
  switch (a.kind) {
    case "workouts":
      return `Reached ${date}`;
    case "goal_reached":
      return `Goal reached ${date}`;
    case "block_finished":
      return date;
  }
}

/** The row's one accessible label: "100 workouts, reached Nov 20" (design §10). */
export function achievementLabel(a: AchievementDto, todayIso: string): string {
  const line = achievementDateLine(a, todayIso);
  // "Reached …" and "Goal reached …" continue the sentence; a bare date
  // ("Nov 15") keeps its month's capital.
  const spoken =
    a.kind === "workouts" || a.kind === "goal_reached"
      ? `${line.charAt(0).toLowerCase()}${line.slice(1)}`
      : line;
  return `${achievementTitle(a)}, ${spoken}`;
}
