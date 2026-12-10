"use client";

import type { MouseEvent } from "react";

/** The id of the page's one `main` landmark, the skip link's target. */
export const MAIN_ID = "main";

/**
 * "Skip to content" (Overload 2.0 A6, spec §10.1 item 1; design §10;
 * RD-A6-20): the first focusable element of the signed-in shell and the
 * public frame. Visually hidden until it takes keyboard focus, then a
 * `surfaceRaised` pill at the top left, 44 high, with the focus outline.
 * Activating it moves focus to `main#main`, so the next Tab starts inside the
 * page, past the navigation. `main` is focusable only for that move: the link
 * sets `tabindex="-1"` on it just before focusing it and removes it when
 * `main` loses focus, so a click inside the page never focuses the landmark
 * (RD-A6-104).
 */
export function SkipLink() {
  function skip(e: MouseEvent<HTMLAnchorElement>) {
    const main = document.getElementById(MAIN_ID);
    if (!main) return;
    // Focus the landmark directly (focus also scrolls it into view), so the
    // move does not depend on the browser's fragment-navigation focus rules.
    e.preventDefault();
    main.setAttribute("tabindex", "-1");
    main.addEventListener("blur", () => main.removeAttribute("tabindex"), {
      once: true,
    });
    main.focus();
  }
  return (
    <a
      href={`#${MAIN_ID}`}
      onClick={skip}
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-surface-raised focus:px-4 focus:text-[15px] focus:font-medium focus:text-foreground focus:shadow-float"
    >
      Skip to content
    </a>
  );
}
