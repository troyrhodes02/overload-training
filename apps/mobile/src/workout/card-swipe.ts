import { useLayoutEffect, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  PanResponder,
  type GestureResponderHandlers,
} from "react-native";
import { motion, reducedMotion, swipe } from "@overload/shared/design/motion";

/**
 * Exercise swipe (Overload 2.0 design-system §8.3, A3 workout design §9.2):
 * a horizontal pan on the card body only. It engages after more than 24 pt of
 * horizontal travel at more than 20° off vertical, so vertical scrolling
 * wins; release past 35% of the width, or with velocity, pages. Touches that
 * start in the set editor never swipe (the steppers, the step chip and the
 * fields live there), and the actions row is outside the card body.
 * React Native's own PanResponder (RD-A3-18): no new dependency, OTA-safe.
 */

/** Travel before a swipe can engage (pt). */
export const SWIPE_SLOP = swipe.engageAfterPx;
/** The least angle off vertical that counts as horizontal. */
const MIN_ANGLE_OFF_VERTICAL = (swipe.minAngleOffVerticalDeg * Math.PI) / 180;
/** The share of the width that pages on release. */
export const SWIPE_PAGE_SHARE = swipe.pageAtWidthShare;
/** A flick pages too (pt per ms, React Native's gesture units). */
export const SWIPE_VELOCITY = 0.5;

/** True once a move is a horizontal swipe, not a scroll or a tap. */
export function claimsSwipe(dx: number, dy: number): boolean {
  if (Math.abs(dx) <= SWIPE_SLOP) return false;
  // atan(|dx| / |dy|) is the angle off vertical.
  return Math.atan2(Math.abs(dx), Math.abs(dy)) > MIN_ANGLE_OFF_VERTICAL;
}

/** Where a released swipe goes: the next card (1), the previous (-1), or back (0). */
export function swipeOutcome(
  g: { dx: number; vx: number },
  width: number,
  can: { previous: boolean; next: boolean },
): 1 | -1 | 0 {
  const far = Math.abs(g.dx) > width * SWIPE_PAGE_SHARE;
  const fast = Math.abs(g.vx) > SWIPE_VELOCITY;
  if (!far && !fast) return 0;
  if (g.dx < 0 && can.next) return 1;
  if (g.dx > 0 && can.previous) return -1;
  return 0;
}

const EMPHASIS = Easing.bezier(...motion.emphasis.easing);

export type CardSwipe = {
  panHandlers: GestureResponderHandlers;
  /** The card body's transform and opacity. */
  style: {
    transform: { translateX: Animated.Value }[];
    opacity: Animated.Value;
  };
  /** Called from a zone where a touch must never swipe (the set editor). */
  markNoSwipe: () => void;
  /** The end of a touch anywhere on the card body. */
  onTouchEnd: () => void;
};

type SwipeOptions = {
  canPrevious: boolean;
  canNext: boolean;
  go: (direction: 1 | -1) => void;
  reduceMotion: boolean;
};

/**
 * The swipe's responder and animated values, made once per screen. It keeps
 * its own mutable state (the latest options, and whether this touch began
 * where swiping is off), outside React's render.
 */
function createCardSwipe(initial: SwipeOptions): CardSwipe & {
  update: (o: SwipeOptions) => void;
} {
  const translateX = new Animated.Value(0);
  const opacity = new Animated.Value(1);
  const state = { options: initial, noSwipe: false, entering: false };
  const width = () => Dimensions.get("window").width;
  const back = () => {
    // Reduce Motion (Overload 2.0 A6 §10.2 item 1, RD-A6-28): a card that
    // didn't page fades out where the finger left it and fades back in at
    // rest, instead of sliding back. An interrupted fade (a new swipe took
    // over) leaves the card to that swipe (A6 RD-A6-122).
    if (state.options.reduceMotion) {
      Animated.timing(opacity, {
        toValue: 0,
        duration: reducedMotion.crossfadeMs,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        translateX.setValue(0);
        Animated.timing(opacity, {
          toValue: 1,
          duration: reducedMotion.crossfadeMs,
          useNativeDriver: true,
        }).start();
      });
      return;
    }
    Animated.timing(translateX, {
      toValue: 0,
      duration: motion.standard.durationMs,
      easing: EMPHASIS,
      useNativeDriver: true,
    }).start();
  };

  // Either way, the card changes only when its animation ran to the end: an
  // interrupted one (the finger took the card again) changes nothing, and
  // the new gesture's release decides.
  const settle = (direction: 1 | -1) => {
    const { go: change, reduceMotion: reduce } = state.options;
    if (reduce) {
      Animated.timing(opacity, {
        toValue: 0,
        duration: reducedMotion.crossfadeMs,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        change(direction);
        translateX.setValue(0);
        Animated.timing(opacity, {
          toValue: 1,
          duration: reducedMotion.crossfadeMs,
          useNativeDriver: true,
        }).start();
      });
      return;
    }
    Animated.timing(translateX, {
      toValue: -direction * width(),
      duration: motion.emphasis.durationMs,
      easing: EMPHASIS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      // Park the outgoing card off the other side before the change, so it
      // never flashes back to the centre while the next card renders; the
      // next card then slides in from there.
      translateX.setValue(direction * width());
      state.entering = true;
      change(direction);
    });
  };

  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) =>
      !state.noSwipe && claimsSwipe(g.dx, g.dy),
    // Once the card has the gesture, the scroll view can't take it back.
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_e, g) => {
      const { canPrevious: p, canNext: n } = state.options;
      // Past the first or last card it resists, then springs back.
      const edge = (g.dx > 0 && !p) || (g.dx < 0 && !n);
      translateX.setValue(edge ? g.dx * 0.25 : g.dx);
    },
    onPanResponderRelease: (_e, g) => {
      state.noSwipe = false;
      const { canPrevious: p, canNext: n } = state.options;
      const out = swipeOutcome(g, width(), { previous: p, next: n });
      if (out === 0) back();
      else settle(out);
    },
    onPanResponderTerminate: () => {
      state.noSwipe = false;
      back();
    },
  });

  return {
    panHandlers: responder.panHandlers,
    style: { transform: [{ translateX }], opacity },
    markNoSwipe: () => {
      state.noSwipe = true;
    },
    onTouchEnd: () => {
      state.noSwipe = false;
    },
    update: (o) => {
      state.options = o;
      // The next card has rendered (this runs in a layout effect): slide it
      // in from where the outgoing card was parked.
      if (state.entering) {
        state.entering = false;
        Animated.timing(translateX, {
          toValue: 0,
          duration: motion.standard.durationMs,
          easing: EMPHASIS,
          useNativeDriver: true,
        }).start();
      }
    },
  };
}

/**
 * The swipe for one card. `go(direction)` changes the card; the card follows
 * the finger, then slides out and the next one slides in (emphasis) or,
 * with Reduce Motion, fades (100 ms) before the next one shows. A swipe that
 * doesn't page slides back, or with Reduce Motion fades back (A6).
 */
export function useCardSwipe(options: SwipeOptions): CardSwipe {
  const [swipeApi] = useState(() => createCardSwipe(options));
  useLayoutEffect(() => {
    swipeApi.update(options);
  });
  return swipeApi;
}
