import { useWindowDimensions } from "react-native";

/**
 * Dynamic Type (Overload 2.0 A6 §10.2 item 6, RD-A6-31): from this text size
 * on, the listed layouts reflow (record tiles one per row, two-line week
 * cells, an untruncated step chip, flexible set numerals, three chart axis
 * labels). The same 1.35 at which the goal card, the Spotlight and Help
 * already stack.
 */
export const LARGE_TEXT_SCALE = 1.35;

export function isLargeText(fontScale: number): boolean {
  return Number.isFinite(fontScale) && fontScale >= LARGE_TEXT_SCALE;
}

/** True at the lifter's accessibility text sizes (`LARGE_TEXT_SCALE` up). */
export function useLargeText(): boolean {
  const { fontScale } = useWindowDimensions();
  return isLargeText(fontScale);
}

/**
 * The most the week strip's day cells grow with text (A6 RD-A6-109): seven
 * cells share one row, so a two-digit date at a larger size would break over
 * two lines. The cell's full sentence (day, date, session, state) is its
 * VoiceOver label, and the selected day's details below grow without limit.
 */
export const WEEK_CELL_MAX_SCALE = 1.6;

/**
 * The most a chart's axis labels grow with text (A6 RD-A6-110): the plot has
 * a fixed geometry. The labels are hidden from VoiceOver, and every value is
 * also listed as text under "Show values", which grows without limit.
 */
export const CHART_AXIS_MAX_SCALE = 1.5;

/**
 * The workout card's "Set 2" column (A6 RD-A6-31): a fixed 52 points keeps
 * the rows' values aligned; at accessibility sizes it may grow, so "Set 10"
 * never breaks over two lines.
 */
export function setNumeralStyle(large: boolean): {
  width?: number;
  minWidth?: number;
} {
  return large ? { minWidth: 52 } : { width: 52 };
}
