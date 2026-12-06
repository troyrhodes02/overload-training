import fs from "node:fs";
import vm from "node:vm";
import {
  CARD_HEIGHT,
  CARD_HIGHLIGHT_TAG,
  CARD_MEDIA_SCRIM,
  CARD_SAFE,
  CARD_TOP_FADE,
  CLASSIC,
  PANEL,
  SPOTLIGHT,
  SPOTLIGHT_SIZE,
  CARD_WIDTH,
  CARD_FIT_BACKDROP,
  CARD_TEMPLATE_POSITION,
  resolveCardPosition,
  drawCardMedia,
  drawProgressCard,
  placeCardMedia,
  type Card2D,
  type CardAssets,
  type CardImage,
} from "@overload/shared/cards/render";
import { CARD_RENDERER_SOURCE } from "@overload/shared/cards/render-source.generated";
import {
  CARD_BACKGROUNDS,
  CARD_DEFAULT_SELECTION,
  CARD_POSITIONS,
  type CardPosition,
  CARD_PIXELS,
  CARD_TEMPLATES,
  cardLines,
  type CardBackground,
  type CardFraming,
  type CardLines,
  type CardTemplate,
} from "@overload/shared/cards/content";
import type {
  GoalCardSourceDto,
  SetCardSourceDto,
} from "@overload/shared/contracts/cards";
import {
  buildGeneratedModule,
  GENERATED_TS,
  RENDER_TS,
} from "../../scripts/cards-renderer/build";

/**
 * Pitch 28 — the one card renderer (spec §14.5), through a recording
 * `Card2D` fake: what is drawn as text is exactly `cardLines`, everything
 * stays in the safe area, long names wrap and shrink, the result fits, and
 * the iPhone's generated copy draws the very same recording.
 */

type Call =
  | {
      op: "text";
      text: string;
      x: number;
      y: number;
      font: string;
      fill: string;
      width: number;
      baseline: string;
    }
  | { op: "rect"; x: number; y: number; w: number; h: number; fill: string }
  | { op: "clear"; x: number; y: number; w: number; h: number }
  | {
      op: "path";
      fill: string;
      x: number;
      y: number;
      w: number;
      h: number;
    }
  | { op: "image"; name: string; x: number; y: number; w: number; h: number }
  // R3: the media's flip, and the restore that ends it (other saves and
  // restores, which change no transform, are not recorded).
  | { op: "translate" | "scale"; x: number; y: number }
  | { op: "restore" };

/** Deterministic metrics: every glyph is 0.56 em wide. */
function sizeOf(font: string): number {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? Number(m[1]) : 10;
}

/** Every gradient the last recorder made, by id: its span and color stops. */
const GRADIENTS = new Map<
  string,
  { y0: number; y1: number; stops: [number, string][] }
>();

function recorder(): { ctx: Card2D; calls: Call[] } {
  const calls: Call[] = [];
  let gradients = 0;
  GRADIENTS.clear();
  let points: [number, number][] = [];
  const saved: boolean[] = [];
  const ctx: Card2D & { fillStyle: unknown } = {
    fillStyle: "#000",
    font: "10px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    fillRect(x, y, w, h) {
      calls.push({ op: "rect", x, y, w, h, fill: String(this.fillStyle) });
    },
    clearRect(x, y, w, h) {
      calls.push({ op: "clear", x, y, w, h });
    },
    beginPath() {
      points = [];
    },
    moveTo(x, y) {
      points.push([x, y]);
    },
    lineTo(x, y) {
      points.push([x, y]);
    },
    arcTo(x1, y1, x2, y2) {
      points.push([x1, y1], [x2, y2]);
    },
    closePath() {},
    fill() {
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      calls.push({
        op: "path",
        fill: String(this.fillStyle),
        x,
        y,
        w: Math.max(...xs) - x,
        h: Math.max(...ys) - y,
      });
    },
    fillText(text, x, y) {
      calls.push({
        op: "text",
        text,
        x,
        y,
        font: this.font,
        fill: String(this.fillStyle),
        width: this.measureText(text).width,
        baseline: this.textBaseline,
      });
    },
    measureText(text) {
      return { width: text.length * sizeOf(this.font) * 0.56 };
    },
    drawImage(image, x, y, w, h) {
      calls.push({
        op: "image",
        name: (image as unknown as { name: string }).name,
        x,
        y,
        w,
        h,
      });
    },
    createLinearGradient(_x0, y0, _x1, y1) {
      const id = `gradient#${++gradients}`;
      const g = { y0, y1, stops: [] as [number, string][] };
      GRADIENTS.set(id, g);
      return {
        addColorStop(offset: number, color: string) {
          g.stops.push([offset, color]);
        },
        toString: () => id,
      } as never;
    },
    save() {
      saved.push(false);
    },
    restore() {
      if (saved.pop()) calls.push({ op: "restore" });
    },
    translate(x, y) {
      if (saved.length) saved[saved.length - 1] = true;
      calls.push({ op: "translate", x, y });
    },
    scale(x, y) {
      if (saved.length) saved[saved.length - 1] = true;
      calls.push({ op: "scale", x, y });
    },
  };
  return { ctx, calls };
}

const mark: CardImage & { name: string } = {
  name: "mark",
  width: 512,
  height: 512,
};
const photo: CardImage & { name: string } = {
  name: "photo",
  width: 3024,
  height: 4032,
};
const assets: CardAssets = { mark, photo, fontFamily: "Inter" };

const goal: GoalCardSourceDto = {
  kind: "goal",
  goalId: "g",
  exerciseName: "Barbell Bench Press",
  targetWeightLbs: 315,
  targetReps: 1,
  achieved: { weightLbs: 320, reps: 1 },
  reachedOnIso: "2026-11-30",
  identity: { displayName: "Troy R.", username: "troy" },
};
const set: SetCardSourceDto = {
  kind: "set",
  loggedSetId: "s",
  loggedSessionId: "w",
  exerciseName: "Hack Squat",
  weightLbs: null,
  reps: 12,
  performedOnIso: "2026-12-01",
  identity: { displayName: null, username: null },
};

function draw(
  lines: CardLines,
  background: CardBackground,
  a: CardAssets = assets,
  template: CardTemplate = "classic",
) {
  const { ctx, calls } = recorder();
  drawProgressCard(ctx, lines, { template, background }, a);
  return calls;
}
/**
 * A text's vertical extent: from its top (textBaseline "top"), or around
 * its alphabetic baseline (the whole em above, a quarter below).
 */
function extent(t: { y: number; font: string; baseline: string }) {
  const size = sizeOf(t.font);
  return t.baseline === "alphabetic"
    ? { top: t.y - size, bottom: t.y + size * 0.25 }
    : { top: t.y, bottom: t.y + size };
}
/** The alpha of an "rgba(0, 0, 0, a)" fill, or null for anything else. */
function blackAlpha(fill: string): number | null {
  const m = /^rgba\(0, 0, 0, ([\d.]+)\)$/.exec(fill);
  return m ? Number(m[1]) : null;
}

/**
 * How dark the full-width fills drawn over the photo make the frame at `y`:
 * 1 − Π(1 − alpha) over the solid scrims and the gradients covering `y`.
 */
