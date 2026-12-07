import fs from "node:fs";
import path from "node:path";
import { colors } from "@overload/shared/design/tokens";
import {
  contrastRatio,
  TEXT_PAIRS,
  UI_PAIRS,
} from "@overload/shared/design/contrast";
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
    it.each(TEXT_PAIRS.map(([fg, bg, min]) => [fg, bg, min]))(
      `${scheme}: text %s on %s reads at %s:1`,
      (fg, bg, min) => {
        expect(
          contrastRatio(
            c[fg as keyof typeof c],
            c[bg as keyof typeof c],
            c.surface,
          ),
        ).toBeGreaterThanOrEqual(min as number);
      },
    );
    it.each(UI_PAIRS.map(([fg, bg, min]) => [fg, bg, min]))(
      `${scheme}: part %s on %s stands off at %s:1`,
      (fg, bg, min) => {
        expect(
          contrastRatio(
            c[fg as keyof typeof c],
            c[bg as keyof typeof c],
            c.surface,
          ),
        ).toBeGreaterThanOrEqual(min as number);
      },
    );
  }

  it("the lowest approved text pair is white on the dark accent (4.79:1)", () => {
    expect(
      contrastRatio(colors.dark.primaryForeground, colors.dark.primary),
    ).toBeCloseTo(4.79, 2);
  });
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
});
