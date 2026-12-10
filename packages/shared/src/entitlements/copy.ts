/**
 * Every Pro note, lock line and plan-check line, once (Overload 2.0 A6, spec
 * §6.2 and §7.1; design §5 to §7; RD-A6-3, RD-A6-8, RD-A6-18). Both clients
 * read these words, so a lock reads the same everywhere.
 *
 * The already-shared Spotlight and History → Exercises words are referenced,
 * not copied. Display only: the server decides what is withheld (`locked`);
 * these words never unlock or enforce anything.
 */
import { LOGGED_EXERCISES_COPY } from "../progression/logged-exercise-list";
import { SPOTLIGHT_COPY } from "../progression/spotlight-display";

/** Where a Pro note stands beside Free content (design §5). */
export type ProNoteSurface =
  | "todayPlan"
  | "exerciseCard"
  | "dayComplete"
  | "historyExercises"
  | "exerciseHistory";

export const PRO_NOTE_SURFACES: readonly ProNoteSurface[] = [
  "todayPlan",
  "exerciseCard",
  "dayComplete",
  "historyExercises",
  "exerciseHistory",
];

/** One sentence per surface, the same on both clients (RD-A6-3). */
export const PRO_NOTE: Record<
  ProNoteSurface,
  { readonly title?: string; readonly message: string }
> = {
  todayPlan: {
    message:
      "Progress, hold, and deload calls, with the weight to try, are part of Pro.",
  },
  exerciseCard: {
    message: "Progress, hold, and deload calls for this lift are part of Pro.",
  },
  dayComplete: {
    message: "What to do next time on each lift, and why, is part of Pro.",
  },
  historyExercises: {
    title: LOGGED_EXERCISES_COPY.proNoteTitle,
    message: LOGGED_EXERCISES_COPY.proNoteBody,
  },
  exerciseHistory: {
    message:
      "Strength insights are part of Pro: estimated strength trends, personal-record insights, and progression calls from your history.",
  },
};

/** The quiet lines that mark one withheld value (RD-A6-4). Not dismissible. */
export const LOCK_COPY = {
  spotlight: SPOTLIGHT_COPY.locked,
  spotlightBodyweight: SPOTLIGHT_COPY.lockedBodyweight,
  planImport: "Importing a written plan is part of Pro.",
  trend: "The e1RM and weight trends are part of Pro.",
  tile: "Part of Pro",
  spokenSuffix: ", part of Pro",
} as const;

/** The web note's link words. Web only: never rendered on iPhone (§9.3). */
export const EXPLORE_PRO = "Explore Pro";

/**
 * When the plan could not be checked, or a calls read failed (spec §6.2,
 * RD-A6-8). None of these names a plan: unknown is never Free.
 */
export const PLAN_CHECK_COPY = {
  title: "Couldn't check your plan.",
  body: "Logging and your history work as usual.",
  retry: "Retry",
  retrying: "Retrying…",
  /** Web workout, Today and summary: the plan resolved, the calls read failed. */
  workoutCalls: "Couldn't load the calls for this workout.",
  /** iPhone Today (RD-A6-13). */
  todayCalls: "Couldn't load today's calls.",
  /**
   * iPhone Today: VoiceOver's hint on the calls line's Retry, so it is told
   * apart from the Spotlight's Retry on the same screen (RD-A6-79).
   */
  todayCallsRetryHint: "Loads today's calls again",
  /** iPhone exercise page after a failed refresh. */
  insights: "Couldn't load your strength insights.",
  /** iPhone History → Exercises after a failed refresh (RD-A6-42). */
  listCalls: "Couldn't load the calls for your exercises.",
  /** iPhone exercise card (the shipped `CARD_INSIGHT_ERROR`). */
  card: "Couldn't load the call for this lift.",
  /** iPhone summary (the shipped `SUMMARY_CALLS_ERROR`). */
  summary: "Couldn't load next-time calls.",
} as const;

/**
 * The shipped dismissal keys, unchanged (RD-A6-18). The web stores
 * `overload.upgradeNote.dismissed.${key}`, so earlier dismissals carry over.
 */
export const PRO_NOTE_DISMISS_KEY: Record<ProNoteSurface, string> = {
  todayPlan: "today-plan",
  exerciseCard: "exercise-card",
  dayComplete: "day-complete",
  historyExercises: "history-exercises",
  exerciseHistory: "exercise-page",
};
