import fs from "node:fs";
import path from "node:path";
import { THEME_COLORS } from "@overload/shared/appearance/appearance";
import {
  colors,
  controlHeight,
  elevation,
  radius,
  type ColorTokens,
} from "@overload/shared/design/tokens";
import { statusColors } from "@overload/shared/design/status-colors";
import { increasedContrast } from "@overload/shared/design/contrast-mode";
import { splashBackground } from "@overload/shared/design/splash";
import { WEB_SRC } from "../support/code-roots";

/**
 * Pitch 21b: the shared design tokens are plain values for the iPhone app; the
 * web keeps styling from globals.css with Tailwind and shadcn/ui. This test
 * keeps the two equal, so neither can change a color, radius, or control size
 * alone.
 */
const css = fs.readFileSync(path.join(WEB_SRC, "app", "globals.css"), "utf8");

/** The declarations of the first block whose selector line matches. */
function block(selector: RegExp): Record<string, string> {
  const m = selector.exec(css);
  if (!m) throw new Error(`no block for ${selector}`);
  const body = css.slice(m.index + m[0].length, css.indexOf("}", m.index));
  const out: Record<string, string> = {};
  for (const d of body.matchAll(/--([a-z-]+)\s*:\s*([^;]+);/g)) {
    out[d[1]] = d[2].trim();
  }
  return out;
}

const camel = (name: string) =>
  name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** The color custom properties of a block, keyed like ColorTokens. */
function colorTokens(decls: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(decls)
      .filter(([k]) => k !== "radius" && !k.startsWith("elevation-"))
      .map(([k, v]) => [camel(k), v]),
  );
}

/** The elevation custom properties of a block, as box-shadow lists. */
function elevationTokens(
  decls: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(decls)
      .filter(([k]) => k.startsWith("elevation-"))
      .map(([k, v]) => [camel(k.slice("elevation-".length)), v]),
  );
}

/** One appearance's elevation tokens as the box-shadow lists CSS uses. */
function shadowLists(scheme: "light" | "dark"): Record<string, string> {
  return Object.fromEntries(
    Object.entries(elevation[scheme]).map(([k, list]) => [
      k,
      list
        .map((s) => `${s.x}px ${s.y}px ${s.blur}px ${s.spread}px ${s.color}`)
        .join(", "),
    ]),
  );
}

