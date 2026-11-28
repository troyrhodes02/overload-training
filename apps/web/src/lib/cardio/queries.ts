import "server-only";
import { type Account } from "@/lib/data/account";
import {
  addDays,
  formatPlanDate,
  isoDateInZone,
  parseIsoDate,
  toIsoDate,
} from "@overload/shared/plan/calendar";
import type { ScheduleContext } from "@overload/shared/logging/schedule";
import { cardioWeekEntries } from "@overload/shared/cardio/schedule";
import type { CardioOccurrenceDto } from "@overload/shared/contracts/cardio";
export type { CardioOccurrenceDto } from "@overload/shared/contracts/cardio";

/**
 * Cardio reads for the dashboard and history (Cardio Logging spec §13). Facts
 * and the effective-schedule view only — nothing here is derived performance:
 * no trend, total, streak, or comparison beyond "differs from plan".
 */

/** The cardio entries of one week of the given (active) mesocycle. */
export async function getCardioWeek(
  account: Account,
  active: { mesocycleId: string; ctx: ScheduleContext },
  week: number,
  todayIso: string,
): Promise<CardioOccurrenceDto[]> {
  const weeks = await getCardioWeeks(account, active, [week], todayIso);
  return weeks.get(week) ?? [];
}

/**
 * The cardio entries of several weeks of the active mesocycle, with the plan
 * read once and the records read once over the weeks' span (History
 * Calendar, Pitch 26). Each week gets exactly what getCardioWeek's one-week
 * read gives it: the records whose occurrence date falls in that week.
 */
export async function getCardioWeeks(
  account: Account,
  active: { mesocycleId: string; ctx: ScheduleContext },
  weeks: number[],
  todayIso: string,
): Promise<Map<number, CardioOccurrenceDto[]>> {
  const out = new Map<number, CardioOccurrenceDto[]>();
  if (weeks.length === 0) return out;
  const startOf = (week: number) =>
    addDays(active.ctx.startDate, (week - 1) * 7);
  const spanStart = startOf(Math.min(...weeks));
  const spanEnd = addDays(startOf(Math.max(...weeks)), 6);
  const [planned, logs] = await Promise.all([
    account.db.plannedCardio.findMany({
      where: { mesocycleId: active.mesocycleId },
    }),
    // Only these weeks' records (by occurrence date).
    account.db.cardioLog.findMany({
      where: {
        mesocycleId: active.mesocycleId,
        scheduledFor: {
          gte: parseIsoDate(spanStart) as Date,
          lte: parseIsoDate(spanEnd) as Date,
        },
      },
    }),
  ]);
  const plan = planned.map((p) => ({
    id: p.id,
    dayOfWeek: p.dayOfWeek,
    type: p.type,
    durationMin: p.durationMin,
    // The day it was added, in the account's timezone (as a session's,
    // OVE-147): cardio planned on a Chicago evening counts from that day,
    // not from the next UTC day.
    createdIso: isoDateInZone(p.createdAt, account.timeZone),
  }));
  for (const week of weeks) {
    const weekStart = startOf(week);
    const weekEnd = addDays(weekStart, 6);
    const weekLogs = logs.filter((l) => {
      const iso = toIsoDate(l.scheduledFor);
      return iso >= weekStart && iso <= weekEnd;
    });
    out.set(
      week,
      cardioWeekEntries(
        active.ctx,
        plan,
        weekLogs.map((l) => ({
          id: l.id,
          scheduledFor: toIsoDate(l.scheduledFor),
          type: l.type,
          durationMin: l.durationMin,
          plannedType: l.plannedType,
          plannedDurationMin: l.plannedDurationMin,
          performedIso: toIsoDate(l.performedOn),
        })),
        week,
        todayIso,
      ).map((e) => ({
        ...e,
        mesocycleId: active.mesocycleId,
        dateLabel: formatPlanDate(e.dateIso),
      })),
    );
  }
  return out;
}
