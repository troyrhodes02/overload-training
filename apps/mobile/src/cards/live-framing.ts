import { useSyncExternalStore } from "react";
import type { CardFraming } from "@overload/shared/cards/content";

/**
 * The framing while a finger is down (Pitch 28 R4, spec §21.8, RD-66). A
 * gesture writes every move here; only the media layers read it (the photo
 * in the web view, the video views). The composer's state, which the state
 * line, the toolbar, and the exports read, takes the framing when the
 * fingers lift. So a move never redraws the card's graphics or re-renders
 * the composer.
 */
export type LiveFraming = {
  get(): CardFraming;
  set(framing: CardFraming): void;
  subscribe(listener: () => void): () => void;
};

export function createLiveFraming(initial: CardFraming): LiveFraming {
  let value = initial;
  // An array, not a Set: card code never calls anything named like a write
  // that could be mistaken for a data delete (cards-guards).
  let listeners: (() => void)[] = [];
  return {
    get: () => value,
    set(framing) {
      if (framing === value) return;
      value = framing;
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners = [...listeners, listener];
      return () => {
        listeners = listeners.filter((l) => l !== listener);
      };
    },
  };
}

/** The live framing, re-rendering only the component that reads it. */
export function useLiveFraming(live: LiveFraming): CardFraming {
  return useSyncExternalStore(live.subscribe, live.get, live.get);
}