function darkness(calls: Call[], y: number): number {
  const iPhoto = calls.findIndex((c) => c.op === "image" && c.name === "photo");
  let clear = 1;
  for (const c of calls.slice(iPhoto + 1)) {
    if (c.op !== "rect" || c.x !== 0 || c.w !== CARD_WIDTH) continue;
    if (y < c.y || y > c.y + c.h) continue;
    let a = blackAlpha(c.fill);
    const g = GRADIENTS.get(c.fill);
    if (g) {
      const t = (y - g.y0) / (g.y1 - g.y0);
      const stops = g.stops.map(([o, col]) => [o, blackAlpha(col) ?? 0]);
      a = stops[0][1];
      for (let i = 1; i < stops.length; i++) {
        const [o0, a0] = stops[i - 1];
        const [o1, a1] = stops[i];
        if (t >= o0 && t <= o1) {
          a = o1 === o0 ? a1 : a0 + ((a1 - a0) * (t - o0)) / (o1 - o0);
          break;
        }
        if (t > o1) a = a1;
      }
    }
    if (a !== null) clear *= 1 - a;
  }
  return 1 - clear;
}

/** WCAG contrast of white (at `alpha` over the background) on a white frame darkened by `d`. */
function contrastOnWhiteFrame(d: number, alpha = 1): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const bg = 255 * (1 - d);
  const fg = alpha * 255 + (1 - alpha) * bg;
  return (lin(fg) + 0.05) / (lin(bg) + 0.05);
}

const texts = (calls: Call[]) =>
  calls.filter((c): c is Extract<Call, { op: "text" }> => c.op === "text");

describe("the canvas", () => {
  it("is the content model's size", () => {
    expect({ width: CARD_WIDTH, height: CARD_HEIGHT }).toEqual(CARD_PIXELS);
    expect(CARD_SAFE).toEqual({ left: 96, right: 984, top: 240, bottom: 1640 });
  });
});

describe("what is drawn as text is exactly cardLines", () => {
  it.each(["dark", "light", "photo"] as const)("%s goal card", (style) => {
    const lines = cardLines(goal, {
      ...CARD_DEFAULT_SELECTION,
      username: true,
    });
    expect(texts(draw(lines, style)).map((t) => t.text)).toEqual([
      "Overload",
      "GOAL REACHED",
      "Barbell Bench Press",
      "315 lb × 1",
      "Reached with 320 lb × 1",
      "Reached Nov 30, 2026 · @troy",
    ]);
  });

  it("a bodyweight set card with everything optional off", () => {
    const lines = cardLines(set, {
      date: false,
      achieved: false,
      displayName: false,
      username: false,
    });
    const calls = draw(lines, "light");
    expect(texts(calls).map((t) => t.text)).toEqual([
      "Overload",
      "LOGGED SET",
      "Hack Squat",
      "12 reps",
      "Bodyweight",
    ]);
    // No meta line → no divider (the only safe-area-wide 2 px rect).
    expect(calls.some((c) => c.op === "rect" && c.h === 2)).toBe(false);
  });
});

describe("branding", () => {
  it("Classic draws the mark at the safe-area corner, compact but plainly visible (RD-55)", () => {
    const calls = draw(cardLines(goal, CARD_DEFAULT_SELECTION), "dark");
    const size = Math.round(64 * CLASSIC.lockup);
    expect(size).toBeGreaterThanOrEqual(48);
    expect(calls.filter((c) => c.op === "image")).toEqual([
      { op: "image", name: "mark", x: 96, y: 240, w: size, h: size },
    ]);
  });
});

describe("styles", () => {
  it("Dark and Light never draw an image but the mark", () => {
    for (const style of ["dark", "light"] as const) {
      const images = draw(cardLines(goal, CARD_DEFAULT_SELECTION), style)
        .filter((c) => c.op === "image")
        .map((c) => (c as { name: string }).name);
      expect(images).toEqual(["mark"]);
    }
  });

  it("Photo draws the photo cover-fit, then the scrim, then the text", () => {
    const calls = draw(cardLines(goal, CARD_DEFAULT_SELECTION), "photo");
    const iPhoto = calls.findIndex(
      (c) => c.op === "image" && c.name === "photo",
    );
    const iScrim = calls.findIndex(
      (c) => c.op === "rect" && c.fill === CARD_MEDIA_SCRIM.classic,
    );
    const iText = calls.findIndex((c) => c.op === "text");
    expect(iPhoto).toBeGreaterThanOrEqual(0);
    expect(iPhoto).toBeLessThan(iScrim);
    expect(iScrim).toBeLessThan(iText);
    const p = calls[iPhoto] as Extract<Call, { op: "image" }>;
    // 3024 × 4032 scaled to cover 1080 × 1920, centered.
    expect(p.h).toBeCloseTo(1920);
    expect(p.w).toBeCloseTo(1440);
    expect(p.x).toBeCloseTo(-180);
    expect(p.y).toBeCloseTo(0);
    // White text on a photo.
    expect(
      texts(calls).find((t) => t.text === "Barbell Bench Press")?.fill,
    ).toBe("#ffffff");
  });

  it("Photo with no photo still draws a readable card", () => {
    const calls = draw(cardLines(goal, CARD_DEFAULT_SELECTION), "photo", {
      mark,
    });
    expect(
      calls
        .filter((c) => c.op === "image")
        .map((c) => (c as { name: string }).name),
    ).toEqual(["mark"]);
    expect(texts(calls).length).toBe(6);
  });
});

describe("layout", () => {
  const LONG =
    "Single Arm Neutral Grip Chest Supported Machine Row With Pause And Extra Long Description Words";

  function inSafeArea(calls: Call[]) {
    for (const t of texts(calls)) {
      const size = sizeOf(t.font);
      expect(t.x).toBeGreaterThanOrEqual(CARD_SAFE.left);
      expect(t.x + t.width).toBeLessThanOrEqual(CARD_SAFE.right + 0.001);
      expect(t.y).toBeGreaterThanOrEqual(CARD_SAFE.top);
      expect(t.y + size).toBeLessThanOrEqual(CARD_SAFE.bottom);
    }
  }

  it("a long name wraps to at most 3 lines, shrinks, and stays inside the safe area", () => {
    // Twice the long name: too long even at the smallest size, so it ellipsizes.
    const lines = cardLines(
      { ...goal, exerciseName: `${LONG} ${LONG}` },
      { ...CARD_DEFAULT_SELECTION, displayName: true, username: true },
    );
    const calls = draw(lines, "dark");
    const nameLines = texts(calls).filter(
      (t) =>
        sizeOf(t.font) >= CLASSIC.name.at(-1)! &&
        sizeOf(t.font) <= CLASSIC.name[0] &&
        t.text !== "Overload",
    );
    expect(nameLines.length).toBeLessThanOrEqual(3);
    expect(sizeOf(nameLines[0].font)).toBe(CLASSIC.name.at(-1));
    expect(nameLines[nameLines.length - 1].text.endsWith("…")).toBe(true);
    inSafeArea(calls);
  });

  it("a name that fits stays at 52 px on one line", () => {
    const calls = draw(cardLines(goal, CARD_DEFAULT_SELECTION), "dark");
    const name = texts(calls).find((t) => t.text === "Barbell Bench Press");
    expect(sizeOf(name!.font)).toBe(52);
    inSafeArea(calls);
  });

  it("the result shrinks from 120 px until it fits 888 px", () => {
    // The fake's glyphs are 0.56 em: "12 reps" fits at 120 px.
    const short = texts(
      draw(cardLines(set, CARD_DEFAULT_SELECTION), "dark"),
    ).find((t) => t.text === "12 reps")!;
    expect(sizeOf(short.font)).toBe(120);
    const longest = cardLines(
      { ...goal, targetWeightLbs: 9999.99, targetReps: 99 },
      CARD_DEFAULT_SELECTION,
    );
    const r = texts(draw(longest, "dark")).find(
      (t) => t.text === longest.result,
    )!;
    expect(sizeOf(r.font)).toBeLessThan(120);
    expect(sizeOf(r.font)).toBeGreaterThanOrEqual(CLASSIC.result.to);
    expect(r.width).toBeLessThanOrEqual(888);
  });

  it("the block is bottom-anchored at the safe-area floor", () => {
    const calls = texts(draw(cardLines(goal, CARD_DEFAULT_SELECTION), "dark"));
    const meta = calls[calls.length - 1];
    expect(meta.y + 34).toBe(CARD_SAFE.bottom);
  });

  it("a long meta line is ellipsized to the safe width", () => {
    const lines = cardLines(
      {
        ...goal,
        identity: {
          displayName: "A Very Long Display Name That Goes On",
          username: "an_extremely_long_username_here",
        },
      },
      { ...CARD_DEFAULT_SELECTION, displayName: true, username: true },
    );
    const meta = texts(draw(lines, "dark")).at(-1)!;
    expect(meta.text.endsWith("…")).toBe(true);
    expect(meta.width).toBeLessThanOrEqual(888);
  });

  it("ellipsizing never cuts an emoji in half (review #8)", () => {
    // With the fake's metrics the old UTF-16 cut fell inside a surrogate pair.
    const lines = cardLines(
      {
        ...goal,
        exerciseName: `Cable Row ${"💪".repeat(60)}`,
        identity: { displayName: `A${"💪".repeat(30)}`, username: null },
      },
      { ...CARD_DEFAULT_SELECTION, displayName: true },
    );
    const lone =
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    const drawn = texts(draw(lines, "dark"));
    expect(drawn.some((t) => t.text.endsWith("…"))).toBe(true);
    for (const t of drawn) expect(t.text).not.toMatch(lone);
  });
});

