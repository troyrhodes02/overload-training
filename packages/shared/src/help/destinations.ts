/**
 * Where Help's links go (Overload 2.0 A5, spec §8.5; RD-A5-44, RD-A5-45).
 * Articles name a destination, never a URL; each destination is an app route
 * on each platform (or none on a platform), or a page on the Overload website.
 * A test walks both apps' route folders and fails on a route that does not
 * exist, a web-only destination with an iPhone route, or a purchase path on
 * iPhone.
 *
 * Pure: the client passes what it already holds (an exercise in context, the
 * workout in progress); nothing here fetches.
 */
import { PRIVACY_POLICY_PATH, PRIVACY_POLICY_URL } from "../legal/privacy";
import type { HelpDeepLink, HelpDestinationId, HelpPlatform } from "./types";

export type HelpDestinationParam = "exerciseId" | "workoutId";

export type HelpDestination =
  | {
      kind: "route";
      label: string;
      /** The iPhone's label where it differs (Plan & access). */
      iosLabel?: string;
      /** A path, with {param} slots; null when the web has no such screen. */
      web: string | null;
      ios: string | null;
      params?: readonly HelpDestinationParam[];
    }
  | {
      /** A page on the Overload website (RD-A5-44); never a purchase page. */
      kind: "external";
      label: string;
      /** A path on the same site. */
      web: string;
      /** An absolute https URL on the public site, opened in the browser. */
      ios: string;
    };

export const HELP_DESTINATIONS: Readonly<
  Record<HelpDestinationId, HelpDestination>
> = {
  today: { kind: "route", label: "Open Today", web: "/", ios: "/today" },
  workout: {
    kind: "route",
    label: "Open your workout",
    web: "/log/{workoutId}",
    ios: "/workout/{workoutId}",
    params: ["workoutId"],
  },
  history: {
    kind: "route",
    label: "Open History",
    web: "/history",
    ios: "/history",
  },
  historyCalendar: {
    kind: "route",
    label: "Open the calendar",
    web: "/history?view=calendar",
    ios: "/history?view=calendar",
  },
  historyExercises: {
    kind: "route",
    label: "Open History → Exercises",
    web: "/history/exercises",
    ios: "/history?view=exercises",
  },
  exerciseHistory: {
    kind: "route",
    label: "See {exercise} history",
    web: "/history/exercises/{exerciseId}",
    ios: "/history/exercise-history/{exerciseId}",
    params: ["exerciseId"],
  },
  plan: { kind: "route", label: "Open Plan", web: "/plan", ios: "/plan" },
  planChangeWeek: {
    kind: "route",
    label: "Change this week",
    web: "/plan",
    ios: "/plan-this-week",
  },
  planLibrary: {
    kind: "route",
    label: "Open Plan Library",
    web: "/plan",
    ios: "/plan/library",
  },
  planImport: {
    kind: "route",
    label: "Import a plan",
    web: "/plan/import",
    ios: null,
  },
  exercises: {
    kind: "route",
    label: "Open Exercises",
    web: "/exercises",
    ios: "/plan/exercises",
  },
  gyms: { kind: "route", label: "Open Gyms", web: "/gyms", ios: "/plan/gyms" },
  goals: { kind: "route", label: "Open Goals", web: "/goals", ios: "/goals" },
  newGoal: {
    kind: "route",
    label: "Set a goal",
    web: "/goals/new",
    ios: "/goal-new",
  },
  you: { kind: "route", label: "Open You", web: "/you", ios: "/more" },
  friends: {
    kind: "route",
    label: "Open Friends",
    web: "/people",
    ios: "/more/friends",
  },
  shared: {
    kind: "route",
    label: "Open Shared",
    web: "/shared",
    ios: "/more/shared-with-me",
  },
  openShared: {
    kind: "route",
    label: "Open a link or code",
    web: "/share",
    ios: "/plan/open-share",
  },
  settings: {
    kind: "route",
    label: "Open Settings",
    web: "/settings",
    ios: "/more/settings",
  },
  accountDetails: {
    kind: "route",
    label: "Open Account details",
    web: "/settings/account",
    ios: "/more/profile",
  },
  profilePrivacy: {
    kind: "route",
    label: "Open Profile & privacy",
    web: "/settings/privacy",
    ios: "/more/profile-social",
  },
  planAccess: {
    kind: "route",
    label: "Open Plan & Billing",
    iosLabel: "Open Plan & access",
    web: "/settings/billing",
    // Read-only on iPhone: no price, no purchase path (OD-11, RD-A5-43).
    ios: "/more/plan",
  },
  whatsNew: {
    kind: "route",
    label: "Open What's New",
    web: "/settings/whats-new",
    ios: "/more/whats-new",
  },
  exportData: {
    kind: "route",
    label: "Export your data",
    web: "/settings",
    ios: "/more/export",
  },
  deleteAccount: {
    kind: "route",
    label: "Delete account",
    web: "/settings/delete-account",
    ios: "/more/delete-account",
  },
  feedback: {
    kind: "route",
    label: "Send feedback",
    web: "/feedback?category=question",
    ios: "/feedback?category=question",
  },
  helpTours: {
    kind: "route",
    label: "See all tours",
    web: "/you/help?section=tours",
    ios: "/more/help?section=tours",
  },
  privacyPolicy: {
    kind: "external",
    label: "Read the Privacy Policy",
    web: PRIVACY_POLICY_PATH,
    ios: PRIVACY_POLICY_URL,
  },
};

