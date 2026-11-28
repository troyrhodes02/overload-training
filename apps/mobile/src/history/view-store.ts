import { useSyncExternalStore } from "react";

/**
 * History's List / Calendar choice (Pitch 26 design §15). Kept for as long
 * as the app runs, so returning from a logged workout, switching tabs, or
 * pulling to refresh never flips it. Not stored on the device.
 */
export type HistoryView = "list" | "calendar";

let current: HistoryView = "list";
const listeners = new Set<() => void>();

export function setHistoryView(view: HistoryView): void {
  if (view === current) return;
  current = view;
  for (const l of listeners) l();
}

export function useHistoryView(): HistoryView {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

/** Tests only: start from the list. */
export function resetHistoryViewForTests(): void {
  current = "list";
}
