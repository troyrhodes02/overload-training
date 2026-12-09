import {
  FEEDBACK_MESSAGE_MAX,
  isFeedbackCategory,
  type FeedbackCategoryValue,
} from "@overload/shared/feedback/validation";

/** What a link may pre-fill on Send feedback (the lifter still sends it). */
export type FeedbackPrefill = {
  category: FeedbackCategoryValue | "";
};

/**
 * `/feedback?category=` (Overload 2.0 A5, spec §10.1; RD-A5-7, RD-A5-85):
 * Help's "Not what you need?" and Still stuck? open the form with Question
 * chosen. Pure: a category must be one of the shared categories, else none
 * is chosen. The category is a fixed word, never the lifter's text, so it may
 * ride in the query; the search words never do (see `feedbackHashMessage`).
 */
export function feedbackPrefill(sp: {
  category?: string | string[];
}): FeedbackPrefill {
  const category = typeof sp.category === "string" ? sp.category : "";
  return { category: isFeedbackCategory(category) ? category : "" };
}

/** The message a link carries, trimmed to the shipped maximum. */
function trimmedMessage(words: string): string {
  return words.trim().slice(0, FEEDBACK_MESSAGE_MAX);
}

/**
 * Help's link into Send feedback with Question chosen and the search words
 * (RD-A5-85). The words ride in the URL hash, which a browser never sends:
 * not on a prefetch, not on the click, not to the server render. Only the
 * fixed category is in the query.
 */
export function feedbackQuestionHref(words: string): string {
  const message = trimmedMessage(words);
  return message
    ? `/feedback?category=question#message=${encodeURIComponent(message)}`
    : "/feedback?category=question";
}

/**
 * The message from `#message=` (read by the form in the browser after it
 * mounts; RD-A5-85): trimmed to the shipped maximum, and nothing when it is
 * missing or repeated. Nothing here is stored or logged.
 */
export function feedbackHashMessage(hash: string): string {
  const values = new URLSearchParams(hash.replace(/^#/, "")).getAll("message");
  return values.length === 1 ? trimmedMessage(values[0]) : "";
}