describe("design tokens match globals.css", () => {
  it("light colors are the :root block, every token and nothing else", () => {
    expect(colorTokens(block(/^:root\s*\{/m))).toEqual({
      ...colors.light,
      ...statusColors.light,
    });
  });

  it("dark colors are the .dark block", () => {
    expect(colorTokens(block(/^\.dark\s*\{/m))).toEqual({
      ...colors.dark,
      ...statusColors.dark,
    });
  });

  it("System on a dark device uses the same dark colors", () => {
    expect(colorTokens(block(/^\s*:root:not\(\.light\)\s*\{/m))).toEqual({
      ...colors.dark,
      ...statusColors.dark,
    });
  });

  it("every token has a light and a dark value", () => {
    const keys = (t: ColorTokens) => Object.keys(t).sort();
    expect(keys(colors.light)).toEqual(keys(colors.dark));
    // The 21 shadcn/ui names plus the Overload 2.0 Layered tokens.
    expect(keys(colors.light)).toHaveLength(51);
    // tokens.ts is a native fingerprint input; later colors live apart (RD-25).
    expect(Object.keys(statusColors.light)).toEqual(
      Object.keys(statusColors.dark),
    );
    for (const k of Object.keys(statusColors.light)) {
      expect(k in colors.light).toBe(false);
    }
  });

  it("radius: --radius is lg; sm, md, xl are its steps", () => {
    expect(block(/^:root\s*\{/m).radius).toBe(`${radius.lg / 16}rem`);
    expect(css).toMatch(
      new RegExp(
        `--radius-sm: calc\\(var\\(--radius\\) - ${radius.lg - radius.sm}px\\)`,
      ),
    );
    expect(css).toMatch(
      new RegExp(
        `--radius-md: calc\\(var\\(--radius\\) - ${radius.lg - radius.md}px\\)`,
      ),
    );
    expect(css).toMatch(/--radius-lg: var\(--radius\)/);
    expect(css).toMatch(
      new RegExp(
        `--radius-xl: calc\\(var\\(--radius\\) \\+ ${radius.xl - radius.lg}px\\)`,
      ),
    );
  });

  it("elevation in every block equals the shared elevation tokens", () => {
    expect(elevationTokens(block(/^:root\s*\{/m))).toEqual(
      shadowLists("light"),
    );
    expect(elevationTokens(block(/^\.dark\s*\{/m))).toEqual(
      shadowLists("dark"),
    );
    expect(elevationTokens(block(/^\s*:root:not\(\.light\)\s*\{/m))).toEqual(
      shadowLists("dark"),
    );
  });

  it("the native splash colors (a fingerprint input) are the canvas tokens", () => {
    expect(splashBackground).toEqual({
      light: colors.light.canvas,
      dark: colors.dark.canvas,
    });
  });

  it("the shadcn/ui names map onto the Layered values (RD-3)", () => {
    for (const c of [colors.light, colors.dark]) {
      expect(c.background).toBe(c.canvas);
      expect(c.card).toBe(c.surface);
      expect(c.secondary).toBe(c.surfaceRaised);
      expect(c.muted).toBe(c.surfaceRaised);
      expect(c.mutedForeground).toBe(c.textSecondary);
      expect(c.ring).toBe(c.primary);
      expect(c.progress).toBe(c.progressText);
      expect(c.deload).toBe(c.deloadText);
      expect(c.border).toBe(c.edgeStrong);
      expect(c.input).toBe(c.inputEdge);
      expect(c.accent).toBe(c.surfaceInset);
      expect(c.primaryForeground).toBe("#ffffff");
      expect(c.destructiveForeground).toBe(c.onDestructive);
      expect(c.foreground).toBe(c.cardForeground);
    }
    expect(colors.dark.popover).toBe(colors.dark.surfaceRaised);
    expect(colors.light.popover).toBe(colors.light.surface);
  });

  it("browser chrome colors are the background tokens", () => {
    expect(THEME_COLORS).toEqual({
      light: colors.light.background,
      dark: colors.dark.background,
    });
  });

  it("control heights and the scrim match the shadcn/ui components", () => {
    const ui = (f: string) =>
      fs.readFileSync(path.join(WEB_SRC, "components", "ui", f), "utf8");
    // Tailwind's spacing unit is 4px: h-9 = 36, h-11 = 44, h-12 = 48, h-13 = 52.
    const button = ui("button.tsx");
    expect(button).toMatch(new RegExp(`sm: "h-${controlHeight.sm / 4} `));
    expect(button).toMatch(new RegExp(`default: "h-${controlHeight.md / 4} `));
    expect(button).toMatch(new RegExp(`lg: "h-${controlHeight.lg / 4} `));
    expect(button).toMatch(new RegExp(`xl: "h-${controlHeight.xl / 4} `));
    expect(ui("input.tsx")).toMatch(new RegExp(`h-${controlHeight.lg / 4} `));
    // Modal overlays use the Layered scrim token, as on iPhone (A1 review).
    for (const f of ["dialog.tsx", "sheet.tsx", "alert-dialog.tsx"]) {
      expect(ui(f)).toMatch(/bg-scrim/);
      expect(ui(f)).not.toMatch(/bg-black/);
    }
  });
});

/**
 * Overload 2.0 A6 (spec §10.1 item 9, §15; RD-A6-23, RD-A6-50): the web's
 * Increase Contrast values are hand-written in globals.css, inside
 * `@media (prefers-contrast: more)`, in three blocks after the theme blocks:
 * light `:root`, the Dark appearance `.dark`, and System on a dark device
 * (`@media (prefers-color-scheme: dark) { :root:not(.light) }`). Each sets
 * exactly the names `increasedContrast` changes, to its values, so a token
 * change that is not carried into them fails here.
 */
describe("Increase Contrast blocks match increasedContrast(colors)", () => {
  const start = css.indexOf("@media (prefers-contrast: more)");
  /** The text inside the balanced `{…}` that opens at or after `from`. */
  function braced(text: string, from: number): string {
    const open = text.indexOf("{", from);
    let depth = 0;
    for (let i = open; i < text.length; i++) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}" && --depth === 0) return text.slice(open + 1, i);
    }
    throw new Error("unbalanced braces");
  }
  const media = start >= 0 ? braced(css, start) : "";

  /** One inner block's declarations, keyed like ColorTokens. */
  function inner(text: string, selector: RegExp): Record<string, string> {
    const m = selector.exec(text);
    if (!m) throw new Error(`no ${selector} in the contrast block`);
    const body = text.slice(m.index + m[0].length, text.indexOf("}", m.index));
    return Object.fromEntries(
      [...body.matchAll(/--([a-z-]+)\s*:\s*([^;]+);/g)].map((d) => [
        camel(d[1]),
        d[2].trim(),
      ]),
    );
  }

  /** The names the derived palette changes, with their derived values. */
  function changed(theme: "light" | "dark"): Record<string, string> {
    const base = colors[theme] as Record<string, string>;
    const derived = increasedContrast(colors[theme]) as Record<string, string>;
    return Object.fromEntries(
      Object.entries(derived).filter(([k, v]) => base[k] !== v),
    );
  }

  it("sits after every theme block", () => {
    expect(start).toBeGreaterThan(css.search(/^\s*:root:not\(\.light\)\s*\{/m));
    expect(start).toBeGreaterThan(css.search(/^\.dark\s*\{/m));
  });

  it("light (:root) is the derived light palette", () => {
    expect(inner(media, /^\s*:root\s*\{/m)).toEqual(changed("light"));
  });

  it("the Dark appearance (.dark) is the derived dark palette", () => {
    expect(inner(media, /^\s*\.dark\s*\{/m)).toEqual(changed("dark"));
  });

  it("System on a dark device is the derived dark palette", () => {
    const sys = media.indexOf("@media (prefers-color-scheme: dark)");
    expect(sys).toBeGreaterThan(media.search(/^\s*\.dark\s*\{/m));
    expect(inner(braced(media, sys), /^\s*:root:not\(\.light\)\s*\{/m)).toEqual(
      changed("dark"),
    );
  });

  it("changes the edges, textSecondary and accentEdge, and no other token", () => {
    for (const t of ["light", "dark"] as const) {
      expect(Object.keys(changed(t)).sort()).toEqual(
        [
          "accentEdge",
          "border",
          "cardRing",
          "edge",
          "edgeStrong",
          "mutedForeground",
          "textSecondary",
        ].sort(),
      );
    }
  });
});
