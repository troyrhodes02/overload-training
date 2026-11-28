import type { CardioOccurrenceDto } from "@overload/shared/contracts/cardio";
import type { WeekDayState } from "@overload/shared/contracts/logging";
import type { ChipTone } from "../ui/Surface";
import {
  CARDIO_STATE_LABEL,
  HISTORY_STATE_LABEL,
} from "@overload/shared/history/calendar";

/**
 * The server's day states, worded as on the web's History page. One wording
 * for History and the plan week (Pitch 21h RD-3), now the shared one that
 * both calendars use too (Pitch 26 RD-19).
 */
export const STATE_LABEL: Record<WeekDayState, string> = HISTORY_STATE_LABEL;

export const STATE_TONE: Record<WeekDayState, ChipTone> = {
  upcoming: "muted",
  in_progress: "primary",
  complete: "progress",
  skipped: "muted",
  shifted: "muted",
};

/** A cardio occurrence's state, worded as History shows it. */
export const CARDIO_LABEL: Record<CardioOccurrenceDto["state"], string> =
  CARDIO_STATE_LABEL;
