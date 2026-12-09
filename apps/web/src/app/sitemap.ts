import type { MetadataRoute } from "next";
import { helpSitemapPaths } from "@/lib/help/sitemap";
import { INDEXABLE_PUBLIC_PATHS, canonicalUrl } from "@/lib/marketing/site";

/**
 * sitemap.xml (spec §11): the indexable public pages on the canonical origin,
 * then the public Help topics and articles (Overload 2.0 A5).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [...INDEXABLE_PUBLIC_PATHS, ...helpSitemapPaths()].map((path) => ({
    url: canonicalUrl(path),
  }));
}
