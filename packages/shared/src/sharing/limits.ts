/**
 * Friends & Workout Sharing limits (Pitch 27 spec RD-19, Bucket C: defaults
 * flagged for the owner's review). Pure constants both clients and the
 * server read, so the words and the checks agree.
 */

/** A share link works for this many days after it was last shared. */
export const SHARE_LIFETIME_DAYS = 30;

/** Most live (unrevoked, unexpired) share links one account may hold. */
export const SHARE_MAX_LIVE_PER_ACCOUNT = 50;

/** Most exercises one shared workout may carry (the Wing-It limit). */
export const SHARE_MAX_EXERCISES = 30;

/** Most sets one shared exercise may carry (the plan's planned-sets limit). */
export const SHARE_MAX_SETS = 20;

/** How far back a recipient may date a recorded shared workout. */
export const SHARED_WORKOUT_DAYS_BACK = 14;

/** Pitch 27B (RD-28): a shared block's bounds. */
export const SHARE_BLOCK_MAX_SESSIONS = 14;
export const SHARE_BLOCK_MAX_ENTRIES = 200;
export const SHARE_BLOCK_MAX_CARDIO = 21;
