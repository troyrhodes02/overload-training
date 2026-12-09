/**
 * The tours' words, in the lifter's journey order (Onboarding Tour spec §13;
 * moved out of apps/web/src/lib/tour/steps.ts in Pitch 21b). Each step has a
 * stable id, a title, and a body; nothing here knows about a page, an
 * anchor, a screen width, or a pixel. Which steps a tour shows, and in what
 * order, is ./tours.ts (Overload 2.0 A5).
 *
 * The web tour joins each id to its route and on-page targets
 * (apps/web/src/lib/tour/steps.ts); the native tour (21k) joins the same ids
 * to its own anchors (apps/mobile/src/tour/steps.ts). Copy is pinned by
 * apps/web/tests/unit/tour-registry.test.ts against the design docs.
 */

export type TourStepContent = {
  /** Stable; never changes when the copy does. */
  readonly id: string;
  readonly title: string;
  readonly body: string;
};

export const TOUR_CONTENT = [
  // Overload 2.0 A5 (OVE-365): the single eleven-step tour became five short
  // tours (spec §12, design §13). This is the step dictionary they share, in
  // the lifter's journey order; each tour lists its own steps in
  // ./tours.ts. Copy is A5 design §23, verbatim, where a row gives words; a
  // row marked "(shipped words)" keeps the earlier pitch's step unchanged.
  // goals, exercises, gyms and plan-billing left with A5 (no tour uses them).
  {
    id: "today",
    title: "Today",
    body: "Each day starts here. When your plan has a workout today, it shows up below; rest days and finished days say so too.",
  },
  {
    id: "today-block",
    title: "Your block",
    body: "Your block, its week and your training days sit in one card, with the planned deload week marked.",
  },
  {
    id: "logging",
    title: "Logging a workout",
    body: "Start opens the workout one exercise at a time. On each card you enter the weight and reps you lifted, and Overload uses them to tell you when to progress, hold, or deload.",
  },
  {
    id: "today-call",
    title: "Calls",
    body: "Each lift shows a call: add weight, stay, or back off, with the reason. In the workout, ? explains how it was decided.",
  },
  {
    id: "today-schedule",
    title: "Change today",
    body: "Change what you train today, for this week only. Your plan and next week stay as they are.",
  },
  {
    id: "in-workout",
    title: "In the workout",
    body: "Each exercise opens with its sets. Type or step the weight and reps, then Log set. Swap, Correct, Didn't do and Add exercise sit under the card, and Finish is at the top.",
  },
  {
    id: "navigation",
    title: "Getting around",
    body: "Use the tabs to get around: Today, History, Plan, Goals, and You. Exercises and Gyms are in Plan, and Settings is behind the gear on You.",
  },
  // Overload 2.0 A4 (OVE-359): History gained Calendar and Exercises
  // segments. Copy is that spec's §12 and design doc §19 "Tour steps
  // changed", verbatim.
  {
    id: "history",
    title: "History",
    body: "Every workout you log is kept here, week by week, with a calendar and every lift's records under Exercises. Open a day to see what you lifted or correct a set.",
  },
  {
    id: "history-open",
    title: "Open a workout",
    body: "Open any finished workout to see every set you logged and to edit it.",
  },
  {
    id: "edit-workout",
    title: "Edit workout",
    body: "Edit workout fixes weights and reps, adds a set you missed or corrects an exercise. It changes the record only, never your plan, and calls update straight away.",
  },
  {
    id: "correct",
    title: "Correct",
    body: "During a workout, the pencil corrects an exercise you logged under the wrong name. Your sets move across exactly as logged.",
  },
  {
    id: "plan",
    title: "Plan",
    body: "Build your training here: a mesocycle of weeks, sessions on the days you train, and the sets and rep ranges for each exercise. Overload follows the plan you write.",
  },
  {
    id: "plan-block",
    title: "Your block",
    body: "The same block card as Today: the week you're in, your training days and the deload week.",
  },
  {
    id: "change-week",
    title: "Change this week",
    body: "Swap a day or skip a workout for this week only. Next week goes back to your plan.",
  },
  {
    id: "plan-resources",
    title: "Training resources",
    body: "Exercises and Gyms live here, with your Plan Library of drafts and earlier blocks.",
  },
  // Workout Plan Import & Review (overload-onboarding, OVE-110). Copy is that
  // design doc's "Tour steps added" table, verbatim.
  {
    id: "plan-import",
    title: "Import an existing plan",
    body: "Already have a plan written down? Import it — paste it or upload a photo, review what we read, and nothing saves until you confirm.",
  },
  {
    id: "you-profile",
    title: "You",
    body: "Your profile, your friends and everything shared with you live here.",
  },
  {
    id: "friends",
    title: "Friends",
    body: "Find people by username and accept requests. Being friends shares nothing about your training.",
  },
  {
    id: "shared",
    title: "Shared with you",
    body: "Workouts and blocks friends send arrive here. Nothing joins your plan until you confirm.",
  },
  // RD-A5-48: exactly what a share carries, never what was lifted.
  {
    id: "share-structure",
    title: "Sharing a workout",
    body: "A finished workout shares its exercises, their order and set counts. A planned workout or block shares its exercises with planned sets and reps. Never what you lifted, your dates or your gyms.",
  },
  {
    id: "settings",
    title: "Settings",
    body: "Your account, appearance and data live behind the gear on You. Take a tour in Settings opens Guided tours, where any tour replays.",
  },
  {
    id: "privacy",
    title: "Profile & privacy",
    body: "In Settings, Profile & privacy decides who can find you and who can send you workouts.",
  },
  {
    id: "help",
    title: "Help & guides",
    body: "The ? opens Help & guides: search in your own words, short guides, and these tours any time.",
  },
] as const satisfies readonly TourStepContent[];