describe("the iPhone's generated copy (RD-3)", () => {
  it("is exactly a fresh build of render.ts (run `npm run cards:renderer`)", () => {
    expect(fs.readFileSync(GENERATED_TS, "utf8")).toBe(
      buildGeneratedModule(fs.readFileSync(RENDER_TS, "utf8")),
    );
  });

  it("evaluates on its own and draws the same recording as the module", () => {
    const sandbox: {
      __overloadCards?: { drawProgressCard: typeof drawProgressCard };
    } = {};
    vm.runInNewContext(CARD_RENDERER_SOURCE, { globalThis: sandbox });
    const generated = sandbox.__overloadCards!.drawProgressCard;
    expect(typeof generated).toBe("function");
    for (const background of CARD_BACKGROUNDS) {
      for (const template of CARD_TEMPLATES) {
        for (const lines of [
          cardLines(goal, { ...CARD_DEFAULT_SELECTION, username: true }),
          cardLines(set, CARD_DEFAULT_SELECTION),
          cardLines(
            {
              ...goal,
              exerciseName:
                "Single Arm Neutral Grip Chest Supported Machine Row With Pause",
            },
            CARD_DEFAULT_SELECTION,
          ),
        ]) {
          const a = recorder();
          drawProgressCard(a.ctx, lines, { template, background }, assets);
          const b = recorder();
          generated(b.ctx, lines, { template, background }, assets);
          expect(b.calls).toEqual(a.calls);
        }
      }
    }
  });
});

