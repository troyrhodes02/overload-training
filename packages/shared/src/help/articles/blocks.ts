/**
 * Small builders for article bodies, so each article reads as its words.
 * Shared by the topic files only.
 */
import type {
  HelpBlock,
  HelpDeepLink,
  HelpPlatform,
  HelpText,
  HelpTone,
} from "../types";

/** The date every article was last checked against the shipped screens. */
export const REVIEWED = "2026-12-09";

export const p = (
  text: HelpText,
  platforms?: readonly HelpPlatform[],
): HelpBlock =>
  platforms ? { type: "p", text, platforms } : { type: "p", text };

export const h = (text: HelpText): HelpBlock => ({ type: "h", text });

export const steps = (
  items: readonly HelpText[],
  platforms?: readonly HelpPlatform[],
): HelpBlock =>
  platforms ? { type: "steps", items, platforms } : { type: "steps", items };

export const callout = (
  text: HelpText,
  opts: { tone?: HelpTone; lead?: HelpText; fact?: "deloadCadence" } = {},
): HelpBlock => ({ type: "callout", text, ...opts });

/**
 * "Open your workout": the workout in progress, else Today (design §15),
 * labelled as what it opens ("Open Today"), never as a workout that isn't
 * there (RD-A5-73).
 */
export const WORKOUT_LINK: HelpDeepLink = {
  destination: "workout",
  fallbackDestination: "today",
};

/** A lift's own history when one is in context, else History → Exercises. */
export const EXERCISE_HISTORY_LINK: HelpDeepLink = {
  destination: "exerciseHistory",
  fallbackDestination: "historyExercises",
};

export const IOS: readonly HelpPlatform[] = ["ios"];
export const WEB: readonly HelpPlatform[] = ["web"];
