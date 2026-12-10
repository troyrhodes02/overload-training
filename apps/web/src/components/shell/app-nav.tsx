"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings } from "lucide-react";
import { OverloadLockup } from "@/components/brand/overload-lockup";
import { PlaceholderAvatar } from "@/components/layered/avatar";
import { cn } from "@/lib/utils";
import { navAriaCurrent } from "@/lib/navigation/current";
import { tourAnchor } from "@/lib/tour/steps";
import type { ShellAccount } from "./shell-account";
import {
  ADMIN_LINK,
  DESTINATIONS,
  HELP_LINK,
  SETTINGS_LINK,
  WHATS_NEW_LINK,
  destinationFor,
  isHelpPath,
  isSubActive,
  navCount,
  type NavLink,
} from "./nav-items";

function Count({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="ml-auto inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground tabular-nums">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> new</span>
    </span>
  );
}

function displayName(a: ShellAccount): string {
  return (
    [a.firstName, a.lastName]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(" ") || (a.username ? `@${a.username}` : a.email)
  );
}

/**
 * The md+ navigation (Overload 2.0 A2, design.md §3–§4; `p3w-d*`,
 * `p3x-navs-*`). md to lg: a 96 px icon rail — the mark, the five
 * destinations, Help and the account avatar. lg+: a 248 px sidebar — the
 * lockup, the five destinations with the active one's sub-pages, then Help &
 * guides, What's New, Admin (allowlisted only; requireAdmin() is the check)
 * and the account row with the Settings gear. Below md it renders nothing;
 * the phone tab bar holds the destinations.
 */
export function AppNav({
  account,
  isAdmin,
}: {
  account: ShellAccount;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  // On Help & guides the footer item is the active one, not You (A5 §10.1).
  const current = isHelpPath(pathname) ? null : destinationFor(pathname);
  const footer: NavLink[] = [
    HELP_LINK,
    WHATS_NEW_LINK,
    ...(isAdmin ? [ADMIN_LINK] : []),
  ];

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "hidden md:flex md:flex-col",
        "md:sticky md:top-0 md:h-dvh md:w-24 md:shrink-0 md:border-r md:border-edge lg:w-62",
      )}
    >
      <div className="flex h-16 items-center justify-center px-5 lg:justify-start">
        <span className="hidden lg:block">
          <OverloadLockup size="sm" />
        </span>
        <span className="lg:hidden">
          <OverloadLockup size="sm" markOnly />
        </span>
      </div>

      <div className="-mt-1 flex-1 overflow-y-auto px-3 pt-1 pb-3">
        <ul className="flex flex-col gap-1">
          {DESTINATIONS.map((d) => {
            const Icon = d.icon;
            const active = current === d.id;
            const count = navCount(d.href, account.socialCounts);
            return (
              <li key={d.id}>
                <Link
                  href={d.href}
                  aria-current={
                    active ? navAriaCurrent(pathname, d.href, true) : undefined
                  }
                  {...(d.tourAnchor ? tourAnchor(d.tourAnchor) : {})}
                  className={cn(
                    "relative flex min-h-11 items-center rounded-control text-[15px] font-medium",
                    "flex-col justify-center gap-1 px-1 py-2 text-[12px] lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-[15px]",
                    active
                      ? "bg-accent-soft text-accent-text"
                      : "text-text-secondary hover:bg-surface-raised hover:text-foreground",
                  )}
                >
                  <Icon
                    aria-hidden
                    className="size-5 shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>{d.label}</span>
                  <span className="absolute top-1 right-3 lg:static lg:ml-auto">
                    <Count n={count} />
                  </span>
                </Link>
                {active && d.children ? (
                  <ul className="mt-1 mb-2 ml-6 hidden flex-col gap-0.5 border-l border-edge pl-3 lg:flex">
                    {d.children.map((c) => {
                      const on = isSubActive(
                        pathname,
                        c.href,
                        d.children ?? [],
                      );
                      return (
                        <li key={c.href}>
                          <Link
                            href={c.href}
                            aria-current={
                              on
                                ? navAriaCurrent(pathname, c.href, true)
                                : undefined
                            }
                            {...(c.tourAnchor ? tourAnchor(c.tourAnchor) : {})}
                            className={cn(
                              "flex min-h-11 items-center gap-2 rounded-control px-2.5 text-[14px]",
                              on
                                ? "font-semibold text-foreground"
                                : "text-text-secondary hover:text-foreground",
                            )}
                          >
                            <span>{c.label}</span>
                            <Count n={navCount(c.href, account.socialCounts)} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="space-y-1 border-t border-edge p-3">
        {footer.map((l) => {
          const Icon = l.icon;
          const help = l === HELP_LINK;
          const on = help
            ? isHelpPath(pathname)
            : pathname === l.href || pathname.startsWith(`${l.href}/`);
          return (
            <Link
              key={l.href}
              href={l.href}
              // "page" on the link's own page; "true" on its pages below it,
              // as the destinations' sub-pages do.
              aria-current={
                on ? navAriaCurrent(pathname, l.href, true) : undefined
              }
              title={l.label}
              {...(l.tourAnchor ? tourAnchor(l.tourAnchor) : {})}
              className={cn(
                "flex min-h-11 items-center justify-center gap-3 rounded-control px-3 text-[14px] lg:justify-start",
                // Help & guides takes the destinations' accent-soft fill
                // (RD-A5-83); What's New and Admin keep their quiet state.
                on && help && "bg-accent-soft font-medium text-accent-text",
                on && !help && "text-foreground",
                !on &&
                  "text-text-secondary hover:bg-surface-raised hover:text-foreground",
                // The rail shows Help only; the sidebar shows them all.
                l !== HELP_LINK && "hidden lg:flex",
              )}
            >
              <Icon
                aria-hidden
                className="size-5 shrink-0"
                strokeWidth={1.75}
              />
              <span className="sr-only lg:not-sr-only">{l.label}</span>
            </Link>
          );
        })}
        <div className="flex items-center justify-center gap-2 pt-1 lg:justify-start">
          <Link
            href="/you"
            aria-label={`You: ${displayName(account)}`}
            title="You"
            className="flex min-w-0 flex-1 items-center justify-center gap-3 rounded-control p-1 hover:bg-surface-raised lg:justify-start"
          >
            <PlaceholderAvatar size={36} />
            <span className="hidden min-w-0 lg:block">
              <span className="block truncate text-[14px] font-medium">
                {displayName(account)}
              </span>
              {account.username ? (
                <span className="block truncate text-[12px] text-text-secondary">
                  @{account.username}
                </span>
              ) : null}
            </span>
          </Link>
          <Link
            href={SETTINGS_LINK.href}
            aria-label="Settings"
            title="Settings"
            // The tours' Settings and Profile & privacy steps point here from
            // 1024 px, where You draws no gear (Overload 2.0 B, RD-B-78).
            {...tourAnchor("nav-settings")}
            className="hidden size-11 shrink-0 place-items-center rounded-full text-text-secondary hover:bg-surface-raised hover:text-foreground lg:grid"
          >
            <Settings aria-hidden className="size-5" strokeWidth={1.75} />
          </Link>
        </div>
      </div>
    </nav>
  );
}