describe("templates × backgrounds × card types (R1, RD-25–RD-28)", () => {
  const LONG =
    "Single Arm Neutral Grip Chest Supported Machine Row With Pause And Extra Long Description Words";
  const sources = {
    goal: cardLines(goal, { ...CARD_DEFAULT_SELECTION, username: true }),
    set: cardLines(set, CARD_DEFAULT_SELECTION),
    long: cardLines(
      { ...goal, exerciseName: LONG, targetWeightLbs: 9999.99, targetReps: 99 },
      { ...CARD_DEFAULT_SELECTION, displayName: true, username: true },
    ),
  };
  const combos = CARD_TEMPLATES.flatMap((template) =>
    CARD_BACKGROUNDS.flatMap((background) =>
      (Object.keys(sources) as (keyof typeof sources)[]).map(
        (kind) => [template, background, kind] as const,
      ),
    ),
  );

  /** The texts a template must draw: every line, the lockup, nothing else. */
  function expected(lines: CardLines, template: CardTemplate): string[] {
    if (template === "spotlight") {
      // The scoreboard: the tag, each stat's label, value, and unit; the
      // second line unless a stat already shows it (Bodyweight).
      const shown = new Set(lines.stats.map((st) => st.value));
      return [
        lines.eyebrow,
        CARD_HIGHLIGHT_TAG,
        ...lines.stats.flatMap((st) => [st.label, st.value, st.unit]),
        lines.second && !shown.has(lines.second) ? lines.second : null,
        lines.meta,
        "Overload",
      ].filter((t): t is string => t !== null);
    }
    return [
      lines.eyebrow,
      lines.result,
      lines.second,
      lines.meta,
      "Overload",
    ].filter((t): t is string => t !== null);
  }

  it.each(combos)(
    "%s on %s (%s): draws exactly its lines and the lockup, inside the safe area",
    (template, background, kind) => {
      const lines = sources[kind];
      const calls = draw(lines, background, assets, template);
      const drawn = texts(calls).map((t) => t.text);
      // The name may wrap or ellipsize; everything else is drawn whole.
      for (const t of expected(lines, template)) {
        if (t === lines.meta && kind === "long") continue;
        if (template !== "spotlight" && t === lines.result && kind === "long") {
          continue;
        }
        expect(drawn).toContain(t);
      }
      expect(drawn.filter((t) => t === "Overload")).toHaveLength(1);
      // Mandatory branding: the mark is drawn on every card (RD-27).
      expect(
        calls.filter((c) => c.op === "image" && c.name === "mark"),
      ).toHaveLength(1);
      // No line the source doesn't have, no id, no other data.
      const allowed = new Set([...expected(lines, template), "Overload"]);
      // Spotlight sets the name in capitals (RD-51); the words are the same.
      const name =
        template === "spotlight"
          ? lines.name.toLocaleUpperCase("en-US")
          : lines.name;
      // Everything else must be the name's lines, in order (the last may
      // end in an ellipsis), plus at most one ellipsized meta line.
      const meta = drawn.filter(
        (t) =>
          !allowed.has(t) &&
          t.endsWith("…") &&
          lines.meta !== null &&
          lines.meta.startsWith(t.slice(0, -1)),
      );
      expect(meta.length).toBeLessThanOrEqual(1);
      const nameLines = drawn.filter(
        (t) => !allowed.has(t) && !meta.includes(t),
      );
      expect(nameLines.length).toBeGreaterThanOrEqual(1);
      expect(nameLines.length).toBeLessThanOrEqual(3);
      const joined = nameLines.join(" ");
      if (joined.endsWith("…")) {
        expect(name.startsWith(joined.slice(0, -1).trimEnd())).toBe(true);
      } else {
        expect(joined).toBe(name);
      }
      for (const t of texts(calls)) {
        const { top, bottom } = extent(t);
        expect(t.x).toBeGreaterThanOrEqual(CARD_SAFE.left);
        expect(t.x + t.width).toBeLessThanOrEqual(CARD_SAFE.right + 0.001);
        expect(top).toBeGreaterThanOrEqual(CARD_SAFE.top);
        expect(bottom).toBeLessThanOrEqual(CARD_SAFE.bottom + 0.001);
      }
      for (const c of calls) {
        if (c.op === "image" && c.name === "mark") {
          expect(c.x).toBeGreaterThanOrEqual(CARD_SAFE.left);
          expect(c.x + c.w).toBeLessThanOrEqual(CARD_SAFE.right);
          expect(c.y).toBeGreaterThanOrEqual(CARD_SAFE.top);
          expect(c.y + c.h).toBeLessThanOrEqual(CARD_SAFE.bottom);
        }
      }
    },
  );

  it.each(CARD_TEMPLATES)(
    "%s on Video is a transparent overlay: cleared, no opaque background, no photo",
    (template) => {
      const calls = draw(sources.goal, "video", assets, template);
      expect(calls[0]).toEqual({ op: "clear", x: 0, y: 0, w: 1080, h: 1920 });
      expect(
        calls.some(
          (c) =>
            c.op === "rect" &&
            c.w === 1080 &&
            c.h === 1920 &&
            !c.fill.startsWith("rgba("),
        ),
      ).toBe(false);
      expect(calls.some((c) => c.op === "image" && c.name === "photo")).toBe(
        false,
      );
      // White text on a frame, like a photo (Spotlight's eyebrow sits on
      // its blue title slab).
      expect(texts(calls).find((t) => t.text === "GOAL REACHED")?.fill).toBe(
        template === "spotlight"
          ? SPOTLIGHT.slabMuted
          : "rgba(255, 255, 255, 0.88)",
      );
    },
  );

  it.each(CARD_TEMPLATES)(
    "%s on Photo draws the photo first, then a scrim, then text",
    (template) => {
      const calls = draw(sources.set, "photo", assets, template);
      const iPhoto = calls.findIndex(
        (c) => c.op === "image" && c.name === "photo",
      );
      const iScrim = calls.findIndex(
        (c, i) =>
          i > iPhoto && c.op === "rect" && c.fill.startsWith("rgba(0, 0, 0"),
      );
      const iText = calls.findIndex((c) => c.op === "text");
      expect(iPhoto).toBeGreaterThanOrEqual(0);
      expect(iScrim).toBeGreaterThan(iPhoto);
      expect(iText).toBeGreaterThan(iScrim);
    },
  );

  it("Panel draws its panel behind the text, with a hairline on Light", () => {
    const dark = draw(sources.goal, "dark", assets, "panel");
    const panels = dark.filter((c) => c.op === "path");
    expect(panels).toHaveLength(1);
    expect(panels[0]).toMatchObject({ fill: "#141416", x: 72, w: 936 });
    const panel = panels[0] as Extract<Call, { op: "path" }>;
    expect(panel.y + panel.h).toBe(CARD_SAFE.bottom);
    for (const t of texts(dark)) {
      expect(t.y).toBeGreaterThanOrEqual(panel.y);
    }
    const light = draw(sources.goal, "light", assets, "panel");
    expect(
      light
        .filter((c) => c.op === "path")
        .map((c) => (c as { fill: string }).fill),
    ).toEqual(["#e4e4e8", "#ffffff"]);
    const media = draw(sources.goal, "video", assets, "panel");
    expect(
      media
        .filter((c) => c.op === "path")
        .map((c) => (c as { fill: string }).fill),
    ).toEqual(["rgba(0, 0, 0, 0.62)"]);
  });

  describe("Spotlight, the broadcast scoreboard (R1, RD-51)", () => {
    const legPress = cardLines(
      { ...set, exerciseName: "Leg Press", weightLbs: 310, reps: 11 },
      CARD_DEFAULT_SELECTION,
    );
    const find = (calls: Call[], text: string) =>
      texts(calls).find((t) => t.text === text)!;
    /** The title slab (the footer bars share its blue, but are small). */
    const slabOf = (calls: Call[]) =>
      calls.find(
        (c) => c.op === "path" && c.fill === SPOTLIGHT.slab && c.w > 300,
      ) as Extract<Call, { op: "path" }>;

    it.each(CARD_BACKGROUNDS)(
      "on %s: lockup and TRAINING HIGHLIGHT in the header, WEIGHT and REPS side by side",
      (background) => {
        const calls = draw(legPress, background, assets, "spotlight");
        // Header: the mark at the safe-area's top-left corner, the tag to
        // the right on the accent slab, both above everything else.
        const mk = calls.find(
          (c) => c.op === "image" && c.name === "mark",
        ) as Extract<Call, { op: "image" }>;
        expect([mk.x, mk.y]).toEqual([CARD_SAFE.left, CARD_SAFE.top]);
        const tag = find(calls, CARD_HIGHLIGHT_TAG);
        expect(tag.fill).toBe(SPOTLIGHT.slabText);
        expect(tag.x + tag.width).toBeLessThanOrEqual(CARD_SAFE.right);
        expect(tag.y).toBeLessThan(mk.y + mk.h);
        expect(
          calls.some(
            (c) =>
              c.op === "rect" &&
              c.fill === SPOTLIGHT.slab &&
              c.x + c.w === CARD_SAFE.right &&
              c.y <= tag.y,
          ),
        ).toBe(true);

        // The panel: the name in capitals on the title slab.
        const name = find(calls, "LEG PRESS");
        expect(name.fill).toBe(SPOTLIGHT.slabText);
        const slab = slabOf(calls);
        expect(name.y).toBeGreaterThanOrEqual(slab.y);
        expect(name.y + sizeOf(name.font)).toBeLessThanOrEqual(slab.y + slab.h);

        // WEIGHT then REPS: labels on one line, the figures on one baseline
        // at one size, 310 with a smaller "lb" on that same baseline.
        const weightLabel = find(calls, "WEIGHT");
        const repsLabel = find(calls, "REPS");
        expect(weightLabel.y).toBe(repsLabel.y);
        expect(weightLabel.x).toBeLessThan(repsLabel.x);
        const weight = find(calls, "310");
        const reps = find(calls, "11");
        const unit = find(calls, "lb");
        expect(sizeOf(weight.font)).toBe(sizeOf(reps.font));
        expect(sizeOf(weight.font)).toBe(SPOTLIGHT_SIZE.figure.from);
        expect(weight.y).toBe(reps.y);
        expect(unit.y).toBe(weight.y);
        expect(sizeOf(unit.font)).toBeLessThan(sizeOf(weight.font) / 2);
        expect(unit.x).toBeGreaterThan(weight.x + weight.width);
        expect(unit.x + unit.width).toBeLessThan(repsLabel.x);
        expect(weight.y).toBeGreaterThan(weightLabel.y);

        // A divider between the two areas.
        const divider = calls.find(
          (c) =>
            c.op === "rect" &&
            c.w === 2 &&
            c.x > unit.x + unit.width &&
            c.x < repsLabel.x,
        );
        expect(divider).toBeDefined();

        // The board sits under the slab; the footer (the date) below it.
        const date = find(calls, legPress.meta!);
        expect(date.y).toBeGreaterThan(weight.y);
        expect(slab.y).toBeGreaterThan(CARD_HEIGHT / 2);
      },
    );

    it("labels and the second line are top-aligned; figures sit on a shared baseline below them (review)", () => {
      for (const source of [legPress, sources.goal, sources.set]) {
        const calls = draw(source, "dark", assets, "spotlight");
        for (const label of ["WEIGHT", "LOAD", "REPS"]) {
          const l = texts(calls).find((t) => t.text === label);
          if (l) expect(l.baseline).toBe("top");
        }
        const second = source.second
          ? texts(calls).find((t) => t.text === source.second)
          : undefined;
        if (second && second.text !== "Bodyweight") {
          expect(second.baseline).toBe("top");
        }
        const reps = source.stats.find((st) => st.label === "REPS")!;
        const figure = texts(calls).find((t) => t.text === reps.value)!;
        const label = find(calls, "REPS");
        expect(figure.baseline).toBe("alphabetic");
        // Digits rise about 0.73 em above the baseline (Inter's figure
        // height, the renderer's FIGURE_HEIGHT): their top clears the label.
        expect(figure.y - sizeOf(figure.font) * 0.73).toBeGreaterThanOrEqual(
          label.y + sizeOf(label.font),
        );
        if (second && second.text !== "Bodyweight") {
          expect(second.y).toBeGreaterThan(figure.y);
        }
      }
      // Nothing after the card is left on the alphabetic baseline.
      const { ctx } = recorder();
      drawProgressCard(
        ctx,
        legPress,
        { template: "spotlight", background: "dark" },
        assets,
      );
      expect(ctx.textBaseline).toBe("top");
    });

    it("the media stays visible: a light scrim, a translucent board, gradients only top and bottom", () => {
      const calls = draw(legPress, "photo", assets, "spotlight");
      expect(
        calls.some(
          (c) => c.op === "rect" && c.fill === CARD_MEDIA_SCRIM.spotlight,
        ),
      ).toBe(true);
      const board = calls.find(
        (c) => c.op === "rect" && c.fill === SPOTLIGHT.board.media,
      ) as Extract<Call, { op: "rect" }>;
      expect(board).toBeDefined();
      expect(board.y).toBeGreaterThan(CARD_HEIGHT / 2);
      // Nothing opaque is drawn over the middle of the frame.
      const iPhoto = calls.findIndex(
        (c) => c.op === "image" && c.name === "photo",
      );
      expect(iPhoto).toBeGreaterThanOrEqual(0);
      for (const c of calls.slice(iPhoto + 1)) {
        if (
          c.op !== "rect" ||
          c.fill.startsWith("rgba(") ||
          c.fill.startsWith("gradient")
        )
          continue;
        const coversMiddle = c.y < 900 && c.y + c.h > 700 && c.w > 200;
        expect(coversMiddle).toBe(false);
      }
    });

    it("Dark uses the card surface, Light a white board with a hairline edge", () => {
      const dark = draw(legPress, "dark", assets, "spotlight");
      expect(dark.some((c) => c.op === "rect" && c.fill === "#141416")).toBe(
        true,
      );
      const light = draw(legPress, "light", assets, "spotlight");
      const fills = light
        .filter((c) => c.op === "rect")
        .map((c) => (c as { fill: string }).fill);
      expect(fills).toContain("#e4e4e8");
      expect(fills).toContain("#ffffff");
      // Text on Light's board is the dark foreground.
      expect(find(light, "310").fill).toBe("#0e0e10");
    });

    it("a bodyweight set: LOAD Bodyweight then REPS, Bodyweight said once, no lb", () => {
      const calls = draw(sources.set, "dark", assets, "spotlight");
      const drawn = texts(calls).map((t) => t.text);
      expect(drawn.filter((t) => t === "Bodyweight")).toHaveLength(1);
      expect(drawn).toContain("LOAD");
      expect(drawn).toContain("12");
      expect(drawn).not.toContain("lb");
      expect(drawn).not.toContain("WEIGHT");
      expect(find(calls, "LOAD").x).toBeLessThan(find(calls, "REPS").x);
    });

    it("a goal shows its target on the board and how it was reached below", () => {
      const calls = draw(sources.goal, "dark", assets, "spotlight");
      expect(find(calls, "315")).toBeDefined();
      expect(find(calls, "1")).toBeDefined();
      const reached = find(calls, sources.goal.second!);
      expect(reached.y).toBeGreaterThan(find(calls, "315").y);
    });

    it("a 9999.99 × 99 target shrinks both figures together and stays in its columns", () => {
      const calls = draw(sources.long, "video", assets, "spotlight");
      const weight = find(calls, "9999.99");
      const reps = find(calls, "99");
      const unit = find(calls, "lb");
      expect(sizeOf(weight.font)).toBe(sizeOf(reps.font));
      expect(sizeOf(weight.font)).toBeLessThan(SPOTLIGHT_SIZE.figure.from);
      expect(sizeOf(weight.font)).toBeGreaterThanOrEqual(
        SPOTLIGHT_SIZE.figure.to,
      );
      expect(unit.x + unit.width).toBeLessThan(find(calls, "REPS").x);
      expect(reps.x + reps.width).toBeLessThanOrEqual(CARD_SAFE.right);
    });

    it("a long name wraps in capitals inside the slab, at most 3 lines", () => {
      const calls = draw(sources.long, "dark", assets, "spotlight");
      const slab = slabOf(calls);
      const lines = texts(calls).filter(
        (t) => t.fill === SPOTLIGHT.slabText && t.text !== CARD_HIGHLIGHT_TAG,
      );
      expect(lines.length).toBeGreaterThan(1);
      expect(lines.length).toBeLessThanOrEqual(3);
      for (const l of lines) {
        expect(l.text).toBe(l.text.toLocaleUpperCase("en-US"));
        expect(l.x + l.width).toBeLessThanOrEqual(slab.x + slab.w);
        expect(l.y).toBeGreaterThanOrEqual(slab.y);
      }
    });
  });

  describe("compact overlays: the media is the focus (RD-55)", () => {
    const legPress = cardLines(
      {
        ...set,
        exerciseName: "Leg Press",
        weightLbs: 310,
        reps: 11,
        identity: { displayName: "Troy R.", username: "troy" },
      },
      { ...CARD_DEFAULT_SELECTION, displayName: true, username: true },
    );
    /** The top of the bottom block: its highest text, panel, or slab below the header. */
    function blockTop(calls: Call[], headerBottom: number) {
      let top = CARD_HEIGHT;
      for (const c of calls) {
        if (c.op === "text") {
          const t = extent(c).top;
          if (t > headerBottom) top = Math.min(top, t);
        } else if (
          (c.op === "path" || c.op === "rect") &&
          !c.fill.startsWith("gradient") &&
          c.y > headerBottom &&
          c.w < CARD_WIDTH
        ) {
          top = Math.min(top, c.y);
        }
      }
      return top;
    }

    it("each template's type is about 25–35 % smaller than R1's", () => {
      // R1: Classic name 72, result 168; Spotlight name 64, figure 192;
      // Panel name 60, result 136, padding 56.
      expect(CLASSIC.name[0] / 72).toBeLessThanOrEqual(0.75);
      expect(CLASSIC.result.from / 168).toBeLessThanOrEqual(0.75);
      expect(SPOTLIGHT_SIZE.name[0] / 64).toBeLessThanOrEqual(0.7);
      expect(SPOTLIGHT_SIZE.figure.from / 192).toBeLessThanOrEqual(0.7);
      expect(PANEL.name[0] / 60).toBeLessThanOrEqual(0.72);
      expect(PANEL.result.from / 136).toBeLessThanOrEqual(0.72);
      expect(PANEL.padding / 56).toBeLessThanOrEqual(0.72);
    });

    it.each([
      // [template, R1 bottom-block height for this card, allowed share]
      ["classic", 535, 0.75],
      ["spotlight", 560, 0.7],
      ["panel", 580, 0.72],
    ] as const)(
      "%s: the bottom block is at most its target share of R1's height",
      (template, r1, share) => {
        const calls = draw(legPress, "photo", assets, template);
        const height = CARD_SAFE.bottom - blockTop(calls, 400);
        expect(height).toBeLessThanOrEqual(r1 * share);
        expect(height).toBeGreaterThan(200); // still a real overlay
      },
    );

    it.each(CARD_TEMPLATES)(
      "%s on media: a whisper over the frame, and no darkening of the middle",
      (template) => {
        const calls = draw(legPress, "photo", assets, template);
        const iPhoto = calls.findIndex(
          (c) => c.op === "image" && c.name === "photo",
        );
        const after = calls.slice(iPhoto + 1);
        // The only full-frame fill after the photo is the whisper.
        const full = after.filter(
          (c) =>
            c.op === "rect" &&
            c.x === 0 &&
            c.y === 0 &&
            c.w === CARD_WIDTH &&
            c.h === CARD_HEIGHT &&
            !c.fill.startsWith("gradient"),
        );
        expect(full).toEqual([
          expect.objectContaining({ fill: CARD_MEDIA_SCRIM[template] }),
        ]);
        const alpha = Number(
          /, ([\d.]+)\)$/.exec(CARD_MEDIA_SCRIM[template])![1],
        );
        expect(alpha).toBeLessThanOrEqual(0.1);
        // Gradients: the top fade ends by CARD_TOP_FADE.height, and the
        // bottom fade starts no higher than 240 px above the block.
        const top = blockTop(calls, 400);
        for (const c of after) {
          if (c.op !== "rect" || !c.fill.startsWith("gradient")) continue;
          const isTop = c.y === 0 && c.h <= CARD_TOP_FADE.height;
          const isBottom = c.y >= top - 240 && c.y + c.h === CARD_HEIGHT;
          expect(isTop || isBottom).toBe(true);
        }
      },
    );

    it.each(["classic", "spotlight"] as const)(
      "%s on a white frame: the wordmark keeps 3:1 and the bottom text 4.5:1 (review)",
      (template) => {
        const calls = draw(legPress, "photo", assets, template);
        const word = texts(calls).find((t) => t.text === "Overload")!;
        // The wordmark (large text): along its whole height.
        for (const y of [word.y, word.y + sizeOf(word.font)]) {
          expect(
            contrastOnWhiteFrame(darkness(calls, y)),
          ).toBeGreaterThanOrEqual(3);
        }
        // Text drawn straight on the frame below the header (not on a panel):
        // Classic's whole block, Spotlight's footer line.
        const onFrame = texts(calls).filter(
          (t) =>
            extent(t).top > 400 &&
            (template === "classic" || t.text === legPress.meta),
        );
        expect(onFrame.length).toBeGreaterThan(0);
        for (const t of onFrame) {
          const alpha = /rgba\(255, 255, 255, ([\d.]+)\)/.exec(t.fill);
          const c = contrastOnWhiteFrame(
            darkness(calls, extent(t).top),
            alpha ? Number(alpha[1]) : 1,
          );
          expect(c).toBeGreaterThanOrEqual(4.5);
        }
      },
    );

    it.each(CARD_TEMPLATES)(
      "%s keeps the optional date and identity, the mandatory lockup, and every value",
      (template) => {
        for (const background of CARD_BACKGROUNDS) {
          const calls = draw(legPress, background, assets, template);
          const drawn = texts(calls).map((t) => t.text);
          expect(drawn).toContain("Overload");
          expect(
            calls.filter((c) => c.op === "image" && c.name === "mark"),
          ).toHaveLength(1);
          const joined = drawn.join(" ");
          expect(joined).toContain("@troy");
          expect(joined).toContain("Troy R.");
          expect(joined).toContain("310");
          expect(joined).toContain("11");
        }
      },
    );
  });

  it("the three templates are different compositions, not recolors", () => {
    const signature = (template: CardTemplate) =>
      texts(draw(sources.goal, "dark", assets, template)).map((t) => [
        t.text,
        Math.round(t.x),
        Math.round(t.y),
        sizeOf(t.font),
      ]);
    const [a, b, c] = CARD_TEMPLATES.map(signature);
    expect(a).not.toEqual(b);
    expect(b).not.toEqual(c);
    expect(a).not.toEqual(c);
  });
});

