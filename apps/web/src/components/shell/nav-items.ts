import {
  BuildingComplex,
  CalendarRange,
  CircleQuestionMark,
  CircleUserRound,
  Dumbbell,
  Inbox,
  Library,
  RotateCcwClock,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { TourAnchor } from "@/lib/tour/steps";

/**
 * The app's navigation model (Overload 2.0 A2; design.md §1). Five
 * destinations in the same order on every client — Today, History, Plan,
 * Goals, You — rendered three ways: the phone tab bar (below md), the tablet
 * rail (md to lg) and the desktop sidebar (lg+), which also lists each
 * destination's sub-pages. Icons come from the shared icon map
 * (@overload/shared/design/icons). Every existing URL is unchanged; each
 * belongs to exactly one destination (`destinationFor`).
 */
export type NavLink = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The onboarding tour's anchor for this link (sidebar / tab bar). */
  tourAnchor?: TourAnchor;
};

export type DestinationId = "today" | "history" | "plan" | "goals" | "you";

export type Destination = NavLink & {
  id: DestinationId;
  /** Sub-pages, shown under the active destination in the desktop sidebar. */
  children?: readonly NavLink[];
  /** Other URL prefixes that belong to this destination. */
  owns?: readonly string[];
};

export const DESTINATIONS: readonly Destination[] = [
  { id: "today", href: "/", label: "Today", icon: Sun, owns: ["/log"] },
  {
    id: "history",
    href: "/history",
    label: "History",
    icon: RotateCcwClock,
    tourAnchor: "nav-history",
    // Progress cards are made from logged workouts and records.
    owns: ["/cards"],
  },
  {
    id: "plan",
    href: "/plan",
    label: "Plan",
    icon: CalendarRange,
    tourAnchor: "nav-plan",
    owns: ["/exercises", "/gyms"],
    children: [
      { href: "/plan", label: "Plan library", icon: Library },
      {
        href: "/exercises",
        label: "Exercises",
        icon: Dumbbell,
      },
      {
        href: "/gyms",
        label: "Gyms",
        icon: BuildingComplex,
      },
    ],
  },
  {
    id: "goals",
    href: "/goals",
    label: "Goals",
    icon: Target,
  },
  {
    id: "you",
    href: "/you",
    label: "You",
    icon: CircleUserRound,
    owns: ["/people", "/shared", "/share", "/settings", "/feedback"],
    children: [
      { href: "/you", label: "Profile", icon: CircleUserRound },
      { href: "/people", label: "Friends", icon: Users },
      { href: "/shared", label: "Shared", icon: Inbox },
    ],
  },
];

/**
 * The desktop sidebar's bottom links (design.md §4). Help & guides opens the
 * in-app Help & Learning Center (Overload 2.0 A5, spec §10.1).
 */
export const HELP_LINK: NavLink = {
  href: "/you/help",
  label: "Help & guides",
  icon: CircleQuestionMark,
  // The tours' Help & guides step points here on the rail and sidebar.
  tourAnchor: "nav-help",
};
export const WHATS_NEW_LINK: NavLink = {
  href: "/settings/whats-new",
  label: "What's New",
  icon: Sparkles,
};
export const SETTINGS_LINK: NavLink = {
  href: "/settings",
  label: "Settings",
  icon: Settings,
};
/** Shown only when the server resolved the account as an admin. */
export const ADMIN_LINK: NavLink = {
  href: "/admin",
  label: "Admin",
  icon: Shield,
};

function under(pathname: string, prefix: string): boolean {
  return prefix === "/"
    ? pathname === "/"
    : pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Whether a page is the in-app Help & guides (A5 spec §10.1): the sidebar and
 * rail mark Help & guides active there and no destination, while the phone
 * tab bar marks You, which owns `/you`.
 */
export function isHelpPath(pathname: string): boolean {
  return under(pathname, HELP_LINK.href);
}

/** The destination the current page belongs to (exactly one, or none). */
export function destinationFor(pathname: string): DestinationId | null {
  for (const d of DESTINATIONS) {
    if (d.id === "today") {
      if (pathname === "/" || (d.owns ?? []).some((p) => under(pathname, p)))
        return d.id;
      continue;
    }
    if (
      under(pathname, d.href) ||
      (d.owns ?? []).some((p) => under(pathname, p))
    )
      return d.id;
  }
  return null;
}

/**
 * Whether a sub-page link is the current page: the longest matching link of
 * its destination wins, so Plan library (`/plan`) is not active on `/gyms`.
 */
export function isSubActive(
  pathname: string,
  href: string,
  siblings: readonly NavLink[],
): boolean {
  if (!under(pathname, href)) return false;
  return !siblings.some(
    (s) => s.href.length > href.length && under(pathname, s.href),
  );
}

/** Routes where the phone tab bar steps aside: the workout has its own bar. */
export function hidesTabBar(pathname: string): boolean {
  return under(pathname, "/log");
}

/** The social counts a destination or sub-page shows (0 shows nothing). */
export function navCount(
  href: string,
  counts?: { pendingInvitations: number; incomingRequests: number },
): number {
  if (!counts) return 0;
  if (href === "/you")
    return counts.pendingInvitations + counts.incomingRequests;
  if (href === "/shared") return counts.pendingInvitations;
  if (href === "/people") return counts.incomingRequests;
  return 0;
}
