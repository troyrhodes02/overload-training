import fs from "node:fs";
import path from "node:path";
import { colors } from "@overload/shared/design/tokens";
import {
  contrastRatio,
  TEXT_PAIRS,
  UI_PAIRS,
  type ContrastPair,
} from "@overload/shared/design/contrast";
import { statusColors } from "@overload/shared/design/status-colors";
import {
  INPUT_PATH_MAX_MS,
  motion,
  reducedMotion,
} from "@overload/shared/design/motion";
import { destinationIcons, icons } from "@overload/shared/design/icons";
import { WEB_SRC } from "../support/code-roots";

/**
 * Overload 2.0 A1: the Layered system's enforcement — contrast for every text
 * and meaning-carrying UI pair in both appearances, the motion limits, and
 * the shared icon map (design.md §2.4, §6, §8).
 */
describe("Layered contrast (design.md §2.4)", () => {
  for (const scheme of ["light", "dark"] as const) {
    const c = colors[scheme];
    const row = ([fg, bg, min, over]: ContrastPair) =>
      [fg, bg, over ?? "surface", min] as const;
    it.each(TEXT_PAIRS.map(row))(
      `${scheme}: text %s on %s over %s reads at %s:1`,
      (fg, bg, over, min) => {
        expect(contrastRatio(c[fg], c[bg], c[over])).toBeGreaterThanOrEqual(
          min,
        );
      },
    );
    it.each(UI_PAIRS.map(row))(
      `${scheme}: part %s on %s over %s stands off at %s:1`,
      (fg, bg, over, min) => {
        expect(contrastRatio(c[fg], c[bg], c[over])).toBeGreaterThanOrEqual(
          min,
        );
      },
    );

    // The amber status color is not a ColorTokens key (status-colors.ts), so
    // it is measured here (A6 spec §4.2): text on the canvas and the card.
    it.each(["canvas", "surface"] as const)(
      `${scheme}: text attention on %s reads at 4.5:1`,
      (bg) => {
        expect(
          contrastRatio(statusColors[scheme].attention, c[bg]),
        ).toBeGreaterThanOrEqual(4.5);
      },
    );
  }

  it("the lowest approved text pair is white on the dark accent (4.79:1)", () => {
    expect(
      contrastRatio(colors.dark.primaryForeground, colors.dark.primary),
    ).toBeCloseTo(4.79, 2);
  });

  /**
   * The pairs below their bar on purpose (A6 spec §4.2, RD-A6-24; A1 design
   * §2.4: a part whose meaning is also given another way is exempt). Each
   * names its reason, and each really is below its bar in at least one
   * appearance: one that passes everywhere belongs in TEXT_PAIRS or UI_PAIRS,
   * and a pair is never both tested and exempt. A new exemption is a
   * deliberate edit here.
   */
  const EXEMPT: readonly {
    fg: keyof (typeof colors)["light"];
    /** The foreground's opacity, when it is drawn translucent. */
    alpha?: number;
    bg: keyof (typeof colors)["light"];
    min: number;
    reason: string;
  }[] = [
    {
      fg: "accentEdge",
      bg: "surface",
      min: 3,
      reason:
        "never the only cue (RD-A6-24): the current set and selected items also carry weight, and focus is the outline (the set editor's fields: a 2 px accentText underline, RD-A6-101)",
    },
    {
      fg: "accentEdge",
      bg: "canvas",
      min: 3,
      reason: "never the only cue (RD-A6-24)",
    },
    {
      fg: "accentEdge",
      bg: "surfaceRaised",
      min: 3,
      reason: "never the only cue (RD-A6-24)",
    },
    {
      fg: "ring",
      alpha: 0.5,
      bg: "canvas",
      min: 3,
      reason:
        "the shipped half-opacity focus ring, replaced by the full 2 px outline in A6's web accessibility PR (RD-A6-19)",
    },
    {
      fg: "ring",
      bg: "surfaceInset",
      min: 3,
      reason:
        "the 2 px offset places the focus outline on the parent, never on an inset field; menu items keep that offset, and no inset outline sits on this hover fill (RD-A6-102)",
    },
    {
      fg: "edge",
      bg: "surface",
      min: 3,
      reason: "decorative: never the only cue",
    },
    {
      fg: "edgeStrong",
      bg: "surface",
      min: 3,
      reason: "decorative: never the only cue",
    },
    {
      fg: "cardRing",
      bg: "canvas",
      min: 3,
      reason: "decorative: never the only cue",
    },
    {
      fg: "deloadSegment",
      bg: "surfaceRaised",
      min: 3,
      reason: "the week segments are also said in text (A1 design §2.4)",
    },
  ];

  it.each(EXEMPT.map((e) => [e.fg, e.bg, e]))(
    "exempt: %s on %s is below its bar somewhere, has a reason, and is not also tested",
    (_fg, _bg, e) => {
      const { fg, alpha, bg, min, reason } = e as (typeof EXEMPT)[number];
      expect(reason.length).toBeGreaterThan(10);
      const below = (["light", "dark"] as const).some((scheme) => {
        const c = colors[scheme];
        const front =
          alpha === undefined
            ? c[fg]
            : `${c[fg].slice(0, 7)}${Math.round(alpha * 255)
                .toString(16)
                .padStart(2, "0")}`;
        return contrastRatio(front, c[bg], c.surface) < min;
      });
      expect(below).toBe(true);
      if (alpha === undefined) {
        for (const [pf, pb] of [...TEXT_PAIRS, ...UI_PAIRS]) {
          expect([pf, pb]).not.toEqual([fg, bg]);
        }
      }
    },
  );
});