describe("media framing in the renderer (R3, RD-57)", () => {
  const lines = cardLines(goal, CARD_DEFAULT_SELECTION);
  const drawFramed = (
    framing: CardFraming | undefined,
    template: CardTemplate = "classic",
    background: CardBackground = "photo",
  ) => {
    const { ctx, calls } = recorder();
    drawProgressCard(ctx, lines, { template, background, framing }, assets);
    return calls;
  };
  // The card's own media base is the same near-black as the Fit backdrop
  // (CARD_PALETTE.media.background): count the full-card fills of it.
  const backdrops = (calls: Call[]) =>
    calls.filter(
      (c) =>
        c.op === "rect" &&
        c.fill === CARD_FIT_BACKDROP &&
        c.w === CARD_WIDTH &&
        c.h === CARD_HEIGHT,
    ).length;
  const photoCall = (calls: Call[]) =>
    calls.find(
      (c): c is Extract<Call, { op: "image" }> =>
        c.op === "image" && c.name === "photo",
    )!;

  it("no framing, and the default framing, draw exactly what R1 drew (cover, centered)", () => {
    const before = drawFramed(undefined);
    const p = photoCall(before);
    expect([p.x, p.y, p.w, p.h]).toEqual([-180, 0, 1440, 1920]);
    expect(
      drawFramed({ mode: "fill", zoom: 1, x: 0, y: 0, flip: false }),
    ).toEqual(before);
    // No transform and no backdrop when nothing is framed.
    expect(before.some((c) => c.op === "translate" || c.op === "scale")).toBe(
      false,
    );
    expect(backdrops(before)).toBe(1); // the card's base only
  });

  it("draws the photo at the shared placement for every framing", () => {
    for (const framing of [
      { mode: "fill" as const, zoom: 2.5, x: 120, y: -300, flip: false },
      { mode: "fit" as const, zoom: 1, x: 0, y: 400, flip: true },
      { mode: "fit" as const, zoom: 3, x: -500, y: 0, flip: false },
    ]) {
      const want = placeCardMedia(photo.width, photo.height, framing);
      const got = photoCall(drawFramed(framing));
      expect(got.x).toBeCloseTo(want.left, 6);
      expect(got.y).toBeCloseTo(want.top, 6);
      expect(got.w).toBeCloseTo(want.width, 6);
      expect(got.h).toBeCloseTo(want.height, 6);
    }
  });

  it("the flip mirrors the photo only: transform, photo, restore, then scrims and text", () => {
    const framing = {
      mode: "fill" as const,
      zoom: 2,
      x: 200,
      y: 0,
      flip: true,
    };
    for (const template of CARD_TEMPLATES) {
      const calls = drawFramed(framing, template);
      const p = placeCardMedia(photo.width, photo.height, framing);
      const iT = calls.findIndex((c) => c.op === "translate");
      const iS = calls.findIndex((c) => c.op === "scale");
      const iPhoto = calls.findIndex(
        (c) => c.op === "image" && c.name === "photo",
      );
      const iRestore = calls.findIndex((c) => c.op === "restore");
      expect(calls[iT]).toEqual({
        op: "translate",
        x: 2 * p.left + p.width,
        y: 0,
      });
      expect(calls[iS]).toEqual({ op: "scale", x: -1, y: 1 });
      expect(iT).toBeLessThan(iS);
      expect(iS).toBeLessThan(iPhoto);
      expect(iRestore).toBe(iPhoto + 1);
      // Exactly one transform pair, and everything else is drawn after it
      // is undone: the text, the mark, the scrims are never mirrored.
      expect(calls.filter((c) => c.op === "translate")).toHaveLength(1);
      expect(calls.filter((c) => c.op === "scale")).toHaveLength(1);
      const after = calls.slice(iRestore + 1);
      expect(after.some((c) => c.op === "text")).toBe(true);
      expect(after.some((c) => c.op === "image" && c.name === "mark")).toBe(
        true,
      );
      expect(
        calls
          .slice(0, iRestore)
          .some(
            (c) => c.op === "text" || (c.op === "image" && c.name === "mark"),
          ),
      ).toBe(false);
    }
  });

  it("Fit lays the dark backdrop under the photo; Fill at any zoom or offset shows none", () => {
    const fit = drawFramed({ mode: "fit", zoom: 1, x: 0, y: 0, flip: false });
    expect(backdrops(fit)).toBe(2); // the base, then the backdrop
    const iPhoto = fit.findIndex((c) => c.op === "image" && c.name === "photo");
    const lastBackdrop = fit.reduce(
      (at, c, i) => (c.op === "rect" && c.fill === CARD_FIT_BACKDROP ? i : at),
      -1,
    );
    expect(lastBackdrop).toBeLessThan(iPhoto);
    for (const framing of [
      { mode: "fill" as const, zoom: 1, x: 9999, y: -9999, flip: false },
      { mode: "fill" as const, zoom: 4, x: -9999, y: 9999, flip: true },
      { mode: "fill" as const, zoom: 0.1, x: 400, y: 400, flip: false },
    ]) {
      const calls = drawFramed(framing);
      expect(backdrops(calls)).toBe(1);
      const p = photoCall(calls);
      expect(p.x).toBeLessThanOrEqual(0.001);
      expect(p.y).toBeLessThanOrEqual(0.001);
      expect(p.x + p.w).toBeGreaterThanOrEqual(CARD_WIDTH - 0.001);
      expect(p.y + p.h).toBeGreaterThanOrEqual(CARD_HEIGHT - 0.001);
    }
  });

  it("framing never moves the text, the lockup, or the scrims (they stay anchored)", () => {
    for (const template of CARD_TEMPLATES) {
      const strip = (calls: Call[]) =>
        calls.filter(
          (c) =>
            !(c.op === "image" && c.name === "photo") &&
            c.op !== "translate" &&
            c.op !== "scale" &&
            c.op !== "restore" &&
            !(c.op === "rect" && c.fill === CARD_FIT_BACKDROP),
        );
      const plain = strip(drawFramed(undefined, template));
      for (const framing of [
        { mode: "fit" as const, zoom: 1.7, x: -100, y: 220, flip: true },
        { mode: "fill" as const, zoom: 3, x: 300, y: -500, flip: false },
      ]) {
        expect(strip(drawFramed(framing, template))).toEqual(plain);
      }
    }
  });

  it("the video overlay ignores framing (the frames are framed by the compositor)", () => {
    const framing = { mode: "fit" as const, zoom: 2, x: 50, y: 50, flip: true };
    for (const template of CARD_TEMPLATES) {
      expect(drawFramed(framing, template, "video")).toEqual(
        drawFramed(undefined, template, "video"),
      );
    }
  });

  it("drawCardMedia (the web's video frames) uses the same placement", () => {
    const { ctx, calls } = recorder();
    const frame = { name: "frame", width: 1920, height: 1080 };
    const framing = {
      mode: "fill" as const,
      zoom: 1.5,
      x: -300,
      y: 100,
      flip: true,
    };
    drawCardMedia(ctx, frame, 1920, 1080, framing);
    const want = placeCardMedia(1920, 1080, framing);
    const img = calls.find((c) => c.op === "image") as Extract<
      Call,
      { op: "image" }
    >;
    expect(img).toMatchObject({ name: "frame" });
    expect(img.x).toBeCloseTo(want.left, 6);
    expect(img.y).toBeCloseTo(want.top, 6);
    expect(img.w).toBeCloseTo(want.width, 6);
    expect(img.h).toBeCloseTo(want.height, 6);
    expect(calls.map((c) => c.op)).toEqual([
      "translate",
      "scale",
      "image",
      "restore",
    ]);
  });
});

