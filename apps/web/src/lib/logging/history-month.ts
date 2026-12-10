import "server-only";
import type { Account } from "@/lib/data/account";
import { addDays } from "@overload/shared/plan/calendar";
import {
  addMonths,
  firstDayOf,
  lastDayOf,
  monthDays,
  monthLabel,
  monthOf,
  parseMonth,
} from "@overload/shared/history/month";
import { weekEntriesByDate } from "@overload/shared/history/calendar-entries";
import { splitWorkingSets } from "@overload/shared/progression/history";
import type {
  CalendarEntryDto,
  HistoryMonthDto,
  HistoryWeekView,
} from "@overload/shared/contracts/history";
import { getActiveWeeks } from "./queries";
import { weekStartFor } from "./history-week-math";
import {
  activeView,
  activeWeekNumber,
  buildLoggedWeek,
  buildWingItWeek,
  historyFrame,
  isActiveWeek,
  loadLoggedRange,
  loadWingItRange,
} from "./history-week";

export type { HistoryMonthDto } from "@overload/shared/contracts/history";

/**
 * One month of History (Pitch 26, History Calendar). Free on every plan.
 *
 * A PROJECTION of the History weeks (spec RD-16): every History week that
 * touches the month is built with the list's own builders — the active
 * block's weeks exactly as getWeekSchedule builds them, plus their Wing-It
 * workouts; any other week from what was logged in it — and flattened by the
 * one shared weekEntriesByDate. A date therefore holds exactly the rows the
 * History list shows for it, with the same names, states, and ids. Nothing
 * here decides a state, and nothing is written.
 *
 * Every read is ranged to the month's weeks or is an aggregate, and the
 * active block's schedule is read once: about fifteen queries whatever the
 * length of the account's history. Navigation stops at the month of the
 * earliest logged day (or the active block's start), and at the later of
 * this month and the active block's last month.
 */
export async function getHistoryMonth(
  account: Account,
  requested?: string | null,
): Promise<HistoryMonthDto> {
  const frame = await historyFrame(account);
  const thisMonth = monthOf(frame.today);
  const minMonth = frame.earliestIso ? monthOf(frame.earliestIso) : thisMonth;
  const activeLastDay = frame.activeLastWeekStart
    ? addDays(frame.activeLastWeekStart, 6)
    : null;
  const maxMonth = monthOf(
    activeLastDay && activeLastDay > frame.today ? activeLastDay : frame.today,
  );
  const wanted = parseMonth(requested) ?? thisMonth;
  const month =
    wanted < minMonth ? minMonth : wanted > maxMonth ? maxMonth : wanted;

  // The History weeks that touch the month, as the list anchors them.
  const firstWeek = weekStartFor(firstDayOf(month), frame.anchorDow);
  const lastWeek = weekStartFor(lastDayOf(month), frame.anchorDow);
  const weekStarts: string[] = [];
  for (let w = firstWeek; w <= lastWeek; w = addDays(w, 7)) weekStarts.push(w);
  const activeStarts = weekStarts.filter((w) => isActiveWeek(frame, w));
  const loggedStarts = weekStarts.filter((w) => !isActiveWeek(frame, w));
  const span = (starts: string[]) =>
    [starts[0], addDays(starts[starts.length - 1], 6)] as const;

  const [activeWeeks, wingItRows, loggedRows] = await Promise.all([
    activeStarts.length > 0
      ? getActiveWeeks(account, () =>
          activeStarts.map((w) => activeWeekNumber(frame, w)),
        )
      : Promise.resolve(null),
    activeStarts.length > 0
      ? loadWingItRange(account, ...span(activeStarts))
      : Promise.resolve([]),
    loggedStarts.length > 0
      ? loadLoggedRange(account, ...span(loggedStarts))
      : Promise.resolve(null),
  ]);

  const byDate = new Map<string, CalendarEntryDto[]>();
  for (const weekStart of weekStarts) {
    const weekEnd = addDays(weekStart, 6);
    let view: HistoryWeekView;
    if (isActiveWeek(frame, weekStart) && frame.active) {
      const n = activeWeekNumber(frame, weekStart);
      view = activeView(
        frame.active,
        n,
        activeWeeks?.weeks.get(n) ?? null,
        buildWingItWeek(wingItRows, weekStart, weekEnd),
      );
    } else {
      view = buildLoggedWeek(
        loggedRows ?? { workouts: [], cardio: [], moves: [] },
        weekStart,
        weekEnd,
      );
    }
    for (const [dateIso, entries] of weekEntriesByDate(view)) {
      if (monthOf(dateIso) !== month) continue;
      // Appended, never overwritten: a date belongs to one History week
      // today, and if that ever changed no entry may silently vanish
      // (review #5).
      byDate.set(dateIso, [...(byDate.get(dateIso) ?? []), ...entries]);
    }
  }

  await addContext(account, byDate);

  return {
    month,
    monthLabel: monthLabel(month),
    todayIso: frame.today,
    thisMonth,
    isThisMonth: month === thisMonth,
    prevMonth: month > minMonth ? addMonths(month, -1) : null,
    nextMonth: month < maxMonth ? addMonths(month, 1) : null,
    days: monthDays(month).map((dateIso) => ({
      dateIso,
      entries: byDate.get(dateIso) ?? [],
    })),
    hasAnyHistory: frame.hasAnyHistory,
  };
}

