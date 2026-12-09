/**
 * Overload 2.0 A5 (RD-A5-86, from the independent review of PR 2): in the
 * purchase-free app shell, signed-in Help leaves out the two web-only billing
 * articles everywhere — search, topic lists and counts, Related and the
 * article itself — as Plan & Billing's Questions block does (RD-A5-81).
 * Outside the shell it is the shared web catalogue unchanged.
 */
import {
  articlesFor,
  articlesInTopic,
  helpArticle,
  helpIndexFor,
  relatedArticles,
} from "@overload/shared/help/catalog";
import { searchHelp } from "@overload/shared/help/search";
import {
  APP_SHELL_HIDDEN_HELP,
  webArticlesInTopic,
  webHelpArticle,
  webHelpArticles,
  webHelpIndex,
  webRelatedArticles,
} from "@/lib/help/web-catalog";

const HIDDEN: readonly string[] = APP_SHELL_HIDDEN_HELP;
const ids = (list: readonly { id: string }[]) => list.map((a) => a.id);

describe("the web catalogue in and out of the app shell", () => {
  it("names exactly the two web-only billing articles", () => {
    expect([...APP_SHELL_HIDDEN_HELP]).toEqual([
      "cancel-any-time",
      "subscribe-on-iphone",
    ]);
    for (const id of HIDDEN) expect(helpArticle(id, "web")).not.toBeNull();
  });

  it("outside the shell, every function is the shared web catalogue", () => {
    expect(webHelpArticles(false)).toEqual(articlesFor("web"));
    expect(webArticlesInTopic("account", false)).toEqual(
      articlesInTopic("account", "web"),
    );
    expect(webHelpArticle("cancel-any-time", false)?.id).toBe(
      "cancel-any-time",
    );
    const cancel = helpArticle("cancel-any-time", "web")!;
    expect(webRelatedArticles(cancel, false)).toEqual(
      relatedArticles(cancel, "web"),
    );
    expect(webHelpIndex(false)).toBe(helpIndexFor("web"));
  });

  it("in the shell, the articles, a topic's list and count, and the article lookup leave them out", () => {
    expect(ids(webHelpArticles(true))).toEqual(
      ids(articlesFor("web")).filter((id) => !HIDDEN.includes(id)),
    );
    expect(webArticlesInTopic("account", true)).toHaveLength(
      articlesInTopic("account", "web").length - HIDDEN.length,
    );
    for (const id of HIDDEN) expect(webHelpArticle(id, true)).toBeNull();
    expect(webHelpArticle("back-to-free", true)?.id).toBe("back-to-free");
  });

  it("in the shell, Related leaves them out", () => {
    const cancel = helpArticle("cancel-any-time", "web")!;
    expect(ids(relatedArticles(cancel, "web"))).toContain(
      "subscribe-on-iphone",
    );
    expect(ids(webRelatedArticles(cancel, true))).not.toContain(
      "subscribe-on-iphone",
    );
  });

  it("in the shell, search never finds them", () => {
    for (const q of [
      "can i cancel any time",
      "cancel my subscription",
      "why cant i subscribe in the iphone app",
      "in app purchase",
    ]) {
      const web = ids(
        searchHelp(q, webHelpIndex(false)).hits.map((h) => h.article),
      );
      const shell = ids(
        searchHelp(q, webHelpIndex(true)).hits.map((h) => h.article),
      );
      expect(web.some((id) => HIDDEN.includes(id))).toBe(true);
      expect(shell.some((id) => HIDDEN.includes(id))).toBe(false);
    }
  });
});
