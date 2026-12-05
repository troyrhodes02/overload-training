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
  CARD_DEFAULT_SELECTION,
  CARD_PIXELS,
  cardLines,
  type CardLines,
  type CardStyle,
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
  | { op: "image"; name: string; x: number; y: number; w: number; h: number };

/** Deterministic metrics: every glyph is 0.56 em wide. */
function sizeOf(font: string): number {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return m ? Number(m[1]) : 10;
}

function recorder(): { ctx: Card2D; calls: Call[] } {
  const calls: Call[] = [];
  let gradients = 0;
  const ctx: Card2D & { fillStyle: unknown } = {
    fillStyle: "#000",
    font: "10px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    fillRect(x, y, w, h) {
      calls.push({ op: "rect", x, y, w, h, fill: String(this.fillStyle) });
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

function draw(lines: CardLines, style: CardStyle, a: CardAssets = assets) {
  const { ctx, calls } = recorder();
  drawProgressCard(ctx, lines, style, a);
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
      branding: false,
    });
    const calls = draw(lines, "light");
    expect(texts(calls).map((t) => t.text)).toEqual([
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
  it("off draws no mark and no wordmark", () => {
    const calls = draw(
      cardLines(goal, { ...CARD_DEFAULT_SELECTION, branding: false }),
      "dark",
    );
    expect(calls.some((c) => c.op === "image")).toBe(false);
    expect(texts(calls).some((t) => t.text === "Overload")).toBe(false);
  });

  it("on draws the 64 px mark at the safe-area corner", () => {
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
    for (const style of ["dark", "light", "photo"] as const) {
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
        drawProgressCard(a.ctx, lines, style, assets);
        const b = recorder();
        generated(b.ctx, lines, style, assets);
        expect(b.calls).toEqual(a.calls);
      }
    }
  });
});
