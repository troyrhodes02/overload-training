/**
 * Shareable Progress Cards — the content model (Pitch 28 spec §8, §13).
 *
 * `cardLines` is the ONLY input to drawing and to the accessible summary, so
 * what a card shows, what the preview shows, and what VoiceOver reads can't
 * drift. It reads only the fields a card may show: never an id, a gym, RIR,
 * a plan or session name, or anything about another set. Identity (display
 * name, username) appears only when its switch is on AND the value exists.
 * Nothing here labels a result a PR, a record, a best, a percentage, or an
 * e1RM (spec RD-8). Overload branding is on every card (R1, RD-27): there
 * is no switch for it.
 */
import type { CardSourceDto } from "../contracts/cards";
import { formatGoalTarget } from "../goals/progress";
import { formatWeightLbs } from "../logging/weight";

/** The layouts (R1, RD-25): composition differs, the content never does. */
export const CARD_TEMPLATES = ["classic", "spotlight", "panel"] as const;
export type CardTemplate = (typeof CARD_TEMPLATES)[number];
export const CARD_DEFAULT_TEMPLATE: CardTemplate = "classic";

/** What sits behind a template (R1, RD-26). Video is drawn as an overlay. */
export const CARD_BACKGROUNDS = ["dark", "light", "photo", "video"] as const;
export type CardBackground = (typeof CARD_BACKGROUNDS)[number];
export const CARD_DEFAULT_BACKGROUND: CardBackground = "dark";

/**
 * How a photo or video sits in the card (Pitch 28 R3, RD-57): Fill covers
 * the whole card (cropping), Fit shows all of it on a dark backdrop. `zoom`
 * multiplies Fill's or Fit's own scale (1 to CARD_FRAMING_LIMITS.maxZoom);
 * `x` and `y` move the media's center from the card's center, in card pixels
 * (1080 × 1920); `flip` mirrors the media only, never the text or branding.
 * Client state only: never sent, never stored.
 */
export type CardFraming = {
  mode: "fill" | "fit";
  zoom: number;
  x: number;
  y: number;
  flip: boolean;
};

/**
 * Where a template's information block sits (Pitch 28 R4, RD-68): a row
 * (top, middle, bottom) and a column (left, center, right), in reading
 * order. Every template has its own default (`CARD_TEMPLATE_POSITION` in
 * render.ts). Client state only: never sent, never stored.
 */
export const CARD_POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "middle-center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
export type CardPosition = (typeof CARD_POSITIONS)[number];

/** A template on a background: everything the renderer needs besides lines. */
export type CardDesign = {
  template: CardTemplate;
  background: CardBackground;
  /** The photo's framing (R3); absent means the default (Fill, centered). */
  framing?: CardFraming;
  /** Where the information block sits (R4); absent means the template's default. */
  position?: CardPosition;
};

/** What the lifter chose to show. Client state only: never sent, never stored. */
export type CardSelection = {
  date: boolean;
  /** Goal cards only: "Reached with …". */
  achieved: boolean;
  displayName: boolean;
  username: boolean;
};

/** Identity is OFF by default (approved decision 7; spec RD-6). */
export const CARD_DEFAULT_SELECTION: CardSelection = {
  date: true,
  achieved: true,
  displayName: false,
  username: false,
};

/** Every optional line on: used only to compare two sources' content. */
const ALL_ON: CardSelection = {
  date: true,
  achieved: true,
  displayName: true,
  username: true,
};

/**
 * One scoreboard figure for the Spotlight template (R1, RD-51): "WEIGHT"
 * 310 "lb", or "REPS" 11. The same numbers through the same formatter as
 * `result`, never a new value. Overload stores pounds only, so the unit is
 * "lb" or none (reps).
 */
export type CardStat = {
  label: "WEIGHT" | "LOAD" | "REPS";
  value: string;
  unit: string | null;
  /** A word, not a figure ("Bodyweight"): fitted on its own, smaller. */
  word?: true;
};

