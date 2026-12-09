import type { Metadata } from "next";
import { PUBLIC_SITE_ORIGIN } from "@overload/shared/site/origin";

/**
 * Public-site constants (Public Landing Page & Changelog, spec §11; RD-15).
 * Pure. The canonical origin is the owner-confirmed production host; every
 * public page's canonical URL and the sitemap use it, whatever deployment
 * renders them, so a preview never competes with production in search. It
 * lives in the shared package since Overload 2.0 A5 (RD-A5-22), because the
 * iPhone shares help links on it; re-exported here unchanged.
 */
export { PUBLIC_SITE_ORIGIN };

export const SITE_DESCRIPTION =
  "A strength training log that tells you, per lift, whether to progress, hold, or deload.";

/**
 * The indexable public pages, in sitemap order. Legal pages join once
 * published. Help & guides replaced `/support` (Overload 2.0 A5, RD-A5-11);
 * the sitemap adds every help topic and article under `/help`.
 */
export const INDEXABLE_PUBLIC_PATHS = [
  "/",
  "/pricing",
  "/changelog",
  "/help",
  "/privacy",
] as const;

/**
 * Static assets public pages need crawlers to fetch: framework JS/CSS, the
 * social card and icons, brand images, and the landing screenshots (review
 * finding 1 on PR #121). Allowing them reveals nothing private.
 */
export const CRAWLABLE_ASSET_PREFIXES = [
  "/_next/static/",
  "/_next/image",
  "/marketing/",
  "/brand/",
  "/opengraph-image",
  "/icon",
  "/apple-icon",
  "/manifest.webmanifest",
] as const;

/** Absolute canonical URL for a public path. */
export function canonicalUrl(path: string): string {
  return path === "/"
    ? `${PUBLIC_SITE_ORIGIN}/`
    : `${PUBLIC_SITE_ORIGIN}${path}`;
}

/** Metadata for one public page: title, description, canonical, social card. */
export function publicPageMetadata(input: {
  path: string;
  title: string;
  description: string;
  index?: boolean;
}): Metadata {
  const url = canonicalUrl(input.path);
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: url },
    openGraph: {
      title: input.title,
      description: input.description,
      url,
      siteName: "Overload",
      type: "website",
    },
    robots: input.index === false ? { index: false, follow: true } : undefined,
  };
}

/** Whether this deployment is production (Vercel sets VERCEL_ENV). */
export function isProductionDeployment(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.VERCEL_ENV === "production";
}