describe("position: the information block in nine places (R4, RD-68 to RD-70)", () => {
  const ALL_ON = {
    date: true,
    achieved: true,
    displayName: true,
    username: true,
  };
  const longName: SetCardSourceDto = {
    ...set,
    exerciseName:
      "Single-Arm Half-Kneeling Landmine Press With Pause and Isometric Hold",
    weightLbs: 1234.75,
    reps: 100,
  };
  /** Goal (identity on, a long meta line), a bodyweight set, and a long name. */
  const CASES: [string, CardLines][] = [
    ["goal", cardLines(goal, ALL_ON)],
    ["bodyweight set", cardLines(set, CARD_DEFAULT_SELECTION)],
    ["long name, large numbers", cardLines(longName, ALL_ON)],
  ];
  const record = (
    lines: CardLines,
    template: CardTemplate,
    background: CardBackground,
    position?: CardPosition,
  ) => {
    const { ctx, calls } = recorder();
    drawProgressCard(
      ctx,
      lines,
      position ? { template, background, position } : { template, background },
      assets,
    );
    return { calls, gradients: [...GRADIENTS.values()] };
  };
  /** The block's own text: everything but the lockup and Spotlight's frame. */
  const blockTexts = (
    calls: Call[],
    lines: CardLines,
    template: CardTemplate,
  ) =>
    texts(calls).filter(
      (t) =>
        t.text !== "Overload" &&
        t.text !== CARD_HIGHLIGHT_TAG &&
        // Spotlight's meta line is its footer: part of the frame.
        !(template === "spotlight" && t.y >= 1600),
    );
  const box = (ts: Extract<Call, { op: "text" }>[]) => {
    const tops = ts.map((t) => extent(t).top);
    const bottoms = ts.map((t) => extent(t).bottom);
    return {
      left: Math.min(...ts.map((t) => t.x)),
      right: Math.max(...ts.map((t) => t.x + t.width)),
      top: Math.min(...tops),
      bottom: Math.max(...bottoms),
    };
  };

  it("has nine positions, and each template's default is where R3 drew it", () => {
    expect(CARD_POSITIONS).toHaveLength(9);
    expect(CARD_TEMPLATE_POSITION).toEqual({
      classic: "bottom-left",
      spotlight: "bottom-left",
      panel: "bottom-center",
    });
    expect(resolveCardPosition("panel", undefined)).toBe("bottom-center");
    expect(resolveCardPosition("classic", "nowhere")).toBe("bottom-left");
    expect(resolveCardPosition("classic", "top-right")).toBe("top-right");
  });

  it("the default position, named or absent, draws exactly what R3 drew", () => {
    for (const template of CARD_TEMPLATES) {
      for (const background of CARD_BACKGROUNDS) {
        for (const [, lines] of CASES) {
          expect(
            record(
              lines,
              template,
              background,
              CARD_TEMPLATE_POSITION[template],
            ),
          ).toEqual(record(lines, template, background));
        }
      }
    }
  });

  it("every position × template × card: inside the safe area, in its part of the card, branded", () => {
    for (const template of CARD_TEMPLATES) {
      for (const position of CARD_POSITIONS) {
        for (const [label, lines] of CASES) {
          const { calls } = record(lines, template, "photo", position);
          const where = `${template} ${position} ${label}`;
          // Branding: the mark and the wordmark, every time (RD-27).
          expect([
            where,
            calls.filter((c) => c.op === "image" && c.name === "mark").length,
          ]).toEqual([where, 1]);
          expect([
            where,
            texts(calls).filter((t) => t.text === "Overload").length,
          ]).toEqual([where, 1]);
          // Nothing leaves the safe area: Panel's own 72–1008 margins, the
          // others' 96–984; always 240–1640.
          const [minX, maxX] =
            template === "panel"
              ? [PANEL.left, PANEL.right]
              : [CARD_SAFE.left, CARD_SAFE.right];
          for (const t of texts(calls)) {
            const e = extent(t);
            expect([
              where,
              t.text,
              t.x >= minX - 0.5 && t.x + t.width <= maxX + 0.5,
            ]).toEqual([where, t.text, true]);
            expect([
              where,
              t.text,
              e.top >= CARD_SAFE.top - 0.5 &&
                e.bottom <= CARD_SAFE.bottom + 0.5,
            ]).toEqual([where, t.text, true]);
          }
          // The block is in the chosen row and column.
          const [row, col] = position.split("-");
          const b = box(blockTexts(calls, lines, template));
          if (template === "spotlight") {
            // Its text is left-aligned in the slab and board: the panels
            // are what sit at the column.
            const panels = calls.filter(
              (c) =>
                (c.op === "rect" && c.fill === SPOTLIGHT.board.media) ||
                (c.op === "path" && c.fill === SPOTLIGHT.slab),
            ) as { x: number; w: number }[];
            b.left = Math.min(...panels.map((c) => c.x));
            b.right = Math.max(...panels.map((c) => c.x + c.w));
          }
          if (template === "panel") {
            // Its text is left-aligned in the panel: the panel sits at the column.
            const panel = calls.find(
              (c) => c.op === "path" && c.fill === "rgba(0, 0, 0, 0.62)",
            ) as { x: number; w: number };
            b.left = panel.x;
            b.right = panel.x + panel.w;
          }
          const mid = (b.top + b.bottom) / 2;
          if (row === "top")
            expect([where, b.top < CARD_HEIGHT / 3]).toEqual([where, true]);
          if (row === "middle")
            expect([where, mid > 640 && mid < 1280]).toEqual([where, true]);
          if (row === "bottom")
            expect([where, b.bottom > (2 * CARD_HEIGHT) / 3]).toEqual([
              where,
              true,
            ]);
          if (col === "left")
            expect([where, b.left <= 130]).toEqual([where, true]);
          if (col === "right")
            expect([where, b.right >= CARD_WIDTH - 130]).toEqual([where, true]);
          if (col === "center")
            expect([
              where,
              Math.abs((b.left + b.right) / 2 - CARD_WIDTH / 2) <= 150,
            ]).toEqual([where, true]);
          // Never under the lockup (Classic) or Spotlight's header rule.
          if (template === "classic")
            expect([where, b.top >= CARD_SAFE.top + 51]).toEqual([where, true]);
          if (template === "spotlight")
            expect([where, b.top >= 300]).toEqual([where, true]);
          // Identity stays exactly as selected: nothing appears unasked.
          const shown = texts(calls)
            .map((t) => t.text)
            .join(" ");
          if (label === "bodyweight set") expect(shown).not.toMatch(/@|Troy/);
        }
      }
    }
  });

  it("the same lines whatever the position: it moves the block, never its content", () => {
    for (const template of CARD_TEMPLATES) {
      for (const [, lines] of CASES) {
        const words = (p: CardPosition) =>
          texts(record(lines, template, "dark", p).calls)
            .map((t) => t.text)
            .sort();
        const want = words(CARD_TEMPLATE_POSITION[template]);
        for (const p of CARD_POSITIONS) expect(words(p)).toEqual(want);
      }
    }
  });

  it("Classic aligns its rows with the column; the lockup stays top left", () => {
    const lines = cardLines(goal, CARD_DEFAULT_SELECTION);
    for (const p of CARD_POSITIONS) {
      const calls = record(lines, "classic", "dark", p).calls;
      const name = texts(calls).find((t) => t.text === lines.name)!;
      const col = p.split("-")[1];
      if (col === "left") expect(name.x).toBe(CARD_SAFE.left);
      if (col === "right")
        expect(name.x + name.width).toBeCloseTo(CARD_SAFE.right, 6);
      if (col === "center")
        expect(name.x + name.width / 2).toBeCloseTo(CARD_WIDTH / 2, 6);
      const lockup = calls.find(
        (c) => c.op === "image" && c.name === "mark",
      ) as Extract<Call, { op: "image" }>;
      expect([lockup.x, lockup.y]).toEqual([CARD_SAFE.left, CARD_SAFE.top]);
    }
  });

  it("Spotlight moves the slab and board together; its header and footer stay", () => {
    const lines = cardLines(goal, CARD_DEFAULT_SELECTION);
    const frame = (p: CardPosition) => {
      const calls = record(lines, "spotlight", "dark", p).calls;
      return texts(calls)
        .filter(
          (t) =>
            t.text === "Overload" ||
            t.text === CARD_HIGHLIGHT_TAG ||
            t.y >= 1600,
        )
        .map((t) => [t.text, t.x, t.y]);
    };
    const base = frame("bottom-left");
    for (const p of CARD_POSITIONS) expect(frame(p)).toEqual(base);
    // The slab's eyebrow and the board's first label keep their offset.
    const offset = (p: CardPosition) => {
      const ts = texts(record(lines, "spotlight", "dark", p).calls);
      const eyebrow = ts.find((t) => t.text === lines.eyebrow)!;
      const label = ts.find((t) => t.text === lines.stats[0].label)!;
      return [label.x - eyebrow.x, label.y - eyebrow.y];
    };
    for (const p of CARD_POSITIONS)
      expect(offset(p)).toEqual(offset("bottom-left"));
  });

  it("Panel: full width in the center column; on a side it hugs its content, flush to that side", () => {
    const lines = cardLines(set, CARD_DEFAULT_SELECTION);
    const panel = (p: CardPosition) =>
      (
        record(lines, "panel", "dark", p).calls.filter(
          (c) => c.op === "path",
        ) as Extract<Call, { op: "path" }>[]
      )[0];
    for (const p of CARD_POSITIONS) {
      const c = panel(p);
      const col = p.split("-")[1];
      if (col === "center")
        expect([c.x, c.w]).toEqual([PANEL.left, PANEL.right - PANEL.left]);
      else {
        expect(c.w).toBeGreaterThanOrEqual(PANEL.minInner + PANEL.padding * 2);
        expect(c.w).toBeLessThan(PANEL.right - PANEL.left);
        if (col === "left") expect(c.x).toBe(PANEL.left);
        else expect(c.x + c.w).toBeCloseTo(PANEL.right, 6);
      }
    }
    // The lockup travels in the panel's footer.
    const top = record(lines, "panel", "dark", "top-right").calls;
    const mark = top.find(
      (c) => c.op === "image" && c.name === "mark",
    ) as Extract<Call, { op: "image" }>;
    const p = panel("top-right");
    expect(mark.x + mark.w).toBeLessThanOrEqual(p.x + p.w);
    expect(mark.y).toBeGreaterThan(p.y);
    expect(mark.y + mark.h).toBeLessThan(p.y + p.h);
  });

  it("on media, the shading follows the block: every Classic row keeps R3's contrast", () => {
    const lines = cardLines(goal, ALL_ON);
    // R3's weakest point, the block's top at the bottom: 0.58 over the
    // 0.08 whisper scrim.
    const floor =
      1 - (1 - 0.58) * (1 - blackAlpha(CARD_MEDIA_SCRIM.classic)!) - 0.001;
    for (const p of CARD_POSITIONS) {
      const calls = record(lines, "classic", "photo", p).calls;
      for (const t of blockTexts(calls, lines, "classic")) {
        const e = extent(t);
        for (const y of [e.top, (e.top + e.bottom) / 2, e.bottom]) {
          expect([p, t.text, darkness(calls, y) >= floor]).toEqual([
            p,
            t.text,
            true,
          ]);
        }
      }
      // ...and the frame stays clear away from the block (top/middle).
      const row = p.split("-")[0];
      if (row === "top") expect(darkness(calls, 1700)).toBeLessThan(0.2);
      if (row === "middle") expect(darkness(calls, 1800)).toBeLessThan(0.2);
    }
  });

  it("on media, Spotlight's footer keeps R3's fade wherever the panels sit", () => {
    const lines = cardLines(goal, ALL_ON);
    const footer = (p?: CardPosition) =>
      darkness(record(lines, "spotlight", "photo", p).calls, 1620);
    const r3 = footer();
    for (const p of CARD_POSITIONS)
      expect(footer(p)).toBeGreaterThanOrEqual(r3 - 0.01);
  });

  it("the video overlay places the block exactly where the photo card does", () => {
    for (const template of CARD_TEMPLATES) {
      for (const p of CARD_POSITIONS) {
        const lines = cardLines(goal, CARD_DEFAULT_SELECTION);
        const at = (bg: CardBackground) =>
          texts(record(lines, template, bg, p).calls).map((t) => [
            t.text,
            t.x,
            t.y,
          ]);
        expect(at("video")).toEqual(at("photo"));
      }
    }
  });
});
