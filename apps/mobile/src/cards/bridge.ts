import { CARD_RENDERER_SOURCE } from "@overload/shared/cards/render-source.generated";
import { CARD_PALETTE } from "@overload/shared/cards/render";
import type {
  CardBackground,
  CardDesign,
  CardFraming,
  CardLines,
  CardTemplate,
} from "@overload/shared/cards/content";

/**
 * Pitch 28 (spec §7.2, RD-3): the page the iPhone's card web view runs. It
 * holds one 1080 × 1920 canvas, the SHARED renderer (generated from
 * packages/shared/src/cards/render.ts, the web's own drawing code), and a
 * small message bridge. It loads nothing from the network: fonts, the mark,
 * and a photo arrive as base64 from the app, and nothing leaves but the
 * finished image, back to the app.
 *
 * Protocol (JSON; every request carries an id, and the page answers each
 * one, in order):
 *   app → page  init   {fonts: {400,500,600: base64 ttf | null}, mark: base64 png | null}
 *               photo  {base64: jpeg | null}
 *               draw   {lines, design: {template, background, framing?}}
 *                      (R3, RD-57: the framing places the photo)
 *               export {mime, quality}
 *               snapshots {lines, background, framing?, templates, width, height}
 *                          (R1: each template drawn small, for the
 *                          carousel's neighbour pages; a video background
 *                          is drawn over the card's dark)
 *   page → app  ready                       (once, when the page has loaded)
 *               done     {id}               (init, photo, draw)
 *               exported {id, base64}
 *               snapshots {id, images: base64 jpeg[]}
 *               failed   {id, stage}
 */

export type CardBridgeRequest =
  | {
      type: "init";
      fonts: Record<"400" | "500" | "600", string | null>;
      mark: string | null;
    }
  | { type: "photo"; base64: string | null }
  | { type: "draw"; lines: CardLines; design: CardDesign }
  | {
      type: "export";
      mime: "image/png" | "image/jpeg";
      quality: number | undefined;
    }
  | {
      type: "snapshots";
      lines: CardLines;
      background: CardBackground;
      framing?: CardFraming;
      templates: readonly CardTemplate[];
      width: number;
      height: number;
    };

export type CardBridgeReply =
  | { type: "ready" }
  | { type: "done"; id: number }
  | { type: "exported"; id: number; base64: string }
  | { type: "snapshots"; id: number; images: string[] }
  | { type: "failed"; id: number; stage: string };

/** The family the page registers the bundled Inter faces under. */
export const CARD_FONT_FAMILY = "OverloadInter";

