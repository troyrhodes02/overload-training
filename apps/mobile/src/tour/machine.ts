import type { Rect, TourTarget } from "./types";

/**
 * The native tour's state machine (Pitch 21k spec §5.1). Pure: no React, no
 * timers, no I/O. The provider feeds it events and runs the effects it
 * returns. Every event that doesn't apply to the current state is a no-op,
 * which is what makes a second tap on Next or Skip harmless, and every
 * measurement carries the token of the locate that asked for it, so a late
 * answer for an earlier step is dropped.
 *
 * Overload 2.0 A5 (RD-A5-124): a step that depends on the account's data
 * (`optional`, the Calls step) is skipped when its control isn't there, as on
 * the web: the provider reports ABSENT instead of MISSING, and the run moves
 * on in the direction of travel. A skipped step leaves the counter and is
 * passed over by Next and Back for the rest of the run.
 */

export type TourMode = "manual" | "auto";
export type TourOutcome = "completed" | "skipped";
export type TourInterruption = "background" | "foreign_navigation" | "unmount";

/** Which way the run is moving: on to the next step, or Back. */
export type TourDirection = 1 | -1;

export type TourState =
  | { readonly phase: "idle"; readonly token: number }
  | { readonly phase: "intro"; readonly mode: TourMode; readonly token: number }
  | {
      readonly phase: "locating";
      readonly mode: TourMode;
      readonly index: number;
      readonly token: number;
      readonly dir: TourDirection;
      /** Step indexes skipped this run (absent optional steps). */
      readonly skipped: readonly number[];
    }
  | {
      readonly phase: "showing";
      readonly mode: TourMode;
      readonly index: number;
      readonly token: number;
      readonly skipped: readonly number[];
      /** The measured target, or null: explain in words (fallback / note). */
      readonly rect: Rect | null;
      readonly target: TourTarget | null;
      /** The pathname when the step appeared; a change is foreign. */
      readonly expectedPath: string;
    };

export type TourEvent =
  | { readonly type: "START"; readonly mode: TourMode }
  | { readonly type: "BEGIN" }
  | { readonly type: "CANCEL" }
  | {
      readonly type: "FOUND";
      readonly token: number;
      readonly rect: Rect;
      readonly target: TourTarget;
      readonly path: string;
    }
  | { readonly type: "MISSING"; readonly token: number; readonly path: string }
  /** An optional step's control isn't there: skip the step (RD-A5-124). */
  | { readonly type: "ABSENT"; readonly token: number }
  /**
   * The shown target moved (a refresh pushed the content, a list loaded) or
   * can no longer be measured (null: explain the step in words instead).
   */
  | {
      readonly type: "MOVED";
      readonly token: number;
      readonly rect: Rect | null;
    }
  | { readonly type: "NEXT" }
  | { readonly type: "BACK" }
  | { readonly type: "SKIP" }
  | { readonly type: "INTERRUPT"; readonly reason: TourInterruption };

export type TourEffect =
  /** Write the run's outcome (PUT /me/tour/outcome). */
  | { readonly kind: "record"; readonly outcome: TourOutcome }
  /** Spend the automatic offer (POST /me/tour/offered). */
  | { readonly kind: "offered" }
  /** Go back to the More tab, where a manual tour starts and ends. */
  | { readonly kind: "return" };

export type Transition = {
  readonly state: TourState;
  readonly effects: readonly TourEffect[];
};

export const INITIAL_TOUR_STATE: TourState = { phase: "idle", token: 0 };

const same = (state: TourState): Transition => ({ state, effects: [] });

/**
 * The next index to try from `index` in direction `dir`, passing over steps
 * already skipped this run: -1 before the start, `stepCount` past the end.
 */
export function nextStepIndex(
  index: number,
  dir: TourDirection,
  skipped: readonly number[],
  stepCount: number,
): number {
  let i = index + dir;
  while (i >= 0 && i < stepCount && skipped.includes(i)) i += dir;
  return i;
}

const complete = (state: TourState): Transition =>
  close(state, [{ kind: "record", outcome: "completed" }, { kind: "return" }]);

function locate(
  state: Extract<TourState, { phase: "locating" | "showing" }>,
  index: number,
  dir: TourDirection,
  skipped: readonly number[],
): Transition {
  return {
    state: {
      phase: "locating",
      mode: state.mode,
      index,
      token: state.token + 1,
      dir,
      skipped,
    },
    effects: [],
  };
}

