/**
 * Help in context (Overload 2.0 A5, design §12, spec §8.7; RD-A5-8, RD-A5-9,
 * RD-A5-52). A "?" names a context; a context names an article by id. The
 * call sheet (CX1) repeats the call's own tag, action and evidence, word for
 * word, and adds the kind's explanation, whose numbers come from the
 * progression config through placeholders.
 *
 * This module refers to articles by id only and never imports the catalogue
 * (catalog.ts or articles/*), so the workout carries the sheet's words without
 * the 62 articles; the article text loads on demand (RD-A5-52, pinned by a
 * test). It never computes or adds a value the call did not carry, and it is
 * only ever given a call the server already returned, which a Free account
 * never receives.
 */
import type {
  ProgressionTag,
  RecommendationDto,
  RirEffect,
} from "../progression/types";
import type { HelpPlatform, HelpText } from "./types";
import { HELP_VALUES, plainHelpText } from "./values";

export type HelpContextId =
  | "workout.call"
  | "workout.deloadWeek"
  | "workout.rir"
  | "workout.gymWeight"
  | "workout.swap"
  | "workout.correct"
  | "history.editWorkout"
  | "today.missedDay"
  | "exercise.header"
  | "exercise.call"
  | "exercise.trend"
  | "plan.lockLine"
  | "plan.toFinish"
  | "settings.privacy";

export type HelpContext = {
  /** The article the "?" opens; for a call, the default when no call is known. */
  readonly articleId: string;
  /** The "?" button's accessible label. */
  readonly label: string;
  readonly platforms: readonly HelpPlatform[];
  /** True where the article depends on the call shown (CX1, `callHelp`). */
  readonly byCall?: true;
};

const BOTH: readonly HelpPlatform[] = ["web", "ios"];

/** Design §12 CX3: every contextual entry point. */
export const HELP_CONTEXTS: Readonly<Record<HelpContextId, HelpContext>> = {
  "workout.call": {
    articleId: "how-calls-work",
    label: "Why this call?",
    platforms: BOTH,
    byCall: true,
  },
  "workout.deloadWeek": {
    articleId: "planned-deload-weeks",
    label: "About deload weeks",
    platforms: BOTH,
  },
  "workout.rir": {
    articleId: "what-is-rir",
    label: "What is RIR?",
    platforms: BOTH,
  },
  "workout.gymWeight": {
    articleId: "gym-specific-weights",
    label: "About gym-specific weights",
    platforms: BOTH,
  },
  "workout.swap": {
    articleId: "swap-an-exercise",
    label: "About Swap",
    platforms: BOTH,
  },
  "workout.correct": {
    articleId: "correct-an-exercise",
    label: "About Correct",
    platforms: BOTH,
  },
  "history.editWorkout": {
    articleId: "edit-a-finished-workout",
    label: "About Edit workout",
    platforms: BOTH,
  },
  "today.missedDay": {
    articleId: "missed-days",
    label: "About missed days",
    platforms: BOTH,
  },
  "exercise.header": {
    articleId: "find-a-lifts-records-and-trend",
    label: "About this page",
    platforms: BOTH,
  },
  "exercise.call": {
    articleId: "how-calls-work",
    label: "Why this call?",
    platforms: BOTH,
    byCall: true,
  },
  "exercise.trend": {
    articleId: "how-e1rm-is-estimated",
    label: "How e1RM is estimated",
    platforms: BOTH,
  },
  "plan.lockLine": {
    articleId: "edit-your-active-block",
    label: "Why are these fixed?",
    platforms: ["ios"],
  },
  "plan.toFinish": {
    articleId: "fix-the-items-to-finish",
    label: "About the items to finish",
    platforms: ["ios"],
  },
  "settings.privacy": {
    articleId: "profile-privacy",
    label: "About Profile & privacy",
    platforms: BOTH,
  },
};

export const HELP_CONTEXT_IDS = Object.keys(HELP_CONTEXTS) as HelpContextId[];

/**
 * The call's RIR qualifier as the screen knows it. `null` (RirEffect's own
 * "none") means the payload says RIR changed nothing; "unknown" means the
 * screen's payload doesn't carry the qualifier at all (the exercise page's
 * `HistoryNextDto`, RD-A5-96 as amended by RD-A5-109), so the sheet uses the
 * general Hold and Progress words that are true whatever RIR did.
 */
export type CallHelpRirEffect = RirEffect | "unknown";

/** What the call sheet is given: the call exactly as the card shows it. */
export type CallHelpInput = {
  /** The call's own kind, action and evidence. */
  recommendation: RecommendationDto;
  /** "stalled" marks Hold — trend flat. */
  tag: ProgressionTag | null;
  rirEffect: CallHelpRirEffect;
  /** "6–8" as the card shows it, or null. */
  repTarget: string | null;
  when: "today" | "next";
  externalLoad: boolean;
};

