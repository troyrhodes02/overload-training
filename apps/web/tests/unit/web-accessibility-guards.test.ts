import fs from "node:fs";
import path from "node:path";
import { WEB_SRC, walkTs } from "../support/code-roots";

/**
 * Overload 2.0 A6 PR 5, web accessibility (spec §10.1, §15 "Keyboard" guard
 * tests; RD-A6-19 to RD-A6-22, RD-A6-25). Static guards over the web source,
 * so the fixes cannot quietly come undone:
 *
 * - keyboard focus is one global outline (globals.css). A component may not
 *   switch it off with `outline-none` unless it is listed below with its
 *   reason, and may not draw a box-shadow focus ring, which forced-colors
 *   mode removes;
 * - every overlay primitive and the skeleton honour Reduce Motion;
 * - no hand-rolled `backdrop-blur`: translucent bars use the `glass`
 *   utility, which falls back to `glassSolid` under Reduce Transparency;
 * - small controls keep a 44 px hit area.
 */
const rel = (f: string) => path.relative(WEB_SRC, f).replace(/\\/g, "/");
const UI_FILES = [
  ...walkTs(path.join(WEB_SRC, "components")),
  ...walkTs(path.join(WEB_SRC, "app")),
].filter((f) => f.endsWith(".tsx"));
const read = (f: string) => fs.readFileSync(f, "utf8");
const css = read(path.join(WEB_SRC, "app", "globals.css"));

/** Class tokens anywhere in a file (a variant prefix is part of the token). */
function tokens(src: string, re: RegExp): string[] {
  return [...src.matchAll(re)].map((m) => m[0]);
}

/**
 * The only places `outline-none` stays, each with the reason its focus is
 * shown some other way or never needs showing. Counts are exact, so a new
 * use is a deliberate edit here.
 */
const OUTLINE_NONE_ALLOWED: Record<string, { count: number; reason: string }> =
  {
    "components/shell/app-shell.tsx": {
      count: 1,
      reason:
        "main#main: the skip link's target, focused by script only (spec §10.1 item 1)",
    },
    "app/(marketing)/layout.tsx": {
      count: 1,
      reason: "main#main on the public frame: the skip link's target",
    },
    "app/design-system/page.tsx": {
      count: 1,
      reason: "main#main on the gallery: the skip link's target",
    },
    "components/ui/dialog.tsx": {
      count: 1,
      reason:
        "the dialog panel: Radix focuses it by script only when it holds no control",
    },
    "components/tour/tour-overlay.tsx": {
      count: 1,
      reason: "the coach-mark panel: focused by script to read the step",
    },
    "components/help/help-sheet.tsx": {
      count: 2,
      reason:
        "the sheet panel and its title: focus targets set by script (tabIndex −1)",
    },
    "components/today/today-header.tsx": {
      count: 1,
      reason:
        "Today's h1: where focus lands by script when a card above closes (tabIndex −1)",
    },
    "components/logging/exercise-card.tsx": {
      count: 3,
      reason:
        "the card title (tabIndex −1, focused by script), and the set editor's two fields, whose label draws the outline (has-[:focus-visible]:outline-2)",
    },
    "components/history/logged-exercise-list.tsx": {
      count: 1,
      reason:
        "the search field, whose label draws the outline (has-[:focus-visible]:outline-2)",
    },
    "components/help/tour-cards.tsx": {
      count: 1,
      reason:
        "the guided-tours heading: a scroll and focus target (tabIndex −1)",
    },
    "app/forgot-password/forgot-form.tsx": {
      count: 1,
      reason: "the sent heading: focused by script after submit (tabIndex −1)",
    },
    "components/send-feedback/send-feedback-form.tsx": {
      count: 1,
      reason: "the sent heading: focused by script after submit (tabIndex −1)",
    },
  };

