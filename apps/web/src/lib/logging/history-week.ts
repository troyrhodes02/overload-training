import "server-only";
import type { Account } from "@/lib/data/account";
import type { MesocycleStatusValue } from "@overload/shared/enums";
import {
  addDays,
  formatPlanDate,
  formatPlanRange,
  isoWeekday,
  todayIso,
  toIsoDate,
} from "@overload/shared/plan/calendar";
import { getWeekSchedule } from "./queries";
import type { WeekDayDto } from "@overload/shared/contracts/logging";
import type { CardioOccurrenceDto } from "@overload/shared/contracts/cardio";
import { loggedWorkoutName } from "./snapshot";
import { resolveRequestedWeek, weekStartFor } from "./history-week-math";
import { splitWorkingSets } from "@overload/shared/progression/history";
import { newBestSetsFor } from "@/lib/progression/logged-exercise-list";
import type {
  BlockRef,
  LoggedHistoryDay,
  EarlierBlock,
  HistoryWeekView,
  HistoryWeekDto,
  HistoryRowFactsDto,
  WingItHistoryRowDto,
} from "@overload/shared/contracts/history";
export type {
  LoggedHistoryDay,
  EarlierBlock,
  HistoryWeekView,
  HistoryWeekDto,
  WingItHistoryRowDto,
} from "@overload/shared/contracts/history";

/**
 * All-time history, one week at a time (OVE-141–145). Free on every plan.
 *
 * Account-scoped and framework-free (no cookies, redirects, or React), so the
 * web page and a future mobile API route call the same function.
 *
 * Weeks are seven-day blocks anchored on the ACTIVE block's start weekday, so
 * every week inside the active block is exactly the week the plan shows (and is
 * rendered by the unchanged getWeekSchedule: planned, missed, logged, cardio).
 * With no active block, weeks start on Monday. A week outside the active block
 * — an archived or draft block, or a gap between blocks — shows only what was
 * LOGGED there, workouts and cardio with their block's name. Planned or missed
 * days are never inferred outside the active block.
 *
 * Every read is ranged to one week (plus two `_min`/`_max` aggregates for the
 * navigation bounds and one per earlier block), so it never loads all history.
 * Back navigation stops at the week of the earliest logged workout or cardio
 * (or the active block's first week, if earlier); forward stops at this week,
 * or the active block's last week.
 */

const maxIso = (a: string, b: string) => (a > b ? a : b);
const minIso = (a: string, b: string) => (a < b ? a : b);

export type HistoryFrame = {
  today: string;
  active: {
    id: string;
    name: string;
    startDate: string;
    lengthWeeks: number;
  } | null;
  anchorDow: number;
  thisWeekStart: string;
  /** The earliest logged day, or the active block's start if earlier. */
  earliestIso: string | null;
  minWeekStart: string;
  maxWeekStart: string;
  activeLastWeekStart: string | null;
  hasAnyHistory: boolean;
};

/**
 * What every History read starts from (the week list and, since Pitch 26,
 * the month calendar): today in the account's zone, the active block, the
 * week anchor, and the navigation bounds. Two aggregates and one block read.
 */
export async function historyFrame(account: Account): Promise<HistoryFrame> {
  const db = account.db;
  const today = todayIso(account.timeZone);

  const activeRow = await db.mesocycle.findFirst({
    where: { status: "active" },
    select: { id: true, name: true, startDate: true, lengthWeeks: true },
  });
  const active =
    activeRow && activeRow.startDate
      ? {
          id: activeRow.id,
          name: activeRow.name,
          startDate: toIsoDate(activeRow.startDate),
          lengthWeeks: activeRow.lengthWeeks,
        }
      : null;
  const anchorDow = active ? isoWeekday(active.startDate) : 1;
  const thisWeekStart = weekStartFor(today, anchorDow);

  // Navigation bounds: the earliest logged day (or the active block's start)
  // back to now (or the active block's last week) forward.
  const [firstWorkout, firstCardio] = await Promise.all([
    db.loggedSession.aggregate({ _min: { scheduledFor: true } }),
    db.cardioLog.aggregate({ _min: { scheduledFor: true } }),
  ]);
  const earliestCandidates = [
    firstWorkout._min.scheduledFor,
    firstCardio._min.scheduledFor,
  ]
    .filter((d): d is Date => d !== null)
    .map(toIsoDate);
  if (active) earliestCandidates.push(active.startDate);
  const hasAnyHistory = earliestCandidates.length > 0;
  const earliestIso = hasAnyHistory ? earliestCandidates.reduce(minIso) : null;
  const minWeekStart = earliestIso
    ? weekStartFor(earliestIso, anchorDow)
    : thisWeekStart;
  const activeLastWeekStart = active
    ? addDays(active.startDate, (active.lengthWeeks - 1) * 7)
    : null;
  const maxWeekStart = activeLastWeekStart
    ? maxIso(thisWeekStart, activeLastWeekStart)
    : thisWeekStart;

  return {
    today,
    active,
    anchorDow,
    thisWeekStart,
    earliestIso,
    minWeekStart,
    maxWeekStart,
    activeLastWeekStart,
    hasAnyHistory,
  };
}