export type CallHelp = {
  /** Design §12 CX1's title for the kind. */
  title: string;
  /** The shipped tag the sheet draws; a plain hold has none. */
  tag: "progress" | "deload" | "holdFlat" | "deloadWeek" | null;
  /** The call's action, verbatim. */
  action: string;
  /** "Your plan says 6–8 reps." when the card shows a target. */
  planLine: string | null;
  /** The call's evidence, verbatim, ending with a full stop. */
  evidence: string;
  /** The kind's explanation, with {{placeholders}} (render with renderHelpText). */
  explanation: HelpText;
  /** Two at most. */
  steps: readonly HelpText[];
  articleId: string;
};

/** The sheet's kinds (design §12 CX1 table). */
export type CallHelpKind =
  | "progress"
  | "progressBodyweight"
  | "progressReleased"
  | "progressGeneral"
  | "hold"
  | "holdAtLimit"
  | "holdGeneral"
  | "holdFlat"
  | "reassess"
  | "deload"
  | "deloadWeek";

type KindWords = {
  /** "{when}" is "today" or "next time". */
  title: HelpText;
  /** The bodyweight title, where the loaded one names a weight. */
  bodyweightTitle?: HelpText;
  tag: CallHelp["tag"];
  explanation: HelpText;
  /**
   * The bodyweight explanation, where the loaded one speaks of a weight: a
   * reps-only lift has no weight to add, keep or look at (RD-A5-110).
   */
  bodyweightExplanation?: HelpText;
  steps: readonly HelpText[];
  /** The bodyweight steps, where a loaded step speaks of a weight. */
  bodyweightSteps?: readonly HelpText[];
  articleId: string;
};

const LOG_WHAT_YOU_DO =
  "Log what you actually do. The call is a suggestion; your plan doesn't change.";
const NEXT_CALL =
  "The next call updates from your logged sets. Nothing changes your plan for you.";
const LOG_NEW_WEIGHT =
  "Log what you actually do. If the new weight is too heavy, type the weight you used.";
const LOG_HARDER =
  "Log what you actually do: more reps than your range, or a harder version of the lift.";

/**
 * Explanations use placeholders only and never repeat a count the evidence
 * line already states (RD-A5-47, RD-A5-66): "two sessions in a row" is the
 * config value in words, with its unit, never the evidence's own wording.
 */
