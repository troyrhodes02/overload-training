import {
  FEEDBACK_MESSAGE_MAX,
  isFeedbackCategory,
  type FeedbackCategoryValue,
} from "@overload/shared/feedback/validation";

/** What a link may pre-fill on Send feedback (the lifter still sends it). */
export type FeedbackPrefill = {
  category: FeedbackCategoryValue | "";
  message: string;
};

/**
 * `/feedback?category=&message=` (Overload 2.0 A5, spec §10.1; RD-A5-7):
 * Help's "Not what you need?" and Still stuck? open the form with Question
 * chosen and the search words in the message, editable and never sent by
 * themselves. Pure: a category must be one of the shared categories (else
 * none is chosen), and the message is trimmed to the shipped maximum. Nothing
 * here is stored or logged.
 */
export function feedbackPrefill(sp: {
  category?: string | string[];
  message?: string | string[];
}): FeedbackPrefill {
  const category = typeof sp.category === "string" ? sp.category : "";
  const message = typeof sp.message === "string" ? sp.message : "";
  return {
    category: isFeedbackCategory(category) ? category : "",
    message: message.trim().slice(0, FEEDBACK_MESSAGE_MAX),
  };
}
