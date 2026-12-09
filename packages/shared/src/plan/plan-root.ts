/**
 * Overload 2.0 A4 (design.md §7 P1; spec RD-A4-12, RD-A4-30): Plan's words
 * and pure rules, shared so the web and the iPhone say the same thing. Pure:
 * every count, day and "can this change" comes from the server's reads.
 */
import type { SessionSummaryDto } from "../contracts/plan";
import type { ThisWeekDto } from "../contracts/schedule";
import { SHARE_COPY } from "../sharing/copy";
import { dayShort } from "./calendar";

/** Plan → Change this week (spec §11 `CHANGE_THIS_WEEK_COPY`). */
export const CHANGE_THIS_WEEK_COPY = {
  row: "Change this week",
  rowSubtitle: "Swap a day or skip a workout",
  title: "This week",
  note: "Changes apply to this week only.",
  /** The day cells' group name (the sheet has no block card around them). */
  daysLabel: "Days this week",
  /** The sheet opened when no block week is running (a race; the row hides). */
  none: "There's no block week to change right now.",
} as const;

/** The rest of Plan's rows (P1), in the boards' words. */
export const PLAN_ROOT_COPY = {
  sessions: "Sessions",
  trainingResources: "Training resources",
  exercises: "Exercises",
  exercisesSubtitle: "The library, your own exercises, and each one's history",
  gyms: "Gyms",
  gymsSubtitle: "Where you train, and machine weights per gym",
  /** The shipped open-a-code screen's title (Pitch 27). */
  openShared: SHARE_COPY.openTitle,
  openSharedSubtitle: "Paste a link or code someone sent you",
  notOnSchedule: "Not on the schedule",
} as const;

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * A session row's meta line on Plan (P1, `p3p-plan-*`): "Mon · 4 exercises
 * · 12 sets", "Not on the schedule · 2 exercises · 6 sets", "Thu · No
 * exercises yet". Without `plannedSetCount` (an older server) the sets part
 * is left out and the row reads as shipped.
 */
export function sessionMetaLine(
  session: Pick<
    SessionSummaryDto,
    "dayOfWeek" | "exerciseCount" | "plannedSetCount"
  >,
): string {
  const day =
    session.dayOfWeek === null
      ? PLAN_ROOT_COPY.notOnSchedule
      : dayShort(session.dayOfWeek);
  if (session.exerciseCount === 0) return `${day} · No exercises yet`;
  const parts = [day, count(session.exerciseCount, "exercise", "exercises")];
  if (typeof session.plannedSetCount === "number") {
    parts.push(count(session.plannedSetCount, "set", "sets"));
  }
  return parts.join(" · ");
}

/**
 * Whether Plan shows Change this week (design.md P1): only with a current
 * block week that holds a workout this week can still skip or move. A week
 * waiting on a missed-day answer still shows it: the sheet says why nothing
 * can move yet (the server's `blockedReason`).
 */
export function canChangeThisWeek(
  week: ThisWeekDto | null | undefined,
): week is ThisWeekDto {
  return !!week && week.days.some((d) => d.workout?.adjustable === true);
}

/**
 * The day the Change this week sheet opens on: today when its workout can
 * still change, else the first day this week whose workout can, else today.
 */
export function firstChangeableDay(week: ThisWeekDto): string {
  const today = week.days.find((d) => d.isToday);
  if (today?.workout?.adjustable) return today.dateIso;
  const next = week.days.find((d) => d.workout?.adjustable);
  return next?.dateIso ?? today?.dateIso ?? week.days[0]?.dateIso ?? "";
}
