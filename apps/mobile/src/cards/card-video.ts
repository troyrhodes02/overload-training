import { Directory, File, Paths } from "expo-file-system";
import type { CardFraming } from "@overload/shared/cards/content";
import {
  CARD_VIDEO,
  clipLength,
  type CardClip,
} from "@overload/shared/cards/video";
import {
  cardVideoErrorCode,
  cardVideoModule,
  type CardVideoErrorCode,
} from "../../modules/overload-card-video";
import { hasScreenshotModules } from "../account/native-picker";

/**
 * Card videos on the iPhone (Pitch 28 R1, spec §21.3, RD-33, RD-34, RD-40).
 * The card's transparent overlay is written as a PNG next to the output in
 * the app's cache (`progress-cards/`), and the native module composites the
 * lifter's clip under it into a silent 1080 × 1920 MP4. Nothing is uploaded;
 * `card-share.ts` deletes the folder after the share sheet closes, on
 * cancel, and whenever the composer opens.
 */

export type CardMediaSupport = {
  /** The photo picker (any build with the image modules). */
  photo: boolean;
  /** The camera and video: only a build with the card video module. */
  camera: boolean;
  video: boolean;
  /**
   * The video export can frame the clip (R3, RD-61): the module has
   * `videoInfo` and reads `framing`. An R1 binary running newer JavaScript
   * from the development server has the module without them, so video
   * Adjust is hidden there rather than previewing what the export ignores.
   */
  videoFraming?: boolean;
  /**
   * R5 (RD-79): the export can start partway into the clip, and the module
   * makes the Trim timeline's frames. Only a build whose module answers
   * `supportsClipRange()` with true; any older one (1.0.0 (4), Overload Dev
   * 0.1.0 (2)) would ignore a start time, so Trim is hidden there.
   */
  videoTrim?: boolean;
};

/** Whether this module reads `startSeconds` (R5, RD-79). Never throws. */
export function supportsClipRange(module: unknown): boolean {
  const m = module as {
    supportsClipRange?: unknown;
    videoThumbnails?: unknown;
  } | null;
  if (!m || typeof m.supportsClipRange !== "function") return false;
  if (typeof m.videoThumbnails !== "function") return false;
  try {
    return (m.supportsClipRange as () => unknown)() === true;
  } catch {
    return false;
  }
}

/** What this build can do. An older build keeps Photo from the library. */
export function cardMediaSupport(
  deps: {
    pickers?: () => boolean;
    module?: () => unknown;
  } = {},
): CardMediaSupport {
  const pickers = (deps.pickers ?? hasScreenshotModules)();
  const module = pickers ? (deps.module ?? cardVideoModule)() : null;
  const native = pickers && module !== null && module !== undefined;
  const videoFraming =
    native &&
    typeof (module as { videoInfo?: unknown }).videoInfo === "function";
  const videoTrim = videoFraming && supportsClipRange(module);
  return {
    photo: pickers,
    camera: native,
    video: native,
    videoFraming,
    videoTrim,
  };
}

export class CardVideoCancelled extends Error {
  constructor() {
    super("cancelled");
    this.name = "CardVideoCancelled";
  }
}

export class CardVideoFailed extends Error {
  readonly code: CardVideoErrorCode | null;
  constructor(code: CardVideoErrorCode | null) {
    super(code ?? "failed");
    this.name = "CardVideoFailed";
    this.code = code;
  }
}

const cardsDir = () => new Directory(Paths.cache, "progress-cards");

/**
 * Make the card video. Resolves with the MP4's file; rejects with
 * CardVideoCancelled when `signal` aborts (the partial file is gone), or
 * CardVideoFailed. The overlay PNG is deleted either way.
 */
export async function exportCardVideo(options: {
  sourceUri: string;
  overlayBase64: string;
  fileName: string;
  /** R3 (RD-57): the lifter's framing; every exported frame is framed so. */
  framing?: CardFraming;
  /**
   * R5 (RD-75, RD-79): the range of the source to export, and the source's
   * length. The file holds exactly `[start, end)`.
   */
  clip: CardClip;
  sourceSeconds: number;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}): Promise<File> {
  const mod = cardVideoModule();
  if (!mod) throw new CardVideoFailed(null);
  if (options.signal.aborted) throw new CardVideoCancelled();
  // A range that doesn't start at 0:00 needs a build that exports from a
  // start time (RD-79). On one that doesn't, refuse rather than make a file
  // with different footage from the preview.
  const start = options.clip.start > 0 ? options.clip.start : 0;
  if (start > 0 && !supportsClipRange(mod)) throw new CardVideoFailed(null);
  const length = clipLength(options.clip);
  // A range that runs to the clip's end asks for a little more, so a
  // length rounded by the picker never shaves the last frame; the module
  // stops at the clip's real end, and never past 60 s.
  const reachesEnd = options.clip.end >= options.sourceSeconds - 0.001;
  const maxSeconds = reachesEnd
    ? Math.min(CARD_VIDEO.maxSeconds, length + 0.5)
    : length;

  let overlay: File;
  let output: File;
  try {
    const dir = cardsDir();
    dir.create({ intermediates: true, idempotent: true });
    overlay = new File(dir, "overlay.png");
    overlay.create({ overwrite: true });
    await overlay.write(options.overlayBase64, { encoding: "base64" });
    output = new File(dir, options.fileName);
    if (output.exists) output.delete();
  } catch {
    throw new CardVideoFailed("ERR_CARD_VIDEO_OVERLAY");
  }

  const subscription = mod.addListener("onProgress", (event) =>
    options.onProgress(Math.max(0, Math.min(1, event.progress))),
  );
  const onAbort = () => mod.cancel();
  options.signal.addEventListener("abort", onAbort);
  try {
    // Cancel may have come while the overlay was being written.
    if (options.signal.aborted) throw new CardVideoCancelled();
    await mod.exportVideo({
      sourceUri: options.sourceUri,
      overlayUri: overlay.uri,
      outputUri: output.uri,
      maxSeconds,
      minSeconds: CARD_VIDEO.minSeconds,
      ...(options.framing ? { framing: options.framing } : {}),
      // Sent only when the range starts later, so a range from 0:00 makes
      // exactly the call an older build understands.
      ...(start > 0 ? { startSeconds: start } : {}),
    });
    if (options.signal.aborted) throw new CardVideoCancelled();
    options.onProgress(1);
    return output;
  } catch (error) {
    deleteQuietly(output);
    if (error instanceof CardVideoCancelled) throw error;
    const code = cardVideoErrorCode(error);
    if (code === "ERR_CARD_VIDEO_CANCELLED" || options.signal.aborted) {
      throw new CardVideoCancelled();
    }
    throw new CardVideoFailed(code);
  } finally {
    subscription.remove();
    options.signal.removeEventListener("abort", onAbort);
    deleteQuietly(overlay);
  }
}

function deleteQuietly(file: File) {
  try {
    if (file.exists) file.delete();
  } catch {
    // The folder is swept on the next open.
  }
}