export const CALL_HELP: Readonly<Record<CallHelpKind, KindWords>> = {
  progress: {
    title: "Why +{{progressIncrementLb}} lb {when}?",
    tag: "progress",
    explanation:
      "Reaching the top of your planned range on every set in {{progressSessionsInARow}} is the signal to add weight.",
    steps: [LOG_NEW_WEIGHT, NEXT_CALL],
    articleId: "how-calls-work",
  },
  progressBodyweight: {
    title: "Why make it harder {when}?",
    tag: "progress",
    explanation:
      "Reaching the top of your planned range on every set in {{progressSessionsInARow}} is the signal to make the lift harder.",
    steps: [LOG_HARDER, NEXT_CALL],
    articleId: "how-calls-work",
  },
  // A bodyweight lift has no e1RM, so the engine never stalls or releases
  // one (engine.ts: "No external load → no e1RM → no stall gate"); its
  // bodyweight words exist so no sheet can ever name a weight it lacks.
  progressReleased: {
    title: "Why +{{progressIncrementLb}} lb {when}?",
    bodyweightTitle: "Why make it harder {when}?",
    tag: "progress",
    explanation:
      "When the e1RM trend is exactly flat and every set had reps to spare, the same weight was repeated, not stalled, so the call goes back to Progress.",
    bodyweightExplanation:
      "When the trend is exactly flat and every set had reps to spare, the same effort was repeated, not stalled, so the call goes back to Progress.",
    steps: [LOG_NEW_WEIGHT, NEXT_CALL],
    bodyweightSteps: [LOG_HARDER, NEXT_CALL],
    articleId: "rir-and-calls",
  },
  // The exercise page's call carries no RIR qualifier (RD-A5-96, RD-A5-109):
  // a Progress there may be plain or released by RIR, so its words are true
  // of both and leave the reason to the evidence line above.
  progressGeneral: {
    title: "Why +{{progressIncrementLb}} lb {when}?",
    bodyweightTitle: "Why make it harder {when}?",
    tag: "progress",
    explanation:
      "Your recent sessions show this lift is ready for more weight. The line above says why.",
    bodyweightExplanation:
      "Your recent sessions show this lift is ready to be made harder. The line above says why.",
    steps: [LOG_NEW_WEIGHT, NEXT_CALL],
    bodyweightSteps: [LOG_HARDER, NEXT_CALL],
    articleId: "how-calls-work",
  },
  hold: {
    title: "Why the same weight?",
    bodyweightTitle: "Why hold steady?",
    tag: null,
    explanation:
      "Overload adds weight once you reach the top of your planned range on every set in {{progressSessionsInARow}}. Until then, the weight stays where it is.",
    bodyweightExplanation:
      "Overload calls for more once you reach the top of your planned range on every set in {{progressSessionsInARow}}. Until then, hold steady.",
    steps: [NEXT_CALL],
    articleId: "how-calls-work",
  },
  holdAtLimit: {
    title: "Why the same weight?",
    bodyweightTitle: "Why hold steady?",
    tag: null,
    explanation:
      "You reached the top of your range, but a set was logged at your limit, with nothing left in reserve, so the weight stays for now.",
    bodyweightExplanation:
      "You reached the top of your range, but a set was logged at your limit, with nothing left in reserve, so hold steady for now.",
    steps: [
      "Reps in reserve is optional. Log it when you know it; a set without it never holds the weight.",
      NEXT_CALL,
    ],
    bodyweightSteps: [
      "Reps in reserve is optional. Log it when you know it; a set without it never holds a lift back.",
      NEXT_CALL,
    ],
    articleId: "rir-and-calls",
  },
  // A Hold on the exercise page may be plain or held at the limit (RD-A5-109).
  holdGeneral: {
    title: "Why the same weight?",
    bodyweightTitle: "Why hold steady?",
    tag: null,
    explanation:
      "Overload keeps the weight while this lift's sets don't yet show it's time to add. The line above says why.",
    bodyweightExplanation:
      "Overload holds steady while this lift's sets don't yet show it's time to make it harder. The line above says why.",
    steps: [NEXT_CALL],
    articleId: "how-calls-work",
  },
  holdFlat: {
    title: "Why Hold — trend flat?",
    tag: "holdFlat",
    explanation:
      "You've reached the top of your range, but your estimated one-rep max (e1RM) hasn't gone up, so Overload holds the weight instead of adding more.",
    bodyweightExplanation:
      "You've reached the top of your range, but your estimated one-rep max (e1RM) hasn't gone up, so Overload holds steady instead of calling for more.",
    steps: [
      "Log what you actually do, with your reps in reserve if you know them.",
      NEXT_CALL,
    ],
    articleId: "hold-trend-flat",
  },
  reassess: {
    title: "Why reassess the weight?",
    bodyweightTitle: "Why reassess the difficulty?",
    tag: null,
    explanation:
      "A set landed below the bottom of your planned range, so Overload asks you to look at the weight again rather than stay at it. If it keeps happening, the call becomes Deload.",
    bodyweightExplanation:
      "A set landed below the bottom of your planned range, so Overload asks you to look at how hard the lift is rather than stay as you are. If it keeps happening, the call becomes Deload.",
    steps: [LOG_WHAT_YOU_DO, "The next call updates from your logged sets."],
    articleId: "how-calls-work",
  },
  deload: {
    title: "Why Deload?",
    tag: "deload",
    explanation:
      "A set below the bottom of your planned range in {{deloadSessionsInARow}} is the signal to back off this lift.",
    steps: [
      LOG_WHAT_YOU_DO,
      "A planned deload week is different: it lightens every lift on a schedule.",
    ],
    articleId: "why-deload",
  },
  deloadWeek: {
    title: "Why a deload week?",
    tag: "deloadWeek",
    explanation:
      "Your block lightens every lift on a schedule, whatever each lift has been doing. The per-lift calls pause for the week and pick up again after it.",
    steps: [
      "Log what you actually do. Sets from a deload week never count toward a lift's call.",
      "You choose how often deload weeks come when you build the block.",
    ],
    articleId: "planned-deload-weeks",
  },
};

/** Which CX1 kind a call is. */
export function callHelpKind(input: CallHelpInput): CallHelpKind {
  const { recommendation: r, tag, rirEffect, externalLoad } = input;
  switch (r.kind) {
    case "scheduled_deload":
      return "deloadWeek";
    case "deload":
      return "deload";
    case "reassess":
      return "reassess";
    case "progress":
      if (rirEffect === "released_stall") return "progressReleased";
      if (rirEffect === "unknown") return "progressGeneral";
      return externalLoad ? "progress" : "progressBodyweight";
    case "hold":
      if (tag === "stalled") return "holdFlat";
      if (rirEffect === "held_at_limit") return "holdAtLimit";
      if (rirEffect === "unknown") return "holdGeneral";
      return "hold";
  }
}

function withFullStop(s: string): string {
  const t = s.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/**
 * The call sheet's model (CX1). The action and evidence are the call's own
 * strings; the title, explanation, steps and article come from the kind.
 */
export function callHelp(input: CallHelpInput): CallHelp {
  const words = CALL_HELP[callHelpKind(input)];
  const bodyweight = !input.externalLoad;
  const template =
    bodyweight && words.bodyweightTitle ? words.bodyweightTitle : words.title;
  const when = input.when === "today" ? "today" : "next time";
  return {
    title: plainHelpText(template.replace("{when}", when), HELP_VALUES),
    tag: words.tag,
    action: input.recommendation.action,
    planLine: input.repTarget
      ? `Your plan says ${input.repTarget} reps.`
      : null,
    evidence: withFullStop(input.recommendation.evidence),
    explanation:
      bodyweight && words.bodyweightExplanation
        ? words.bodyweightExplanation
        : words.explanation,
    steps:
      bodyweight && words.bodyweightSteps ? words.bodyweightSteps : words.steps,
    articleId: words.articleId,
  };
}
