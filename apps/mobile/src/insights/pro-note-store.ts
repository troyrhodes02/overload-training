import { useSyncExternalStore } from "react";
import {
  PRO_NOTE_DISMISS_KEY,
  type ProNoteSurface,
} from "@overload/shared/entitlements/copy";

export type { ProNoteSurface };

/**
 * Which Pro notes the lifter dismissed in THIS run of the app (Pitch 21g
 * RD-12). Kept in memory only: the phone has no preference store, and the
 * note is presentation, never the enforcement (the server already withheld
 * the call). It returns on the next launch, which keeps it rare and quiet.
 *
 * Overload 2.0 A6 (spec §7.1; RD-A6-18): the surfaces are the shared ones,
 * keyed by the same `PRO_NOTE_DISMISS_KEY` map as the web. The summary and
 * Today's finished state share `day-complete`, as on the web. The shipped
 * keys (`summary`, `exercise-history`) lived only until the app restarted,
 * and an update restarts it, so nothing a lifter chose is lost.
 */
let dismissed = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function dismissProNote(surface: ProNoteSurface): void {
  const key = PRO_NOTE_DISMISS_KEY[surface];
  if (dismissed.has(key)) return;
  dismissed = new Set(dismissed).add(key);
  listeners.forEach((l) => l());
}

export function useProNoteDismissed(surface: ProNoteSurface): boolean {
  const key = PRO_NOTE_DISMISS_KEY[surface];
  return useSyncExternalStore(subscribe, () => dismissed.has(key));
}

/** Forget every dismissal: on sign-out (clearAccountQueries) and in tests. */
export function resetProNotes(): void {
  dismissed = new Set();
  listeners.forEach((l) => l());
}
