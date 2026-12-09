import type { HelpPlatform } from "@overload/shared/help/types";

/**
 * Help is read on iPhone as the "ios" platform everywhere. Its own module,
 * free of the catalogue, so the contextual help sheet and the article body
 * can render without loading the 62 articles (Overload 2.0 A5, RD-A5-52).
 */
export const HELP_PLATFORM: HelpPlatform = "ios";

/** The deload callout's personal fact (spec §8.7, RD-A5-21). */
export type HelpBlockFact = { everyWeeks: number; blockName: string };
