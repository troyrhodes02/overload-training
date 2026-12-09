/**
 * The Help catalogue, loaded on demand (Overload 2.0 A5, spec §8.7,
 * RD-A5-52). A contextual help sheet's explanation needs no article text, so
 * the workout and the other screens with a "?" never bundle the 62 articles:
 * the catalogue is a separate chunk, requested when a sheet opens and
 * prefetched once the browser is idle after the screen has rendered. One
 * request per page load; a failed load is forgotten so the next open retries.
 */
export type HelpCatalogModule = typeof import("@/lib/help/web-catalog");

let pending: Promise<HelpCatalogModule> | null = null;

export function loadHelpCatalog(): Promise<HelpCatalogModule> {
  if (!pending) {
    pending = import("@/lib/help/web-catalog").catch((error: unknown) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

/** Warm the chunk when the browser is idle; nothing happens on failure. */
export function prefetchHelpCatalog(): () => void {
  if (typeof window === "undefined") return () => {};
  const run = () => void loadHelpCatalog().catch(() => {});
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1500);
  return () => window.clearTimeout(id);
}

/** Tests only: forget the cached load. */
export function resetHelpCatalogForTests(): void {
  pending = null;
}
