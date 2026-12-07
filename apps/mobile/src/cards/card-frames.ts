import { Directory, Paths } from "expo-file-system";
import { cardTrimFrameTimes } from "@overload/shared/cards/video";
import { cardVideoModule } from "../../modules/overload-card-video";

/**
 * The Trim timeline's frames (Pitch 28 R5, design §19.3, RD-79, RD-82):
 * small JPEGs the native module makes from the lifter's clip, kept only in
 * the app's cache (`progress-card-frames/`). Nothing is uploaded. The
 * folder is deleted when the media changes, when the composer opens, and
 * when it closes.
 */

const framesDir = () => new Directory(Paths.cache, "progress-card-frames");

/** The longest side of a frame, in pixels: sharp at 3x on a 40-pt strip. */
const FRAME_SIDE = 160;

/**
 * The clip's frames, in order, as file URIs; null when this build can't
 * make them or they couldn't be made (Trim then works on a plain bar).
 */
export async function makeCardFrames(
  uri: string,
  seconds: number,
  deps: { module?: typeof cardVideoModule } = {},
): Promise<string[] | null> {
  const mod = (deps.module ?? cardVideoModule)();
  if (!mod || typeof mod.videoThumbnails !== "function") return null;
  try {
    const dir = framesDir();
    dir.create({ intermediates: true, idempotent: true });
    // A fresh name per clip, so the image cache never shows a stale frame.
    const prefix = `f${Date.now().toString(36)}`;
    const files = await mod.videoThumbnails(
      uri,
      cardTrimFrameTimes(seconds),
      FRAME_SIDE,
      dir.uri,
      prefix,
    );
    return Array.isArray(files) && files.length > 0 ? files : null;
  } catch {
    return null;
  }
}

/** Delete every frame. Quiet: a leftover is removed next time. */
export function clearCardFrames(): void {
  try {
    const dir = framesDir();
    if (dir.exists) dir.delete();
  } catch {
    // Swept on the next open.
  }
}