describe("web focus (A6 §10.1 item 2)", () => {
  it("globals.css draws one 2 px ring outline at a 2 px offset, Highlight in forced colors", () => {
    expect(css).toMatch(
      /:focus-visible\s*\{\s*outline:\s*2px solid var\(--ring\);\s*outline-offset:\s*2px;\s*\}/,
    );
    expect(css).toMatch(
      /@media \(forced-colors: active\)\s*\{\s*:focus-visible\s*\{\s*outline-color:\s*Highlight;/,
    );
    // The half-opacity outline color on every element is gone.
    expect(css).not.toMatch(/outline-ring\/50/);
  });

  it("no outline-none except the listed focus targets and wrapped fields", () => {
    const found: Record<string, number> = {};
    for (const f of UI_FILES) {
      const n = tokens(
        read(f),
        /(?<![\w-])(?:[\w-]+:)*outline-none(?![\w-])/g,
      ).length;
      if (n > 0) found[rel(f)] = n;
    }
    const allowed = Object.fromEntries(
      Object.entries(OUTLINE_NONE_ALLOWED).map(([f, v]) => [f, v.count]),
    );
    expect(found).toEqual(allowed);
    for (const v of Object.values(OUTLINE_NONE_ALLOWED)) {
      expect(v.reason.length).toBeGreaterThan(20);
    }
  });

  it("every wrapped field's label carries the outline", () => {
    for (const f of [
      "components/logging/exercise-card.tsx",
      "components/history/logged-exercise-list.tsx",
    ]) {
      expect(read(path.join(WEB_SRC, f))).toMatch(
        /has-\[:focus-visible\]:outline-2 has-\[:focus-visible\]:outline-offset-2 has-\[:focus-visible\]:outline-ring/,
      );
    }
  });

  it("no box-shadow focus ring anywhere in the UI (lost in forced colors; half-opacity fails 3:1)", () => {
    const offenders: string[] = [];
    for (const f of UI_FILES) {
      const hits = tokens(
        read(f),
        /(?<![\w-])(?:[\w-]+:)*(?:focus|focus-visible|focus-within|has-\[:focus-visible\]|has-\[:focus\]):(?:ring|ring-offset)(?:-[\w/[\].]+)?(?![\w-])/g,
      );
      if (/ring-ring\/50/.test(read(f))) hits.push("ring-ring/50");
      if (hits.length) offenders.push(`${rel(f)}: ${hits.join(" ")}`);
    }
    expect(offenders).toEqual([]);
  });

  it("the dialog close is focus-visible only and 44 px", () => {
    const dialog = read(path.join(WEB_SRC, "components", "ui", "dialog.tsx"));
    const close = dialog.match(
      /data-slot="dialog-close"\s*className="([^"]+)"/,
    );
    expect(close?.[1]).toContain("size-11");
    expect(close?.[1]).not.toMatch(/(^|\s)focus:/);
  });
});

describe("web targets (A6 §10.1 item 5; RD-A6-25)", () => {
  const ui = (f: string) => read(path.join(WEB_SRC, "components", "ui", f));

  it("Button sm keeps its 36 px look inside a 44 px hit area", () => {
    const button = ui("button.tsx");
    expect(button).toMatch(
      /const HIT_AREA_44 = "relative after:absolute after:-inset-1 after:content-\[''\]";/,
    );
    expect(button).toMatch(/sm: "h-9 px-3\.5 text-sm " \+ HIT_AREA_44,/);
  });

  it("no dialog button drops to 36 px from sm up", () => {
    const offenders = UI_FILES.filter((f) => /\bsm:h-9\b/.test(read(f))).map(
      rel,
    );
    expect(offenders).toEqual([]);
  });

  it("sidebar sub-links and help chips are 44 tall; segmented options take the 44 row", () => {
    expect(
      read(path.join(WEB_SRC, "components/shell/app-nav.tsx")),
    ).not.toMatch(/min-h-9/);
    expect(
      read(path.join(WEB_SRC, "components/help/help-search.tsx")),
    ).not.toMatch(/min-h-10/);
    const rowHit =
      "before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']";
    for (const f of [
      "components/layered/segmented-control.tsx",
      "components/settings/appearance-setting.tsx",
      "app/(app)/shared/page.tsx",
    ]) {
      expect(read(path.join(WEB_SRC, f))).toContain(rowHit);
    }
  });
});

