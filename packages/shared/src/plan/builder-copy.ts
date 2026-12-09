/**
 * Overload 2.0 A4b — the plan builder's words, shared by the web and the
 * iPhone (spec §9.3, RD-14). The server's refusals live here so both clients
 * show the same sentence, and the web's dialogs import their words verbatim,
 * so moving them here changes nothing the web shows.
 *
 * The web still calls a block a "mesocycle" in two sentences; the iPhone says
 * "block" (RD-13). Those take the noun as an argument instead of forking the
 * sentence.
 *
 * Pure module: no Prisma import.
 */
import { dayName } from "./calendar";

/** The word a client uses for a training block in these sentences. */
export type PlanNoun = "mesocycle" | "block";

export const PLAN_BUILDER_COPY = {
  /**
   * Why an active block's weekdays are fixed (OVE-138 / audit F-T5). The
   * schedule is derived from the current plan for every week, and a logged
   * workout is matched to its occurrence by (session, date), so moving a
   * session's day would turn weeks already trained into "missed" days.
   */
  activeDayLocked:
    "This block is active, so its training days can't move — that would rewrite the weeks you've already trained. Make the change in a new block instead.",
  /** The start date anchors every week of an active block (OVE-138). */
  activeStartDateLocked:
    "This block is active, so its start date can't change — that would rewrite the weeks you've already trained. Make the change in a new block instead.",
  /**
   * RD-2: adding or duplicating a session onto an occupied day of the active
   * block with "replace" would move the occupant off its weekday.
   */
  activeDayTaken: (dayOfWeek: number, occupant: string) =>
    `${dayName(dayOfWeek)} already has ${occupant}. This block is active, so its sessions can't move off their days. Choose a free day or Not on the schedule.`,
  /** The occupied-day prompt's title, and the server's `conflict` message. */
  occupiedDayTitle: (dayOfWeek: number, occupant: string) =>
    `${dayName(dayOfWeek)} already has ${occupant}.`,
  /** The occupied-day prompt's body (drafts only on the iPhone). */
  replaceBody: (occupant: string, noun: PlanNoun) =>
    `Replace it? ${occupant} stays in this ${noun} under Not on the schedule. Nothing is deleted.`,
  /** The remove-session confirmation's body. */
  removeSessionBody: (exerciseCount: number, noun: PlanNoun) =>
    `${
      exerciseCount === 0
        ? "It has no planned exercises."
        : `Its ${exerciseCount} planned ${exerciseCount === 1 ? "exercise goes" : "exercises go"} with it.`
    } Your exercise library, gyms, and other ${noun}s are not affected.`,
  /** The server's refusal to remove a session that has been trained. */
  sessionHasHistory: "This session has logged workouts and can't be removed.",
  /** The active block's lock line (RD-34). */
  activeLockLine:
    "The start date and training days are fixed while this block is active.",
  /** Adding a session to the active block (design A1). */
  activeAddNote: "It counts from today. Earlier weeks stay as they were.",
  /** Editing a planned exercise of the active block (design E1). */
  appliesFromNextWorkout:
    "Applies from your next workout. A workout already started keeps what it started with.",
} as const;

/** The two lock messages by their historical names (OVE-138). */
export const ACTIVE_DAY_LOCKED = PLAN_BUILDER_COPY.activeDayLocked;
export const ACTIVE_START_DATE_LOCKED = PLAN_BUILDER_COPY.activeStartDateLocked;
