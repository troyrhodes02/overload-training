/**
 * The navigation's one `aria-current` rule (Overload 2.0 A6, spec §10.1
 * item 3; RD-A6-26). The sidebar, the rail and the phone tab bar all ask
 * these, so a link reads the same on every surface:
 *
 * - `"page"` on the link whose page this is;
 * - `"true"` on a link whose section holds the page (a destination while one
 *   of its sub-pages is open, or Help & guides on an article);
 * - nothing otherwise.
 *
 * Which section is active stays with the caller (`destinationFor`,
 * `isSubActive`, `isHelpPath` in `components/shell/nav-items.ts`).
 */

/** A path without a trailing slash (the root stays "/"). */
function normalize(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

/** Whether `href` is the page at `pathname`. */
export function isCurrentNav(pathname: string, href: string): boolean {
  return normalize(pathname) === normalize(href);
}

/** The `aria-current` value for a navigation link. */
export function navAriaCurrent(
  pathname: string,
  href: string,
  sectionActive: boolean,
): "page" | "true" | undefined {
  if (isCurrentNav(pathname, href)) return "page";
  return sectionActive ? "true" : undefined;
}
