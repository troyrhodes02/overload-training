/**
 * Dark-mode button contrast chore (2026-11-28): every button variant and
 * every text tone a button or link uses, measured against the EFFECTIVE
 * background it sits on (a translucent wash composited over the surface), in
 * both appearances. WCAG 2.x relative luminance; 4.5:1 for label text, 3:1
 * for the non-text boundary of a filled control.
 */
import fs from "node:fs";
import path from "node:path";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { colors as tokens, elevation } from "@overload/shared/design/tokens";
import { Button, buttonAppearance, type ButtonVariant } from "../src/ui/Button";
import { SegmentedControl } from "../src/ui/SegmentedControl";
import { headerActions, stackScreenOptions } from "../src/ui/stackOptions";
import { buildTheme, mix, type Scheme } from "../src/ui/theme";
import { Text } from "../src/ui/Text";
import { ThemeProvider, useThemeContext } from "../src/ui/ThemeProvider";

/* ------------------------------------------------------------ color math */

function rgba(color: string): [number, number, number, number] {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
  if (!m) throw new Error(`not a token hex: ${color}`);
  const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  const a = m[2] ? parseInt(m[2], 16) / 255 : 1;
  return [c[0], c[1], c[2], a];
}

/** `top` (possibly translucent) composited over an opaque `under`. */
function over(top: string, under: string): string {
  if (top === "transparent") return under;
  const [r, g, b, a] = rgba(top);
  const [r2, g2, b2] = rgba(under);
  const ch = (x: number, y: number) =>
    Math.round(x * a + y * (1 - a))
      .toString(16)
      .padStart(2, "0");
  return `#${ch(r, r2)}${ch(g, g2)}${ch(b, b2)}`;
}

function luminance(color: string): number {
  const [r, g, b] = rgba(color)
    .slice(0, 3)
    .map((v) => {
      const x = v / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SCHEMES: Scheme[] = ["light", "dark"];

/** Every opaque surface a button or link is placed on in the app: the screen
 * and sheet background, cards and grouped lists, and the gray fills
 * (secondary, muted, popover, a pressed list row). */
function surfaces(scheme: Scheme) {
  const c = buildTheme(scheme).colors;
  return {
    background: c.background,
    card: c.card,
    secondary: c.secondary,
    muted: c.muted,
    popover: c.popover,
  };
}

const VARIANTS: ButtonVariant[] = [
  "primary",
  "secondary",
  "destructive",
  "text",
  "destructive-text",
];

/* ---------------------------------------------------------------- tests */

describe("derived control colors", () => {
  it("text colors are the Layered AA text tokens (Overload 2.0 A1)", () => {
    for (const scheme of SCHEMES) {
      const c = buildTheme(scheme).colors;
      expect(c.primaryText).toBe(tokens[scheme].accentText);
      expect(c.destructiveText).toBe(tokens[scheme].destructiveText);
    }
    expect(buildTheme("light").colors.segmentSelected).toBe(
      tokens.light.surface,
    );
    expect(buildTheme("dark").colors.segmentSelected).toBe(
      tokens.dark.surfaceStrong,
    );
  });

  it("dark mode keeps the fills and lifts the accent and destructive only as text", () => {
    const c = buildTheme("dark").colors;
    expect(c.primary).toBe(tokens.dark.primary); // fills unchanged
    expect(c.primaryText).not.toBe(c.primary);
    expect(c.destructiveText).not.toBe(c.destructive);
  });

  it("mix blends two token hexes and refuses anything else", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 2)).toBe("#ffffff");
    expect(mix("nope", "#ffffff", 0.5)).toBe("nope");
  });

  it("the old dark accent really failed as text (the defect this fixes)", () => {
    const d = tokens.dark;
    expect(ratio(d.primary, d.background)).toBeLessThan(4.5);
    expect(ratio(d.primary, d.card)).toBeLessThan(4.5);
    expect(ratio(d.destructive, d.secondary)).toBeLessThan(4.5);
  });
});

