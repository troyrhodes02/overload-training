/**
 * The onboarding tour's words, in the lifter's journey order (Onboarding Tour
 * spec §13; moved out of apps/web/src/lib/tour/steps.ts in Pitch 21b). Each
 * step has a stable id, a title, and a body; nothing here knows about a page,
 * an anchor, a screen width, or a pixel.
 *
 * The web tour joins each id to its route and on-page targets
 * (apps/web/src/lib/tour/steps.ts); the native tour (21k) will join the same
 * ids to its own anchors. Copy is design doc Screen 2, verbatim, plus each
 * later pitch's "Tour steps added" table (pinned by
 * apps/web/tests/unit/tour-registry.test.ts).
 */

export type TourStepContent = {
  /** Stable; never changes when the copy does. */
  readonly id: string;
  readonly title: string;
  readonly body: string;
};

export const TOUR_CONTENT = [
  {
    id: "today",
    title: "Today",
    body: "Each day starts here. When your plan has a workout today, it shows up below; rest days and finished days say so too.",
  },
  {
    id: "logging",
    title: "Logging a workout",
    body: "Start opens the workout one exercise at a time. On each card you enter the weight and reps you lifted, and Overload uses them to tell you when to progress, hold, or deload.",
  },
  {
    id: "navigation",
    title: "Getting around",
    body: "Use the tabs to get around: Today, History, Plan, Goals, and You. Exercises and Gyms are in Plan, and Settings is behind the gear on You.",
  },
  {
    id: "plan",
    title: "Plan",
    body: "Build your training here: a mesocycle of weeks, sessions on the days you train, and the sets and rep ranges for each exercise. Overload follows the plan you write.",
  },
  // Workout Plan Import & Review (overload-onboarding, OVE-110). Copy is that
  // design doc's "Tour steps added" table, verbatim.
  {
    id: "plan-import",
    title: "Import an existing plan",
    body: "Already have a plan written down? Import it — paste it or upload a photo, review what we read, and nothing saves until you confirm.",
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
    id: "goals",
    title: "Goals",
    body: "Set a weight-and-reps target for a lift and follow how close your best sets are getting.",
  },
  // Exercise History & PR Intelligence (overload-onboarding, OVE-72). Copy is
  // that design doc's "Tour steps added" table, verbatim.
  {
    id: "exercises",
    title: "Exercises",
    body: "Every exercise in the library, plus any you add. Open one to see its history: your sessions, best sets, the trend, and what to do next time.",
  },
  {
    id: "gyms",
    title: "Gyms",
    body: "Machines and cables vary from gym to gym, so Overload keeps their working weights per gym. Free weights count the same everywhere.",
  },
  {
    id: "plan-billing",
    title: "Plan & Billing",
    body: "Your plan lives here. New accounts get 14 days of Pro — after that you stay on Free with everything you've logged.",
  },
  {
    id: "settings",
    title: "Settings",
    body: "Your name, timezone, and appearance live here, behind the gear on You. Come back to replay this tour any time.",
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
  // On the phone the tour stops on You, pointing at its Settings gear
  // (Overload 2.0 A4, RD-A4-39); Take a tour now lives in Settings, so the
  // words say where to find it (OVE-359, RD-A4-50).
  settings:
    "Your profile and friends live here in You, and Settings is behind this gear. Open Take a tour in Settings to see this again any time.",
};

/** The native tour's introduction card (Pitch 21k design K1). */
export const TOUR_NATIVE_INTRO = {
  title: "Take a quick tour",
  body: "A one-minute walk through the app. It only shows you around: nothing in your training changes, and you can skip at any time.",
  start: "Start tour",
  dismiss: "Not now",
} as const;
