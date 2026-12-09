/**
 * A contextual help sheet's first page (Overload 2.0 A5, design §12 CX3,
 * spec §8.7): the article's summary and its first steps, then "Read the full
 * guide", which opens the article inside the same sheet. Pure over one
 * article; it never imports the catalogue, so a client can load the article
 * on demand (RD-A5-52) and still share this rule.
 */
import { onPlatform } from "./types";
import type { HelpArticle, HelpPlatform, HelpText } from "./types";

/** The most steps a CX3 sheet shows before "Read the full guide". */
export const SHEET_STEPS_MAX = 2;

/**
 * The first steps a CX3 sheet shows: the items of the article's first step
 * list on `platform`, two at most, or none when it has no steps there.
 */
export function sheetSteps(
  article: HelpArticle,
  platform: HelpPlatform,
): readonly HelpText[] {
  for (const b of article.body) {
    if (b.type === "steps" && onPlatform(b, platform)) {
      return b.items.slice(0, SHEET_STEPS_MAX);
    }
  }
  return [];
}
