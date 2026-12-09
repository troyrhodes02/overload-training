import { articlesFor } from "@overload/shared/help/catalog";
import { HELP_TOPICS } from "@overload/shared/help/topics";

/**
 * Every public Help page for the sitemap (Overload 2.0 A5, spec §10.1;
 * RD-A5-23): each topic and each web article, from the catalogue (the web's,
 * so the two web-only billing articles are included). `/help` itself is in
 * INDEXABLE_PUBLIC_PATHS.
 */
export function helpSitemapPaths(): string[] {
  return [
    ...HELP_TOPICS.map((t) => `/help/topic/${t.id}`),
    ...articlesFor("web").map((a) => `/help/${a.id}`),
  ];
}
