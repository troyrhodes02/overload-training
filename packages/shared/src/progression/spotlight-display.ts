/**
 * Overload 2.0 A3 — the Progress Spotlight's words and figures (design.md
 * §10.3–§10.5; spec §11–§12), shared by the web card and the iPhone card so
 * both say the same thing. Pure and display-only: every number is the
 * server's own (`SpotlightDto`); nothing here estimates, ranks or judges, so
 * it imports no progression rule and the iPhone may use it (the
 * no-engine guard).
 */
import type { SpotlightDto, SpotlightSetDto } from "../contracts/views";
import type { ProgressionTag } from "./types";

export const SPOTLIGHT_COPY = {
  /** The card's label row. */
  label: "Progress spotlight",
  /** Today's section label on the phone (design.md §10.1). */
  section: "Progress",
  allExercises: "All exercises",
  footer: "Exercise history",
  newBest: "New best set",
  insufficient: "Log it in one more session and its trend shows up here.",
  /** The quiet locked line: the existing upgrade note's words. */
  locked: "The e1RM trend and today's call are part of Pro.",
  /** The same line for a bodyweight lift, which has no e1RM. */
  lockedBodyweight: "The trend and today's call are part of Pro.",
  failed: "Progress isn't available right now.",
  retry: "Retry",
  /**
   * VoiceOver's hint on the failed line's Retry, so it is told apart from
   * the calls line's Retry on Today (Overload 2.0 A6, RD-A6-79).
   */
  retryHint: "Loads your progress again",
  loading: "Loading progress",
} as const;

/** The quiet locked line: a bodyweight lift has a reps trend, not an e1RM. */
export function spotlightLockedLine(
  dto: Pick<SpotlightDto, "bodyweight">,
): string {
  return dto.bodyweight
    ? SPOTLIGHT_COPY.lockedBodyweight
    : SPOTLIGHT_COPY.locked;
}

/** The label row's right side: which rule chose the lift. */
export function spotlightSourceLine(dto: Pick<SpotlightDto, "source">): string {
  const { kind, dateLabel } = dto.source;
  if (kind === "today") return "In today's workout";
  if (kind === "last_workout") return "From your last workout";
  return dateLabel ? `Last trained ${dateLabel}` : "Last trained";
}

/** "205 × 8" for a loaded set, "15" (reps) for a bodyweight one. */
export function spotlightSetLabel(
  set: Pick<SpotlightSetDto, "weightLbs" | "reps">,
): string {
  return set.weightLbs === null
    ? String(set.reps)
    : `${formatNumber(set.weightLbs)} × ${set.reps}`;
}

/** Whole pounds print without decimals; 102.5 stays 102.5. */
function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export type SpotlightFigure = {
  /** The display number: "228", "205 × 8", "15". */
  big: string;
  /** A small unit after it ("lb", "reps"), or null. */
  unit: string | null;
  caption: string;
  /** Rule 2: "Previous best 200 × 8 · Nov 21". */
  previous: string | null;
};

function setFigure(set: SpotlightSetDto): SpotlightFigure {
  const bodyweight = set.weightLbs === null;
  return {
    big: spotlightSetLabel(set),
    unit: bodyweight ? "reps" : null,
    caption: `${bodyweight ? "Most reps" : "Best set"} · ${set.dateLabel}`,
    previous: null,
  };
}

/**
 * The card's big figure (design.md §10.4): the set itself for a new best set
 * and on Free, the e1RM (or most reps) otherwise, nothing for a lift without
 * enough history.
 */
export function spotlightFigure(dto: SpotlightDto): SpotlightFigure | null {
  if (dto.state === "insufficient") return null;
  if (dto.state === "new_best" || dto.state === "free" || !dto.value) {
    if (!dto.bestSet) return null;
    const figure = setFigure(dto.bestSet);
    const prev = dto.state === "new_best" ? dto.previousBest : null;
    return {
      ...figure,
      previous: prev
        ? `Previous best ${spotlightSetLabel(prev)}${prev.weightLbs === null ? " reps" : ""} · ${prev.dateLabel}`
        : null,
    };
  }
  return {
    big: formatNumber(dto.value.amount),
    unit: dto.value.unit,
    caption: dto.value.caption,
    previous: null,
  };
}

export type ChangeTone = "up" | "down" | "flat";

/** Neutral within ±1 lb, or at no change in reps (spec §12). */
export function changeTone(amount: number, unit: "lb" | "reps"): ChangeTone {
  if (unit === "lb" ? Math.abs(amount) <= 1 : amount === 0) return "flat";
  return amount > 0 ? "up" : "down";
}

/**
 * The change pill: always signed or worded, so it never rests on colour
 * alone. A loaded new best set says what it measures ("e1RM +7 lb since
 * Oct 22", RD-A3-33), because its big number is a set.
 */
export function spotlightPill(
  dto: SpotlightDto,
): { text: string; tone: ChangeTone } | null {
  if (!dto.change) return null;
  const unit = dto.bodyweight ? "reps" : "lb";
  const tone = changeTone(dto.change.amount, unit);
  const since = `since ${dto.change.sinceLabel}`;
  const magnitude = formatNumber(Math.abs(dto.change.amount));
  const text =
    tone === "flat"
      ? `No change ${since}`
      : `${tone === "up" ? "+" : "−"}${magnitude} ${unit} ${since}`;
  const prefix = dto.state === "new_best" && !dto.bodyweight ? "e1RM " : "";
  return { text: `${prefix}${text}`, tone };
}

/** The call line: the shipped tag, the action, and its reason under it. */
export function spotlightCallLine(
  dto: SpotlightDto,
): { tag: ProgressionTag | null; action: string; reason: string } | null {
  const rec = dto.call?.recommendation;
  if (!dto.call || !rec) return null;
  return { tag: dto.call.tag, action: rec.action, reason: rec.evidence };
}
