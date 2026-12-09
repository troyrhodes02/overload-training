import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import {
  HELP_ARTICLES,
  PURCHASE_ROUTE,
  articlesFor,
} from "@overload/shared/help/catalog";
import {
  HELP_DESTINATIONS,
  HELP_DESTINATION_IDS,
  destinationOn,
  destinationParams,
  isHelpDestinationId,
  resolveDeepLink,
  resolveDestination,
} from "@overload/shared/help/destinations";
import { PLAN_ROOT_COPY } from "@overload/shared/plan/plan-root";
import { onPlatform } from "@overload/shared/help/types";
import type { HelpPlatform } from "@overload/shared/help/types";
import {
  PRIVACY_POLICY_PATH,
  PRIVACY_POLICY_URL,
} from "@overload/shared/legal/privacy";
import { PUBLIC_SITE_ORIGIN } from "@overload/shared/site/origin";

/**
 * Overload 2.0 A5 (spec §8.5, §15 `help-destinations.test.ts`; RD-A5-44,
 * RD-A5-45): every Help destination names a screen that exists in the app it
 * opens, iPhone never gets a purchase path, the external Privacy Policy is
 * the shipped one, and every article's links resolve with no context.
 */

const ROOT = join(__dirname, "..", "..", "..", "..");
const WEB_APP = join(ROOT, "apps", "web", "src", "app");
const MOBILE_APP = join(ROOT, "apps", "mobile", "src", "app");

/**
 * Web routes Help names that a later A5 PR adds (RD-A5-56). Each must not
 * exist yet; the PR that adds it removes it from this list. A5 PR 2 added
 * `/you/help` (used by `helpTours`), so none is planned now.
 */
const PLANNED_WEB_ROUTES: string[] = [];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const isGroup = (s: string) => /^\(.*\)$/.test(s);

/** The web app's pages as segment lists (route groups dropped, no api). */
function webRoutes(): string[][] {
  return walk(WEB_APP)
    .filter((f) => /[\\/]page\.(tsx|ts)$/.test(f))
    .map((f) => relative(WEB_APP, f).split(sep).slice(0, -1))
    .filter((segs) => segs[0] !== "api")
    .map((segs) => segs.filter((s) => !isGroup(s) && !s.startsWith("@")));
}

/** The iPhone app's screens as segment lists (groups dropped, index → parent). */
function mobileRoutes(): string[][] {
  return walk(MOBILE_APP)
    .filter((f) => /\.tsx$/.test(f))
    .map((f) =>
      relative(MOBILE_APP, f)
        .replace(/\.tsx$/, "")
        .split(sep),
    )
    .filter(
      (segs) => !/^(_layout|\+not-found|\+html)$/.test(segs[segs.length - 1]),
    )
    .map((segs) =>
      segs[segs.length - 1] === "index" ? segs.slice(0, -1) : segs,
    )
    .map((segs) => segs.filter((s) => !isGroup(s)));
}

const isDynamic = (s: string) => /^\[.+\]$/.test(s);

