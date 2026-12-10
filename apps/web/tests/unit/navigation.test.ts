import fs from "node:fs";
import path from "node:path";
import { destinationIcons, icons } from "@overload/shared/design/icons";
import {
  ADMIN_LINK,
  DESTINATIONS,
  HELP_LINK,
  SETTINGS_LINK,
  WHATS_NEW_LINK,
  destinationFor,
  hidesTabBar,
  isSubActive,
  navCount,
} from "@/components/shell/nav-items";

/**
 * Overload 2.0 A2 (design.md §1–§4): five destinations in one order on every
 * width, every existing route owned by exactly one of them, the phone tab bar
 * that steps aside in a workout, the sidebar's sub-pages, and the pages the
 * old navigation sheet held now reachable from Settings.
 */
const SRC = path.join(process.cwd(), "src");
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8");
const pascal = (kebab: string) =>
  kebab.replace(/(^|-)([a-z0-9])/g, (_m, _d, c: string) => c.toUpperCase());

describe("the five destinations", () => {
  it("Today, History, Plan, Goals, You — in that order, at their URLs", () => {
    expect(DESTINATIONS.map((d) => [d.id, d.href, d.label])).toEqual([
      ["today", "/", "Today"],
      ["history", "/history", "History"],
      ["plan", "/plan", "Plan"],
      ["goals", "/goals", "Goals"],
      ["you", "/you", "You"],
    ]);
  });

  it("uses the shared icon map's icons (design.md §6)", () => {
    expect(DESTINATIONS.map((d) => d.icon.displayName)).toEqual(
      destinationIcons.map((c) => pascal(icons[c].lucide)),
    );
  });

  it("Plan holds Plan library, Exercises and Gyms; You holds Profile, Friends and Shared", () => {
    const sub = (id: string) =>
      DESTINATIONS.find((d) => d.id === id)?.children?.map((c) => [
        c.href,
        c.label,
      ]);
    expect(sub("plan")).toEqual([
      ["/plan", "Plan library"],
      ["/exercises", "Exercises"],
      ["/gyms", "Gyms"],
    ]);
    expect(sub("you")).toEqual([
      ["/you", "Profile"],
      ["/people", "Friends"],
      ["/shared", "Shared"],
    ]);
  });

  it("the sidebar's bottom links: Help, What's New, Settings, and Admin", () => {
    expect(HELP_LINK.href).toBe("/you/help");
    expect(WHATS_NEW_LINK.href).toBe("/settings/whats-new");
    expect(SETTINGS_LINK.href).toBe("/settings");
    expect(ADMIN_LINK.href).toBe("/admin");
  });
});

describe("every route belongs to exactly one destination", () => {
  it.each([
    ["/", "today"],
    ["/log/abc", "today"],
    ["/log/start", "today"],
    ["/history", "history"],
    ["/history/2026-12-01", "history"],
    ["/cards/workout/x", "history"],
    ["/plan", "plan"],
    ["/plan/new", "plan"],
    ["/plan/import", "plan"],
    ["/exercises", "plan"],
    ["/exercises/abc", "plan"],
    ["/gyms", "plan"],
    ["/goals", "goals"],
    ["/goals/abc", "goals"],
    ["/you", "you"],
    ["/people", "you"],
    ["/people/sam", "you"],
    ["/shared", "you"],
    ["/share/CODE", "you"],
    ["/settings", "you"],
    ["/settings/billing", "you"],
    ["/settings/whats-new", "you"],
    ["/feedback", "you"],
  ])("%s → %s", (pathname, id) => {
    expect(destinationFor(pathname)).toBe(id);
  });

  it("a page outside the five (Admin, Help) marks none", () => {
    expect(destinationFor("/admin")).toBeNull();
    expect(destinationFor("/support")).toBeNull();
    expect(destinationFor("/help")).toBeNull();
  });

  it("prefixes match whole segments only", () => {
    expect(destinationFor("/plans")).toBeNull();
    expect(destinationFor("/goalsx")).toBeNull();
  });

  it("the longest sub-page wins (Plan library is not active on Gyms)", () => {
    const plan = DESTINATIONS.find((d) => d.id === "plan")!.children!;
    expect(isSubActive("/gyms", "/gyms", plan)).toBe(true);
    expect(isSubActive("/plan/new", "/plan", plan)).toBe(true);
    expect(isSubActive("/gyms", "/plan", plan)).toBe(false);
  });
});

describe("counts", () => {
  const counts = { pendingInvitations: 2, incomingRequests: 3 };
  it("You shows both; Friends the requests; Shared the invitations", () => {
    expect(navCount("/you", counts)).toBe(5);
    expect(navCount("/people", counts)).toBe(3);
    expect(navCount("/shared", counts)).toBe(2);
    expect(navCount("/plan", counts)).toBe(0);
  });
  it("a failed count read shows nothing", () => {
    expect(navCount("/you", undefined)).toBe(0);
  });
});

