/**
 * All-time history, one week at a time. Built by
 * apps/web/src/lib/logging/history-week.ts (moved here in Pitch 21b, so the
 * compiler holds the server's output to the contract). Wire conventions:
 * ./wire.ts.
 */
import type { MesocycleStatusValue } from "../enums";
import type { CardioOccurrenceDto } from "./cardio";
import type { WeekDayDto, WeekDayState } from "./logging";
import type { CardioState } from "../cardio/schedule";

/** A mesocycle a history week refers to. */
export type BlockRef = {
  mesocycleId: string;
  name: string;
  /** "" when the workout belongs to no mesocycle (a Wing-It workout, Pitch 25). */
  status: MesocycleStatusValue | "";
};

export type LoggedHistoryDay = {
  dateIso: string;
  dayLabel: string;
  workouts: (BlockRef & {
    loggedSessionId: string;
    sessionName: string;
    state: "complete" | "in_progress";
    /** Pitch 25; absent from an older server: "planned". */
    kind?: "planned" | "wing_it";
  })[];
  cardio: (BlockRef & {
    cardioLogId: string;
    type: string;
    durationMin: number;
  })[];
};

export type EarlierBlock = BlockRef & {
  /** The week to open: the week of the block's first logged day. */
  weekStart: string;
  rangeLabel: string;
};

export type HistoryWeekView =
  | {
      kind: "active";
      blockName: string;
      weekNumber: number;
      lengthWeeks: number;
      days: WeekDayDto[];
      cardio: CardioOccurrenceDto[];
      /**
       * Pitch 25: Wing-It workouts logged this week, by date. They belong to
       * no block, so the planned days above never show them.
       */
      wingItWorkouts?: WingItHistoryRowDto[];
    }
  | {
      kind: "logged";
      /** The blocks whose logged work appears this week (none for a gap). */
      blocks: BlockRef[];
      days: LoggedHistoryDay[];
    };

export type HistoryWeekDto = {
  weekStart: string;
  weekEnd: string;
  rangeLabel: string;
  thisWeekStart: string;
  isThisWeek: boolean;
  prevWeekStart: string | null;
  nextWeekStart: string | null;
  view: HistoryWeekView;
  /** Blocks other than the active one that hold logged work, newest first. */
  earlierBlocks: EarlierBlock[];
  /** False when nothing has ever been logged and there is no active block. */
  hasAnyHistory: boolean;
  /**
   * Overload 2.0 A4 (spec §6.4, RD-A4-7): facts for each logged workout of
   * the week, keyed by `loggedSessionId` (planned, Wing-It, logged weeks).
   * Computed on read. Absent from an older server: rows show the name and
   * state only.
   */
  rowFacts?: Record<string, HistoryRowFactsDto>;
};

/** One History row's facts (A4 spec §6.4). Free: the lifter's own sets. */
export type HistoryRowFactsDto = {
  /** The workout's gym as the workout record names it; null when none. */
  gymName: string | null;
  /** Working sets logged (extras never count), as the summary counts them. */
  workingSetCount: number;
  /** A finished workout that set a new best set on any lift (RD-A4-8). */
  newBest: boolean;
};

/** A Wing-It workout in an active block's week (Pitch 25). */
export type WingItHistoryRowDto = {
  loggedSessionId: string;
  dateIso: string;
  dayLabel: string;
  sessionName: string;
  state: "complete" | "in_progress";
};

/**
 * Pitch 26 (History Calendar): one entry the History list shows for a date,
 * as the calendar's day panel shows it. Built on the server by flattening the
 * History weeks (history/calendar-entries.ts), so it holds exactly the list's
 * names, states, and ids. Derived on read; nothing is stored.
 */
export type CalendarEntryDto =
  | {
      type: "workout";
      /** The list's logged-workout id; null for a planned day with nothing logged. */
      loggedSessionId: string | null;
      sessionName: string;
      kind: "planned" | "wing_it";
      /** A logged workout outside the active block: complete | in_progress. */
      state: WeekDayState;
      /** The block it belongs to; null for a Wing-It workout. */
      blockName: string | null;
      /** Context only (spec RD-25): where it was logged, when anything was. */
      gymName: string | null;
      /** Exercises with at least one saved set; null when nothing is logged. */
      exerciseCount: number | null;
      /** Overload 2.0 B: working sets logged (extras never count); absent from an older server and for a day with nothing logged. */
      workingSetCount?: number;
      /** Overload 2.0 B: planned working sets; null for Wing-It; absent from an older server. */
      plannedSetCount?: number | null;
    }
  | {
      type: "cardio";
      /** The logged record; null when only planned. */
      cardioLogId: string | null;
      /** The logged activity, or the planned one when nothing is logged. */
      activity: string;
      durationMin: number;
      state: CardioState;
    };

export type HistoryCalendarDayDto = {
  dateIso: string;
  /** In the list's order: planned workouts, Wing-It workouts, then cardio. */
  entries: CalendarEntryDto[];
};

/** `GET /history/calendar?month=YYYY-MM` (Pitch 26): one month of History. */
export type HistoryMonthDto = {
  /** "2026-11". */
  month: string;
  /** "November 2026". */
  monthLabel: string;
  /** The account's today ("YYYY-MM-DD"). */
  todayIso: string;
  thisMonth: string;
  isThisMonth: boolean;
  /** Null at the first logged month. */
  prevMonth: string | null;
  /** Null at the later of this month and the active block's last month. */
  nextMonth: string | null;
  /** Every date of the month, in order. */
  days: HistoryCalendarDayDto[];
  /** False when nothing has ever been logged and there is no active block. */
  hasAnyHistory: boolean;
};