/** Whether the week starting `weekStart` is a week of the active block. */
export function isActiveWeek(frame: HistoryFrame, weekStart: string): boolean {
  return (
    frame.active !== null &&
    frame.activeLastWeekStart !== null &&
    weekStart >= frame.active.startDate &&
    weekStart <= frame.activeLastWeekStart
  );
}

/** The active-block week number of a week start inside the block. */
export function activeWeekNumber(
  frame: HistoryFrame,
  weekStart: string,
): number {
  if (!frame.active) throw new Error("No active block");
  return (
    Math.round(
      (Date.parse(weekStart) - Date.parse(frame.active.startDate)) /
        86_400_000 /
        7,
    ) + 1
  );
}

export async function getHistoryWeek(
  account: Account,
  requested?: string | null,
): Promise<HistoryWeekDto> {
  const frame = await historyFrame(account);
  const {
    active,
    anchorDow,
    thisWeekStart,
    minWeekStart,
    maxWeekStart,
    hasAnyHistory,
  } = frame;

  const wanted = resolveRequestedWeek(requested, {
    thisWeekStart,
    anchorDow,
    active,
  });
  const weekStart = minIso(maxIso(wanted, minWeekStart), maxWeekStart);
  const weekEnd = addDays(weekStart, 6);

  let view: HistoryWeekView;
  if (isActiveWeek(frame, weekStart) && active) {
    const weekNumber = activeWeekNumber(frame, weekStart);
    const [schedule, wingItWorkouts] = await Promise.all([
      getWeekSchedule(account, weekNumber),
      wingItWeek(account, weekStart, addDays(weekStart, 6)),
    ]);
    view = activeView(active, weekNumber, schedule, wingItWorkouts);
  } else {
    view = buildLoggedWeek(
      await loadLoggedRange(account, weekStart, weekEnd),
      weekStart,
      weekEnd,
    );
  }

  const [earlier, rowFacts] = await Promise.all([
    earlierBlocks(account, active?.id ?? null, anchorDow),
    historyRowFacts(account, weekWorkoutIds(view)),
  ]);

  return {
    weekStart,
    weekEnd,
    rangeLabel: formatPlanRange(weekStart, weekEnd),
    thisWeekStart,
    isThisWeek: weekStart === thisWeekStart,
    prevWeekStart: weekStart > minWeekStart ? addDays(weekStart, -7) : null,
    nextWeekStart: weekStart < maxWeekStart ? addDays(weekStart, 7) : null,
    view,
    earlierBlocks: earlier,
    hasAnyHistory,
    rowFacts,
  };
}

/** Every logged workout a week's view shows (planned, Wing-It, logged). */
function weekWorkoutIds(view: HistoryWeekView): string[] {
  if (view.kind === "active") {
    return [
      ...view.days
        .map((d) => d.loggedSessionId)
        .filter((id): id is string => id !== null),
      ...(view.wingItWorkouts ?? []).map((w) => w.loggedSessionId),
    ];
  }
  return view.days.flatMap((d) => d.workouts.map((w) => w.loggedSessionId));
}

/**
 * Overload 2.0 A4 (spec §6.4, RD-A4-7): each logged workout's row facts —
 * its gym as the workout record names it (a Wing-It workout's own; a planned
 * one's first exercise's, else the workout's), its working-set count
 * (`splitWorkingSets`: extras never count, as the summary counts), and
 * whether a finished workout set a new best set (`newBestSetsFor`). Two
 * scoped reads bounded by the week's workouts. Free; computed on read.
 */
export async function historyRowFacts(
  account: Account,
  loggedSessionIds: string[],
): Promise<Record<string, HistoryRowFactsDto>> {
  if (loggedSessionIds.length === 0) return {};
  const [rows, newBest] = await Promise.all([
    account.db.loggedSession.findMany({
      where: { id: { in: loggedSessionIds } },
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
    }),
    newBestSetsFor(account, loggedSessionIds),
  ]);
  const facts: Record<string, HistoryRowFactsDto> = {};
  for (const r of rows) {
    facts[r.id] = {
      gymName:
        r.kind === "wing_it"
          ? (r.gym?.name ?? null)
          : (r.loggedExercises[0]?.gym?.name ?? r.gym?.name ?? null),
      workingSetCount: r.loggedExercises.reduce(
        (n, le) =>
          n + splitWorkingSets(le.sets, le.plannedSets).workingSets.length,
        0,
      ),
      newBest: (newBest.get(r.id)?.size ?? 0) > 0,
    };
  }
  return facts;
}

