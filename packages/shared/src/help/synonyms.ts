/**
 * Help search's word lists (Overload 2.0 A5, spec §8.4 steps 2 and 3). Fixed
 * data, reviewed like code: a lifter's own words for the same idea sit in one
 * group, so "lighter weight" finds the Deload article and "one rep max" finds
 * the e1RM one. Terms are lower-case; a term may be several words.
 */

/** Words that carry no meaning in a question; dropped before matching. */
export const HELP_STOPWORDS: readonly string[] = [
  "a",
  "an",
  "the",
  "to",
  "of",
  "in",
  "on",
  "for",
  "is",
  "are",
  "was",
  "it",
  "my",
  "i",
  "me",
  "do",
  "does",
  "did",
  "can",
  "how",
  "what",
  "why",
  "when",
  "where",
  "which",
  "this",
  "that",
  "with",
  "after",
  "before",
  "and",
  "or",
  "about",
  "again",
];

export type HelpSynonymGroup = {
  /** A stable name; never shown. */
  readonly id: string;
  readonly terms: readonly string[];
};

export const HELP_SYNONYMS: readonly HelpSynonymGroup[] = [
  {
    id: "deload",
    terms: [
      "deload",
      "lighter",
      "back off",
      "lower the weight",
      "lower weight",
      "reduce the weight",
      "drop the weight",
    ],
  },
  {
    id: "rir",
    terms: ["rir", "reps in reserve", "in reserve", "reps left", "in the tank"],
  },
  { id: "swap", terms: ["swap", "replace", "switch", "substitute"] },
  {
    id: "correct",
    // Not "fix" alone: it also means a typo, a draft's items and what's
    // fixed on an active block, so it tied those with Correct (RD-A5-72).
    terms: ["correct", "wrong exercise", "pencil", "mistake"],
  },
  {
    id: "e1rm",
    terms: ["e1rm", "1rm", "one rep max", "estimated max", "max"],
  },
  {
    id: "block",
    terms: ["block", "mesocycle", "program", "programme", "split", "routine"],
  },
  { id: "pro", terms: ["pro", "premium", "subscription", "paid"] },
  { id: "iphone", terms: ["iphone", "app", "phone", "mobile", "ios"] },
  {
    id: "progress",
    terms: ["add weight", "go up", "heavier", "increase the weight"],
  },
  {
    id: "flat",
    terms: ["plateau", "stalled", "stall", "stuck", "trend flat"],
  },
  {
    id: "record",
    terms: ["record", "pr", "personal best", "personal record", "best set"],
  },
  { id: "goal", terms: ["goal", "target"] },
  { id: "settings", terms: ["settings", "gear", "preferences"] },
  { id: "calendar", terms: ["calendar", "month"] },
  { id: "cardio", terms: ["cardio", "run", "running", "bike", "rowing"] },
  { id: "tour", terms: ["tour", "walkthrough", "tutorial"] },
  { id: "export", terms: ["export", "download", "backup"] },
  { id: "delete", terms: ["delete", "erase", "close my account"] },
  { id: "password", terms: ["password", "forgot", "locked out"] },
  { id: "friend", terms: ["friend", "follow", "buddy", "training partner"] },
  { id: "card", terms: ["progress card", "image", "picture", "post"] },
  { id: "feedback", terms: ["feedback", "contact", "support", "bug"] },
  { id: "gym", terms: ["gym", "location"] },
  { id: "skip", terms: ["skip", "skipped", "miss", "missed"] },
  {
    id: "unplanned",
    terms: ["wing-it", "wing it", "no plan", "without a plan"],
  },
];