function close(state: TourState, effects: TourEffect[]): Transition {
  return { state: { phase: "idle", token: state.token + 1 }, effects };
}

/**
 * The next state for `event`, given `stepCount` steps (at least 1), and the
 * effects to run. Never throws.
 */
export function transition(
  state: TourState,
  event: TourEvent,
  stepCount: number,
): Transition {
  switch (event.type) {
    case "START":
      if (state.phase !== "idle" || stepCount < 1) return same(state);
      return {
        state: { phase: "intro", mode: event.mode, token: state.token + 1 },
        // An automatic run spends its one offer the moment it appears, so
        // abandoning it never brings it back (Onboarding Tour R8).
        effects: event.mode === "auto" ? [{ kind: "offered" }] : [],
      };

    case "BEGIN":
      if (state.phase !== "intro") return same(state);
      return {
        state: {
          phase: "locating",
          mode: state.mode,
          index: 0,
          token: state.token + 1,
          dir: 1,
          skipped: [],
        },
        effects: [],
      };

    case "CANCEL":
      if (state.phase !== "intro") return same(state);
      // "Not now": a manual launch backed out of records nothing; an
      // automatic one was declined (RD-9).
      return close(
        state,
        state.mode === "auto" ? [{ kind: "record", outcome: "skipped" }] : [],
      );

    case "FOUND":
    case "MISSING":
      if (state.phase !== "locating" || event.token !== state.token) {
        return same(state);
      }
      return {
        state: {
          phase: "showing",
          mode: state.mode,
          index: state.index,
          token: state.token,
          skipped: state.skipped,
          rect: event.type === "FOUND" ? event.rect : null,
          target: event.type === "FOUND" ? event.target : null,
          expectedPath: event.path,
        },
        effects: [],
      };

    case "ABSENT": {
      if (state.phase !== "locating" || event.token !== state.token) {
        return same(state);
      }
      const skipped = [...state.skipped, state.index];
      let dir = state.dir;
      let index = nextStepIndex(state.index, dir, skipped, stepCount);
      if (index < 0) {
        // Backing past the start: show the first step still there.
        dir = 1;
        index = nextStepIndex(-1, dir, skipped, stepCount);
      }
      if (index >= stepCount) return complete(state);
      return locate(state, index, dir, skipped);
    }

    case "MOVED":
      if (
        state.phase !== "showing" ||
        event.token !== state.token ||
        state.rect === null
      ) {
        return same(state);
      }
      return {
        state: event.rect
          ? { ...state, rect: event.rect }
          : { ...state, rect: null, target: null },
        effects: [],
      };

    case "NEXT": {
      if (state.phase !== "showing") return same(state);
      const index = nextStepIndex(state.index, 1, state.skipped, stepCount);
      if (index >= stepCount) return complete(state);
      return locate(state, index, 1, state.skipped);
    }

    case "BACK": {
      if (state.phase !== "showing") return same(state);
      const index = nextStepIndex(state.index, -1, state.skipped, stepCount);
      if (index < 0) return same(state);
      return locate(state, index, -1, state.skipped);
    }

    case "SKIP":
      if (state.phase !== "showing" && state.phase !== "locating") {
        return same(state);
      }
      return close(state, [
        { kind: "record", outcome: "skipped" },
        { kind: "return" },
      ]);

    case "INTERRUPT":
      if (state.phase === "idle") return same(state);
      // A navigation the tour didn't make reads as a skip, as on the web
      // (Onboarding Tour R7). Backgrounding and unmounting record nothing
      // (the web's reload or closed tab), RD-10.
      return close(
        state,
        event.reason === "foreign_navigation"
          ? [{ kind: "record", outcome: "skipped" }]
          : [],
      );
  }
}

/**
 * "Step n of N": every native step counts, shown in words or highlighted,
 * except a step skipped this run (an absent optional step), which drops out
 * of both numbers, as on the web.
 */
export function stepCounter(
  index: number,
  stepCount: number,
  skipped: readonly number[] = [],
): { position: number; total: number } {
  const before = skipped.filter((i) => i < index).length;
  return {
    position: index + 1 - before,
    total: stepCount - skipped.length,
  };
}
