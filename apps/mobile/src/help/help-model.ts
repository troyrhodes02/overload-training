import type { QueryClient } from "@tanstack/react-query";
import type { ExerciseDetailDto } from "@overload/shared/contracts/exercises";
import type { PlanOverviewDto } from "@overload/shared/contracts/plan";
import { icons, type IconConcept } from "@overload/shared/design/icons";
import {
  articlesInTopic,
  helpArticle,
  helpIndexFor,
  relatedArticles,
} from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  resolveDeepLink,
  type HelpLinkContext,
  type ResolvedHelpLink,
} from "@overload/shared/help/destinations";
import { readingMinutes, updatedLabel } from "@overload/shared/help/reading";
import {
  searchHelp,
  type HelpSearchResult,
} from "@overload/shared/help/search";
import type { HelpArticle, HelpTopicId } from "@overload/shared/help/types";
import { PUBLIC_SITE_ORIGIN } from "@overload/shared/site/origin";
import { RESOURCE_KEYS } from "../api/resources";
import { HELP_PLATFORM, type HelpBlockFact } from "./platform";

/**
 * The iPhone Help & guides rules (Overload 2.0 A5, spec §11; design §6–§9,
 * §25). Everything here is pure over the shared catalogue, which ships in the
 * app: no request, no storage, no logging. Search runs on the phone
 * (RD-A5-4), and the iPhone catalogue is `articlesFor("ios")`, so the two
 * web-only billing articles never appear (RD-A5-43).
 */

export { HELP_PLATFORM, type HelpBlockFact };

/** Help home: the You stack's `more/help` (the route every build knows). */
export const HELP_HOME = "/more/help";

export const helpArticleHref = (id: string) =>
  `${HELP_HOME}/${encodeURIComponent(id)}`;
export const helpTopicHref = (id: HelpTopicId) =>
  `${HELP_HOME}/topic/${encodeURIComponent(id)}`;

/** The longest search a `?q=` link may carry (a sentence, as on the web). */
export const HELP_QUERY_MAX = 200;

/** From this text size, the topic grid is one column and buttons stack. */
export const HELP_STACK_SCALE = 1.35;

/** How long typing pauses before the result count is announced. */
export const HELP_ANNOUNCE_MS = 400;

/** A single string route parameter, or nothing (a repeated one is refused). */
function single(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** `?q=` on Help home: the search it opens with, trimmed to the maximum. */
export function helpQueryParam(value: unknown): string {
  return (single(value) ?? "").slice(0, HELP_QUERY_MAX);
}

/** The iPhone catalogue searched on the phone (RD-A5-4). */
export function searchIosHelp(query: string): HelpSearchResult {
  return searchHelp(query, helpIndexFor(HELP_PLATFORM));
}

/** The article with `id` on iPhone, or null (unknown or web-only). */
export function iosArticle(id: unknown): HelpArticle | null {
  const value = single(id);
  return value ? helpArticle(value, HELP_PLATFORM) : null;
}

export function iosArticlesInTopic(topic: HelpTopicId): readonly HelpArticle[] {
  return articlesInTopic(topic, HELP_PLATFORM);
}

export function iosRelated(article: HelpArticle): readonly HelpArticle[] {
  return relatedArticles(article, HELP_PLATFORM);
}

/** "2 min read · Updated for Overload 2.0" (and " · Pro"; RD-A5-33). */
export function articleMeta(article: HelpArticle): string {
  return [
    HELP_COPY.minRead(readingMinutes(article, HELP_PLATFORM)),
    updatedLabel(article),
    ...(article.audience === "pro" ? [HELP_COPY.pro] : []),
  ].join(" · ");
}

/** A topic row's subtitle: "2 min", or "2 min · Pro". */
export function rowMeta(article: HelpArticle): string {
  const min = HELP_COPY.min(readingMinutes(article, HELP_PLATFORM));
  return article.audience === "pro" ? `${min} · ${HELP_COPY.pro}` : min;
}

/** A Related row's subtitle: "Help article · 2 min". */
export function relatedMeta(article: HelpArticle): string {
  return `${HELP_COPY.helpArticle} · ${HELP_COPY.min(
    readingMinutes(article, HELP_PLATFORM),
  )}`;
}

/** A concept's SF Symbol from the shared icon map (never outside it). */
export function helpSymbol(concept: IconConcept): string {
  return icons[concept].sf;
}

/**
 * An article's links on iPhone (spec §8.5, RD-A5-45): its destination when
 * every value it needs is in hand, otherwise its fallback. Help's own screens
 * have no workout in hand, so "Open your workout" resolves to Today, as on
 * the web's Help pages (RD-A5-73). The Privacy Policy is the website
 * (`external`), opened in the browser.
 */
export function articleLinks(
  article: HelpArticle,
  context: HelpLinkContext = {},
): ResolvedHelpLink[] {
  return article.deepLinks
    .map((l) => resolveDeepLink(l, HELP_PLATFORM, context))
    .filter((l): l is ResolvedHelpLink => l !== null);
}

/** The public page a guide is shared as (RD-A5-22): never anything personal. */
export function publicArticleUrl(id: string): string {
  return `${PUBLIC_SITE_ORIGIN}/help/${id}`;
}

/**
 * The active block's name and cadence from the plan the app already holds
 * (Plan's current week), never a new request. Absent: the general words.
 */
export function cachedBlockFact(client: QueryClient): HelpBlockFact | null {
  const plan = client.getQueryData<PlanOverviewDto>(RESOURCE_KEYS.plan(null));
  const summary = plan?.block?.summary;
  return summary && summary.status === "active"
    ? { everyWeeks: summary.deloadEveryWeeks, blockName: summary.name }
    : null;
}

/**
 * The lift an article was opened for (`?exercise=<id>`), named only from the
 * exercise the app already holds; an id it doesn't hold names nothing, and
 * the link falls back (RD-A5-45). URL text is never printed (RD-A5-21).
 */
export function cachedExerciseContext(
  client: QueryClient,
  exerciseId: unknown,
): HelpLinkContext {
  const id = single(exerciseId);
  if (!id) return {};
  const exercise = client.getQueryData<ExerciseDetailDto>(
    RESOURCE_KEYS.exercise(id),
  );
  return exercise?.name
    ? { exerciseId: exercise.id, exerciseName: exercise.name }
    : {};
}

/** Send feedback with Question chosen (Still stuck?, Not what you need?). */
export const FEEDBACK_QUESTION_HREF = "/feedback?category=question";

/** Help home's Still stuck? section (`?section=contact`, the web's `#contact`). */
export const HELP_CONTACT_HREF = `${HELP_HOME}?section=contact`;

/**
 * The sections a `?section=` link may open Help home at: Still stuck?
 * (`contact`) and Guided tours (`tours`, Settings → Take a tour, RD-A5-19).
 */
export type HelpSection = "contact" | "tours";

/** Help home at Guided tours: Settings → Take a tour (RD-A5-19). */
export const HELP_TOURS_HREF = `${HELP_HOME}?section=tours`;

/** `?section=` on Help home: a known section, or nothing. */
export function helpSectionParam(value: unknown): HelpSection | null {
  const v = single(value);
  return v === "contact" || v === "tours" ? v : null;
}

/** How long after the jump VoiceOver focus moves to Still stuck?. */
export const HELP_FOCUS_MS = 150;