/**
 * What a card draws, in drawing order (the renderer reads nothing else).
 * `stats` is `result` split for the Spotlight scoreboard: weight then reps,
 * or LOAD "Bodyweight" then reps for a bodyweight set.
 */
export type CardLines = {
  eyebrow: string;
  name: string;
  result: string;
  stats: readonly CardStat[];
  second: string | null;
  meta: string | null;
};

export const CARD_EYEBROW = {
  goal: "GOAL REACHED",
  set: "LOGGED SET",
} as const;
export const CARD_BODYWEIGHT = "Bodyweight";

const MONTH_DAY_YEAR = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-11-30" → "Nov 30, 2026" (a calendar date; no time zone shift). */
export function formatCardDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return MONTH_DAY_YEAR.format(
    new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))),
  );
}

/** "225 lb × 5", or "12 reps" / "1 rep" for a bodyweight set. */
export function formatCardSet(weightLbs: number | null, reps: number): string {
  if (weightLbs === null) return `${reps} ${reps === 1 ? "rep" : "reps"}`;
  return `${formatWeightLbs(weightLbs)} lb × ${reps}`;
}

/**
 * The Spotlight scoreboard: WEIGHT (with lb) then REPS. A bodyweight set
 * has LOAD "Bodyweight" (the same word as its second line) then REPS.
 */
export function cardStats(weightLbs: number | null, reps: number): CardStat[] {
  const repsStat: CardStat = { label: "REPS", value: String(reps), unit: null };
  if (weightLbs === null) {
    return [
      { label: "LOAD", value: CARD_BODYWEIGHT, unit: null, word: true },
      repsStat,
    ];
  }
  return [
    { label: "WEIGHT", value: formatWeightLbs(weightLbs), unit: "lb" },
    repsStat,
  ];
}

function trimmed(value: string | null): string | null {
  const t = value?.trim();
  return t ? t : null;
}

export function cardLines(
  source: CardSourceDto,
  selection: CardSelection,
): CardLines {
  const displayName = selection.displayName
    ? trimmed(source.identity.displayName)
    : null;
  const username = selection.username
    ? trimmed(source.identity.username)
    : null;

  if (source.kind === "goal") {
    const meta = [
      selection.date ? `Reached ${formatCardDate(source.reachedOnIso)}` : null,
      displayName,
      username ? `@${username}` : null,
    ].filter((p): p is string => p !== null);
    return {
      eyebrow: CARD_EYEBROW.goal,
      name: source.exerciseName,
      result: formatGoalTarget(source.targetWeightLbs, source.targetReps),
      stats: cardStats(source.targetWeightLbs, source.targetReps),
      second:
        selection.achieved && source.achieved
          ? `Reached with ${formatCardSet(source.achieved.weightLbs, source.achieved.reps)}`
          : null,
      meta: meta.length > 0 ? meta.join(" · ") : null,
    };
  }

  const meta = [
    selection.date ? formatCardDate(source.performedOnIso) : null,
    displayName,
    username ? `@${username}` : null,
  ].filter((p): p is string => p !== null);
  return {
    eyebrow: CARD_EYEBROW.set,
    name: source.exerciseName,
    result: formatCardSet(source.weightLbs, source.reps),
    stats: cardStats(source.weightLbs, source.reps),
    second: source.weightLbs === null ? CARD_BODYWEIGHT : null,
    meta: meta.length > 0 ? meta.join(" · ") : null,
  };
}

/** A line as VoiceOver should read it: "315 lb × 1" → "315 pounds, 1 rep". */
function spoken(text: string): string {
  return text.replace(
    /(\d+(?:\.\d+)?) lb × (\d+)/g,
    (_m, w: string, r: string) =>
      `${w} pounds, ${r} ${r === "1" ? "rep" : "reps"}`,
  );
}

