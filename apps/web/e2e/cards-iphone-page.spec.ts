import path from "node:path";
import { buildSync } from "esbuild";
import { test, expect, type Page } from "@playwright/test";

/**
 * Pitch 28 R4 (spec §21.8, RD-67, RD-73) — the iPhone card web view's own
 * page, in a real browser. The page (apps/mobile/src/cards/bridge.ts) shows
 * every template live: the photo in an image element placed by
 * `placeCardMedia` with CSS, under each template's transparent overlay. Its
 * export draws the whole card fresh on a canvas. This proves the two are the
 * same picture: each page is screenshotted at card size and compared, pixel
 * by pixel, with the page's own exported PNG, across templates, positions,
 * and framings (Fill zoomed and moved, Fit flipped). A framing change moves
 * the photo with no redraw. Nothing leaves the page: no server, no network.
 */

const ROOT = path.resolve(__dirname, "../../..");

function bundle(): string {
  const result = buildSync({
    stdin: {
      contents: `
        import { cardHtml } from "./apps/mobile/src/cards/bridge";
        import { cardLines, CARD_DEFAULT_SELECTION } from "@overload/shared/cards/content";
        globalThis.__r4 = { html: cardHtml(), cardLines, CARD_DEFAULT_SELECTION };
      `,
      resolveDir: ROOT,
      loader: "ts",
    },
    bundle: true,
    format: "iife",
    platform: "browser",
    write: false,
    logLevel: "silent",
    tsconfig: path.join(ROOT, "apps/web/tsconfig.json"),
  });
  return result.outputFiles[0].text;
}

const SCRIPT = bundle();
const W = 1080;
const H = 1920;

type Framing = {
  mode: "fill" | "fit";
  zoom: number;
  x: number;
  y: number;
  flip: boolean;
};

const GOAL = {
  kind: "goal",
  goalId: "g",
  exerciseName: "Barbell Bench Press",
  targetWeightLbs: 315,
  targetReps: 1,
  achieved: { weightLbs: 320, reps: 1 },
  reachedOnIso: "2026-11-29",
  identity: { displayName: null, username: null },
};

type R4 = {
  html: string;
  cardLines: (source: unknown, selection: unknown) => unknown;
  CARD_DEFAULT_SELECTION: unknown;
};

/** Load the page as the web view does, with the app's side of the bridge. */
async function open(page: Page) {
  await page.setViewportSize({ width: W * 3, height: H });
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addScriptTag({ content: SCRIPT });
  // The page's HTML and the card's lines, from the app's own modules.
  const { html, lines } = await page.evaluate((goal) => {
    const r4 = (globalThis as unknown as { __r4: R4 }).__r4;
    return {
      html: r4.html,
      lines: r4.cardLines(goal, r4.CARD_DEFAULT_SELECTION),
    };
  }, GOAL);
  await page.addInitScript(() => {
    const w = window as unknown as {
      __posts: Record<string, unknown>[];
      ReactNativeWebView: { postMessage(s: string): void };
    };
    w.__posts = [];
    w.ReactNativeWebView = {
      postMessage: (s: string) => w.__posts.push(JSON.parse(s)),
    };
  });
  // Every network request fails the test: the page loads nothing.
  const requests: string[] = [];
  page.on("request", (r) => {
    // data: and blob: URLs are the page's own memory, not the network.
    const u = r.url();
    if (!/^(data|blob):/.test(u) && u !== "about:blank") {
      requests.push(u);
    }
  });
  await page.goto("about:blank");
  await page.setContent(html);
  await page.waitForFunction(() =>
    (window as unknown as { __posts: { type: string }[] }).__posts.some(
      (p) => p.type === "ready",
    ),
  );
  return { requests, lines };
}

let nextId = 1;
async function send(page: Page, request: Record<string, unknown>) {
  const id = nextId++;
  await page.evaluate(
    (m) => {
      (
        window as unknown as { __overloadReceive(m: unknown): void }
      ).__overloadReceive(m);
    },
    { ...request, id },
  );
  const reply = await page.waitForFunction(
    (i) =>
      (window as unknown as { __posts: { id?: number }[] }).__posts.find(
        (p) => p.id === i,
      ),
    id,
  );
  return (await reply.jsonValue()) as Record<string, unknown>;
}

/** A busy 1600 × 900 photo: gradients and a grid, so a misplacement shows. */
async function photo(page: Page): Promise<string> {
  return page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 900;
    const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, 1600, 900);
    g.addColorStop(0, "#d03030");
    g.addColorStop(0.5, "#30a050");
    g.addColorStop(1, "#3040d0");
    x.fillStyle = g;
    x.fillRect(0, 0, 1600, 900);
    x.fillStyle = "#ffffff";
    for (let i = 0; i < 1600; i += 100) x.fillRect(i, 0, 8, 900);
    for (let j = 0; j < 900; j += 100) x.fillRect(0, j, 1600, 8);
    x.fillStyle = "#000000";
    x.fillRect(100, 100, 300, 200); // an asymmetric mark: a flip shows
    return c.toDataURL("image/jpeg", 0.95).split(",")[1]!;
  });
}

