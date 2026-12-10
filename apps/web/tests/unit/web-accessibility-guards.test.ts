import fs from "node:fs";
import path from "node:path";
import { colors } from "@overload/shared/design/tokens";
import { contrastRatio } from "@overload/shared/design/contrast";
import { WEB_SRC, walkTs } from "../support/code-roots";

/**
 * Overload 2.0 A6 PR 5, web accessibility (spec §10.1, §15 "Keyboard" guard
 * tests; RD-A6-19 to RD-A6-22, RD-A6-25). Static guards over the web source,
 * so the fixes cannot quietly come undone:
 *
 * - keyboard focus is one global outline (globals.css). No file under
 *   `src` may switch it off (`outline-none`, `outline-hidden`, `outline-0`,
 *   `outline-transparent`, or an inline `outline: none` / `outline: 0`)
 *   unless it is listed below with its reason, and none may draw a
 *   box-shadow focus ring, which forced-colors mode removes;
 * - the focus outline holds 3:1 where it lands: menu items draw it on the
 *   popover, and an inset outline never sits on the accent hover fill;
 * - every overlay primitive and the skeleton honour Reduce Motion;
 * - no hand-rolled `backdrop-blur`: translucent bars use the `glass`
 *   utility, which falls back to `glassSolid` under Reduce Transparency;
 * - small controls keep a 44 px hit area.
 */
const rel = (f: string) => path.relative(WEB_SRC, f).replace(/\\/g, "/");
/** Every .ts and .tsx file under `apps/web/src`. */
const SRC_FILES = walkTs(WEB_SRC);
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
 * Every way a file can switch the focus outline off: the Tailwind utilities
 * (`outline-none`, `outline-hidden`, `outline-0`, `outline-transparent`, with
 * any variant prefix, since a prefix ends in `:`), and an inline or
 * arbitrary-property `outline: none` / `outline: 0` (or its `-style` /
 * `-width` longhand).
 */
