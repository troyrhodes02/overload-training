import fs from "node:fs";
import vm from "node:vm";
import {
  CARD_HEIGHT,
  CARD_SAFE,
  CARD_WIDTH,
  drawProgressCard,
  type Card2D,
  type CardAssets,
  type CardImage,
} from "@overload/shared/cards/render";
import { CARD_RENDERER_SOURCE } from "@overload/shared/cards/render-source.generated";
import {
  CARD_BACKGROUNDS,
  CARD_DEFAULT_SELECTION,
  CARD_PIXELS,
  CARD_TEMPLATES,
  cardLines,
  type CardBackground,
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
  | { op: "image"; name: string; x: number; y: number; w: number; h: number };

/** Deterministic metrics: every glyph is 0.56 em wide. */
function sizeOf(font: string): number {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? Number(m[1]) : 10;
}

function recorder(): { ctx: Card2D; calls: Call[] } {
  const calls: Call[] = [];
  let gradients = 0;
  let points: [number, number][] = [];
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
    createLinearGradient() {
      const id = `gradient#${++gradients}`;
      return {
        addColorStop() {},
        toString: () => id,
      } as never;
    },
    save() {},
    restore() {},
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
  it("Classic draws the 64 px mark at the safe-area corner", () => {
    const calls = draw(cardLines(goal, CARD_DEFAULT_SELECTION), "dark");
    expect(calls.filter((c) => c.op === "image")).toEqual([
      { op: "image", name: "mark", x: 96, y: 240, w: 64, h: 64 },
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
      (c) => c.op === "rect" && c.fill === "rgba(0, 0, 0, 0.3)",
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
    const lines = cardLines(
      { ...goal, exerciseName: LONG },
      { ...CARD_DEFAULT_SELECTION, displayName: true, username: true },
    );
    const calls = draw(lines, "dark");
    const nameLines = texts(calls).filter(
      (t) =>
        sizeOf(t.font) >= 56 && sizeOf(t.font) <= 72 && t.text !== "Overload",
    );
    expect(nameLines.length).toBeLessThanOrEqual(3);
    expect(sizeOf(nameLines[0].font)).toBe(56);
    expect(nameLines[nameLines.length - 1].text.endsWith("…")).toBe(true);
    inSafeArea(calls);
  });

  it("a name that fits stays at 72 px on one line", () => {
    const calls = draw(cardLines(goal, CARD_DEFAULT_SELECTION), "dark");
    const name = texts(calls).find((t) => t.text === "Barbell Bench Press");
    expect(sizeOf(name!.font)).toBe(72);
    inSafeArea(calls);
  });

  it("the result shrinks from 168 px until it fits 888 px", () => {
    // The fake's glyphs are 0.56 em: "12 reps" fits at 168 px.
    const short = texts(
      draw(cardLines(set, CARD_DEFAULT_SELECTION), "dark"),
    ).find((t) => t.text === "12 reps")!;
    expect(sizeOf(short.font)).toBe(168);
    const longest = cardLines(
      { ...goal, targetWeightLbs: 9999.99, targetReps: 99 },
      CARD_DEFAULT_SELECTION,
    );
    const r = texts(draw(longest, "dark")).find(
      (t) => t.text === longest.result,
    )!;
    expect(sizeOf(r.font)).toBeLessThan(168);
    expect(sizeOf(r.font)).toBeGreaterThanOrEqual(96);
    expect(r.width).toBeLessThanOrEqual(888);
  });

  it("the block is bottom-anchored at the safe-area floor", () => {
    const calls = texts(draw(cardLines(goal, CARD_DEFAULT_SELECTION), "dark"));
    const meta = calls[calls.length - 1];
    expect(meta.y + 44).toBe(CARD_SAFE.bottom);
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
    const result =
      template === "spotlight"
        ? [lines.figure.amount, lines.figure.tail]
        : [lines.result];
    return [
      lines.eyebrow,
      ...result,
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
      for (const t of drawn) {
        const known =
          allowed.has(t) ||
          lines.name.includes(t.replace(/…$/, "")) ||
          t.endsWith("…");
        expect(known).toBe(true);
      }
      for (const t of texts(calls)) {
        const size = sizeOf(t.font);
        expect(t.x).toBeGreaterThanOrEqual(CARD_SAFE.left);
        expect(t.x + t.width).toBeLessThanOrEqual(CARD_SAFE.right + 0.001);
        expect(t.y).toBeGreaterThanOrEqual(CARD_SAFE.top);
        expect(t.y + size).toBeLessThanOrEqual(CARD_SAFE.bottom + 0.001);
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
      // White text on a frame, like a photo.
      expect(texts(calls).find((t) => t.text === "GOAL REACHED")?.fill).toBe(
        "rgba(255, 255, 255, 0.88)",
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

  it("Spotlight sets the number large and centered, the lockup centered at the floor", () => {
    const calls = draw(sources.set, "dark", assets, "spotlight");
    const amount = texts(calls).find((t) => t.text === "12")!;
    expect(texts(calls).some((t) => t.text === "reps")).toBe(true);
    expect(sizeOf(amount.font)).toBeGreaterThanOrEqual(160);
    expect(amount.x + amount.width / 2).toBeCloseTo(540, 0);
    const mk = calls.find(
      (c) => c.op === "image" && c.name === "mark",
    ) as Extract<Call, { op: "image" }>;
    expect(mk.y + mk.h).toBe(CARD_SAFE.bottom);
    const word = texts(calls).find((t) => t.text === "Overload")!;
    const lockupCenter = (mk.x + word.x + word.width) / 2;
    expect(lockupCenter).toBeCloseTo(540, 0);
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
