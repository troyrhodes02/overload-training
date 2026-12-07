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
