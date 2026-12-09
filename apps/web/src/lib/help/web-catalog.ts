import {
  articlesFor,
  articlesInTopic,
  helpArticle,
  helpIndexFor,
  relatedArticles,
} from "@overload/shared/help/catalog";
import { buildHelpIndex, type HelpIndex } from "@overload/shared/help/search";
import type { HelpArticle, HelpTopicId } from "@overload/shared/help/types";

/**
 * The web catalogue as a signed-in Help page shows it (Overload 2.0 A5,
 * RD-A5-86). In the purchase-free app shell (`isAppShellRequest`, OVE-112)
 * the two web-only billing articles are left out everywhere: search, topic
 * lists, topic counts, Related and the article page itself, as Plan &
 * Billing's Questions block is (RD-A5-81). Everywhere else it is the shared
 * web catalogue unchanged. Pure, so the client search island uses it too.
 */
export const APP_SHELL_HIDDEN_HELP = [
  "cancel-any-time",
  "subscribe-on-iphone",
] as const;

const HIDDEN: ReadonlySet<string> = new Set(APP_SHELL_HIDDEN_HELP);

const shown = (inAppShell: boolean) => (a: HelpArticle) =>
  !inAppShell || !HIDDEN.has(a.id);

/** Every web article the surface shows. */
export function webHelpArticles(inAppShell: boolean): readonly HelpArticle[] {
  return articlesFor("web").filter(shown(inAppShell));
}

/** The web article with `id`, or null (unknown, web-absent, or hidden in the shell). */
export function webHelpArticle(
  id: string,
  inAppShell: boolean,
): HelpArticle | null {
  const article = helpArticle(id, "web");
  return article && shown(inAppShell)(article) ? article : null;
}

/** A topic's web articles, in display order. */
export function webArticlesInTopic(
  topic: HelpTopicId,
  inAppShell: boolean,
): readonly HelpArticle[] {
  return articlesInTopic(topic, "web").filter(shown(inAppShell));
}

/** An article's Related list on the web. */
export function webRelatedArticles(
  article: HelpArticle,
  inAppShell: boolean,
): readonly HelpArticle[] {
  return relatedArticles(article, "web").filter(shown(inAppShell));
}

let shellIndex: HelpIndex | null = null;

/** The search index for the surface (the shell's is built once, on first use). */
export function webHelpIndex(inAppShell: boolean): HelpIndex {
  if (!inAppShell) return helpIndexFor("web");
  shellIndex ??= buildHelpIndex(webHelpArticles(true), "web");
  return shellIndex;
}
