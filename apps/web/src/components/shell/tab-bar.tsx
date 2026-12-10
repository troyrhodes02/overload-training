"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { navAriaCurrent } from "@/lib/navigation/current";
import { tourAnchor } from "@/lib/tour/steps";
import type { ShellAccount } from "./shell-account";
import {
  DESTINATIONS,
  destinationFor,
  hidesTabBar,
  navCount,
} from "./nav-items";

/**
 * The phone tab bar (Overload 2.0 A2, design.md §2; `p3w-mw*`): the five
 * destinations in a floating Layered glass pill, below md only. There is no
 * menu button. It steps aside inside a workout (its own header and Log set)
 * and while the on-screen keyboard is open. While visible it sets
 * `data-tabbar="visible"`, which globals.css turns into `--tabbar-space` so
 * pinned thumb-reach bars and the page end sit above it.
 */
export function TabBar({ account }: { account: ShellAccount }) {
  const pathname = usePathname();
  const current = destinationFor(pathname);
  const keyboardOpen = useKeyboardOpen();
  const hidden = hidesTabBar(pathname) || keyboardOpen;

  return (
    <nav
      aria-label="Primary"
      data-tabbar={hidden ? "hidden" : "visible"}
      // Hidden means gone for assistive tech and the keyboard too.
      inert={hidden}
      {...tourAnchor("nav-tabs")}
      className={cn(
        "fixed inset-x-3 z-30 md:hidden",
        "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]",
        // Design §8: a 160 ms exit and a 200 ms return; none under Reduce Motion.
        "transition-[transform,opacity] motion-reduce:transition-none",
        hidden
          ? "pointer-events-none translate-y-[150%] opacity-0 duration-160 ease-exit"
          : "duration-200 ease-standard",
      )}
    >
      <ul className="glass layered-float mx-auto flex h-16 max-w-md items-center justify-between rounded-full px-1.5">
        {DESTINATIONS.map((d) => {
          const Icon = d.icon;
          const active = current === d.id;
          const count = navCount(d.href, account.socialCounts);
          return (
            <li key={d.id} className="flex-1">
              <Link
                href={d.href}
                aria-current={
                  active ? navAriaCurrent(pathname, d.href, true) : undefined
                }
                className={cn(
                  "relative mx-auto flex h-13 min-w-11 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[12px] leading-[14px] font-medium",
                  active
                    ? "bg-accent-soft text-accent-text"
                    : "text-text-secondary hover:text-foreground",
                )}
              >
                <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                <span>{d.label}</span>
                {count > 0 ? (
                  <span className="absolute top-1 right-[calc(50%-1.375rem)] inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground tabular-nums">
                    {count > 99 ? "99+" : count}
                    <span className="sr-only"> new</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Whether the on-screen keyboard is up: the visual viewport is much shorter
 * than the layout viewport (a 150 px margin ignores browser chrome changes).
 */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    // Scaled back by the zoom, so pinch-zooming is not mistaken for it.
    const check = () =>
      setOpen(window.innerHeight - vv.height * vv.scale > 150);
    check();
    vv.addEventListener("resize", check);
    return () => vv.removeEventListener("resize", check);
  }, []);
  return open;
}
