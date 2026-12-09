"use client";

import { createContext, useContext } from "react";
import type { TourId } from "@overload/shared/tour/tours";

/**
 * The tour's API as its context (Overload 2.0 A5): kept apart from the
 * provider, so a control that starts a tour (a Help tour card, an article's
 * Take the tour) imports nothing of the provider's server actions.
 */
export type TourApi = {
  /** Start a tour (the first-run tour when none is named). */
  start: (tourId?: TourId, opts?: { from?: string }) => void;
  active: boolean;
  /**
   * True while a finished replay is handing focus back to the control that
   * started it (RD-A5-123): a screen that would move focus on mount (Help's
   * `?section=tours`) leaves it to the tour. Stable across renders.
   */
  returningFocus: () => boolean;
};

export const TourContext = createContext<TourApi | null>(null);

export function useTour(): TourApi {
  const api = useContext(TourContext);
  if (!api) throw new Error("useTour must be used inside TourProvider.");
  return api;
}

/**
 * The tour API, or null outside a TourProvider (the design-system gallery,
 * a component test): a control that starts a tour renders there and does
 * nothing.
 */
export function useOptionalTour(): TourApi | null {
  return useContext(TourContext);
}