/**
 * Context for the day panel (spec RD-25): where each logged workout was
 * logged, and how many exercises hold a saved set. One read over the month's
 * logged ids; it never changes an entry's id, name, or state. The gym is the
 * one the logged detail shows: a Wing-It workout's own gym, a planned
 * workout's first exercise's gym.
 *
 * Overload 2.0 B (spec §6.2, §8.3; RD-B-11): the same read also gives each
 * logged workout its working sets (`splitWorkingSets`, extras never count,
 * as `historyRowFacts` counts them) and its planned sets (the sum of its
 * exercises' planned sets; null for Wing-It), for the profile's Workouts
 * grid. Both are optional on the wire; the History calendar ignores them.
 */
async function addContext(
  account: Account,
  byDate: Map<string, CalendarEntryDto[]>,
): Promise<void> {
  const ids = new Set<string>();
  for (const entries of byDate.values())
    for (const e of entries)
      if (e.type === "workout" && e.loggedSessionId) ids.add(e.loggedSessionId);
  if (ids.size === 0) return;
  const rows = await account.db.loggedSession.findMany({
    where: { id: { in: [...ids] } },
    select: {
      id: true,
      kind: true,
      gym: { select: { name: true } },
      loggedExercises: {
        orderBy: { position: "asc" },
        select: {
          plannedSets: true,
          gym: { select: { name: true } },
          sets: { select: { setNumber: true } },
        },
      },
    },
  });
  const context = new Map(
    rows.map((r) => [
      r.id,
      {
        gymName:
          r.kind === "wing_it"
            ? (r.gym?.name ?? null)
            : (r.loggedExercises[0]?.gym?.name ?? r.gym?.name ?? null),
        exerciseCount: r.loggedExercises.filter((le) => le.sets.length > 0)
          .length,
        workingSetCount: r.loggedExercises.reduce(
          (n, le) =>
            n + splitWorkingSets(le.sets, le.plannedSets).workingSets.length,
          0,
        ),
        plannedSetCount:
          r.kind === "wing_it"
            ? null
            : r.loggedExercises.reduce((n, le) => n + (le.plannedSets ?? 0), 0),
      },
    ]),
  );
  for (const entries of byDate.values()) {
    for (const e of entries) {
      if (e.type !== "workout" || !e.loggedSessionId) continue;
      const c = context.get(e.loggedSessionId);
      if (!c) continue;
      e.gymName = c.gymName;
      e.exerciseCount = c.exerciseCount;
      e.workingSetCount = c.workingSetCount;
      e.plannedSetCount = c.plannedSetCount;
    }
  }
}
