/**
 * Overload 2.0 A2 (design.md §1, §6): the iPhone's five tabs use the shared
 * icon map, and Exercises and Gyms live in the Plan stack (More's routes stay
 * for deep links and older builds).
 */
import fs from "node:fs";
import path from "node:path";
import { destinationIcons, icons } from "@overload/shared/design/icons";
import { gymHref } from "../src/gyms/gym-model";
import { viewHrefIn } from "../src/library/LibraryRoute";

const APP = path.join(__dirname, "..", "src", "app", "(tabs)");
const read = (rel: string) => fs.readFileSync(path.join(APP, rel), "utf8");

describe("tabs", () => {
  it("each tab's SF Symbols come from the shared icon map, in order", () => {
    const layout = read("_layout.tsx");
    const names = [...layout.matchAll(/Trigger name="([a-z]+)"/g)].map(
      (m) => m[1],
    );
    expect(names).toEqual(["today", "history", "plan", "goals", "more"]);
    let at = 0;
    for (const concept of destinationIcons) {
      const { sf, sfSelected } = icons[concept] as {
        sf: string;
        sfSelected?: string;
      };
      const found = layout.indexOf(`"${sf}"`, at);
      expect([concept, found >= 0]).toEqual([concept, true]);
      if (sfSelected) expect(layout).toContain(`selected: "${sfSelected}"`);
      at = found;
    }
  });
});

describe("Plan → Training resources", () => {
  it("Plan has routes for Exercises, Gyms and a gym", () => {
    for (const f of [
      "exercises/index.tsx",
      "gyms/index.tsx",
      "gyms/[gymId].tsx",
    ])
      expect(fs.existsSync(path.join(APP, "plan", f))).toBe(true);
    expect(read("plan/exercises/index.tsx")).toMatch(/stack="plan"/);
    expect(read("plan/gyms/index.tsx")).toMatch(/stack="plan"/);
  });

  it("More's routes stay for deep links and older builds", () => {
    for (const f of ["exercises/index.tsx", "gyms/index.tsx"])
      expect(fs.existsSync(path.join(APP, "more", f))).toBe(true);
  });

  it("links stay in the stack they start in", () => {
    expect(gymHref("g 1", "plan")).toBe("/plan/gyms/g%201");
    expect(gymHref("g1")).toBe("/more/gyms/g1");
    expect(viewHrefIn("plan", "/more/exercises/abc")).toBe(
      "/plan/exercise/abc",
    );
    expect(viewHrefIn("more", "/more/exercises/abc")).toBe(
      "/more/exercises/abc",
    );
  });

  it("You no longer lists Exercises or Gyms", () => {
    const you = read("more/index.tsx");
    expect(you).not.toMatch(/router\.push\("\/more\/exercises"\)/);
    expect(you).not.toMatch(/router\.push\("\/more\/gyms"\)/);
  });
});

describe("Settings (Overload 2.0 A4, RD-A4-16): rows moved, routes kept", () => {
  // Every screen the moved rows open keeps its `more/*` route, so deep links,
  // older builds and the tour still land on it.
  const KEPT = [
    "settings.tsx",
    "profile.tsx",
    "profile-social.tsx",
    "time-zone.tsx",
    "plan.tsx",
    "appearance.tsx",
    "whats-new.tsx",
    // Overload 2.0 A5: a folder now (help/index.tsx), the same /more/help.
    "help.tsx",
    "export.tsx",
    "about.tsx",
    "diagnostics.tsx",
    "delete-account.tsx",
  ];

  // A route is a file (`help.tsx`) or a folder's index (`help/index.tsx`):
  // both answer the same URL.
  const routeExists = (f: string) =>
    fs.existsSync(path.join(APP, "more", f)) ||
    fs.existsSync(path.join(APP, "more", f.replace(/\.tsx$/, ""), "index.tsx"));

  it("every more/* route the Settings rows open still exists", () => {
    for (const f of KEPT) expect([f, routeExists(f)]).toEqual([f, true]);
  });

  it("Settings pushes exactly those routes, and You no longer does", () => {
    const settings = read("more/settings.tsx");
    const pushed = [
      ...settings.matchAll(/router\.push\("\/more\/([a-z-]+)"\)/g),
    ].map((m) => `${m[1]}.tsx`);
    for (const f of pushed) expect(KEPT).toContain(f);
    expect(settings).toContain('router.push("/feedback")');
    const you = read("more/index.tsx");
    for (const gone of [
      "/more/whats-new",
      "/more/about",
      "/more/diagnostics",
      "/feedback",
    ])
      expect(you).not.toContain(`"${gone}"`);
    expect(you).not.toMatch(/signOut|tour\.start/);
  });
});
