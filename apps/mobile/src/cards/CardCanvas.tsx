import {
  type ComponentType,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import {
  CARD_TEMPLATES,
  cardImageFormat,
  type CardBackground,
  type CardDesign,
  type CardFraming,
  type CardLines,
  type CardPosition,
  type CardTemplate,
} from "@overload/shared/cards/content";
import {
  CARD_FIT_BACKDROP,
  CARD_HEIGHT,
  CARD_WIDTH,
  placeCardMedia,
} from "@overload/shared/cards/render";
import type { CardClip } from "@overload/shared/cards/video";
import { Skeleton } from "../ui/Skeleton";
import { useTheme } from "../ui/ThemeProvider";
import {
  allowCardNavigation,
  cardHtml,
  deliverScript,
  mediaScript,
  parseReply,
  type CardBridgeReply,
  type CardBridgeRequest,
  type CardPageBox,
} from "./bridge";
import { loadCardAssets, type CardInitAssets } from "./card-assets";
import { useLiveFraming, type LiveFraming } from "./live-framing";

/**
 * The card preview (Pitch 28 design §15, §18; spec §7.2, §21.8): the
 * template pager's content. Every template is a finished page, side by side
 * (R4, RD-67): a native frame, the media under it (the video's views; the
 * photo is in the web view), and the SHARED renderer drawing each
 * template's graphics on its own canvas in one web view that spans the
 * pages. A swipe moves finished pages: nothing is redrawn, hidden, or
 * swapped in when it settles. The graphics are drawn only when the lines,
 * background, or position change; the media follows the live framing
 * without redrawing anything. Exports draw the whole card fresh, off
 * screen, with the same renderer and placement.
 *
 * The web view loads only its own page, takes no touches, and is hidden
 * from VoiceOver; the stage is one image element whose label is the card's
 * accessible summary.
 */

export type CardCanvasHandle = {
  /**
   * The chosen template drawn whole, encoded for `background`: PNG, JPEG
   * for Photo, and for Video the transparent overlay PNG the native module
   * composites.
   */
  exportImage(background: CardBackground): Promise<string>;
};

/** Where the clip sits in a page, in points (R3, RD-61). */
export type CardVideoPlacement = {
  left: number;
  top: number;
  width: number;
  height: number;
  flip: boolean;
};

/** The video layer (R4): one player, one clipped view per page. */
export type CardVideoLayerProps = {
  uri: string;
  /** The range the card uses (R5, RD-75): the layer loops `[start, end)`. */
  clip: CardClip;
  still: boolean;
  /** R5 (design §19.3): while a Trim handle moves, the frame to hold on;
   *  null plays the range. */
  scrub?: number | null;
  /** Each page's inner box, in stage points. */
  pages: readonly CardPageBox[];
  /** The clip's place inside a page's box; null covers it (R1). */
  placement?: CardVideoPlacement | null;
};
type VideoLayer = ComponentType<CardVideoLayerProps>;

/**
 * The clip's place in a preview box: the renderer's own placement (the one
 * the export frames every frame with), scaled from card pixels to points.
 * Null when the clip's size isn't known: the layer then covers the card, as
 * R1 did.
 */
export function videoPlacement(
  video: { width?: number; height?: number },
  framing: CardFraming | undefined,
  preview: { width: number; height: number },
): CardVideoPlacement | null {
  const w = video.width ?? 0;
  const h = video.height ?? 0;
  if (!(w > 0 && h > 0) || !(preview.width > 0 && preview.height > 0)) {
    return null;
  }
  const p = placeCardMedia(w, h, framing);
  // The overlay canvas fills the same box, so scale each axis to it.
  const kx = preview.width / CARD_WIDTH;
  const ky = preview.height / CARD_HEIGHT;
  return {
    left: p.left * kx,
    top: p.top * ky,
    width: p.width * kx,
    height: p.height * ky,
    flip: p.flip,
  };
}

/** A page's border: the media and the canvas sit inside it. */
export const PREVIEW_BORDER = 1;

/**
 * Every page's inner box in the stage (R4): page `i` is centered in the
 * i-th `pageWidth` slot, inside its border.
 */
export function cardPageBoxes(
  count: number,
  pageWidth: number,
  card: { width: number; height: number },
  radius: number,
): CardPageBox[] {
  const boxes: CardPageBox[] = [];
  for (let i = 0; i < count; i++) {
    boxes.push({
      left: i * pageWidth + (pageWidth - card.width) / 2 + PREVIEW_BORDER,
      top: PREVIEW_BORDER,
      width: card.width - 2 * PREVIEW_BORDER,
      height: card.height - 2 * PREVIEW_BORDER,
      radius: Math.max(0, radius - PREVIEW_BORDER),
    });
  }
  return boxes;
}

/** The designs the pages draw: every template, the same background and position. */
export function stageDesigns(
  background: CardBackground,
  position: CardPosition | null,
): CardDesign[] {
  return CARD_TEMPLATES.map((template) =>
    position ? { template, background, position } : { template, background },
  );
}

/** The video layer, or null on a build without expo-video (RD-34). */
export function loadCardVideoLayer(available: boolean): VideoLayer | null {
  if (!available) return null;
  // Required only on the R1 build, so an older one never evaluates expo-video.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("./CardVideoLayer").CardVideoLayer;
}

export type CardCanvasStatus = "drawing" | "ready" | "failed";

/** How long a request waits for the page (mutable for tests only). */
export const CARD_CANVAS_TIMING = { replyTimeoutMs: 15_000 };
const RELOADED = "reloaded";

type Pending = {
  resolve: (r: CardBridgeReply) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

/** The clip, placed by the live framing: only this re-renders as it moves. */
function StageVideo({
  Layer,
  live,
  framed,
  video,
  pages,
  still,
}: {
  Layer: VideoLayer;
  live: LiveFraming;
  framed: boolean;
  video: {
    uri: string;
    clip: CardClip;
    scrub?: number | null;
    width?: number;
    height?: number;
  };
  pages: readonly CardPageBox[];
  still: boolean;
}) {
  const framing = useLiveFraming(live);
  const box = pages[0];
  const placement = box
    ? videoPlacement(video, framed ? framing : undefined, box)
    : null;
  return (
    <Layer
      uri={video.uri}
      clip={video.clip}
      scrub={video.scrub ?? null}
      still={still}
      pages={pages}
      placement={placement}
    />
  );
}

export const CardCanvas = forwardRef<
  CardCanvasHandle,
  {
    lines: CardLines;
    /** The settled template: the one exported. */
    template: CardTemplate;
    background: CardBackground;
    /** Where the block sits (R4); null = each template's default. */
    position: CardPosition | null;
    /** Base64 JPEG for the Photo background; memory only. */
    photo: string | null;
    /** The committed framing (R3, RD-57): what the export frames with.
     *  Undefined when the media isn't the background. */
    framing?: CardFraming;
    /** The framing as the fingers move (R4, RD-66): what the media shows. */
    live: LiveFraming;
    /** The picked clip for the Video background (the cache file), with its
     *  displayed size (RD-61). */
    video?: {
      uri: string;
      clip: CardClip;
      /** R5: the frame a moving Trim handle shows; null plays the range. */
      scrub?: number | null;
      width?: number;
      height?: number;
    } | null;
    /** The video layer (null hides video); `loadCardVideoLayer`. */
    VideoLayer?: VideoLayer | null;
    /** Reduce Motion: the video holds its first frame (RD-41). */
    still?: boolean;
    /** One pager page's width; the stage is one page per template. */
    pageWidth: number;
    /** The card's size on a page. */
    width: number;
    height: number;
    summary: string;
    /** Bumped by "Try again" to redraw after a failure. */
    attempt?: number;
    onStatus?: (status: CardCanvasStatus) => void;
    /** Test seam. */
    loadAssets?: () => Promise<CardInitAssets>;
  }
>(function CardCanvas(
  {
    lines,
    template,
    background,
    position,
    photo,
    framing,
    live,
    video = null,
    VideoLayer = null,
    still = false,
    pageWidth,
    width,
    height,
    summary,
    attempt = 0,
    onStatus,
    loadAssets = loadCardAssets,
  },
  ref,
) {
  const { radius, colors } = useTheme();
  const html = useMemo(() => cardHtml(), []);
  // WebView<P> types its props as `WebViewProps & P`; the default P
  // (undefined) would make them `never` once a ref fixes P.
  const web = useRef<WebView<object>>(null);
  const nextId = useRef(1);
  const pending = useRef(new Map<number, Pending>());
  // Requests run one after another; a page reload starts a new chain.
  const chain = useRef<Promise<unknown>>(new Promise(() => {}));
  const [generation, setGeneration] = useState(0);
  const [drawn, setDrawn] = useState(false);
  const status = useRef(onStatus);
  useEffect(() => {
    status.current = onStatus;
  }, [onStatus]);
  /** One draw in flight; while it is, only the latest request waits (RD-62). */
  const drawing = useRef<{
    busy: boolean;
    next: Extract<CardBridgeRequest, { type: "draw" }> | null;
  }>({ busy: false, next: null });

  const stageWidth = pageWidth * CARD_TEMPLATES.length;
  const pages = useMemo(
    () =>
      cardPageBoxes(
        CARD_TEMPLATES.length,
        pageWidth,
        { width, height },
        radius.xl,
      ),
    [pageWidth, width, height, radius.xl],
  );
  const framed = framing !== undefined;

  const send = useCallback(
    (request: CardBridgeRequest): Promise<CardBridgeReply> =>
      new Promise((resolve, reject) => {
        const id = nextId.current++;
        const timer = setTimeout(() => {
          pending.current.delete(id);
          reject(new Error("timeout"));
        }, CARD_CANVAS_TIMING.replyTimeoutMs);
        pending.current.set(id, { resolve, reject, timer });
        web.current?.injectJavaScript(deliverScript(id, request));
      }),
    [],
  );

  /** Which page load requests are for; a reload starts a new one. */
  const page = useRef(0);
  /** Queue a request behind everything already sent. A request queued for
   *  a page that has since reloaded is never sent to the new one, which
   *  has none of its assets yet (review R4 #2): it fails as reloaded. */
  const enqueue = useCallback(
    (request: CardBridgeRequest): Promise<CardBridgeReply> => {
      const queuedFor = page.current;
      const run = () =>
        page.current === queuedFor
          ? send(request)
          : Promise.reject(new Error(RELOADED));
      const next = chain.current.then(run, run);
      chain.current = next.catch(() => undefined);
      return next;
    },
    [send],
  );

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const reply = parseReply(event.nativeEvent.data);
      if (!reply) return;
      if (reply.type === "ready") {
        // A reloaded page never answers what the old one was sent: settle
        // those now, so no stale timeout marks a good drawing failed
        // (review #4). Draws ignore it; an export reports it.
        for (const p of pending.current.values()) {
          clearTimeout(p.timer);
          p.reject(new Error(RELOADED));
        }
        pending.current.clear();
        page.current += 1;
        // A (re)loaded page: send the assets first, then everything else.
        chain.current = loadAssets()
          .then((assets) => send({ type: "init", ...assets }))
          .catch(() => undefined);
        setGeneration((g) => g + 1);
        return;
      }
      const waiting = pending.current.get(reply.id);
      if (!waiting) return;
      pending.current.delete(reply.id);
      clearTimeout(waiting.timer);
      waiting.resolve(reply);
    },
    [loadAssets, send],
  );

  // The page boxes (when the geometry changes), then the photo (only when
  // it changes); the drawing follows.
  useEffect(() => {
    if (generation === 0) return;
    void enqueue({ type: "layout", pages });
  }, [enqueue, generation, pages]);

  useEffect(() => {
    if (generation === 0) return;
    void enqueue({ type: "photo", base64: photo });
  }, [enqueue, generation, photo]);

  const draw = useCallback(
    (request: Extract<CardBridgeRequest, { type: "draw" }>) => {
      function run(r: Extract<CardBridgeRequest, { type: "draw" }>) {
        if (drawing.current.busy) {
          drawing.current.next = r;
          return;
        }
        drawing.current.busy = true;
        status.current?.("drawing");
        const after = () => {
          drawing.current.busy = false;
          const next = drawing.current.next;
          drawing.current.next = null;
          if (next) run(next);
        };
        enqueue(r)
          .then(
            (reply) => {
              // A newer drawing is waiting: it decides the status.
              if (drawing.current.next) return;
              if (reply.type === "done") {
                setDrawn(true);
                status.current?.("ready");
              } else {
                status.current?.("failed");
              }
            },
            (error: unknown) => {
              if (drawing.current.next) return;
              // Superseded by the reloaded page's own redraw.
              if (error instanceof Error && error.message === RELOADED) return;
              status.current?.("failed");
            },
          )
          .finally(after);
      }
      run(request);
    },
    [enqueue],
  );

  // The graphics: only for what they show (never the template or framing).
  useEffect(() => {
    if (generation === 0) return;
    draw({
      type: "draw",
      lines,
      designs: stageDesigns(background, position),
    });
  }, [draw, generation, lines, background, position, attempt]);

  // The photo follows the live framing: a CSS move in the page, one per
  // animation frame at most, with no reply and no redraw.
  useEffect(() => {
    if (generation === 0) return;
    let frame: number | null = null;
    const place = () => {
      frame = null;
      web.current?.injectJavaScript(mediaScript(framed ? live.get() : null));
    };
    place();
    const unsubscribe = live.subscribe(() => {
      if (frame === null) frame = requestAnimationFrame(place);
    });
    return () => {
      unsubscribe();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [generation, live, framed, photo]);

  useEffect(
    () => () => {
      for (const p of pending.current.values()) {
        clearTimeout(p.timer);
        p.reject(new Error("closed"));
      }
      pending.current.clear();
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      async exportImage(s: CardBackground) {
        const format = cardImageFormat(s);
        const design: CardDesign = { template, background: s };
        if (framing) design.framing = framing;
        if (position) design.position = position;
        const reply = await enqueue({
          type: "export",
          lines,
          design,
          mime: format.mime,
          quality: format.quality,
        });
        if (reply.type !== "exported" || !reply.base64) {
          throw new Error("export");
        }
        return reply.base64;
      },
    }),
    [enqueue, lines, template, framing, position],
  );

  const playing = background === "video" && video && VideoLayer;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      testID="card-preview"
      style={{ width: stageWidth, height }}
    >
      {/* The page frames: a border, and the backdrop under a clip. */}
      {pages.map((box, i) => (
        <View
          key={CARD_TEMPLATES[i]}
          testID={`card-page-${CARD_TEMPLATES[i]}`}
          style={{
            position: "absolute",
            left: box.left - PREVIEW_BORDER,
            top: 0,
            width,
            height,
            borderRadius: radius.xl,
            borderWidth: PREVIEW_BORDER,
            // The card's ring on canvas (A4 design §10).
            borderColor: colors.cardRing,
            // Under the clip: Fit's backdrop, the card's own near-black (RD-57).
            backgroundColor: playing ? CARD_FIT_BACKDROP : undefined,
          }}
        />
      ))}
      {playing ? (
        <StageVideo
          Layer={VideoLayer}
          live={live}
          framed={framed}
          video={video}
          pages={pages}
          still={still}
        />
      ) : null}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: stageWidth,
          height,
        }}
      >
        <WebView
          ref={web}
          testID="card-webview"
          source={{ html }}
          originWhitelist={["about:*"]}
          onShouldStartLoadWithRequest={(r) => allowCardNavigation(r.url)}
          javaScriptEnabled
          scrollEnabled={false}
          bounces={false}
          allowsLinkPreview={false}
          setSupportMultipleWindows={false}
          onMessage={onMessage}
          onContentProcessDidTerminate={() => web.current?.reload()}
          style={{ backgroundColor: "transparent", flex: 1 }}
        />
      </View>
      {drawn
        ? null
        : pages.map((box, i) => (
            <View
              key={CARD_TEMPLATES[i]}
              style={{
                position: "absolute",
                left: box.left - PREVIEW_BORDER,
                top: 0,
                width,
                height,
                borderRadius: radius.xl,
                overflow: "hidden",
              }}
            >
              <Skeleton width={width} height={height} />
            </View>
          ))}
    </View>
  );
});