describe("web Reduce Motion (A6 §10.1 item 7; RD-A6-21)", () => {
  const OVERLAYS = [
    "dialog.tsx",
    "sheet.tsx",
    "alert-dialog.tsx",
    "popover.tsx",
    "dropdown-menu.tsx",
    "select.tsx",
  ];

  it.each(OVERLAYS)(
    "%s: every animated part stops under Reduce Motion, over its data-state animation",
    (f) => {
      const src = read(path.join(WEB_SRC, "components", "ui", f));
      const animated = [...src.matchAll(/"([^"]*animate-in[^"]*)"/g)].map(
        (m) => m[1],
      );
      expect(animated.length).toBeGreaterThan(0);
      for (const cls of animated) {
        // `!`: the open/closed animation classes carry an attribute selector,
        // which outranks a plain motion-reduce class.
        expect(cls).toContain("motion-reduce:animate-none!");
      }
    },
  );

  it("the coach-mark panel stops its fade the same way", () => {
    expect(
      read(path.join(WEB_SRC, "components/tour/tour-overlay.tsx")),
    ).toContain("motion-reduce:animate-none!");
  });

  it("the skeleton is static", () => {
    expect(read(path.join(WEB_SRC, "components/ui/skeleton.tsx"))).toMatch(
      /animate-pulse[^"]*motion-reduce:animate-none/,
    );
  });

  it("the workout's position dots stop; card paging keeps its shipped no-slide behaviour", () => {
    const runner = read(
      path.join(WEB_SRC, "components/logging/workout-runner.tsx"),
    );
    expect(runner).toContain(
      '"h-1.5 rounded-full transition-[width] motion-reduce:transition-none"',
    );
    expect(runner).toContain(
      "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200",
    );
    expect(runner).toMatch(
      /transition-transform duration-280 [^"]*motion-reduce:transition-none/,
    );
  });
});

describe("web Reduce Transparency (A6 §10.1 item 8; RD-A6-22)", () => {
  /**
   * The one exemption: a decorative product mock on the landing page
   * (`product-bits.tsx`), which Overload 2.0 D restyles (RD-A6-22).
   */
  const BLUR_EXEMPT = ["components/landing/"];

  it("no backdrop-blur outside the glass utility (landing exempt)", () => {
    const offenders = UI_FILES.filter(
      (f) =>
        /backdrop-blur/.test(read(f)) &&
        !BLUR_EXEMPT.some((p) => rel(f).startsWith(p)),
    ).map(rel);
    expect(offenders).toEqual([]);
    // The exemption is real, not stale.
    expect(
      read(path.join(WEB_SRC, "components/landing/product-bits.tsx")),
    ).toMatch(/backdrop-blur/);
  });

  it("the glass utility falls back to glassSolid under Reduce Transparency", () => {
    expect(css).toMatch(
      /@utility glass \{[\s\S]*?@media \(prefers-reduced-transparency: reduce\) \{\s*background-color: var\(--glass-solid\);\s*backdrop-filter: none;/,
    );
  });

  it.each([
    ["app/(app)/exercises/page.tsx", "glass"],
    ["app/(app)/gyms/page.tsx", "glass"],
    ["components/plan/plan-bits.tsx", "max-md:glass"],
    ["components/plan/import/source-intake.tsx", "glass"],
    ["components/plan/import/import-flow.tsx", "md:glass"],
    ["components/history/workout-editor.tsx", "max-md:glass"],
    ["components/marketing/marketing-frame.tsx", "glass"],
  ])("%s: the bar is %s", (f, cls) => {
    const src = read(path.join(WEB_SRC, f));
    expect(src).toMatch(new RegExp(`["\\s]${cls.replace(":", "\\:")}[\\s"]`));
    expect(src).not.toMatch(/bg-(canvas|background)\/9\d/);
  });
});

describe("one main landmark (A6 §10.1 item 1)", () => {
  it("plan import's source step has no nested main", () => {
    expect(
      read(path.join(WEB_SRC, "components/plan/import/source-intake.tsx")),
    ).not.toMatch(/<main\b/);
  });

  it("the signed-in shell's main is the skip link's target", () => {
    const shell = read(path.join(WEB_SRC, "components/shell/app-shell.tsx"));
    expect(shell).toMatch(/<main\s+id=\{MAIN_ID\}[\s\S]*?tabIndex=\{-1\}/);
    expect(shell.indexOf("<SkipLink />")).toBeLessThan(
      shell.indexOf("<AppNav"),
    );
  });
});