const OUTLINE_OFF = [
  /(?<![\w-])!?outline-(?:none|hidden|0|transparent)!?(?![\w-])/g,
  /(?<![\w-])outline(?:-style|-width|Style|Width)?\s*:\s*["'`]?\s*(?:none|0(?:px)?)(?![\w.%-])/g,
];

/**
 * The only places the outline stays off, each with the reason its focus is
 * shown some other way or never needs showing. Counts are exact, so a new
 * use is a deliberate edit here.
 */
const OUTLINE_NONE_ALLOWED: Record<string, { count: number; reason: string }> =
  {
    "components/shell/app-shell.tsx": {
      count: 1,
      reason:
        "main#main: the skip link's target, focusable only while the link has moved focus there (spec §10.1 item 1; RD-A6-104)",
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
    "components/ui/popover.tsx": {
      count: 1,
      reason:
        "the popover panel (outline-hidden): Radix focuses it by script when it opens, and its own controls show the outline",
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
        "the card title (tabIndex −1, focused by script), and the set editor's weight and reps: their label's underline thickens to a 2 px accentText line on focus, and draws the outline in forced colors (RD-A6-101)",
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

/**
 * A box-shadow focus ring: `ring-*` or `ring-offset-*` under any focus
 * variant, including `group-` and `peer-` focus variants (named or not),
 * `has-[:focus…]` and arbitrary `[&:focus…]` selectors.
 */
const FOCUS_RING =
  /(?<![\w-])(?:(?:group|peer)-(?:focus|focus-visible|focus-within)(?:\/[\w-]+)?|focus|focus-visible|focus-within|has-\[:focus(?:-visible|-within)?\]|\[&:focus(?:-visible|-within)?\]|\[&:has\(:focus(?:-visible)?\)\]):(?:[\w-]+:)*(?:ring|ring-offset)(?:-[\w/[\].]+)?(?![\w-])/g;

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

  it.each([
    ["outline-none", 1],
    ["focus-visible:outline-none", 1],
    ["[&:focus-visible]:outline-hidden", 1],
    ["outline-0", 1],
    ["focus:outline-transparent", 1],
    ["!outline-none", 1],
    ['style={{ outline: "none" }}', 1],
    ["style={{ outline: 0 }}", 1],
    ["[outline:none]", 1],
    ["outline: none;", 1],
    ["outline-offset-0 outline-2 outline-ring -outline-offset-2", 0],
    ["outline-[Highlight] has-[:focus-visible]:outline-2", 0],
  ])("the outline-off matcher reads %s as %i", (src, n) => {
    expect(OUTLINE_OFF.flatMap((re) => tokens(src, re))).toHaveLength(n);
  });

  it("no file under src switches the outline off, except the listed focus targets and wrapped fields", () => {
    const found: Record<string, number> = {};
    for (const f of SRC_FILES) {
      const src = read(f);
      const n = OUTLINE_OFF.flatMap((re) => tokens(src, re)).length;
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

  it("the search field's label carries the outline", () => {
    expect(
      read(path.join(WEB_SRC, "components/history/logged-exercise-list.tsx")),
    ).toMatch(
      /has-\[:focus-visible\]:outline-2 has-\[:focus-visible\]:outline-offset-2 has-\[:focus-visible\]:outline-ring/,
    );
  });

  it("the set editor's fields show a 2 px accentText underline, and the outline in forced colors (RD-A6-101)", () => {
    const card = read(
      path.join(WEB_SRC, "components/logging/exercise-card.tsx"),
    );
    const frame = card.match(/const SET_FIELD_FRAME =\s*"([^"]+)";/)?.[1];
    expect(frame).toBeDefined();
    const cls = frame!.split(/\s+/);
    expect(cls).toEqual(
      expect.arrayContaining([
        "border-b",
        "focus-within:border-b-2",
        "focus-within:border-accent-text",
        "forced-colors:has-[:focus-visible]:outline-2",
        "forced-colors:has-[:focus-visible]:outline-offset-2",
        "forced-colors:has-[:focus-visible]:outline-[Highlight]",
      ]),
    );
    // No box in normal colors, and not the primary line (below 3:1 there).
    expect(cls.filter((c) => /outline/.test(c))).toEqual(
      cls.filter((c) => c.startsWith("forced-colors:")),
    );
    expect(frame).not.toMatch(/border-primary/);
    // Both fields use it, and nothing else draws their frame.
    expect(card.match(/<label className=\{SET_FIELD_FRAME\}>/g)).toHaveLength(
      2,
    );
  });

  it.each([
    ["focus-visible:ring-2", 1],
    ["focus:ring-ring", 1],
    ["dark:focus-visible:ring-offset-2", 1],
    ["group-focus-visible:ring-2", 1],
    ["group-focus-visible/row:ring-ring", 1],
    ["peer-focus-visible:ring-2", 1],
    ["peer-focus:ring-1", 1],
    ["[&:focus-visible]:ring-2", 1],
    ["has-[:focus-visible]:ring-2", 1],
    ["ring-2 ring-ring ring-inset", 0],
    ["has-[:focus-visible]:outline-ring", 0],
  ])("the focus-ring matcher reads %s as %i", (src, n) => {
    expect(tokens(src, FOCUS_RING)).toHaveLength(n);
  });

  it("no box-shadow focus ring anywhere in src (lost in forced colors; half-opacity fails 3:1)", () => {
    const offenders: string[] = [];
    for (const f of SRC_FILES) {
      const hits = tokens(read(f), FOCUS_RING);
      if (/ring-ring\/50/.test(read(f))) hits.push("ring-ring/50");
      if (hits.length) offenders.push(`${rel(f)}: ${hits.join(" ")}`);
    }
    expect(offenders).toEqual([]);
  });

  it("the dialog close is focus-visible only, 44 px, at full strength and inset when focused", () => {
    const dialog = read(path.join(WEB_SRC, "components", "ui", "dialog.tsx"));
    const close = dialog.match(
      /data-slot="dialog-close"\s*className="([^"]+)"/,
    );
    expect(close?.[1]).toContain("size-11");
    expect(close?.[1]).not.toMatch(/(^|\s)focus:/);
    // Inside its own box, so a scrolling dialog cannot clip it (RD-A6-103),
    // and not faded to 70% with the icon (2.44:1 in dark).
    expect(close?.[1]).toContain("focus-visible:-outline-offset-2");
    expect(close?.[1]).toContain("focus-visible:opacity-100");
  });
});

/**
 * Where the outline lands, measured (RD-A6-94 as amended, RD-A6-101,
 * RD-A6-102). The global outline is `ring` at a 2 px offset; an inset
 * outline (`-outline-offset-2`) draws on the element's own fill instead.
 */
describe("focus outline contrast (A6; WCAG 2.4.13's 3:1)", () => {
  const ratio = (
    scheme: "light" | "dark",
    fg: keyof (typeof colors)["light"],
    bg: keyof (typeof colors)["light"],
    over?: keyof (typeof colors)["light"],
  ) =>
    contrastRatio(
      colors[scheme][fg],
      colors[scheme][bg],
      over ? colors[scheme][over] : undefined,
    );

  it.each(["light", "dark"] as const)(
    "%s: a menu or select item's offset outline lands on the popover (3.29:1 dark, 5.46:1 light)",
    (scheme) => {
      expect(ratio(scheme, "ring", "popover")).toBeGreaterThanOrEqual(3);
    },
  );

  it("the accent hover fill would not hold an inset outline in dark (2.93:1), which is why none sits on it", () => {
    expect(ratio("dark", "ring", "accent")).toBeLessThan(3);
    expect(ratio("dark", "ring", "accent")).toBeCloseTo(2.93, 2);
    expect(ratio("dark", "ring", "popover")).toBeCloseTo(3.29, 2);
  });

  it.each(["light", "dark"] as const)(
    "%s: an inset row's hover and focused-selected fill (surfaceRaised) holds the outline",
    (scheme) => {
      expect(ratio(scheme, "ring", "surfaceRaised")).toBeGreaterThanOrEqual(3);
    },
  );

  it("a selected row's accent wash would not hold it at a dark card's top (2.78:1)", () => {
    expect(ratio("dark", "ring", "accentSoft", "surfaceTop")).toBeLessThan(3);
  });

  it.each([
    ["light", "surface"],
    ["light", "surfaceTop"],
    ["dark", "surface"],
    ["dark", "surfaceTop"],
  ] as const)(
    "%s: the set editor's accentText underline holds 3:1 on the current set's wash over %s",
    (scheme, over) => {
      expect(
        ratio(scheme, "accentText", "accentSoft", over),
      ).toBeGreaterThanOrEqual(3);
    },
  );

  it("primary would not: 2.78:1 on the wash at a dark card's top", () => {
    expect(ratio("dark", "primary", "accentSoft", "surfaceTop")).toBeLessThan(
      3,
    );
  });

  /** Every quoted class string in a file. */
  const classStrings = (src: string) =>
    [...src.matchAll(/"([^"\n]*)"/g)].map((m) => m[1]);
  const LOW_FILLS =
    /(?<![\w-])(?:[\w-]+:)*bg-(?:accent|surface-inset|surface-strong|accent-soft)(?![\w-])/;

  it("no inset outline shares a class string with a fill it cannot hold 3:1 on", () => {
    const offenders: string[] = [];
    for (const f of SRC_FILES) {
      for (const cls of classStrings(read(f))) {
        if (!/-outline-offset-/.test(cls)) continue;
        const low = cls.split(/\s+/).filter((c) => LOW_FILLS.test(c));
        if (low.length) offenders.push(`${rel(f)}: ${low.join(" ")}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("menu and select items draw the outline at its normal offset, inside the panel's 4 px padding", () => {
    for (const [f, pad] of [
      ["dropdown-menu.tsx", /bg-popover p-1/],
      ["select.tsx", /"p-1"/],
    ] as const) {
      const src = read(path.join(WEB_SRC, "components", "ui", f));
      const items = classStrings(src).filter((c) =>
        c.includes("focus:bg-accent"),
      );
      expect(items).toHaveLength(1);
      expect(items[0]).not.toMatch(/outline/);
      expect(src).toMatch(pad);
    }
  });

  it("a selected Row takes the hover fill when focused", () => {
    const list = read(
      path.join(WEB_SRC, "components/layered/grouped-list.tsx"),
    );
    expect(list).toMatch(
      /"bg-accent-soft ring-1 ring-accent-edge ring-inset focus-visible:bg-surface-raised"/,
    );
    expect(list).toMatch(
      /"lg:bg-accent-soft lg:ring-1 lg:ring-accent-edge lg:ring-inset lg:focus-visible:bg-surface-raised"/,
    );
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

  it("every data-state animation in src stops under Reduce Motion (the help sheet too)", () => {
    const offenders: string[] = [];
    for (const f of SRC_FILES) {
      for (const m of read(f).matchAll(
        /"([^"\n]*data-\[state=open\]:animate-in[^"\n]*)"/g,
      )) {
        if (!m[1].includes("motion-reduce:animate-none!"))
          offenders.push(rel(f));
      }
    }
    expect(offenders).toEqual([]);
    expect(
      read(path.join(WEB_SRC, "components/help/help-sheet.tsx")).match(
        /motion-reduce:animate-none!/g,
      ),
    ).toHaveLength(2);
  });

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
    expect(shell).toMatch(/<main\s+id=\{MAIN_ID\}/);
    // Not focusable all the time: the skip link adds tabindex −1 when it
    // moves focus there and removes it on blur (RD-A6-104).
    for (const f of [
      "components/shell/app-shell.tsx",
      "app/(marketing)/layout.tsx",
      "app/design-system/page.tsx",
    ]) {
      expect(read(path.join(WEB_SRC, f))).not.toMatch(/<main\b[^>]*tabIndex/);
    }
    const skip = read(path.join(WEB_SRC, "components/shell/skip-link.tsx"));
    expect(skip).toContain('main.setAttribute("tabindex", "-1")');
    expect(skip).toMatch(
      /addEventListener\("blur", \(\) => main\.removeAttribute\("tabindex"\)/,
    );
    expect(shell.indexOf("<SkipLink />")).toBeLessThan(
      shell.indexOf("<AppNav"),
    );
  });
});