describe("the phone tab bar (design.md §2)", () => {
  const bar = read("components/shell/tab-bar.tsx");

  it("steps aside inside a workout only", () => {
    expect(hidesTabBar("/log/abc")).toBe(true);
    expect(hidesTabBar("/")).toBe(false);
    expect(hidesTabBar("/history")).toBe(false);
  });

  it("is phone-only, labelled, glass, and marks the current tab", () => {
    expect(bar).toMatch(/md:hidden/);
    expect(bar).toMatch(/aria-label="Primary"/);
    // "page" on the exact page, "true" anywhere else inside the destination,
    // from the navigation's one helper (A6 spec §10.1 item 3).
    expect(bar).toMatch(/navAriaCurrent\(pathname, d\.href, true\)/);
    expect(bar).toMatch(/\bglass\b/);
    expect(bar).toMatch(/env\(safe-area-inset-bottom\)/);
    // A hidden bar is gone for the keyboard and assistive tech (inert).
    expect(bar).toMatch(/inert=\{hidden\}/);
  });

  it("pinned bars and the page end sit above it (--tabbar-space)", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/:root:has\(\[data-tabbar="visible"\]\)/);
    expect(read("components/shell/app-shell.tsx")).toMatch(
      /var\(--tabbar-space\)/,
    );
    const files = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) return files(full);
        return /\.(ts|tsx)$/.test(e.name) ? [full] : [];
      });
    const offenders = files(SRC)
      .filter((f) =>
        /fixed inset-x-0 bottom-0\b/.test(fs.readFileSync(f, "utf8")),
      )
      .map((f) => path.relative(process.cwd(), f));
    expect(offenders).toEqual([]);
  });
});

describe("the md+ rail and sidebar (design.md §3–§4)", () => {
  const nav = read("components/shell/app-nav.tsx");
  it("hidden below md; a 96 px rail at md and a 248 px sidebar at lg", () => {
    expect(nav).toContain('"hidden md:flex md:flex-col"');
    expect(nav).toMatch(/md:w-24/);
    expect(nav).toMatch(/lg:w-62/);
  });
  it("Admin only for an allowlisted account", () => {
    expect(nav).toMatch(/isAdmin \? \[ADMIN_LINK\] : \[\]/);
  });
  it("the rail's avatar link has a name (its text is hidden below lg)", () => {
    expect(nav).toMatch(/aria-label=\{`You: \$\{displayName\(account\)\}`\}/);
  });
});

describe("the pages the old sheet held stay reachable (design.md §1)", () => {
  it("Settings links Plan & Billing, What's New, Help, feedback, Admin, and sign-out", () => {
    // Overload 2.0 A4 (RD-A4-17): the grouped list replaced the links card.
    const list = read("components/settings/settings-list.tsx");
    for (const href of [
      "/settings/billing",
      "/settings/whats-new",
      "/you/help",
      "/feedback",
      "/admin",
    ]) {
      expect(list).toContain(`"${href}"`);
    }
    expect(list).toMatch(/signOutAction/);
    expect(list).toMatch(/g\.id !== "admin" \|\| isAdmin/);
    expect(read("app/(app)/settings/page.tsx")).toMatch(
      /isAdmin=\{isAdminUserId\(account\.userId\)\}/,
    );
  });

  it("You has Help, Settings, Friends and Shared; Plan lists Exercises and Gyms", () => {
    // Overload 2.0 B (spec §10.1): the page renders the profile parts; the
    // "?" and the gear are its header row, Friends and Shared its two rows
    // (and, from 768 px, the side column's two cards). Whitespace-tolerant,
    // so a reformat never fails it; the names and props stay exact.
    const you = read("app/(app)/you/page.tsx");
    expect(you).toMatch(/<ProfileTopBar\s+me=\{\s*profile\s*\}\s*\/>/);
    expect(you).toMatch(/<InboxRows\s+data=\{\s*inbox\s*\}[\s/>]/);
    expect(you).toMatch(/<SideCards\s+data=\{\s*inbox\s*\}\s*\/>/);
    const header = read("components/profile/profile-header.tsx");
    expect(header).toMatch(/href\s*=\s*"\/you\/help"/);
    expect(header).toMatch(/href\s*=\s*"\/settings"/);
    // From 1024 px You draws no gear (RD-B-78): the sidebar's is there.
    expect(read("components/shell/nav-items.ts")).toMatch(
      /SETTINGS_LINK\s*:\s*NavLink\s*=\s*\{\s*href\s*:\s*"\/settings"/,
    );
    const rows = read("components/profile/inbox-rows.tsx");
    expect(rows).toMatch(/\bFRIENDS_HREF\s*=\s*"\/people"/);
    expect(rows).toMatch(/\bSHARED_HREF\s*=\s*"\/shared"/);
    expect(rows).toMatch(/href\s*=\s*\{\s*FRIENDS_HREF\s*\}/);
    expect(rows).toMatch(/href\s*=\s*\{\s*SHARED_HREF\s*\}/);
    const side = read("components/profile/side-cards.tsx");
    expect(side).toMatch(/href\s*:\s*FRIENDS_HREF\b/);
    expect(side).toMatch(/href\s*:\s*SHARED_HREF\b/);
    const resources = read("components/plan/training-resources.tsx");
    expect(resources).toContain('href: "/exercises"');
    expect(resources).toContain('href: "/gyms"');
    // Both branches: a new account with no block reaches them too (A2 review).
    expect(
      read("app/(app)/plan/page.tsx").match(/<TrainingResources \/>/g),
    ).toHaveLength(2);
  });

  it("the shell renders no menu sheet and no account menu", () => {
    const shell = read("components/shell/app-shell.tsx");
    expect(shell).not.toMatch(/MobileNav|AccountMenu/);
    expect(shell).toMatch(/<TabBar account=\{account\} \/>/);
    expect(
      fs.existsSync(path.join(SRC, "components/shell/mobile-nav.tsx")),
    ).toBe(false);
  });
});
