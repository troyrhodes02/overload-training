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
  cardImageFormat,
  type CardBackground,
  type CardFraming,
  type CardLines,
  type CardTemplate,
} from "@overload/shared/cards/content";
import {
  CARD_FIT_BACKDROP,
  CARD_HEIGHT,
  CARD_WIDTH,
  placeCardMedia,
} from "@overload/shared/cards/render";
import { Skeleton } from "../ui/Skeleton";
import { useTheme } from "../ui/ThemeProvider";
import {
  allowCardNavigation,
  cardHtml,
  deliverScript,
  parseReply,
  type CardBridgeReply,
  type CardBridgeRequest,
} from "./bridge";
import { loadCardAssets, type CardInitAssets } from "./card-assets";

/**
 * The card preview (Pitch 28 design §15, spec §7.2): the SHARED renderer
 * drawing on a canvas inside a web view, so the preview is the exact image
 * Share sends. The web view loads only its own page, takes no touches, and
 * is hidden from VoiceOver; the wrapping view is one image element whose
 * label is the card's accessible summary.
 */

export type CardCanvasHandle = {
  /**
   * The current drawing, encoded for `background`: PNG, JPEG for Photo, and
   * for Video the transparent overlay PNG the native module composites.
   */
  exportImage(background: CardBackground): Promise<string>;
  /** Each template drawn small (JPEG base64), for the carousel (RD-37). */
  snapshots(
    templates: readonly CardTemplate[],
    size: { width: number; height: number },
  ): Promise<string[]>;
};

/** Where the clip sits in the preview, in points (R3, RD-61). */
export type CardVideoPlacement = {
  left: number;
  top: number;
  width: number;
  height: number;
  flip: boolean;
};

type VideoLayer = ComponentType<{
  uri: string;
  span: number;
  still: boolean;
  placement?: CardVideoPlacement | null;
}>;

/**
 * The clip's place in a preview `previewWidth` points wide: the renderer's
 * own placement (the one the export frames every frame with), scaled from
 * card pixels to points. Null when the clip's size isn't known: the layer
 * then covers the card, as R1 did.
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

/** The preview's border: the web view and the clip both sit inside it. */
const PREVIEW_BORDER = 1;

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

export const CardCanvas = forwardRef<
  CardCanvasHandle,
  {
    lines: CardLines;
    template: CardTemplate;
    background: CardBackground;
    /** Base64 JPEG for the Photo background; memory only. */
    photo: string | null;
    /** How the photo or video sits on the card (R3, RD-57). */
    framing?: CardFraming;
    /** The picked clip for the Video background (the cache file), with its
     *  displayed size (RD-61). */
    video?: {
      uri: string;
      span: number;
      width?: number;
      height?: number;
    } | null;
    /** The video layer (null hides video); `loadCardVideoLayer`. */
    VideoLayer?: VideoLayer | null;
    /** Reduce Motion: the video holds its first frame (RD-41). */
    still?: boolean;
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
    photo,
    framing,
    video = null,
    VideoLayer = null,
    still = false,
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
  status.current = onStatus;
  /** One draw in flight; while it is, only the latest request waits (RD-62):
   *  a pinch asks for a drawing per touch move, and the page draws the last. */
  const drawing = useRef<{
    busy: boolean;
    next: Extract<CardBridgeRequest, { type: "draw" }> | null;
  }>({ busy: false, next: null });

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

  /** Queue a request behind everything already sent. */
  const enqueue = useCallback(
    (request: CardBridgeRequest): Promise<CardBridgeReply> => {
      const next = chain.current.then(
        () => send(request),
        () => send(request),
      );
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
        // A (re)loaded page: send the assets first, then redraw everything.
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

  // The photo first (only when it changes), then the drawing.
  useEffect(() => {
    if (generation === 0) return;
    void enqueue({ type: "photo", base64: photo });
  }, [enqueue, generation, photo]);

  const draw = useCallback(
    (request: Extract<CardBridgeRequest, { type: "draw" }>) => {
      if (drawing.current.busy) {
        drawing.current.next = request;
        return;
      }
      drawing.current.busy = true;
      status.current?.("drawing");
      const after = () => {
        drawing.current.busy = false;
        const next = drawing.current.next;
        drawing.current.next = null;
        if (next) draw(next);
      };
      enqueue(request)
        .then(
          (r) => {
            // A newer drawing is waiting: it decides the status.
            if (drawing.current.next) return;
            if (r.type === "done") {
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
    },
    [enqueue],
  );

  useEffect(() => {
    if (generation === 0) return;
    draw({
      type: "draw",
      lines,
      design: framing
        ? { template, background, framing }
        : { template, background },
    });
  }, [draw, generation, lines, template, background, framing, photo, attempt]);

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
        const reply = await enqueue({
          type: "export",
          mime: format.mime,
          quality: format.quality,
        });
        if (reply.type !== "exported" || !reply.base64) {
          throw new Error("export");
        }
        return reply.base64;
      },
      async snapshots(templates, size) {
        const reply = await enqueue({
          type: "snapshots",
          lines,
          background,
          ...(framing ? { framing } : {}),
          templates,
          width: Math.round(size.width),
          height: Math.round(size.height),
        });
        if (reply.type !== "snapshots") throw new Error("snapshots");
        return reply.images;
      },
    }),
    [enqueue, lines, background, framing],
  );

  const playing = background === "video" && video && VideoLayer;
  // Absolute children sit inside the border, like the web view's canvas.
  const placement = playing
    ? videoPlacement(video, framing, {
        width: width - 2 * PREVIEW_BORDER,
        height: height - 2 * PREVIEW_BORDER,
      })
    : null;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      testID="card-preview"
      style={{
        width,
        height,
        borderRadius: radius.xl,
        overflow: "hidden",
        borderWidth: PREVIEW_BORDER,
        borderColor: colors.border,
        alignSelf: "center",
        // Under the clip: Fit's backdrop, the card's own near-black (RD-57).
        backgroundColor: playing ? CARD_FIT_BACKDROP : undefined,
      }}
    >
      {playing ? (
        <VideoLayer
          uri={video.uri}
          span={video.span}
          still={still}
          placement={placement}
        />
      ) : null}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flex: 1 }}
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
      {drawn ? null : (
        <View
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        >
          <Skeleton width={width} height={height} />
        </View>
      )}
    </View>
  );
});