/** `/history/exercises/{exerciseId}?x=y#z` as segments, query and hash dropped. */
function pathSegments(path: string): string[] {
  return path.split(/[?#]/)[0].split("/").filter(Boolean);
}

/** A static segment matches only itself; `{x}` matches a dynamic segment. */
function routeExists(routes: string[][], path: string): boolean {
  const want = pathSegments(path);
  return routes.some(
    (segs) =>
      segs.length === want.length &&
      segs.every((s, i) =>
        /^\{.+\}$/.test(want[i]) ? isDynamic(s) : s === want[i],
      ),
  );
}

const WEB = webRoutes();
const IOS = mobileRoutes();

describe("the route walk itself", () => {
  it("finds known screens and refuses made-up ones", () => {
    expect(routeExists(WEB, "/")).toBe(true);
    expect(routeExists(WEB, "/privacy")).toBe(true);
    expect(routeExists(WEB, "/log/{workoutId}")).toBe(true);
    expect(routeExists(WEB, "/nope")).toBe(false);
    expect(routeExists(WEB, "/log/today")).toBe(false);
    expect(routeExists(IOS, "/today")).toBe(true);
    expect(routeExists(IOS, "/workout/{workoutId}")).toBe(true);
    expect(routeExists(IOS, "/more/nope")).toBe(false);
  });
});

describe("route destinations (spec §8.5)", () => {
  const routes = HELP_DESTINATION_IDS.filter(
    (id) => HELP_DESTINATIONS[id].kind === "route",
  );

  it.each(routes)("%s opens a web screen that exists", (id) => {
    const web = HELP_DESTINATIONS[id].web;
    if (web === null) return;
    if (PLANNED_WEB_ROUTES.includes(`/${pathSegments(web).join("/")}`)) return;
    expect([id, web, routeExists(WEB, web)]).toEqual([id, web, true]);
  });

  it.each(routes)(
    "%s opens an iPhone screen that exists, never a purchase path",
    (id) => {
      const ios = HELP_DESTINATIONS[id].ios;
      if (ios === null) return;
      expect([id, ios, routeExists(IOS, ios)]).toEqual([id, ios, true]);
      expect([id, PURCHASE_ROUTE.test(ios)]).toEqual([id, false]);
    },
  );

  it("the planned web routes do not exist yet (remove each when its PR lands)", () => {
    for (const path of PLANNED_WEB_ROUTES) {
      expect([path, routeExists(WEB, path)]).toEqual([path, false]);
    }
  });

  it("a destination with no iPhone route resolves to nothing there", () => {
    // None is web-only since plan import left the catalogue (RD-A5-69); the
    // rule stays pinned for the next one.
    for (const id of HELP_DESTINATION_IDS) {
      if (HELP_DESTINATIONS[id].ios !== null) continue;
      expect([id, resolveDestination(id, "ios")]).toEqual([id, null]);
    }
  });

  it("the shared-workout row keeps its shipped name on both clients", () => {
    expect(HELP_DESTINATIONS.openShared.label).toBe(PLAN_ROOT_COPY.openShared);
    expect(PLAN_ROOT_COPY.openShared).toBe("Open a shared workout");
  });

  it("parameters appear in both templates as {param}", () => {
    for (const id of HELP_DESTINATION_IDS) {
      for (const pl of ["web", "ios"] as const) {
        const t = HELP_DESTINATIONS[id][pl];
        if (t === null) continue;
        const named = [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
        expect([id, pl, named]).toEqual([
          id,
          pl,
          [...destinationParams(id)].sort(),
        ]);
      }
    }
  });
});

describe("the external destination (RD-A5-44)", () => {
  it("privacyPolicy is the shipped policy on both clients", () => {
    const d = HELP_DESTINATIONS.privacyPolicy;
    expect(d.kind).toBe("external");
    expect(d.web).toBe(PRIVACY_POLICY_PATH);
    expect(d.ios).toBe(PRIVACY_POLICY_URL);
    expect(routeExists(WEB, d.web!)).toBe(true);
  });

  it("every external destination is an https page on the public site", () => {
    expect(PUBLIC_SITE_ORIGIN).toMatch(/^https:\/\//);
    for (const id of HELP_DESTINATION_IDS) {
      const d = HELP_DESTINATIONS[id];
      if (d.kind !== "external") continue;
      expect(routeExists(WEB, d.web)).toBe(true);
      expect(d.ios.startsWith(`${PUBLIC_SITE_ORIGIN}/`)).toBe(true);
      expect(PURCHASE_ROUTE.test(d.web) || PURCHASE_ROUTE.test(d.ios)).toBe(
        false,
      );
    }
  });
});

describe("article links (RD-A5-45)", () => {
  it("every link names a known destination and a parameterised one has a fallback", () => {
    for (const a of HELP_ARTICLES) {
      for (const link of a.deepLinks) {
        expect([a.id, isHelpDestinationId(link.destination)]).toEqual([
          a.id,
          true,
        ]);
        if (destinationParams(link.destination).length > 0) {
          expect([a.id, link.fallbackDestination !== undefined]).toEqual([
            a.id,
            true,
          ]);
        }
      }
    }
  });

  const contexts: [string, HelpPlatform, { public?: boolean }][] = [
    ["web", "web", {}],
    ["iPhone", "ios", {}],
    ["the public web", "web", { public: true }],
  ];

  it.each(contexts)(
    "every article's links resolve with no context on %s",
    (_name, platform, context) => {
      for (const a of articlesFor(platform)) {
        for (const link of a.deepLinks) {
          const r = resolveDeepLink(link, platform, context);
          const promised =
            destinationOn(link.destination, platform) ||
            (link.fallbackDestination !== undefined &&
              destinationOn(link.fallbackDestination, platform));
          if (!promised) continue;
          expect([a.id, r !== null]).toEqual([a.id, true]);
          expect([a.id, /\{\w+\}/.test(r!.href)]).toEqual([a.id, false]);
          expect(r!.label.length).toBeGreaterThan(0);
        }
      }
    },
  );

  it("names the links the spec promises", () => {
    const first = (id: string, pl: HelpPlatform, ctx = {}) => {
      const a = HELP_ARTICLES.find((x) => x.id === id)!;
      return resolveDeepLink(a.deepLinks[0], pl, ctx);
    };
    for (const id of ["why-deload", "hold-trend-flat"]) {
      expect(first(id, "web", { public: true })?.destination).toBe(
        "historyExercises",
      );
      expect(first(id, "ios")?.destination).toBe("historyExercises");
      expect(
        first(id, "web", { exerciseId: "e1", exerciseName: "Bench Press" }),
      ).toMatchObject({
        destination: "exerciseHistory",
        href: "/history/exercises/e1",
      });
    }
    for (const pl of ["web", "ios"] as const) {
      expect(first("what-overload-keeps", pl)).toMatchObject({
        destination: "privacyPolicy",
        external: true,
      });
    }
    // The fallback is labelled as what it opens, never "Open your workout"
    // when there is none (RD-A5-73).
    expect(
      first("log-your-first-workout", "web", { public: true }),
    ).toMatchObject({
      destination: "today",
      href: "/",
      label: "Open Today",
    });
    expect(
      first("log-your-first-workout", "ios", { workoutId: "w1" }),
    ).toMatchObject({ destination: "workout", href: "/workout/w1" });
  });

  it("the public web never fills a parameter", () => {
    expect(
      resolveDestination("exerciseHistory", "web", {
        public: true,
        exerciseId: "e1",
        exerciseName: "Squat",
      }),
    ).toBeNull();
    expect(
      resolveDestination("workout", "web", { public: true, workoutId: "w1" }),
    ).toBeNull();
  });

  it("no iPhone article links to a web-only destination without a fallback there", () => {
    for (const a of HELP_ARTICLES.filter((x) => onPlatform(x, "ios"))) {
      for (const link of a.deepLinks) {
        const r = resolveDeepLink(link, "ios", {});
        if (r) expect(PURCHASE_ROUTE.test(r.href)).toBe(false);
      }
    }
  });
});
