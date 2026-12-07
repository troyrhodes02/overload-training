import path from "node:path";
import { buildSync } from "esbuild";
import { test, expect, type Page } from "@playwright/test";

/**
 * Pitch 28 R1 — web video cards in a real browser (spec §21.2, §21.4). The
 * composer's own recorder (`components/cards/card-video.ts`) and the shared
 * renderer are bundled into a blank page; a landscape clip made in the page
 * is turned into a card video, and the result is decoded and its pixels
 * read back: portrait 1080 × 1920, cover-cropped (not stretched), with the
 * card's text and lockup on the first and last frames. Nothing leaves the
 * page: no server, no network.
 */

const WEB = path.resolve(__dirname, "..");

function bundle(): string {
  const result = buildSync({
    stdin: {
      contents: `
        import * as video from "./src/components/cards/card-video";
        import { makeWebCardFrames } from "./src/components/cards/card-trim";
        import { drawProgressCard } from "@overload/shared/cards/render";
        import { cardLines, CARD_DEFAULT_SELECTION } from "@overload/shared/cards/content";
        globalThis.__cards = { ...video, makeWebCardFrames, drawProgressCard, cardLines, CARD_DEFAULT_SELECTION };
      `,
      resolveDir: WEB,
      loader: "ts",
    },
    bundle: true,
    format: "iife",
    platform: "browser",
    write: false,
    logLevel: "silent",
    tsconfig: path.join(WEB, "tsconfig.json"),
  });
  return result.outputFiles[0].text;
}

const SCRIPT = bundle();

async function open(page: Page) {
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addScriptTag({ content: SCRIPT });
  await page.evaluate(() => {
    // A landscape clip, recorded in the page: left half red, right half blue.
    (window as unknown as { makeClip: unknown }).makeClip = async (
      seconds: number,
      width = 1280,
      height = 720,
    ) => {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      const x = c.getContext("2d")!;
      const draw = () => {
        x.fillStyle = "#ff0000";
        x.fillRect(0, 0, width / 2, height);
        x.fillStyle = "#0000ff";
        x.fillRect(width / 2, 0, width / 2, height);
      };
      draw();
      const rec = new MediaRecorder(c.captureStream(30), {
        mimeType: "video/webm",
      });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      const timer = setInterval(draw, 33);
      rec.start(100);
      await new Promise((r) => setTimeout(r, seconds * 1000));
      await new Promise<void>((r) => {
        rec.onstop = () => r();
        rec.stop();
      });
      clearInterval(timer);
      return new File(chunks, "clip.webm", { type: "video/webm" });
    };
  });
}