/** An active-block week's view, from its schedule and Wing-It workouts. */
export function activeView(
  active: { name: string; lengthWeeks: number },
  weekNumber: number,
  schedule: {
    days: WeekDayDto[];
    cardio: CardioOccurrenceDto[];
  } | null,
  wingItWorkouts: WingItHistoryRowDto[],
): Extract<HistoryWeekView, { kind: "active" }> {
  return {
    kind: "active",
    blockName: active.name,
    weekNumber,
    lengthWeeks: active.lengthWeeks,
    days: schedule?.days ?? [],
    cardio: schedule?.cardio ?? [],
    wingItWorkouts,
  };
}

/** What was logged in one week, from every block (never inferred plans). */
export type LoggedRange = Awaited<ReturnType<typeof loadLoggedRange>>;

/**
 * The three ranged reads behind a logged week (workouts, cardio, and the
 * week's moves), over any span of whole weeks: one week for the list, a
 * month's weeks for the calendar. Ordered as the one-week read orders them.
 */
export async function loadLoggedRange(
  account: Account,
  from: string,
  to: string,
) {
  const range = {
    gte: new Date(`${from}T00:00:00.000Z`),
    lte: new Date(`${to}T00:00:00.000Z`),
  };
  const block = { select: { id: true, name: true, status: true } } as const;
  const [workouts, cardio, moves] = await Promise.all([
    account.db.loggedSession.findMany({
      where: { scheduledFor: range },
      select: {
        id: true,
        kind: true,
        sessionId: true,
        scheduledFor: true,
        performedOn: true,
        status: true,
        session: { select: { name: true } },
        mesocycle: block,
      },
      orderBy: [{ scheduledFor: "asc" }, { createdAt: "asc" }],
    }),
    account.db.cardioLog.findMany({
      where: { scheduledFor: range },
      select: {
        id: true,
        scheduledFor: true,
        type: true,
        durationMin: true,
        mesocycle: block,
      },
      orderBy: { scheduledFor: "asc" },
    }),
    // A workout moved within its week (OVE-240) shows on the day it was
    // trained (its performedOn, written by the start path for a moved
    // occurrence), as it did while its block was active.
    account.db.scheduleMove.findMany({
      where: { authoredOn: range },
      select: { sessionId: true, authoredOn: true },
    }),
  ]);
  return { workouts, cardio, moves };
}

/**
 * One logged week from a range read: only the rows dated inside the week
 * (so a month's range read gives each week exactly its one-week read).
 */
export function buildLoggedWeek(
  rows: LoggedRange,
  weekStart: string,
  weekEnd: string,
): Extract<HistoryWeekView, { kind: "logged" }> {
  const inWeek = (d: Date) => {
    const iso = toIsoDate(d);
    return iso >= weekStart && iso <= weekEnd;
  };
  const workouts = rows.workouts.filter((w) => inWeek(w.scheduledFor));
  const cardio = rows.cardio.filter((c) => inWeek(c.scheduledFor));
  const moves = rows.moves.filter((m) => inWeek(m.authoredOn));
  const moved = new Set(
    moves.map((m) => `${m.sessionId}|${toIsoDate(m.authoredOn)}`),
  );
  const shownOn = (w: {
    sessionId: string | null;
    scheduledFor: Date;
    performedOn: Date;
  }) => {
    const planned = toIsoDate(w.scheduledFor);
    if (!w.sessionId || !moved.has(`${w.sessionId}|${planned}`)) return planned;
    const trained = toIsoDate(w.performedOn);
    return trained >= weekStart && trained <= weekEnd ? trained : planned;
  };

  const ref = (
    m: { id: string; name: string; status: MesocycleStatusValue } | null,
  ): BlockRef => ({
    mesocycleId: m?.id ?? "",
    name: m?.name ?? "",
    status: m?.status ?? "",
  });
  const days = new Map<string, LoggedHistoryDay>();
  const day = (iso: string) => {
    let d = days.get(iso);
    if (!d) {
      d = {
        dateIso: iso,
        dayLabel: formatPlanDate(iso),
        workouts: [],
        cardio: [],
      };
      days.set(iso, d);
    }
    return d;
  };
  const blocks = new Map<string, BlockRef>();
  for (const w of workouts) {
    const b = ref(w.mesocycle);
    if (b.mesocycleId) blocks.set(b.mesocycleId, b);
    day(shownOn(w)).workouts.push({
      ...b,
      loggedSessionId: w.id,
      sessionName: loggedWorkoutName(w),
      state: w.status === "complete" ? "complete" : "in_progress",
      kind: w.kind,
    });
  }
  for (const c of cardio) {
    const b = ref(c.mesocycle);
    if (b.mesocycleId) blocks.set(b.mesocycleId, b);
    day(toIsoDate(c.scheduledFor)).cardio.push({
      ...b,
      cardioLogId: c.id,
      type: c.type,
      durationMin: c.durationMin,
    });
  }
  return {
    kind: "logged",
    blocks: [...blocks.values()],
    days: [...days.values()].sort((a, b) =>
      a.dateIso < b.dateIso ? -1 : a.dateIso > b.dateIso ? 1 : 0,
    ),
  };
}

