import { CARD_RENDERER_SOURCE } from "@overload/shared/cards/render-source.generated";
import { CARD_FIT_BACKDROP } from "@overload/shared/cards/render";
import type {
  CardDesign,
  CardFraming,
  CardLines,
} from "@overload/shared/cards/content";

/**
 * Pitch 28 (spec §7.2, RD-3; R4 spec §21.8, RD-67): the page the iPhone's
 * card web view runs. It runs the SHARED renderer (generated from
 * packages/shared/src/cards/render.ts, the web's own drawing code) and a
 * small message bridge. It loads nothing from the network: fonts, the mark,
 * and a photo arrive as base64 from the app, and nothing leaves but the
 * finished image, back to the app.
 *
 * R4: the web view spans the template pager's pages. Each page is a box
 * holding the photo (an <img>, placed by `placeCardMedia` with CSS, so a
 * gesture moves it without redrawing anything) under a canvas with that
 * template's graphics. A swipe moves finished pages; nothing is swapped in
 * when it settles. Exports draw the whole card fresh, off screen.
 *
 * Protocol (JSON; every request but `media` carries an id, and the page
 * answers each one, in order):
 *   app → page  init   {fonts: {400,500,600: base64 ttf | null}, mark: base64 png | null}
 *               photo  {base64: jpeg | null}  (decoded once, from a blob URL)
 *               layout {pages: [{left, top, width, height, radius}]}  (CSS px)
 *               draw   {lines, designs: CardDesign[]}   (one per page; a
 *                      photo design draws its graphics as the transparent
 *                      overlay, and its page shows the backdrop and the photo)
 *               export {lines, design, mime, quality}  (the whole card)
 *   app → page  media  {framing | null}    (no id, no answer: places the
 *                      photo on every page; `window.__overloadMedia`)
 *   page → app  ready                       (once, when the page has loaded)
 *               done     {id}               (init, photo, layout, draw)
 *               exported {id, base64}
 *               failed   {id, stage}
 */

export type CardPageBox = {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
};

export type CardBridgeRequest =
  | {
      type: "init";
      fonts: Record<"400" | "500" | "600", string | null>;
      mark: string | null;
    }
  | { type: "photo"; base64: string | null }
  | { type: "layout"; pages: CardPageBox[] }
  | { type: "draw"; lines: CardLines; designs: CardDesign[] }
  | {
      type: "export";
      lines: CardLines;
      design: CardDesign;
      mime: "image/png" | "image/jpeg";
      quality: number | undefined;
    };

export type CardBridgeReply =
  | { type: "ready" }
  | { type: "done"; id: number }
  | { type: "exported"; id: number; base64: string }
  | { type: "failed"; id: number; stage: string };

/** The family the page registers the bundled Geist faces under. */
export const CARD_FONT_FAMILY = "OverloadGeist";

