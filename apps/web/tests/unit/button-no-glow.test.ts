import fs from "node:fs";
import path from "node:path";
import { buttonVariants } from "@/components/ui/button";
import { WEB_SRC } from "../support/code-roots";

/**
 * OD-15 (OVE-347): buttons are solid, with no colored glow, and the web
 * draws only the Layered neutral elevations. A screen can't bring a glow
 * back through a stray utility either.
 */
function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return /\.(tsx?|css)$/.test(e.name) ? [p] : [];
  });
}

describe("buttons have no glow (OD-15)", () => {
  const variants = [
    "default",
    "destructive",
    "outline",
    "secondary",
    "quiet",
    "ghost",
    "link",
  ] as const;

  it("no Button variant or size casts a shadow", () => {
    for (const variant of variants) {
      for (const size of ["sm", "default", "lg", "xl", "icon"] as const) {
        const classes = buttonVariants({ variant, size }).split(/\s+/);
        expect(classes.filter((c) => /(^|:)shadow-(?!none$)/.test(c))).toEqual(
          [],
        );
      }
    }
  });

  it("filled buttons stay legible when disabled: the inactive surface, never a fade", () => {
    for (const variant of ["default", "destructive"] as const) {
      const classes = buttonVariants({ variant });
      expect(classes).toContain("disabled:bg-surface-inset");
      expect(classes).toContain("disabled:text-text-secondary");
      expect(classes).not.toMatch(/disabled:opacity/);
    }
  });

  it("no source file uses a glow utility or a colored box-shadow", () => {
    const offenders = sources(WEB_SRC).filter((f) => {
      const text = fs.readFileSync(f, "utf8");
      return (
        // A glow utility, a shadow in a brand or palette color, an arbitrary
        // colored shadow, or an inline colored box-shadow.
        /glow-(primary|current)|shadow-(primary|accent|destructive|blue|sky|indigo|cyan)\b|shadow-\[[^\]]*(#|rgb|hsl|primary|accent)/.test(
          text,
        ) ||
        /boxShadow:\s*["'`][^"'`]*(#|rgb|hsl|var\(--(primary|accent))/.test(
          text,
        )
      );
    });
    expect(offenders.map((f) => path.relative(WEB_SRC, f))).toEqual([]);
  });
});
