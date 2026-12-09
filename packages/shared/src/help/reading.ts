/**
 * An article's meta line (Overload 2.0 A5, spec §8.6): "2 min read · Updated
 * for Overload 2.0". Computed from the catalogue at render time; nothing is
 * stored.
 */
import { onPlatform } from "./types";
import type { HelpArticle, HelpPlatform } from "./types";
import { HELP_VALUES, plainHelpText } from "./values";

/** Reading speed for the "N min read" estimate. */
export const HELP_WORDS_PER_MINUTE = 200;

/** The 2.0 programme's authorisation day: reviews since then read "Updated for Overload 2.0". */
export const HELP_RELEASE_SINCE = "2026-12-07";

/**
 * The day "Updated for Overload 2.0" stops: set to Overload 2.0's
 * Production day plus 90 days at its promotion. Open (null) until then.
 */
export const HELP_RELEASE_UNTIL: string | null = null;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** The words of an article as `platform` renders it (title excluded). */
export function articleWords(
  article: HelpArticle,
  platform: HelpPlatform,
): number {
  const texts: string[] = [];
  for (const b of article.body) {
    if (b.type === "p" && onPlatform(b, platform)) texts.push(b.text);
    else if (b.type === "h") texts.push(b.text);
    else if (b.type === "steps" && onPlatform(b, platform))
      texts.push(...b.items);
    else if (b.type === "callout") texts.push(b.lead ?? "", b.text);
  }
  return texts
    .map((t) => plainHelpText(t, HELP_VALUES))
    .join(" ")
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

/** Rendered words ÷ 200, rounded up, at least 1. */
export function readingMinutes(
  article: HelpArticle,
  platform: HelpPlatform = "web",
): number {
  return Math.max(
    1,
    Math.ceil(articleWords(article, platform) / HELP_WORDS_PER_MINUTE),
  );
}

/**
 * "Updated for Overload 2.0" while the last review falls in the 2.0
 * programme; afterwards "Updated December 2026".
 */
export function updatedLabel(
  article: HelpArticle,
  until: string | null = HELP_RELEASE_UNTIL,
): string {
  const reviewed = article.lastReviewed;
  if (reviewed >= HELP_RELEASE_SINCE && (until === null || reviewed < until)) {
    return "Updated for Overload 2.0";
  }
  const [year, month] = reviewed.split("-");
  return `Updated ${MONTHS[Number(month) - 1]} ${year}`;
}