/** The page's bridge (ES2019, no imports; runs after the renderer). */
export const CARD_BRIDGE_SOURCE = `(function () {
"use strict";
var cards = globalThis.__overloadCards;
var root = document.getElementById("pages");
var family = "${CARD_FONT_FAMILY}, -apple-system, system-ui, sans-serif";
var mark = null;
var photo = null;
var photoSrc = null;
var framing = null;
var pages = [];
var designs = [];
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
/** Where the photo sits on every page that shows it (percent of the card). */
function placePhoto() {
  var p = photo ? cards.placeCardMedia(photo.naturalWidth, photo.naturalHeight, framing) : null;
  pages.forEach(function (page, i) {
    var on = Boolean(p && photoSrc && designs[i] && designs[i].background === "photo");
    page.box.style.background = designs[i] && designs[i].background === "photo" ? ${JSON.stringify(CARD_FIT_BACKDROP)} : "transparent";
    page.img.style.display = on ? "block" : "none";
    if (!on) return;
    if (page.img.getAttribute("src") !== photoSrc) page.img.setAttribute("src", photoSrc);
    page.img.style.left = (p.left / 1080 * 100) + "%";
    page.img.style.top = (p.top / 1920 * 100) + "%";
    page.img.style.width = (p.width / 1080 * 100) + "%";
    page.img.style.height = (p.height / 1920 * 100) + "%";
    page.img.style.transform = p.flip ? "scaleX(-1)" : "none";
  });
}
/**
 * The photo, decoded from one blob URL that every page's image and the
 * export share, so the same pixels aren't held once per element (review
 * R4 #1). The URL is the page's own memory, revoked when the photo changes.
 */
function blobUrl(b64) {
  var bin = atob(b64);
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
}
function setPhoto(m) {
  var old = photoSrc;
  if (!m.base64) {
    photo = null; photoSrc = null; placePhoto();
    if (old) URL.revokeObjectURL(old);
    return Promise.resolve();
  }
  var src = blobUrl(m.base64);
  return image(src).then(function (i) {
    photo = i; photoSrc = src; placePhoto();
    if (old) URL.revokeObjectURL(old);
  }, function (e) {
    URL.revokeObjectURL(src);
    throw e;
  });
}
function layout(m) {
  while (pages.length > m.pages.length) { root.removeChild(pages.pop().box); }
  while (pages.length < m.pages.length) {
    var box = document.createElement("div");
    box.className = "page";
    var img = document.createElement("img");
    img.alt = "";
    img.style.display = "none";
    var canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    box.appendChild(img);
    box.appendChild(canvas);
    root.appendChild(box);
    pages.push({ box: box, img: img, canvas: canvas, ctx: canvas.getContext("2d") });
  }
  m.pages.forEach(function (b, i) {
    var s = pages[i].box.style;
    s.left = b.left + "px"; s.top = b.top + "px";
    s.width = b.width + "px"; s.height = b.height + "px";
    s.borderRadius = b.radius + "px";
  });
  placePhoto();
}
/** A photo page's graphics are the transparent overlay over its image. */
function overlayOf(d) {
  return d.background === "photo"
    ? { template: d.template, background: "video", position: d.position }
    : d;
}
function draw(m) {
  designs = m.designs;
  pages.forEach(function (page, i) {
    var d = designs[i];
    page.ctx.clearRect(0, 0, 1080, 1920);
    if (d) cards.drawProgressCard(page.ctx, m.lines, overlayOf(d), { mark: mark, photo: null, fontFamily: family });
  });
  placePhoto();
}
function exportImage(m) {
  var full = document.createElement("canvas");
  full.width = 1080;
  full.height = 1920;
  var fctx = full.getContext("2d");
  cards.drawProgressCard(fctx, m.lines, m.design, {
    mark: mark,
    photo: m.design.background === "photo" ? photo : null,
    fontFamily: family
  });
  var url = full.toDataURL(m.mime, m.quality);
  var comma = url.indexOf(",");
  if (comma < 0 || url.indexOf("data:" + m.mime) !== 0) throw new Error("encode");
  return url.slice(comma + 1);
}
function handle(m) {
  queue = queue.then(function () {
    var work =
      m.type === "init" ? init(m) :
      m.type === "photo" ? setPhoto(m) :
      m.type === "layout" ? Promise.resolve().then(function () { layout(m); }) :
      m.type === "draw" ? Promise.resolve().then(function () { draw(m); }) :
      m.type === "export" ? Promise.resolve().then(function () { return exportImage(m); }) :
      Promise.reject(new Error("unknown"));
    return work.then(function (r) {
      post(
        m.type === "export" ? { type: "exported", id: m.id, base64: r } :
        { type: "done", id: m.id }
      );
    }, function () {
      post({ type: "failed", id: m.id, stage: String(m.type) });
    });
  });
}
window.__overloadReceive = handle;
window.__overloadMedia = function (f) { framing = f || null; placePhoto(); };
post({ type: "ready" });
})();
`;

/** The whole page: the page boxes, the shared renderer, and the bridge. */
export function cardHtml(): string {
  // "</script" can't appear inside an inline script; the sources have none.
  return [
    "<!DOCTYPE html>",
    '<html><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">',
    "<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;height:100%}" +
      "#pages{position:relative;width:100%;height:100%}" +
      ".page{position:absolute;overflow:hidden}" +
      ".page img{position:absolute;max-width:none;user-select:none;-webkit-user-drag:none}" +
      ".page canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}</style>",
    '</head><body><div id="pages"></div>',
    `<script>${CARD_RENDERER_SOURCE}</script>`,
    `<script>${CARD_BRIDGE_SOURCE}</script>`,
    "</body></html>",
  ].join("");
}

/** The JavaScript that places the photo for a framing (no reply). */
export function mediaScript(framing: CardFraming | null): string {
  return `window.__overloadMedia(${JSON.stringify(framing)});true;`;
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
