/**
 * The Layered motion presets (Overload 2.0 design.md §8.1), shared by both
 * clients: durations in milliseconds and cubic-bezier control points. The
 * web mirrors the easings as Tailwind `--ease-*` theme values; the iPhone
 * feeds them to Reanimated. Every motion has a Reduce Motion alternative
 * (design.md §8.2): `reducedMotion` replaces a transition with a short
 * crossfade, and rings appear at their final value.
 */

export type MotionPreset = {
  durationMs: number;
  /** cubic-bezier(x1, y1, x2, y2). */
  easing: readonly [number, number, number, number];
};

export const motion = {
  /** Press states (scale 0.98 at most). The only preset on input paths. */
  tap: { durationMs: 120, easing: [0, 0, 0.58, 1] },
  /** Panel expand, tab change, segment. */
  standard: { durationMs: 200, easing: [0.2, 0, 0, 1] },
  /** Sheet in, page swipe settle. */
  emphasis: { durationMs: 280, easing: [0.2, 0, 0, 1] },
  /** Dismiss. */
  exit: { durationMs: 160, easing: [0.4, 0, 1, 1] },
  /** Ring arc growth after a logged set. */
  ring: { durationMs: 400, easing: [0.2, 0, 0, 1] },
} as const satisfies Record<string, MotionPreset>;

export type MotionPresetName = keyof typeof motion;

/** Motion on an input path (set entry, steppers, Log set) stays at or under this. */
export const INPUT_PATH_MAX_MS = 150;

/** Under Reduce Motion, every transition becomes a crossfade of this length. */
export const reducedMotion = { crossfadeMs: 100 } as const;

/** The exercise swipe (design.md §8.3). */
export const swipe = {
  /** Horizontal travel before the pan engages. */
  engageAfterPx: 24,
  /** Minimum angle off vertical, in degrees, for the pan to engage. */
  minAngleOffVerticalDeg: 20,
  /** Release past this share of the width pages. */
  pageAtWidthShare: 0.35,
} as const;

/** CSS for a preset's easing. */
export function cssEasing(name: MotionPresetName): string {
  return `cubic-bezier(${motion[name].easing.join(", ")})`;
}