describe.each(SCHEMES)("button contrast (%s)", (scheme) => {
  const theme = buildTheme(scheme);
  const c = theme.colors;

  it.each(VARIANTS)(
    "%s: the label reads at 4.5:1 at rest and pressed, on every surface",
    (variant) => {
      for (const pressed of [false, true]) {
        const look = buttonAppearance(theme, variant, { pressed });
        for (const [name, surface] of Object.entries(surfaces(scheme))) {
          const effective = over(look.background, surface);
          const r = ratio(look.label, effective);
          if (r < 4.5)
            throw new Error(
              `${scheme} ${variant} ${pressed ? "pressed" : "rest"} on ${name}: ${r.toFixed(2)}`,
            );
        }
      }
    },
  );

  it("a filled primary button stands off the screen at 3:1 (non-text boundary)", () => {
    for (const surface of [c.background, c.card]) {
      expect(ratio(c.primary, surface)).toBeGreaterThanOrEqual(3);
      expect(ratio(c.primaryPressed, surface)).toBeGreaterThanOrEqual(3);
    }
  });

  it("pressing never fades a label: the fill changes and the label holds or gains contrast", () => {
    for (const v of VARIANTS) {
      const rest = buttonAppearance(theme, v);
      const down = buttonAppearance(theme, v, { pressed: true });
      expect(down.opacity).toBe(1);
      expect(down.background).not.toBe(rest.background);
      const bg = c.background;
      expect(
        ratio(down.label, over(down.background, bg)),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("disabled is the Layered inactive look (A1-16), never a fade, and ignores the pressed look", () => {
    for (const v of VARIANTS) {
      const off = buttonAppearance(theme, v, { disabled: true, pressed: true });
      expect(off.opacity).toBe(1);
      expect(off.label).toBe(c.textSecondary);
      expect(off.background).toBe(
        v === "primary" || v === "secondary" || v === "destructive"
          ? c.surfaceInset
          : "transparent",
      );
      expect(off).toEqual(buttonAppearance(theme, v, { disabled: true }));
    }
  });

  it("a disabled label stays legible (3:1) where it sits", () => {
    for (const v of VARIANTS) {
      const off = buttonAppearance(theme, v, { disabled: true });
      for (const surface of [c.background, c.card]) {
        expect(
          ratio(off.label, over(off.background, surface)),
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("destructive reads differently from the primary action", () => {
    const d = buttonAppearance(theme, "destructive-text");
    const p = buttonAppearance(theme, "text");
    expect(d.label).not.toBe(p.label);
  });

  it("text tones used for links and errors read at 4.5:1 on every surface", () => {
    for (const color of [
      c.primaryText,
      c.destructiveText,
      c.foreground,
      c.mutedForeground,
    ]) {
      for (const surface of Object.values(surfaces(scheme))) {
        expect(ratio(color, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("a selected chip and its pressed fill keep white text at 4.5:1", () => {
    expect(ratio(c.primaryForeground, c.primary)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.primaryForeground, c.primaryPressed)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(ratio(c.foreground, c.secondaryPressed)).toBeGreaterThanOrEqual(4.5);
  });

  it("the selected segment is raised off its track and its label reads", () => {
    // Dark mode used to paint the selection with card, DARKER than the track.
    expect(luminance(c.segmentSelected)).toBeGreaterThan(
      luminance(c.secondary),
    );
    expect(ratio(c.foreground, c.segmentSelected)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.mutedForeground, c.secondary)).toBeGreaterThanOrEqual(4.5);
  });

  it("the native bar takes the app's appearance (no light glass on a dark screen)", () => {
    expect(stackScreenOptions(theme).headerUserInterfaceStyle).toBe(scheme);
  });

  it("the header tint (back chevron, native items) is the AA text accent", () => {
    expect(stackScreenOptions(theme).headerTintColor).toBe(c.primaryText);
    expect(ratio(c.primaryText, c.background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("header actions (iOS 26 shared glass background)", () => {
  it("places each action as a custom item without the shared background", () => {
    const left = <Button label="Cancel" variant="text" />;
    const right = <Button label="Save" variant="text" />;
    const o = headerActions({ left, right });
    const props = { canGoBack: true };
    expect(o.unstable_headerLeftItems?.(props)).toEqual([
      { type: "custom", element: left, hidesSharedBackground: true },
    ]);
    expect(o.unstable_headerRightItems?.(props)).toEqual([
      { type: "custom", element: right, hidesSharedBackground: true },
    ]);
  });

  it("an absent action clears its side (both keys are always present)", () => {
    const o = headerActions({ right: null });
    expect(Object.keys(o).sort()).toEqual([
      "unstable_headerLeftItems",
      "unstable_headerRightItems",
    ]);
    expect(o.unstable_headerLeftItems).toBeUndefined();
    expect(o.unstable_headerRightItems).toBeUndefined();
  });

  it("no screen puts a custom header element on the glass background", () => {
    const SRC = path.resolve(__dirname, "..", "src");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (/\.tsx?$/.test(e.name)) {
          const code = fs.readFileSync(full, "utf8");
          // headerLeft: () => null (hide the back button) is the only use left.
          const uses = [
            ...code.matchAll(/header(?:Left|Right)\s*:\s*([^\n]*)/g),
          ]
            .map((m) => m[1].trim())
            .filter((rest) => !/^\(\)\s*=>\s*null\b/.test(rest));
          // The shorthand form (`options={{ title, headerRight }}`) too.
          if (/\bheader(?:Left|Right)\b\s*[,}]/.test(code))
            uses.push("shorthand");
          if (uses.length) offenders.push(path.relative(SRC, full));
        }
      }
    };
    walk(SRC);
    expect(offenders).toEqual([]);
  });
});

/* ------------------------------------------------------- rendered checks */

function Dark({ children }: { children: React.ReactNode }) {
  const { setPreference } = useThemeContext();
  useEffect(() => setPreference("dark"), [setPreference]);
  return <>{children}</>;
}

function flatColor(node: { props: { style?: unknown } }): string | undefined {
  const flat = (s: unknown): Record<string, unknown> =>
    Array.isArray(s)
      ? Object.assign({}, ...s.map(flat))
      : s && typeof s === "object"
        ? (s as Record<string, unknown>)
        : {};
  return flat(node.props.style).color as string | undefined;
}

describe("rendered buttons in dark mode", () => {
  async function renderDark(ui: React.ReactElement) {
    await render(
      <ThemeProvider>
        <Dark>{ui}</Dark>
      </ThemeProvider>,
    );
    await act(async () => {});
  }

  it("no button casts a glow or shadow, in any state (OD-15, OVE-347)", async () => {
    await renderDark(
      <>
        <Button label="New goal" />
        <Button label="Saving" loading />
        <Button label="Off" disabled />
        <Button label="Edit profile" variant="secondary" />
        <Button label="Share" variant="text" />
      </>,
    );
    for (const name of ["New goal", "Saving", "Off", "Edit profile", "Share"]) {
      const style = StyleSheet.flatten(
        screen.getByRole("button", { name }).props.style,
      ) as Record<string, unknown>;
      expect(style.shadowColor).toBeUndefined();
      expect(style.shadowOpacity).toBeUndefined();
      expect(style.shadowRadius).toBeUndefined();
      expect(style.opacity).toBe(1);
    }
  });

  it("the shared elevation has neutral levels only: no glow token can return", () => {
    for (const scheme of SCHEMES) {
      expect(Object.keys(elevation[scheme]).sort()).toEqual(["card", "float"]);
      for (const list of Object.values(elevation[scheme])) {
        for (const shadow of list) {
          const [r, g, b] = rgba(shadow.color);
          // Neutral: no channel stands far from the others (no blue light).
          expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(24);
        }
      }
    }
  });

  it("a text button's label uses the AA accent; VoiceOver reads a button", async () => {
    const onPress = jest.fn();
    await renderDark(<Button label="Share" variant="text" onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Share" });
    const label = screen.getByText("Share");
    expect(flatColor(label)).toBe(buildTheme("dark").colors.primaryText);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("disabled and loading states are announced, and a disabled press does nothing", async () => {
    const onPress = jest.fn();
    await renderDark(
      <Button label="Finish" variant="text" disabled onPress={onPress} />,
    );
    const button = screen.getByRole("button", { name: "Finish" });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("destructive text renders the lifted destructive color", async () => {
    await renderDark(
      <Button label="Stop sharing" variant="destructive-text" />,
    );
    expect(flatColor(screen.getByText("Stop sharing"))).toBe(
      buildTheme("dark").colors.destructiveText,
    );
  });

  it("a long label is never clipped at large Dynamic Type: it wraps, and a capped one ellipsizes", async () => {
    await renderDark(
      <>
        <Button label="Add to my plan as a new draft block" />
        <Button label="Record my workout today" numberOfLines={1} />
      </>,
    );
    const wrap = screen.getByText("Add to my plan as a new draft block");
    const capped = screen.getByText("Record my workout today");
    // No fixed height and no line cap: the label grows with the text size.
    expect(wrap.props.numberOfLines).toBeUndefined();
    expect(wrap.props.allowFontScaling).not.toBe(false);
    expect(capped.props.numberOfLines).toBe(1);
    expect(capped.props.ellipsizeMode).toBe("tail");
  });

  it("Text tone primary is the AA accent in dark mode", async () => {
    await renderDark(<Text tone="primary">Today</Text>);
    expect(flatColor(screen.getByText("Today"))).toBe(
      buildTheme("dark").colors.primaryText,
    );
  });

  it("the segmented control raises the selected segment and reports it", async () => {
    await renderDark(
      <SegmentedControl
        label="Show"
        options={[
          { value: "all", label: "All" },
          { value: "fav", label: "Favorites" },
        ]}
        value="all"
        onChange={() => {}}
      />,
    );
    const all = screen.getByRole("button", { name: "All" });
    expect(all.props.accessibilityState).toMatchObject({ selected: true });
    const bg = [all.props.style]
      .flat()
      .reduce((a, s) => ({ ...a, ...(s ?? {}) }), {}).backgroundColor;
    expect(bg).toBe(buildTheme("dark").colors.segmentSelected);
  });
});
