import { colors } from "@overload/shared/design/tokens";
import {
  contrastRatio,
  TEXT_PAIRS,
  UI_PAIRS,
} from "@overload/shared/design/contrast";
import {
  doubleAlpha,
  increasedContrast,
  mixToward,
  TEXT_SECONDARY_MIX,
} from "@overload/shared/design/contrast-mode";

/**
 * Overload 2.0 A6 (spec §7.4, §15; RD-A6-23): the Increase Contrast palette
 * is derived from the tokens with nothing new typed, and every tested pair
 * still passes on it.
 */
describe("increasedContrast (A6 spec §7.4)", () => {
  it("doubles an alpha, caps it at ff, and leaves an opaque color opaque", () => {
    expect(doubleAlpha("#ffffff14")).toBe("#ffffff28");
    expect(doubleAlpha("#0c12201f")).toBe("#0c12203e");
    expect(doubleAlpha("#00000090")).toBe("#000000ff");
    expect(doubleAlpha("#000000ff")).toBe("#000000ff");
    expect(doubleAlpha("#566074")).toBe("#566074");
  });

  it("mixes per channel, and refuses a translucent color", () => {
    expect(mixToward("#000000", "#ffffff", 0.1)).toBe("#1a1a1a");
    expect(mixToward("#566074", "#566074", 0.1)).toBe("#566074");
    expect(() => mixToward("#ffffff14", "#000000", 0.1)).toThrow();
  });

  it.each(["light", "dark"] as const)(
    "%s: edges at double alpha, textSecondary 10%% toward text, accentEdge is the accent",
    (scheme) => {
      const c = colors[scheme];
      const ic = increasedContrast(c);
      expect(TEXT_SECONDARY_MIX).toBe(0.1);
      expect(ic.edge).toBe(doubleAlpha(c.edge));
      expect(ic.edgeStrong).toBe(doubleAlpha(c.edgeStrong));
      expect(ic.cardRing).toBe(doubleAlpha(c.cardRing));
      expect(ic.textSecondary).toBe(
        mixToward(c.textSecondary, c.foreground, 0.1),
      );
      // The Layered accent is `primary`; shadcn's `accent` is the hover surface.
      expect(ic.accentEdge).toBe(c.primary);
      // The shadcn names that mirror a changed token follow it.
      expect(ic.mutedForeground).toBe(ic.textSecondary);
      expect(ic.border).toBe(ic.edgeStrong);
      // Nothing else changes, and the tokens themselves are untouched.
      const changed = Object.keys(c).filter(
        (k) => ic[k as keyof typeof c] !== c[k as keyof typeof c],
      );
      expect(changed.sort()).toEqual(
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
      expect(Object.keys(ic).sort()).toEqual(Object.keys(c).sort());
    },
  );

  it("pins the derived values (a token change shows up here)", () => {
    expect(
      (["light", "dark"] as const).map((s) => {
        const ic = increasedContrast(colors[s]);
        return [
          ic.edge,
          ic.edgeStrong,
          ic.cardRing,
          ic.textSecondary,
          ic.accentEdge,
        ];
      }),
    ).toEqual([
      ["#0c122028", "#0c12203e", "#0c122034", "#4f586c", "#0159fd"],
      ["#ffffff28", "#ffffff42", "#ffffff42", "#a3abb9", "#1a66ff"],
    ]);
  });

  it("raises textSecondary on surfaceRaised (6.59 light, 6.81 dark; §4.2)", () => {
    const at = (s: "light" | "dark") => {
      const ic = increasedContrast(colors[s]);
      return contrastRatio(ic.textSecondary, ic.surfaceRaised);
    };
    expect(at("light")).toBeCloseTo(6.59, 1);
    expect(at("dark")).toBeCloseTo(6.81, 1);
  });

  for (const scheme of ["light", "dark"] as const) {
    const ic = increasedContrast(colors[scheme]);
    it.each(
      [...TEXT_PAIRS, ...UI_PAIRS].map(
        ([fg, bg, min, over]) => [fg, bg, over ?? "surface", min] as const,
      ),
    )(
      `${scheme} (Increase Contrast): %s on %s over %s still reaches %s:1`,
      (fg, bg, over, min) => {
        expect(contrastRatio(ic[fg], ic[bg], ic[over])).toBeGreaterThanOrEqual(
          min,
        );
      },
    );
  }

  it("a state outline in accentEdge reaches 3:1 on every surface under Increase Contrast", () => {
    for (const scheme of ["light", "dark"] as const) {
      const ic = increasedContrast(colors[scheme]);
      for (const bg of ["canvas", "surface", "surfaceRaised"] as const) {
        expect([scheme, bg, contrastRatio(ic.accentEdge, ic[bg]) >= 3]).toEqual(
          [scheme, bg, true],
        );
      }
    }
  });
});
