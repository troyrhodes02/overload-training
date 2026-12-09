import type { IconConcept } from "../design/icons";
import type { TourStepId } from "./content";

/**
 * The guided tours (Overload 2.0 A5, spec §12.1; design §13): the one tour
 * registry both clients walk. Each tour names its steps, in order, from the
 * shared step dictionary (./content.ts); each client joins those ids to its
 * own anchors (apps/web/src/lib/tour/steps.ts, apps/mobile/src/tour/steps.ts).
 * A tour is data only: adding one is a row here (and a step's words and
 * placements when it needs a new step), never a change to a mechanism.
 *
 * The four listed tours appear in Help's Guided tours; "What moved in
 * Overload 2.0" is reached from the Overload 2.0 invitation and its article
 * (RD-A5-15). No tour is ever marked done (RD-A5-32): replay any time.
 */
export const TOUR_IDS = [
  "first-workout",
  "fix-logged-workout",
  "plan-week",
  "share-friend",
  "whats-moved",
] as const;

export type TourId = (typeof TOUR_IDS)[number];

/** True for a known tour id. */
export function isTourId(value: unknown): value is TourId {
  return (TOUR_IDS as readonly unknown[]).includes(value);
}

export type TourDefinition = {
  readonly id: TourId;
  readonly title: string;
  /** The stated length ("60 sec", "the 60-second tour"). */
  readonly seconds: number;
  /** The tour card's disc (the shared icon map). */
  readonly icon: IconConcept;
  /** In order; every id is a shared step. */
  readonly steps: readonly TourStepId[];
  /** Shown in Help's Guided tours. */
  readonly listed: boolean;
  /** The help article that links the tour (its `tour` field names it). */
  readonly articleId: string;
};

/** Design §13's table, in Help's order. */
export const TOURS: readonly TourDefinition[] = [
  {
    id: "first-workout",
    title: "Your first workout",
    seconds: 60,
    icon: "start",
    steps: [
      "today",
      "today-block",
      "logging",
      "today-call",
      "today-schedule",
      "in-workout",
    ],
    listed: true,
    articleId: "log-your-first-workout",
  },
  {
    id: "fix-logged-workout",
    title: "Fix a logged workout",
    seconds: 45,
    icon: "tourFixWorkout",
    steps: ["history", "history-open", "edit-workout", "correct"],
    listed: true,
    articleId: "edit-a-finished-workout",
  },
  {
    id: "plan-week",
    title: "Plan your week",
    seconds: 45,
    icon: "topicPlans",
    steps: [
      "plan",
      "plan-block",
      "change-week",
      "plan-resources",
      "plan-import",
    ],
    listed: true,
    articleId: "change-this-week",
  },
  {
    id: "share-friend",
    title: "Share with a friend",
    seconds: 40,
    icon: "topicSharing",
    steps: ["you-profile", "friends", "shared", "share-structure", "privacy"],
    listed: true,
    articleId: "add-friends",
  },
  {
    id: "whats-moved",
    title: "What moved in Overload 2.0",
    seconds: 60,
    icon: "whatsNew",
    steps: [
      "today",
      "navigation",
      "history",
      "plan-resources",
      "settings",
      "help",
    ],
    listed: false,
    articleId: "whats-new-in-overload-2",
  },
];

/** The automatic first-run tour for a new account (RD-A5-18). */
export const FIRST_RUN_TOUR: TourId = "first-workout";
/** The tour the Overload 2.0 invitation starts (A5 PR 6). */
export const INVITATION_TOUR: TourId = "whats-moved";

/** The tours Help's Guided tours lists, in order. */
export const LISTED_TOURS: readonly TourDefinition[] = TOURS.filter(
  (t) => t.listed,
);

/** A tour's definition (every TourId has one; a test pins it). */
export function tourDefinition(id: TourId): TourDefinition {
  const tour = TOURS.find((t) => t.id === id);
  if (!tour) throw new Error(`Unknown tour ${id}`);
  return tour;
}

/** "60-second": the length as the article's button says it. */
export function tourLengthWords(tour: TourDefinition): string {
  return `${tour.seconds}-second`;
}

/**
 * What VoiceOver and screen readers hear for a tour card (design §21): "Your
 * first workout, 60-second tour, replay any time".
 */
export function tourCardLabel(tour: TourDefinition): string {
  return `${tour.title}, ${tourLengthWords(tour)} tour, replay any time`;
}
