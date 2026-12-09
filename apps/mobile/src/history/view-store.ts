import { useSyncExternalStore } from "react";
import type { HistorySegment } from "@overload/shared/progression/logged-exercise-list";

/**
 * History's segment (Pitch 26 design §15; Overload 2.0 A4 RD-A4-1):
 * Workouts · Calendar · Exercises. Kept for as long as the app runs, so
 * returning from a logged workout, switching tabs, or pulling to refresh
 * never flips it. Not stored on the device.
 */
export type HistoryView = HistorySegment;

let current: HistoryView = "workouts";
/** A4 RD-A4-13: the header search capsule asks Exercises to focus its field. */
let searchFocus = 0;
const listeners = new Set<() => void>();
const notify = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function setHistoryView(view: HistoryView): void {
  if (view === current) return;
  current = view;
  notify();
}

export function useHistoryView(): HistoryView {
  return useSyncExternalStore(subscribe, () => current);
}

/** `?view=` as a segment, or null for anything else (old links included). */
export function historyViewParam(value: unknown): HistoryView | null {
  return value === "workouts" || value === "calendar" || value === "exercises"
    ? value
    : null;
}

/** Open Exercises with its search field focused (the header capsule). */
export function requestExerciseSearch(): void {
  current = "exercises";
  searchFocus += 1;
  notify();
}

/** A counter that changes each time a focused search is requested. */
export function useExerciseSearchRequest(): number {
  return useSyncExternalStore(subscribe, () => searchFocus);
}

/** Tests only: start from Workouts. */
export function resetHistoryViewForTests(): void {
  current = "workouts";
  searchFocus = 0;
}