/** The accessible label of a card: exactly what it shows, in drawing order. */
export function cardSummary(lines: CardLines): string {
  const eyebrow =
    lines.eyebrow === CARD_EYEBROW.goal ? "Goal reached" : "Logged set";
  return [
    "Progress card",
    eyebrow,
    lines.name,
    spoken(lines.result),
    lines.second ? spoken(lines.second) : null,
    lines.meta,
    // Branding is on every card (RD-27).
    "Overload",
  ]
    .filter((p): p is string => p !== null)
    .join(". ");
}

/**
 * Whether two reads of a source would draw the same card (spec RD-14): the
 * freshness check before every export. Compares every drawable line with
 * every switch on, so an identity or date change counts too.
 */
export function sameCardContent(a: CardSourceDto, b: CardSourceDto): boolean {
  return (
    JSON.stringify(cardLines(a, ALL_ON)) ===
    JSON.stringify(cardLines(b, ALL_ON))
  );
}

/** PNG for the built-in backgrounds, JPEG for a photo (spec RD-9). */
export const CARD_JPEG_QUALITY = 0.92;

/**
 * How a drawn card is encoded. Video is PNG too: that image is the
 * transparent overlay each client composites onto every frame (RD-28).
 */
export function cardImageFormat(background: CardBackground): {
  mime: "image/png" | "image/jpeg";
  extension: "png" | "jpg";
  quality: number | undefined;
} {
  return background === "photo"
    ? { mime: "image/jpeg", extension: "jpg", quality: CARD_JPEG_QUALITY }
    : { mime: "image/png", extension: "png", quality: undefined };
}

export type CardFileExtension = "png" | "jpg" | "mp4" | "webm";

/** "overload-goal-2026-11-30.png": the card type and date only, never a name or id. */
export function cardFileName(
  source: CardSourceDto,
  extension: CardFileExtension,
): string {
  const date =
    source.kind === "goal" ? source.reachedOnIso : source.performedOnIso;
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "card";
  return `overload-${source.kind}-${safeDate}.${extension}`;
}

/** The card canvas, in pixels (spec RD-9). Kept equal to render.ts by a test. */
export const CARD_PIXELS = { width: 1080, height: 1920 } as const;

/**
 * How much more detail than "just covers the card" a picked photo keeps, so a
 * zoomed photo stays sharp (R3, RD-60): twice the cover size, never upscaled.
 */
export const CARD_PHOTO_DETAIL = 2;

/**
 * The most pixels a picked photo keeps (review R3): 4096 × 4096, the canvas
 * area iOS's web view draws reliably. A panorama at twice its cover size
 * would be tens of megapixels sent into that web view.
 */
export const CARD_PHOTO_MAX_PIXELS = 4096 * 4096;

/**
 * The downscale that keeps CARD_PHOTO_DETAIL × the cover size, within
 * CARD_PHOTO_MAX_PIXELS but never below the cover size, with the photo's
 * shape kept and no upscaling: the iPhone resizes a picked photo to this
 * before drawing it (spec RD-10, RD-60). Null = use as is.
 */
export function coverResize(
  width: number,
  height: number,
): { width: number; height: number } | null {
  if (!(width > 0) || !(height > 0)) return null;
  const cover = Math.max(
    CARD_PIXELS.width / width,
    CARD_PIXELS.height / height,
  );
  const budget = Math.sqrt(CARD_PHOTO_MAX_PIXELS / (width * height));
  const scale = Math.max(cover, Math.min(cover * CARD_PHOTO_DETAIL, budget));
  if (scale >= 1) return null;
  // Rounded down when the budget decides, so it is never exceeded; never
  // below the card's own size, so rounding can't open an empty band.
  const size = scale === budget ? Math.floor : Math.round;
  return {
    width: Math.max(CARD_PIXELS.width, size(width * scale)),
    height: Math.max(CARD_PIXELS.height, size(height * scale)),
  };
}
