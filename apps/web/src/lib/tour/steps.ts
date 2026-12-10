/**
 * THE TOUR REGISTRY, WEB HALF (Onboarding Tour spec §13; Overload 2.0 A5
 * spec §12). The tours are defined in three parts and nowhere else: the
 * steps' words in the shared package (@overload/shared/tour/content), which
 * steps each tour shows and in what order (@overload/shared/tour/tours), and
 * each step's web placement here. The mechanism (engine.ts, dom.ts,
 * src/components/tour/*) only walks the steps it is given.
 *
 * Adding a step is a data change (the `overload-onboarding` skill describes
 * it): add its id, title, and body to TOUR_CONTENT, its route and targets to
 * PLACEMENT below (the type requires both), and its id to a tour; if it
 * points at a control that has no anchor yet, add the name to TOUR_ANCHORS
 * and put `{...tourAnchor("name")}` on that element. Nothing in the
 * mechanism changes.
 *
 * Each step names the route it lives on and the controls it can point at, in
 * priority order. The first one that is actually visible at the current width
 * wins (sidebar item on desktop, the page heading or the tab bar on a phone);
 * a target can carry its own body when the step should say something
 * different there. A step with no visible target is skipped. A note step
 * (A5, RD-A5-17) points at nothing and is shown as a centred card. Copy is
 * pinned by tests/unit/tour-registry.test.ts against the design docs.
 */

import {
  TOUR_CONTENT,
  TOUR_LOGGING_NO_START_BODY,
  type TourStepId,
} from "@overload/shared/tour/content";
import { tourDefinition, type TourId } from "@overload/shared/tour/tours";

export const TOUR_ANCHORS = [
  "today-heading",
  "today-block",
  "today-start",
  "today-day",
  "today-call",
  "today-schedule",
  "nav-tabs",
  "nav-plan",
  "nav-history",
  "nav-help",
  "nav-settings",
  "page-plan",
  "plan-block",
  "plan-change-week",
  "plan-resources",
  "plan-import",
  "page-history",
  "history-first-row",
  "you-title",
  "you-friends",
  "you-shared",
  "you-settings",
  "you-help",
] as const;

export type TourAnchor = (typeof TOUR_ANCHORS)[number];

export type TourTarget = {
  anchor: TourAnchor;
  /** Replaces the step's body when this target is the one shown. */
  body?: string;
  /** Desktop card placement: beside a rail item, otherwise below/above. */
  side?: "right" | "below";
};

export type TourStep = {
  /** Stable; never changes when the copy does. */
  id: string;
  /** The pathname the step lives on. */
  route: string;
  /** Offered only at this layout (phone: below md). */
  layout?: "phone" | "desktop";
  /**
   * "note" (Overload 2.0 A5, RD-A5-17): a centred card with no spotlight,
   * for something a tour cannot point at (the inside of a workout). A note
   * has no targets and is shown once the browser is on its route.
   */
  kind?: "note";
  /** Priority order; the first available target wins. Empty for a note. */
  targets: readonly TourTarget[];
  title: string;
  body: string;
};

/** The attribute a target element carries: `<h1 {...tourAnchor("page-plan")}>`. */
export function tourAnchor(name: TourAnchor): { "data-tour": TourAnchor } {
  return { "data-tour": name };
}

/**
 * The attribute a control that starts a tour carries (a Help tour card, an
 * article's Take the tour), so focus can find it again when a finished tour
 * brings the lifter back to a page that was rendered anew.
 */
export function tourStarter(id: TourId): { "data-tour-start": TourId } {
  return { "data-tour-start": id };
}

const RAIL = "right" as const;

/** Where each step lives on the web and what it can point at. */
type TourPlacement = Pick<TourStep, "route" | "layout" | "targets" | "kind">;

const note = (route: string): TourPlacement => ({
  route,
  kind: "note",
  targets: [],
});