export const HELP_DESTINATION_IDS = Object.keys(
  HELP_DESTINATIONS,
) as HelpDestinationId[];

/** True for a known destination id. */
export function isHelpDestinationId(id: unknown): id is HelpDestinationId {
  return (
    typeof id === "string" &&
    Object.prototype.hasOwnProperty.call(HELP_DESTINATIONS, id)
  );
}

/** The parameters a destination needs (none for most). */
export function destinationParams(
  id: HelpDestinationId,
): readonly HelpDestinationParam[] {
  const d = HELP_DESTINATIONS[id];
  return d.kind === "route" ? (d.params ?? []) : [];
}

/** True when the destination has a place on `platform`. */
export function destinationOn(
  id: HelpDestinationId,
  platform: HelpPlatform,
): boolean {
  return HELP_DESTINATIONS[id][platform] !== null;
}

/** What a reader has in hand where Help was opened. All optional. */
export type HelpLinkContext = {
  /** The public web: never personal, never a parameterised destination. */
  public?: boolean;
  /** A lift in context (the exercise page, the workout). */
  exerciseId?: string;
  exerciseName?: string;
  /** The workout in progress, when there is one. */
  workoutId?: string;
};

export type ResolvedHelpLink = {
  destination: HelpDestinationId;
  label: string;
  href: string;
  /** A page on the Overload website: the iPhone opens it in the browser. */
  external: boolean;
};

function paramValue(
  param: HelpDestinationParam,
  context: HelpLinkContext,
): string | null {
  if (context.public) return null;
  if (param === "exerciseId") {
    return context.exerciseId && context.exerciseName
      ? context.exerciseId
      : null;
  }
  return context.workoutId ?? null;
}

/**
 * One destination as a link on `platform`, or null when it has no place
 * there or a parameter it needs is missing.
 */
export function resolveDestination(
  id: HelpDestinationId,
  platform: HelpPlatform,
  context: HelpLinkContext = {},
  label?: string,
): ResolvedHelpLink | null {
  const d = HELP_DESTINATIONS[id];
  const template = d[platform];
  if (template === null) return null;
  let href = template;
  for (const p of destinationParams(id)) {
    const value = paramValue(p, context);
    if (value === null) return null;
    href = href.replace(`{${p}}`, encodeURIComponent(value));
  }
  const base =
    label ??
    (d.kind === "route" && platform === "ios" && d.iosLabel
      ? d.iosLabel
      : d.label);
  return {
    destination: id,
    label: base.replace("{exercise}", context.exerciseName ?? ""),
    href,
    external: d.kind === "external",
  };
}

/**
 * An article's link on `platform` (RD-A5-45): its destination when every
 * parameter is known, otherwise its fallback, otherwise nothing.
 */
export function resolveDeepLink(
  link: HelpDeepLink,
  platform: HelpPlatform,
  context: HelpLinkContext = {},
): ResolvedHelpLink | null {
  const primary = resolveDestination(
    link.destination,
    platform,
    context,
    link.label,
  );
  if (primary) return primary;
  if (!link.fallbackDestination) return null;
  return resolveDestination(
    link.fallbackDestination,
    platform,
    context,
    link.fallbackLabel,
  );
}