/** Mean absolute difference (0–255) and the share of pixels off by > 48. */
async function compare(page: Page, a: string, b: string) {
  return page.evaluate(
    async ([pa, pb]) => {
      const load = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.src = src;
        });
      const pixels = async (src: string) => {
        const img = await load(src);
        const c = document.createElement("canvas");
        c.width = 1080;
        c.height = 1920;
        const x = c.getContext("2d")!;
        x.drawImage(img, 0, 0, 1080, 1920);
        return x.getImageData(0, 0, 1080, 1920).data;
      };
      const [da, db] = await Promise.all([pixels(pa), pixels(pb)]);
      let sum = 0;
      let off = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d =
          (Math.abs(da[i]! - db[i]!) +
            Math.abs(da[i + 1]! - db[i + 1]!) +
            Math.abs(da[i + 2]! - db[i + 2]!)) /
          3;
        sum += d;
        if (d > 48) off++;
      }
      const n = da.length / 4;
      return { mean: sum / n, off: off / n };
    },
    [a, b] as const,
  );
}

const TEMPLATES = ["classic", "spotlight", "panel"] as const;

test.describe("the iPhone card page (R4)", () => {
  test("each live page is the picture its export makes: templates, positions, framings", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const { requests, lines: built } = await open(page);
    expect(
      (
        await send(page, {
          type: "init",
          fonts: { "400": null, "500": null, "600": null },
          mark: null,
        })
      ).type,
    ).toBe("done");
    const base64 = await photo(page);
    expect((await send(page, { type: "photo", base64 })).type).toBe("done");
    const pages = TEMPLATES.map((_, i) => ({
      left: i * W,
      top: 0,
      width: W,
      height: H,
      radius: 0,
    }));
    expect((await send(page, { type: "layout", pages })).type).toBe("done");

    const FRAMINGS: Framing[] = [
      { mode: "fill", zoom: 1, x: 0, y: 0, flip: false },
      { mode: "fill", zoom: 1.8, x: -260, y: 140, flip: false },
      { mode: "fit", zoom: 1, x: 0, y: 300, flip: true },
    ];
    const POSITIONS = ["top-right", "middle-center", "bottom-left"] as const;

    for (const [n, framing] of FRAMINGS.entries()) {
      const position = POSITIONS[n]!;
      const designs = TEMPLATES.map((template) => ({
        template,
        background: "photo",
        position,
      }));
      expect(
        (await send(page, { type: "draw", lines: built, designs })).type,
      ).toBe("done");
      // The live framing: no id, no reply, no redraw.
      const posts = await page.evaluate(
        () => (window as unknown as { __posts: unknown[] }).__posts.length,
      );
      await page.evaluate((f) => {
        (
          window as unknown as { __overloadMedia(f: unknown): void }
        ).__overloadMedia(f);
      }, framing);
      expect(
        await page.evaluate(
          () => (window as unknown as { __posts: unknown[] }).__posts.length,
        ),
      ).toBe(posts);
      // Let the photo element decode and lay out.
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );

      for (const [i, template] of TEMPLATES.entries()) {
        const shot = await page.screenshot({
          clip: { x: i * W, y: 0, width: W, height: H },
          type: "png",
        });
        const exported = await send(page, {
          type: "export",
          lines: built,
          design: { template, background: "photo", position, framing },
          mime: "image/png",
        });
        expect(exported.type).toBe("exported");
        const diff = await compare(
          page,
          `data:image/png;base64,${shot.toString("base64")}`,
          `data:image/png;base64,${exported.base64 as string}`,
        );
        // Resampling the photo (CSS vs canvas) differs by a hair; any
        // misplacement, missing flip, or wrong position is far larger.
        expect(diff.mean, `${template} ${position} mean`).toBeLessThan(3);
        expect(diff.off, `${template} ${position} off`).toBeLessThan(0.01);
      }

      // The same export at another position is a different picture: the
      // comparison above would catch a position that didn't reach the page.
      if (n === 0) {
        const shot = await page.screenshot({
          clip: { x: 0, y: 0, width: W, height: H },
          type: "png",
        });
        const other = await send(page, {
          type: "export",
          lines: built,
          design: {
            template: "classic",
            background: "photo",
            position: "bottom-left",
            framing,
          },
          mime: "image/png",
        });
        const diff = await compare(
          page,
          `data:image/png;base64,${shot.toString("base64")}`,
          `data:image/png;base64,${other.base64 as string}`,
        );
        expect(diff.off).toBeGreaterThan(0.01);
      }
    }
    expect(requests).toEqual([]);
  });
});