test.describe("web video cards", () => {
  test.setTimeout(60_000);

  test("a landscape clip becomes a portrait card video with the card on every frame", async ({
    page,
  }) => {
    await open(page);
    const result = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const w = window as unknown as {
        __cards: Api & { CARD_DEFAULT_SELECTION: unknown };
        makeClip: (s: number) => Promise<File>;
      };
      const api = w.__cards;
      const type = api.cardRecorderType() as {
        mime: string;
        extension: string;
      } | null;
      if (!type) return { error: "no recorder" };
      const file = await w.makeClip(2.5);
      const loaded = (await api.loadCardVideo(file)) as {
        ok: boolean;
        video: { element: HTMLVideoElement; seconds: number };
        reason?: string;
      };
      if (!loaded.ok) return { error: `load ${loaded.reason}` };

      const lines = api.cardLines(
        {
          kind: "set",
          loggedSetId: "s",
          loggedSessionId: "w",
          exerciseName: "Hack Squat",
          weightLbs: 405,
          reps: 8,
          performedOnIso: "2026-12-01",
          identity: { displayName: null, username: null },
        },
        api.CARD_DEFAULT_SELECTION,
      );
      const overlay = document.createElement("canvas");
      overlay.width = 1080;
      overlay.height = 1920;
      api.drawProgressCard(
        overlay.getContext("2d"),
        lines,
        { template: "classic", background: "video" },
        {},
      );
      const progress: number[] = [];
      const blob = (await api.recordCardVideo({
        video: loaded.video.element,
        overlay,
        seconds: loaded.video.seconds,
        type,
        onProgress: (p: number) => progress.push(p),
        signal: new AbortController().signal,
      })) as Blob;

      // Decode the result and read pixels back.
      const out = document.createElement("video");
      out.muted = true;
      out.src = URL.createObjectURL(blob);
      await new Promise((r) => (out.onloadeddata = r));
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      async function frameAt(t: number) {
        await new Promise<void>((r) => {
          out.onseeked = () => r();
          out.currentTime = t;
        });
        ctx.drawImage(out, 0, 0, 1080, 1920);
        const px = (x: number, y: number) =>
          Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
        // Near-white pixels inside a box: the card's text.
        const white = (x0: number, y0: number, x1: number, y1: number) => {
          const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) n++;
          }
          return n;
        };
        return {
          left: px(300, 900),
          right: px(800, 900),
          lockup: white(96, 240, 500, 304),
          result: white(96, 1200, 984, 1640),
        };
      }
      const first = await frameAt(0.2);
      const last = await frameAt(Math.max(0.3, loaded.video.seconds - 0.4));
      return {
        mime: blob.type,
        size: blob.size,
        width: out.videoWidth,
        height: out.videoHeight,
        progressEnd: progress.at(-1),
        progressMonotonic: progress.every(
          (p, i) => i === 0 || p >= progress[i - 1],
        ),
        first,
        last,
        extension: type.extension,
      };
    });
    expect(result).not.toHaveProperty("error");
    const r = result as {
      mime: string;
      size: number;
      width: number;
      height: number;
      progressEnd: number;
      progressMonotonic: boolean;
      extension: string;
      first: {
        left: number[];
        right: number[];
        lockup: number;
        result: number;
      };
      last: { left: number[]; right: number[]; lockup: number; result: number };
    };
    expect(r.mime).toBe(r.extension === "mp4" ? "video/mp4" : "video/webm");
    expect(r.size).toBeGreaterThan(1000);
    expect([r.width, r.height]).toEqual([1080, 1920]);
    expect(r.progressEnd).toBe(1);
    expect(r.progressMonotonic).toBe(true);
    for (const f of [r.first, r.last]) {
      // Cover-cropped landscape: red left of center, blue right (darkened by
      // the scrim), never stretched to one color.
      expect(f.left[0]).toBeGreaterThan(100);
      expect(f.left[2]).toBeLessThan(80);
      expect(f.right[2]).toBeGreaterThan(100);
      expect(f.right[0]).toBeLessThan(80);
      // The lockup and the result are drawn into the frame.
      expect(f.lockup).toBeGreaterThan(200);
      expect(f.result).toBeGreaterThan(2000);
    }
  });

  test("a framed clip (R3: Fit and flipped) is framed on every recorded frame; the card is never mirrored", async ({
    page,
  }) => {
    await open(page);
    const result = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const w = window as unknown as {
        __cards: Api & { CARD_DEFAULT_SELECTION: unknown };
        makeClip: (s: number) => Promise<File>;
      };
      const api = w.__cards;
      const type = api.cardRecorderType() as {
        mime: string;
        extension: string;
      } | null;
      if (!type) return { error: "no recorder" };
      const loaded = (await api.loadCardVideo(await w.makeClip(2.5))) as {
        ok: boolean;
        video: { element: HTMLVideoElement; seconds: number };
      };
      if (!loaded.ok) return { error: "load" };
      const lines = api.cardLines(
        {
          kind: "set",
          loggedSetId: "s",
          loggedSessionId: "w",
          exerciseName: "Hack Squat",
          weightLbs: 405,
          reps: 8,
          performedOnIso: "2026-12-01",
          identity: { displayName: null, username: null },
        },
        api.CARD_DEFAULT_SELECTION,
      );
      const overlay = document.createElement("canvas");
      overlay.width = 1080;
      overlay.height = 1920;
      api.drawProgressCard(
        overlay.getContext("2d"),
        lines,
        { template: "classic", background: "video" },
        {},
      );
      const blob = (await api.recordCardVideo({
        video: loaded.video.element,
        overlay,
        seconds: loaded.video.seconds,
        type,
        onProgress: () => undefined,
        signal: new AbortController().signal,
        framing: { mode: "fit", zoom: 1, x: 0, y: 0, flip: true },
      })) as Blob;
      const out = document.createElement("video");
      out.muted = true;
      out.src = URL.createObjectURL(blob);
      await new Promise((r) => (out.onloadeddata = r));
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      async function frameAt(t: number) {
        await new Promise<void>((r) => {
          out.onseeked = () => r();
          out.currentTime = t;
        });
        ctx.drawImage(out, 0, 0, 1080, 1920);
        const px = (x: number, y: number) =>
          Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
        const white = (x0: number, y0: number, x1: number, y1: number) => {
          const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) n++;
          }
          return n;
        };
        return {
          // Fit: a 16:9 band across the card's middle (y 656 to 1264).
          left: px(300, 960),
          right: px(800, 960),
          above: px(540, 560),
          lockupLeft: white(96, 240, 500, 304),
          lockupMirror: white(580, 240, 984, 304),
        };
      }
      return {
        first: await frameAt(0.2),
        last: await frameAt(Math.max(0.3, loaded.video.seconds - 0.4)),
      };
    });
    expect(result).not.toHaveProperty("error");
    const r = result as Record<
      "first" | "last",
      {
        left: number[];
        right: number[];
        above: number[];
        lockupLeft: number;
        lockupMirror: number;
      }
    >;
    for (const f of [r.first, r.last]) {
      // Flipped: the clip's blue half is now on the left, red on the right.
      expect(f.left[2]).toBeGreaterThan(100);
      expect(f.left[0]).toBeLessThan(80);
      expect(f.right[0]).toBeGreaterThan(100);
      expect(f.right[2]).toBeLessThan(80);
      // Fit: above the band is the dark backdrop, not the clip.
      expect(Math.max(...f.above)).toBeLessThan(40);
      // The lockup is where Classic puts it, not mirrored.
      expect(f.lockupLeft).toBeGreaterThan(200);
      expect(f.lockupMirror).toBeLessThan(f.lockupLeft / 4);
    }
  });

  test("R5: a range records only that part of the clip, from its start time", async ({
    page,
  }) => {
    await open(page);
    const result = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const api = (window as unknown as { __cards: Api }).__cards;
      const type = api.cardRecorderType() as {
        mime: string;
        extension: string;
      } | null;
      if (!type) return { error: "no recorder" };
      // A 4.5 s clip: red for its first 2 s, then green.
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 360;
      const x = c.getContext("2d")!;
      const began = performance.now();
      const draw = () => {
        x.fillStyle = performance.now() - began < 2000 ? "#ff0000" : "#00ff00";
        x.fillRect(0, 0, 640, 360);
      };
      draw();
      const rec = new MediaRecorder(c.captureStream(30), {
        mimeType: "video/webm",
      });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      const timer = setInterval(draw, 33);
      rec.start(100);
      await new Promise((r) => setTimeout(r, 4500));
      await new Promise<void>((r) => {
        rec.onstop = () => r();
        rec.stop();
      });
      clearInterval(timer);
      const file = new File(chunks, "clip.webm", { type: "video/webm" });
      const loaded = (await api.loadCardVideo(file)) as {
        ok: boolean;
        video: { element: HTMLVideoElement; seconds: number };
        reason?: string;
      };
      if (!loaded.ok) return { error: `load ${loaded.reason}` };
      const overlay = document.createElement("canvas");
      overlay.width = 1080;
      overlay.height = 1920;
      const progress: number[] = [];
      const started = performance.now();
      const blob = (await api.recordCardVideo({
        video: loaded.video.element,
        overlay,
        seconds: loaded.video.seconds,
        clip: { start: 2.5, end: 4 },
        type,
        onProgress: (p: number) => progress.push(p),
        signal: new AbortController().signal,
      })) as Blob;
      const took = (performance.now() - started) / 1000;
      const out = document.createElement("video");
      out.muted = true;
      out.src = URL.createObjectURL(blob);
      await new Promise((r) => (out.onloadeddata = r));
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      async function colorAt(t: number) {
        await new Promise<void>((r) => {
          out.onseeked = () => r();
          out.currentTime = t;
        });
        ctx.drawImage(out, 0, 0, 1080, 1920);
        return Array.from(ctx.getImageData(540, 960, 1, 1).data.slice(0, 3));
      }
      return {
        took,
        first: await colorAt(0.05),
        later: await colorAt(0.8),
        progressStart: progress[0],
        progressEnd: progress.at(-1),
      };
    });
    expect(result).not.toHaveProperty("error");
    const r = result as {
      took: number;
      first: number[];
      later: number[];
      progressStart: number;
      progressEnd: number;
    };
    // Recorded in real time: about the range's 1.5 s, not the clip's 4.5 s.
    expect(r.took).toBeGreaterThan(1.2);
    expect(r.took).toBeLessThan(3);
    // From the range's start: the clip's green part, never its red opening.
    for (const px of [r.first, r.later]) {
      expect(px[1]).toBeGreaterThan(180);
      expect(px[0]).toBeLessThan(80);
    }
    expect(r.progressStart).toBeLessThan(0.3);
    expect(r.progressEnd).toBe(1);
  });

  test("R5: the Trim timeline's frames come from the right parts of the clip, in memory", async ({
    page,
  }) => {
    await open(page);
    const result = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const api = (window as unknown as { __cards: Api }).__cards;
      // A 4 s clip: red for its first 2 s, then green.
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 568;
      const x = c.getContext("2d")!;
      const began = performance.now();
      const draw = () => {
        x.fillStyle = performance.now() - began < 2000 ? "#ff0000" : "#00ff00";
        x.fillRect(0, 0, 320, 568);
      };
      draw();
      const rec = new MediaRecorder(c.captureStream(30), {
        mimeType: "video/webm",
      });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      const timer = setInterval(draw, 33);
      rec.start(100);
      await new Promise((r) => setTimeout(r, 4000));
      await new Promise<void>((r) => {
        rec.onstop = () => r();
        rec.stop();
      });
      clearInterval(timer);
      const loaded = (await api.loadCardVideo(
        new File(chunks, "clip.webm", { type: "video/webm" }),
      )) as { ok: boolean; video: { url: string; seconds: number } };
      if (!loaded.ok) return { error: "load" };
      const frames = (await api.makeWebCardFrames(
        loaded.video.url,
        loaded.video.seconds,
        new AbortController().signal,
      )) as string[] | null;
      if (!frames) return { error: "no frames" };
      const color = async (src: string) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const k = document.createElement("canvas");
        k.width = img.width;
        k.height = img.height;
        const kx = k.getContext("2d")!;
        kx.drawImage(img, 0, 0);
        return {
          rgb: Array.from(
            kx
              .getImageData(img.width >> 1, img.height >> 1, 1, 1)
              .data.slice(0, 3),
          ),
          w: img.width,
          h: img.height,
        };
      };
      return {
        count: frames.length,
        jpeg: frames.every((f) => f.startsWith("data:image/jpeg")),
        first: await color(frames[0]!),
        last: await color(frames[frames.length - 1]!),
      };
    });
    expect(result).not.toHaveProperty("error");
    const r = result as {
      count: number;
      jpeg: boolean;
      first: { rgb: number[]; w: number; h: number };
      last: { rgb: number[]; w: number; h: number };
    };
    expect(r.count).toBe(8);
    expect(r.jpeg).toBe(true);
    expect(Math.max(r.first.w, r.first.h)).toBeLessThanOrEqual(160);
    expect(r.first.rgb[0]).toBeGreaterThan(180);
    expect(r.first.rgb[1]).toBeLessThan(80);
    expect(r.last.rgb[1]).toBeGreaterThan(180);
    expect(r.last.rgb[0]).toBeLessThan(80);
  });

  test("cancel stops at once and gives no file", async ({ page }) => {
    await open(page);
    const outcome = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const w = window as unknown as {
        __cards: Api;
        makeClip: (s: number) => Promise<File>;
      };
      const api = w.__cards;
      const type = api.cardRecorderType();
      const loaded = (await api.loadCardVideo(await w.makeClip(3))) as {
        video: { element: HTMLVideoElement; seconds: number };
      };
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 500);
      const started = Date.now();
      try {
        await api.recordCardVideo({
          video: loaded.video.element,
          overlay: document.createElement("canvas"),
          seconds: loaded.video.seconds,
          type,
          onProgress: () => undefined,
          signal: controller.signal,
        });
        return { name: "finished", ms: Date.now() - started };
      } catch (e) {
        return { name: (e as Error).name, ms: Date.now() - started };
      }
    });
    expect(outcome.name).toBe("CardVideoCancelled");
    expect(outcome.ms).toBeLessThan(1500);
  });

  test("cancel as the clip ends still settles, as cancelled (review R1 #2)", async ({
    page,
  }) => {
    await open(page);
    const outcome = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const w = window as unknown as {
        __cards: Api;
        makeClip: (s: number) => Promise<File>;
      };
      const api = w.__cards;
      const type = api.cardRecorderType();
      const loaded = (await api.loadCardVideo(await w.makeClip(2))) as {
        video: { element: HTMLVideoElement; seconds: number };
      };
      const controller = new AbortController();
      const run = (async () => {
        try {
          await api.recordCardVideo({
            video: loaded.video.element,
            overlay: document.createElement("canvas"),
            seconds: loaded.video.seconds,
            type,
            // The pump has stopped when it reports 1; Cancel lands then.
            onProgress: (f: number) => {
              if (f >= 1) controller.abort();
            },
            signal: controller.signal,
          });
          return "finished";
        } catch (e) {
          return (e as Error).name;
        }
      })();
      const hung = new Promise<string>((r) =>
        setTimeout(() => r("hung"), 8000),
      );
      return Promise.race([run, hung]);
    });
    expect(outcome).toBe("CardVideoCancelled");
  });

  test("a clip under 1 s is refused, and a file the browser can't play is unusable", async ({
    page,
  }) => {
    await open(page);
    const reasons = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const w = window as unknown as {
        __cards: Api;
        makeClip: (s: number) => Promise<File>;
      };
      const short = (await w.__cards.loadCardVideo(await w.makeClip(0.4))) as {
        reason?: string;
      };
      const junk = (await w.__cards.loadCardVideo(
        new File([new Uint8Array(4096).fill(7)], "x.mp4", {
          type: "video/mp4",
        }),
      )) as { reason?: string };
      return [short.reason, junk.reason];
    });
    expect(reasons).toEqual(["too-short", "unusable"]);
  });

  test("R4: every recorded frame is the preview's picture, with the text where the Position put it", async ({
    page,
  }) => {
    await open(page);
    const result = await page.evaluate(async () => {
      type Api = Record<string, (...a: unknown[]) => unknown>;
      const w = window as unknown as {
        __cards: Api & { CARD_DEFAULT_SELECTION: unknown };
        makeClip: (s: number) => Promise<File>;
      };
      const api = w.__cards;
      const type = api.cardRecorderType() as {
        mime: string;
        extension: string;
      } | null;
      if (!type) return { error: "no recorder" };
      const loaded = (await api.loadCardVideo(await w.makeClip(2.5))) as {
        ok: boolean;
        video: { element: HTMLVideoElement; seconds: number };
      };
      if (!loaded.ok) return { error: "load" };
      const lines = api.cardLines(
        {
          kind: "goal",
          goalId: "g",
          exerciseName: "Barbell Bench Press",
          targetWeightLbs: 315,
          targetReps: 1,
          achieved: { weightLbs: 320, reps: 1 },
          reachedOnIso: "2026-11-29",
          identity: { displayName: null, username: null },
        },
        api.CARD_DEFAULT_SELECTION,
      );
      const framing = { mode: "fill", zoom: 1.4, x: -120, y: 0, flip: true };
      const overlayAt = (position?: string) => {
        const c = document.createElement("canvas");
        c.width = 1080;
        c.height = 1920;
        api.drawProgressCard(
          c.getContext("2d"),
          lines,
          position
            ? { template: "panel", background: "video", position }
            : { template: "panel", background: "video" },
          {},
        );
        return c;
      };
      const overlay = overlayAt("top-right");
      const blob = (await api.recordCardVideo({
        video: loaded.video.element,
        overlay,
        seconds: loaded.video.seconds,
        type,
        onProgress: () => {},
        signal: new AbortController().signal,
        framing,
      })) as Blob;

      // The preview's own composite (the clip is two still halves, so any
      // of its frames is every frame), drawn the way the composer previews.
      const preview = (o: HTMLCanvasElement) => {
        const c = document.createElement("canvas");
        c.width = 1080;
        c.height = 1920;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        api.drawVideoFrame(
          ctx,
          loaded.video.element,
          o,
          { width: 1080, height: 1920 },
          framing,
        );
        return ctx.getImageData(0, 0, 1080, 1920).data;
      };
      loaded.video.element.currentTime = 0.5;
      await new Promise((r) => (loaded.video.element.onseeked = r));
      const want = preview(overlay);
      const wrong = preview(overlayAt());

      const out = document.createElement("video");
      out.muted = true;
      out.src = URL.createObjectURL(blob);
      await new Promise((r) => (out.onloadeddata = r));
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      /** Mean difference in a region (the top panel's), 0–255. */
      const diff = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
        let sum = 0;
        let n = 0;
        for (let y = 240; y < 760; y += 2) {
          for (let x = 72; x < 1008; x += 2) {
            const i = (y * 1080 + x) * 4;
            sum +=
              (Math.abs(a[i]! - b[i]!) +
                Math.abs(a[i + 1]! - b[i + 1]!) +
                Math.abs(a[i + 2]! - b[i + 2]!)) /
              3;
            n++;
          }
        }
        return sum / n;
      };
      const frames: { right: number; wrong: number }[] = [];
      for (const t of [0.2, 1.0, Math.max(0.3, loaded.video.seconds - 0.4)]) {
        await new Promise<void>((r) => {
          out.onseeked = () => r();
          out.currentTime = t;
        });
        ctx.drawImage(out, 0, 0, 1080, 1920);
        const got = ctx.getImageData(0, 0, 1080, 1920).data;
        frames.push({ right: diff(got, want), wrong: diff(got, wrong) });
      }
      return { frames };
    });
    expect(result).not.toHaveProperty("error");
    const { frames } = result as {
      frames: { right: number; wrong: number }[];
    };
    for (const f of frames) {
      // Compression aside, the frame is the preview; the default position's
      // picture is far off in the same region.
      expect(f.right).toBeLessThan(8);
      expect(f.wrong).toBeGreaterThan(f.right * 3);
      expect(f.wrong).toBeGreaterThan(15);
    }
  });
});
