import {
  TOUR_CONTENT,
  TOUR_LOGGING_NO_START_BODY,
  TOUR_NATIVE_BODIES,
  type TourStepId,
} from "@overload/shared/tour/content";
import { tourDefinition, type TourId } from "@overload/shared/tour/tours";
import type { NativeTourStep, TourTab, TourTarget } from "./types";

/**
 * THE NATIVE TOUR'S ANCHOR MAP (Pitch 21k spec §7.3; Overload 2.0 A5 spec
 * §12.1). The words are @overload/shared/tour/content and which steps each
 * tour shows, in what order, is @overload/shared/tour/tours, both shared with
 * the web; this file only says where each step lives on the phone and what it
 * can point at. The type requires a decision for every shared step, so a step
 * added for the web forces one here too (a test pins it).
 *
 * Adding an anchor: add its name to TOUR_ANCHORS and wrap the real control in
 * `<TourAnchor name="…">` (or a `tourAnchor` prop on ScreenHeader, TabScreen,
 * or ListRow). Nothing in the mechanism changes.
 */

export const TOUR_ANCHORS = [
  "today-header",
  "today-block",
  "today-start",
  "today-day",
  "today-call",
  "today-schedule",
  "history-header",
  "history-first-row",
  "plan-header",
  "plan-block",
  "plan-change-week",
  "plan-resources",
  "more-header",
  "more-friends",
  "more-shared",
  "more-settings",
  "more-help",
] as const;

export type TourAnchorName = (typeof TOUR_ANCHORS)[number];

type Target = TourTarget & { readonly anchor: TourAnchorName };

type NativePlacement = {
  readonly tab: TourTab;
  readonly kind: "anchored" | "note";
  readonly targets: readonly Target[];
  readonly where: string;
  readonly fallbackBody?: string;
  /** Skipped, not said in words, when absent (RD-A5-124). */
  readonly optional?: boolean;
};

const TODAY = "the Today tab";
const HISTORY = "the History tab";
const PLAN = "the Plan tab";
const YOU = "You";

/** A step that never highlights: said in words on its tab, by design. */
const note = (tab: TourTab): NativePlacement => ({
  tab,
  kind: "note",
  targets: [],
  where: "",
});

const anchored = (
  tab: TourTab,
  where: string,
  ...targets: Target[]
): NativePlacement => ({ tab, kind: "anchored", targets, where });

const PLACEMENT: Record<TourStepId, NativePlacement | null> = {
  today: anchored("today", TODAY, {
    anchor: "today-header",
    label: "the Today greeting",
  }),
  "today-block": anchored("today", TODAY, {
    anchor: "today-block",
    label: "the block card",
  }),
  logging: {
    tab: "today",
    kind: "anchored",
    targets: [
      { anchor: "today-start", label: "the Start or Resume workout button" },
      {
        anchor: "today-day",
        label: "today's plan",
        body: TOUR_LOGGING_NO_START_BODY,
      },
    ],
    where: TODAY,
    fallbackBody: TOUR_LOGGING_NO_START_BODY,
  },
  // Only a Pro account with a call shows one (design §13); otherwise the
  // step is skipped, as on the web (RD-A5-124).
  "today-call": {
    ...anchored("today", TODAY, {
      anchor: "today-call",
      label: "the first call line",
    }),
    optional: true,
  },
  "today-schedule": anchored("today", TODAY, {
    anchor: "today-schedule",
    label: "the schedule actions",
  }),
  // No tour enters the workout (spec §12.2): the inside of it is a note.
  "in-workout": note("today"),
  // The tab bar is UIKit and can't be measured (21k RD-4): a note by design.
  navigation: note("today"),
  history: anchored("history", HISTORY, {
    anchor: "history-header",
    label: "the History screen title",
  }),
  "history-open": anchored("history", HISTORY, {
    anchor: "history-first-row",
    label: "the first finished workout",
  }),
  "edit-workout": note("history"),
  correct: note("history"),
  plan: anchored("plan", PLAN, {
    anchor: "plan-header",
    label: "the Plan screen title",
  }),
  "plan-block": anchored("plan", PLAN, {
    anchor: "plan-block",
    label: "the block card",
  }),
  "change-week": anchored("plan", PLAN, {
    anchor: "plan-change-week",
    label: "the Change this week row",
  }),
  "plan-resources": anchored("plan", PLAN, {
    anchor: "plan-resources",
    label: "the Training resources list",
  }),
  // Plan import is web-only (CLAUDE.md mobile rules): nothing to point at.
  "plan-import": null,
  "you-profile": anchored("more", YOU, {
    anchor: "more-header",
    label: "the You title",
  }),
  friends: anchored("more", YOU, {
    anchor: "more-friends",
    label: "the Friends and requests row",
  }),
  shared: anchored("more", YOU, {
    anchor: "more-shared",
    label: "the Shared with me row",
  }),
  "share-structure": note("more"),
  // Overload 2.0 A4 (RD-A4-29): Settings is You's gear.
  settings: anchored("more", YOU, {
    anchor: "more-settings",
    label: "the Settings button",
  }),
  privacy: anchored("more", YOU, {
    anchor: "more-settings",
    label: "the Settings button",
  }),
  help: anchored("more", YOU, {
    anchor: "more-help",
    label: "the Help button",
  }),
};

function placed(id: TourStepId): NativeTourStep | null {
  const place = PLACEMENT[id];
  const step = TOUR_CONTENT.find((s) => s.id === id);
  if (!place || !step) return null;
  return {
    id: step.id,
    title: step.title,
    body: TOUR_NATIVE_BODIES[step.id] ?? step.body,
    tab: place.tab,
    kind: place.kind,
    targets: place.targets,
    where: place.where,
    fallbackBody: place.fallbackBody,
    ...(place.optional ? { optional: true } : {}),
  };
}

/** A tour's native steps: the shared order, placed for iOS (A5 §12.1). */
export function nativeTourSteps(tourId: TourId): readonly NativeTourStep[] {
  return tourDefinition(tourId).steps.flatMap((id) => {
    const step = placed(id);
    return step ? [step] : [];
  });
}

/** The steps the web shows that the phone deliberately does not. */
export const WEB_ONLY_TOUR_STEPS: readonly TourStepId[] = (
  Object.keys(PLACEMENT) as TourStepId[]
).filter((id) => PLACEMENT[id] === null);