/** The page's bridge (ES2019, no imports; runs after the renderer). */
export const CARD_BRIDGE_SOURCE = `(function () {
"use strict";
var canvas = document.getElementById("card");
var ctx = canvas.getContext("2d");
var family = "${CARD_FONT_FAMILY}, -apple-system, system-ui, sans-serif";
var mark = null;
var photo = null;
var queue = Promise.resolve();
function post(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
function image(src) {
  return new Promise(function (resolve, reject) {
    var i = new Image();
    i.onload = function () { resolve(i); };
    i.onerror = function () { reject(new Error("image")); };
    i.src = src;
  });
}
function init(m) {
  var weights = ["400", "500", "600"];
  var loads = weights.map(function (w) {
    var b64 = m.fonts && m.fonts[w];
    if (!b64 || typeof FontFace === "undefined") return Promise.resolve();
    var face = new FontFace("${CARD_FONT_FAMILY}", "url(data:font/ttf;base64," + b64 + ")", { weight: w });
    return face.load().then(function (f) { document.fonts.add(f); }, function () {});
  });
  var markLoad = m.mark
    ? image("data:image/png;base64," + m.mark).then(function (i) { mark = i; }, function () { mark = null; })
    : Promise.resolve();
  return Promise.all(loads.concat([markLoad]));
}
function setPhoto(m) {
  if (!m.base64) { photo = null; return Promise.resolve(); }
  return image("data:image/jpeg;base64," + m.base64).then(function (i) { photo = i; });
}
function draw(m) {
  globalThis.__overloadCards.drawProgressCard(ctx, m.lines, m.design, {
    mark: mark,
    photo: m.design.background === "photo" ? photo : null,
    fontFamily: family
  });
}
function exportImage(m) {
  var url = canvas.toDataURL(m.mime, m.quality);
  var comma = url.indexOf(",");
  if (comma < 0 || url.indexOf("data:" + m.mime) !== 0) throw new Error("encode");
  return url.slice(comma + 1);
}
function snapshots(m) {
  var small = document.createElement("canvas");
  small.width = m.width;
  small.height = m.height;
  var sctx = small.getContext("2d");
  var full = document.createElement("canvas");
  full.width = 1080;
  full.height = 1920;
  var fctx = full.getContext("2d");
  return m.templates.map(function (t) {
    fctx.clearRect(0, 0, 1080, 1920);
    globalThis.__overloadCards.drawProgressCard(fctx, m.lines, { template: t, background: m.background, framing: m.framing }, {
      mark: mark,
      photo: m.background === "photo" ? photo : null,
      fontFamily: family
    });
    sctx.fillStyle = ${JSON.stringify(CARD_PALETTE.dark.background)};
    sctx.fillRect(0, 0, m.width, m.height);
    sctx.drawImage(full, 0, 0, m.width, m.height);
    var url = small.toDataURL("image/jpeg", 0.85);
    return url.slice(url.indexOf(",") + 1);
  });
}
function handle(m) {
  queue = queue.then(function () {
    var work =
      m.type === "init" ? init(m) :
      m.type === "photo" ? setPhoto(m) :
      m.type === "draw" ? Promise.resolve().then(function () { draw(m); }) :
      m.type === "export" ? Promise.resolve().then(function () { return exportImage(m); }) :
      m.type === "snapshots" ? Promise.resolve().then(function () { return snapshots(m); }) :
      Promise.reject(new Error("unknown"));
    return work.then(function (r) {
      post(
        m.type === "export" ? { type: "exported", id: m.id, base64: r } :
        m.type === "snapshots" ? { type: "snapshots", id: m.id, images: r } :
        { type: "done", id: m.id }
      );
    }, function () {
      post({ type: "failed", id: m.id, stage: String(m.type) });
    });
  });
}
window.__overloadReceive = handle;
post({ type: "ready" });
})();
`;

/** The whole page: a canvas, the shared renderer, and the bridge. */
export function cardHtml(): string {
  // "</script" can't appear inside an inline script; the sources have none.
  return [
    "<!DOCTYPE html>",
    '<html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">',
    "<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;height:100%}canvas{display:block;width:100%;height:100%}</style>",
    '</head><body><canvas id="card" width="1080" height="1920"></canvas>',
    `<script>${CARD_RENDERER_SOURCE}</script>`,
    `<script>${CARD_BRIDGE_SOURCE}</script>`,
    "</body></html>",
  ].join("");
}

/** The JavaScript the app injects to deliver one request. */
export function deliverScript(id: number, request: CardBridgeRequest): string {
  return `window.__overloadReceive(${JSON.stringify({ ...request, id })});true;`;
}

/** A reply from the page, or null for anything else. */
export function parseReply(data: string): CardBridgeReply | null {
  try {
    const m = JSON.parse(data) as Partial<CardBridgeReply> & { id?: unknown };
    if (m.type === "ready") return { type: "ready" };
    if (typeof m.id !== "number") return null;
    if (m.type === "done") return { type: "done", id: m.id };
    if (
      m.type === "exported" &&
      typeof (m as { base64?: unknown }).base64 === "string"
    ) {
      return {
        type: "exported",
        id: m.id,
        base64: (m as { base64: string }).base64,
      };
    }
    if (m.type === "snapshots") {
      const images = (m as { images?: unknown }).images;
      if (
        Array.isArray(images) &&
        images.every((i): i is string => typeof i === "string")
      ) {
        return { type: "snapshots", id: m.id, images };
      }
      return null;
    }
    if (m.type === "failed") {
      return {
        type: "failed",
        id: m.id,
        stage: String((m as { stage?: unknown }).stage),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Only the page itself may load: no navigation, no link, no redirect. */
export function allowCardNavigation(url: string): boolean {
  return url === "about:blank" || url.startsWith("about:blank");
}
