/**
 * The guided tours' ids (Overload 2.0 A5, spec §12.1). The one place a tour is
 * named, so a help article can point at its tour and a test can check the
 * tour exists. A5 PR 1 adds only the ids, which the help catalogue needs;
 * the tour definitions (title, length, icon, steps, listing) join them in
 * A5 PR 5 (spec §16, RD-A5-53).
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