const PLACEMENT: Record<TourStepId, TourPlacement> = {
  today: {
    route: "/",
    targets: [{ anchor: "today-heading" }],
  },
  // The block card (the week strip): its week, days and deload week.
  "today-block": {
    route: "/",
    targets: [{ anchor: "today-block" }],
  },
  logging: {
    route: "/",
    targets: [
      { anchor: "today-start" },
      {
        anchor: "today-day",
        body: TOUR_LOGGING_NO_START_BODY,
      },
    ],
  },
  // The first exercise's call: rendered only for an account that has one
  // (Pro, with a call), otherwise skipped.
  "today-call": {
    route: "/",
    targets: [{ anchor: "today-call" }],
  },
  // Swap day · Skip workout · Wing-It under Start; skipped with none.
  "today-schedule": {
    route: "/",
    targets: [{ anchor: "today-schedule" }],
  },
  // No tour enters a workout (spec §12.2): the workout is described here.
  "in-workout": note("/"),
  navigation: {
    route: "/",
    layout: "phone",
    // Overload 2.0 A2: the phone tab bar (there is no menu any more).
    targets: [{ anchor: "nav-tabs" }],
  },
  history: {
    route: "/history",
    targets: [
      { anchor: "nav-history", side: RAIL },
      { anchor: "page-history" },
    ],
  },
  // The newest finished workout in the list; skipped with none.
  "history-open": {
    route: "/history",
    targets: [{ anchor: "history-first-row" }],
  },
  "edit-workout": note("/history"),
  correct: note("/history"),
  plan: {
    route: "/plan",
    targets: [{ anchor: "nav-plan", side: RAIL }, { anchor: "page-plan" }],
  },
  "plan-block": {
    route: "/plan",
    targets: [{ anchor: "plan-block" }],
  },
  "change-week": {
    route: "/plan",
    targets: [{ anchor: "plan-change-week" }],
  },
  "plan-resources": {
    route: "/plan",
    targets: [{ anchor: "plan-resources" }],
  },
  // The Import existing plan action is easy to miss and is a Pro
  // capability, so the tour points it out. The target renders only for a Pro
  // account with import enabled; otherwise it is absent and the step is
  // skipped.
  "plan-import": {
    route: "/plan",
    targets: [{ anchor: "plan-import" }],
  },
  "you-profile": {
    route: "/you",
    targets: [{ anchor: "you-title" }],
  },
  friends: {
    route: "/you",
    targets: [{ anchor: "you-friends" }],
  },
  shared: {
    route: "/you",
    targets: [{ anchor: "you-shared" }],
  },
  "share-structure": note("/you"),
  // The gear on You (design §23): Settings and Profile & privacy live there.
  // From 1024 px You draws no gear (Overload 2.0 B, `p3w-dProfile-*`,
  // RD-B-78): the sidebar's gear, on your account row, is the target.
  settings: {
    route: "/you",
    targets: [
      { anchor: "nav-settings", side: RAIL },
      { anchor: "you-settings" },
    ],
  },
  privacy: {
    route: "/you",
    targets: [
      { anchor: "nav-settings", side: RAIL },
      { anchor: "you-settings" },
    ],
  },
  // Help & guides in the rail and sidebar, or You's "?" on a phone.
  help: {
    route: "/you",
    targets: [{ anchor: "nav-help", side: RAIL }, { anchor: "you-help" }],
  },
};

/**
 * Every step: the shared words (@overload/shared/tour/content) joined to
 * their web placement, in the shared journey order.
 */
export const TOUR_STEPS: readonly TourStep[] = TOUR_CONTENT.map((step) => ({
  id: step.id,
  ...PLACEMENT[step.id],
  title: step.title,
  body: step.body,
}));

/** One tour's steps, in the tour's order (@overload/shared/tour/tours). */
export function tourSteps(id: TourId): readonly TourStep[] {
  return tourDefinition(id).steps.map((stepId) =>
    TOUR_STEPS.find((s) => s.id === stepId)!,
  );
}
