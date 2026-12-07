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
    // A fresh folder and name per clip, so the image cache never shows a
    // stale frame, and a late result can be deleted on its own (review).
    const prefix = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const dir = new Directory(framesDir(), prefix);
    dir.create({ intermediates: true, idempotent: true });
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

/**
 * Delete one result's frames: a result that arrived after its clip was
 * replaced. Only inside the frames folder; quiet.
 */
export function discardCardFrames(files: readonly string[] | null): void {
  const first = files?.[0];
  if (!first) return;
  const root = framesDir().uri.replace(/\/$/, "");
  const folder = first.slice(0, first.lastIndexOf("/"));
  if (
    !folder.startsWith(`${root}/`) ||
    folder.slice(root.length + 1).includes("/")
  ) {
    return;
  }
  try {
    const dir = new Directory(folder);
    if (dir.exists) dir.delete();
  } catch {
    // Swept on the next open or close.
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
