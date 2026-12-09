/**
 * The Help & Learning Center's content types (Overload 2.0 A5, spec §7.1;
 * RD-A5-1). Help is typed, version-controlled content shared by the iPhone,
 * the signed-in web and the public web: never a database row, never fetched,
 * never generated. Pure types: no React, no React Native, no DOM.
 */
import type { TourId } from "../tour/tours";

export type HelpTopicId =
  | "getting-started"
  | "logging"
  | "progress"
  | "plans"
  | "goals"
  | "sharing"
  | "account"
  | "privacy";

/** Where Help is read. The public web is "web". */
export type HelpPlatform = "web" | "ios";

export const HELP_PLATFORMS: readonly HelpPlatform[] = ["web", "ios"];

/** Informational only: Help is never gated (RD-A5-33). */
export type HelpAudience = "all" | "free" | "pro";

/**
 * Inline text: plain words, **bold**, and {{valueName}} placeholders filled
 * from the shared constants (values.ts). No links, no HTML.
 */
export type HelpText = string;

/** The shipped call tags a callout may lead with (design §4). */
export type HelpTone =
  "note" | "progress" | "deload" | "holdFlat" | "deloadWeek";

export type HelpBlock =
  | { type: "p"; text: HelpText; platforms?: readonly HelpPlatform[] }
  | { type: "h"; text: HelpText }
  | {
      type: "steps";
      items: readonly HelpText[];
      platforms?: readonly HelpPlatform[];
    }
  | {
      type: "callout";
      tone?: HelpTone;
      /** The bold first sentence. */
      lead?: HelpText;
      text: HelpText;
      /** A personal-fact slot (spec §8.7); `text` is the general fallback. */
      fact?: "deloadCadence";
    };

/** A named place in the apps (destinations.ts). Articles never hold a URL. */
export type HelpDestinationId =
  | "today"
  | "workout"
  | "history"
  | "historyCalendar"
  | "historyExercises"
  | "exerciseHistory"
  | "plan"
  | "planChangeWeek"
  | "planLibrary"
  | "planImport"
  | "exercises"
  | "gyms"
  | "goals"
  | "newGoal"
  | "you"
  | "friends"
  | "shared"
  | "openShared"
  | "settings"
  | "accountDetails"
  | "profilePrivacy"
  | "planAccess"
  | "whatsNew"
  | "exportData"
  | "deleteAccount"
  | "feedback"
  | "helpTours"
  | "privacyPolicy";

export type HelpDeepLink = {
  destination: HelpDestinationId;
  /**
   * Label template; "{exercise}" is filled only from a personal fact. Omitted:
   * the destination's own label on that platform.
   */
  label?: string;
  /**
   * Used when `destination` needs a value the reader does not have (no
   * exercise in context, the public web): a destination that needs none.
   * Required by validation whenever `destination` takes a parameter
   * (RD-A5-45).
   */
  fallbackDestination?: HelpDestinationId;
  /** The label for the fallback (defaults to its destination's label). */
  fallbackLabel?: string;
};

export type HelpArticle = {
  /** Kebab-case, unique, permanent, never "topic". */
  readonly id: string;
  /** At most 72 characters. */
  readonly title: string;
  /** One sentence, at most 180 characters: the snippet and the sheet's lead. */
  readonly summary: string;
  readonly topic: HelpTopicId;
  /** Three to six phrasings a lifter would type. */
  readonly questions: readonly string[];
  /** Extra lower-case words search should match. */
  readonly synonyms: readonly string[];
  /** About 250 words rendered at most. */
  readonly body: readonly HelpBlock[];
  /** The first is primary; per-platform availability comes from the destination. */
  readonly deepLinks: readonly HelpDeepLink[];
  readonly tour?: TourId;
  /** One to four article ids. */
  readonly related: readonly string[];
  readonly audience: HelpAudience;
  /**
   * Where the article appears: omitted = both. An article absent on a
   * platform is out of that platform's catalogue, search, topic counts,
   * Related lists and contexts (RD-A5-43). The public web is "web".
   */
  readonly platforms?: readonly HelpPlatform[];
  /** YYYY-MM-DD. */
  readonly lastReviewed: string;
};

/** True when an article (or a block) appears on `platform`. */
export function onPlatform(
  item: { readonly platforms?: readonly HelpPlatform[] },
  platform: HelpPlatform,
): boolean {
  return !item.platforms || item.platforms.includes(platform);
}