/**
 * Wing-It workouts logged in one active-block week (Pitch 25): they belong to
 * no block, so the week's planned days never show them. A Wing-It workout
 * with no saved set (an untouched draft) is left out, as Today's unfinished
 * list leaves it out: there is nothing in it yet.
 */
async function wingItWeek(
  account: Account,
  weekStart: string,
  weekEnd: string,
): Promise<WingItHistoryRowDto[]> {
  return buildWingItWeek(
    await loadWingItRange(account, weekStart, weekEnd),
    weekStart,
    weekEnd,
  );
}

export type WingItRange = Awaited<ReturnType<typeof loadWingItRange>>;

/** The Wing-It workouts with a saved set dated in [from, to]. */
export async function loadWingItRange(
  account: Account,
  from: string,
  to: string,
) {
  return account.db.loggedSession.findMany({
    where: {
      kind: "wing_it",
      scheduledFor: {
        gte: new Date(`${from}T00:00:00.000Z`),
        lte: new Date(`${to}T00:00:00.000Z`),
      },
      loggedExercises: { some: { sets: { some: {} } } },
    },
    orderBy: [{ scheduledFor: "asc" }, { createdAt: "asc" }],
    select: { id: true, kind: true, scheduledFor: true, status: true },
  });
}

/** One week's Wing-It rows from a range read. */
export function buildWingItWeek(
  rows: WingItRange,
  weekStart: string,
  weekEnd: string,
): WingItHistoryRowDto[] {
  return rows
    .filter((w) => {
      const iso = toIsoDate(w.scheduledFor);
      return iso >= weekStart && iso <= weekEnd;
    })
    .map((w) => {
      const dateIso = toIsoDate(w.scheduledFor);
      return {
        loggedSessionId: w.id,
        dateIso,
        dayLabel: formatPlanDate(dateIso),
        sessionName: loggedWorkoutName({ kind: w.kind, session: null }),
        state: w.status === "complete" ? "complete" : "in_progress",
      };
    });
}

/** Non-active blocks with logged work, newest first, each with a week to open. */
async function earlierBlocks(
  account: Account,
  activeId: string | null,
  anchorDow: number,
): Promise<EarlierBlock[]> {
  const blocks = await account.db.mesocycle.findMany({
    where: activeId ? { id: { not: activeId } } : {},
    select: { id: true, name: true, status: true },
  });
  const withSpan = await Promise.all(
    blocks.map(async (b) => {
      const [w, c] = await Promise.all([
        account.db.loggedSession.aggregate({
          where: { mesocycleId: b.id },
          _min: { scheduledFor: true },
          _max: { scheduledFor: true },
        }),
        account.db.cardioLog.aggregate({
          where: { mesocycleId: b.id },
          _min: { scheduledFor: true },
          _max: { scheduledFor: true },
        }),
      ]);
      const firsts = [w._min.scheduledFor, c._min.scheduledFor]
        .filter((d): d is Date => d !== null)
        .map(toIsoDate);
      const lasts = [w._max.scheduledFor, c._max.scheduledFor]
        .filter((d): d is Date => d !== null)
        .map(toIsoDate);
      if (firsts.length === 0) return null;
      const first = firsts.reduce(minIso);
      const last = lasts.reduce(maxIso);
      return {
        mesocycleId: b.id,
        name: b.name,
        status: b.status,
        weekStart: weekStartFor(first, anchorDow),
        rangeLabel: formatPlanRange(first, last),
        last,
      };
    }),
  );
  return withSpan
    .filter((b): b is NonNullable<typeof b> => b !== null)
    .sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0))
    .map(({ last: _last, ...rest }) => rest);
}
