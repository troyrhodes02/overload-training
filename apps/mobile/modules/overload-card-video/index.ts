import { requireOptionalNativeModule, type NativeModule } from "expo";
import type { CardFraming } from "@overload/shared/cards/content";

/**
 * Pitch 28 R1 (spec §21.3, RD-33): the on-device card video compositor.
 *
 * `exportVideo` takes the lifter's video and the card's transparent overlay
 * (both files on the iPhone) and writes a silent 1080 × 1920, 30 fps H.264
 * MP4 of at most `maxSeconds`, the overlay on every frame. Nothing is
 * uploaded. The native code is `ios/CardVideoComposer.swift`; its macOS
 * harness is `test/run.sh`.
 *
 * A build without this module (any build before R1) gets `null`, and the
 * app hides video there (RD-34): an over-the-air update can't add it.
 */

export type CardVideoExportOptions = {
  sourceUri: string;
  overlayUri: string;
  outputUri: string;
  maxSeconds: number;
  minSeconds: number;
  /** R3 (RD-57): how the clip sits in the card; absent = Fill, centered. */
  framing?: CardFraming;
  /**
   * R5 (RD-79): where in the source the video starts. Only a build whose
   * `supportsClipRange` answers true reads it; an older one ignores it.
   */
  startSeconds?: number;
};

/** The clip as it plays: its track's orientation applied (R3, RD-61). */
export type CardVideoInfo = { width: number; height: number; seconds: number };

export type CardVideoExportResult = { uri: string; seconds: number };

export type CardVideoErrorCode =
  | "ERR_CARD_VIDEO_CANCELLED"
  | "ERR_CARD_VIDEO_TOO_SHORT"
  | "ERR_CARD_VIDEO_NO_VIDEO"
  | "ERR_CARD_VIDEO_OVERLAY"
  | "ERR_CARD_VIDEO_EXPORT";

type Events = { onProgress: (event: { progress: number }) => void };

declare class OverloadCardVideoModule extends NativeModule<Events> {
  exportVideo(options: CardVideoExportOptions): Promise<CardVideoExportResult>;
  cancel(): void;
  /** False on a simulator or a device whose camera is restricted. */
  cameraAvailable(): Promise<boolean>;
  /** R3: the size the export frames (and so the preview must frame). */
  videoInfo(uri: string): Promise<CardVideoInfo>;
  /** R5: present (and true) only on a build that reads `startSeconds`. */
  supportsClipRange?: () => boolean;
  /** R5: JPEG frames at `times`, written to `directoryUri` as
   *  `<prefix>-<i>.jpg`; resolves with their file URIs, in order. */
  videoThumbnails?: (
    uri: string,
    times: number[],
    maxSide: number,
    directoryUri: string,
    prefix: string,
  ) => Promise<string[]>;
}

let cached: OverloadCardVideoModule | null | undefined;

/** The native module, or null on a build that doesn't have it. */
export function cardVideoModule(): OverloadCardVideoModule | null {
  if (cached === undefined) {
    try {
      cached =
        requireOptionalNativeModule<OverloadCardVideoModule>(
          "OverloadCardVideo",
        );
    } catch {
      cached = null;
    }
  }
  return cached;
}

/** The error code a rejected `exportVideo` carries, if it is one of ours. */
export function cardVideoErrorCode(error: unknown): CardVideoErrorCode | null {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code: unknown }).code
      : null;
  switch (code) {
    case "ERR_CARD_VIDEO_CANCELLED":
    case "ERR_CARD_VIDEO_TOO_SHORT":
    case "ERR_CARD_VIDEO_NO_VIDEO":
    case "ERR_CARD_VIDEO_OVERLAY":
    case "ERR_CARD_VIDEO_EXPORT":
      return code;
    default:
      return null;
  }
}