describe("Layered motion (design.md §8)", () => {
  it("only the tap preset fits an input path, at 150 ms or less", () => {
    expect(motion.tap.durationMs).toBeLessThanOrEqual(INPUT_PATH_MAX_MS);
    expect(reducedMotion.crossfadeMs).toBeLessThanOrEqual(INPUT_PATH_MAX_MS);
  });

  it("the web theme carries the shared easings", () => {
    const css = fs.readFileSync(
      path.join(WEB_SRC, "app", "globals.css"),
      "utf8",
    );
    expect(css).toContain(
      `--ease-standard: cubic-bezier(${motion.standard.easing.join(", ")})`,
    );
    expect(css).toContain(
      `--ease-exit: cubic-bezier(${motion.exit.easing.join(", ")})`,
    );
  });

  it("glass has a solid fallback for reduced transparency and missing blur", () => {
    const css = fs.readFileSync(
      path.join(WEB_SRC, "app", "globals.css"),
      "utf8",
    );
    const glass = css.slice(css.indexOf("@utility glass"));
    expect(glass).toMatch(/prefers-reduced-transparency: reduce/);
    expect(glass).toMatch(/@supports not/);
    expect(glass).toMatch(/var\(--glass-solid\)/);
    // The standard property only: written with -webkit- too, the minifier
    // kept just the prefixed one, so Chrome and Firefox drew no blur.
    const rule = glass.slice(0, glass.indexOf("@supports"));
    expect(rule).toMatch(/\bbackdrop-filter: blur/);
    expect(rule).not.toMatch(/-webkit-backdrop-filter/);
  });
});

describe("the shared icon map (design.md §6)", () => {
  const lucideDir = path.join(
    path.dirname(require.resolve("lucide-react/package.json")),
    "dist",
    "esm",
    "icons",
  );

  // Canonical names only: an alias has its own file but is missing from
  // lucide-react's `icons` record (A1 found history, circle-help, building-2).
  const canonical = fs.readFileSync(path.join(lucideDir, "index.mjs"), "utf8");

  it.each(Object.entries(icons))(
    "%s has a canonical Lucide icon",
    (_, spec) => {
      expect(fs.existsSync(path.join(lucideDir, `${spec.lucide}.mjs`))).toBe(
        true,
      );
      expect(canonical).toContain(`./${spec.lucide}.mjs`);
      expect(spec.sf).toMatch(/^[a-z0-9.]+$/);
    },
  );

  it("the five destinations are Today, History, Plan, Goals, You, in order", () => {
    expect(destinationIcons).toEqual([
      "today",
      "history",
      "plan",
      "goals",
      "you",
    ]);
    expect(icons.today.lucide).toBe("sun"); // RD-7
    expect(icons.correct.lucide).toBe("pencil"); // OD-2
  });

  // Overload 2.0 B (design §13; RD-B-33, RD-B-44).
  const PROFILE_ICONS = {
    highlights: { lucide: "star", sf: "star" },
    workouts: { lucide: "calendar-check", sf: "calendar.badge.checkmark" },
    achievement: { lucide: "medal", sf: "medal" },
    ownerOnly: { lucide: "eye-off", sf: "eye.slash" },
    sharedTemplate: { lucide: "copy", sf: "doc.on.doc" },
    requested: { lucide: "clock", sf: "clock" },
    blockedPerson: { lucide: "ban", sf: "nosign" },
    personNotFound: { lucide: "user-x", sf: "person.crop.circle.badge.xmark" },
    calendar: { lucide: "calendar", sf: "calendar" },
    menuOpen: { lucide: "chevron-down", sf: "chevron.down" },
  } as const;

  it("B's ten additions are design §13's pairs; trophy stays newBestSet's alone (RD-B-44)", () => {
    for (const [concept, spec] of Object.entries(PROFILE_ICONS)) {
      expect([concept, icons[concept as keyof typeof icons]]).toEqual([
        concept,
        spec,
      ]);
    }
    expect(icons.newBestSet.lucide).toBe("trophy");
    expect(icons.highlights.lucide).not.toBe("trophy");
  });

  it("B's SF Symbols are names the installed expo-symbols knows (no native change)", () => {
    const mobileRoot = path.resolve(__dirname, "..", "..", "..", "mobile");
    const expoSymbols = path.dirname(
      require.resolve("expo-symbols/package.json", { paths: [mobileRoot] }),
    );
    const names = fs.readFileSync(
      path.join(
        path.dirname(
          require.resolve("sf-symbols-typescript/package.json", {
            paths: [expoSymbols],
          }),
        ),
        "dist",
        "index.d.ts",
      ),
      "utf8",
    );
    for (const { sf } of Object.values(PROFILE_ICONS)) {
      expect([
        sf,
        names.includes(`'${sf}'`) || names.includes(`"${sf}"`),
      ]).toEqual([sf, true]);
    }
  });
});