export type TourStepId = (typeof TOUR_CONTENT)[number]["id"];

/**
 * The logging step's body where there is no Start button to point at (no
 * plan, a rest day, a finished day): the web's `today-day` target body, moved
 * here verbatim in Pitch 21k so both clients say the same thing.
 */
export const TOUR_LOGGING_NO_START_BODY =
  "When a workout is planned, it appears here with a Start button. Each exercise gets its own card where you enter the weight and reps you lifted, and Overload uses them to tell you when to progress, hold, or deload.";

/**
 * The native tour's wording adaptations (Pitch 21k design §6, spec RD-3): only
 * where the web sentence would be wrong on the phone. Every other native step
 * uses its TOUR_CONTENT body verbatim. Kept here, beside the canonical words,
 * so the tour has one source of copy.
 */
export const TOUR_NATIVE_BODIES: Partial<Record<TourStepId, string>> = {
  // Overload 2.0 A2: the phone's tabs sit along the bottom.
  navigation:
    "Use the tabs along the bottom to get around: Today, History, Plan, Goals, and You. Exercises and Gyms are in Plan; your profile, friends, and settings are under You.",
  // Overload 2.0 A4b: the phone builds and edits plans too (OVE-353). It
  // says "block" where the web says "mesocycle" (A4b spec RD-13), and names
  // the Plan Library row on this screen.
  plan: "Build and edit your training here: a block of weeks, sessions on the days you train, and the sets and rep ranges for each exercise. Overload follows the plan you write. Plan Library keeps your drafts and earlier blocks, and activating one always asks first.",
  // On the phone the Settings step points at You's gear (Overload 2.0 A4,
  // RD-A4-39); from A5, Take a tour in Settings opens Help at Guided tours
  // (spec §12.1, RD-A5-19).
  settings:
    "Your account, appearance and data live behind this gear. Take a tour in Settings opens Guided tours, where any tour replays.",
};

/** The native tour's introduction card (Pitch 21k design K1). */
export const TOUR_NATIVE_INTRO = {
  title: "Take a quick tour",
  body: "A one-minute walk through the app. It only shows you around: nothing in your training changes, and you can skip at any time.",
  start: "Start tour",
  dismiss: "Not now",
} as const;
