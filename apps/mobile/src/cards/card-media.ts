import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { coverResize } from "@overload/shared/cards/content";
import { CARD_VIDEO, checkCardVideo } from "@overload/shared/cards/video";
import { deleteLocalImage } from "../account/screenshot-files";
import { cardVideoModule } from "../../modules/overload-card-video";

/**
 * The card's photo or video (Pitch 28 R1, spec §21.3, design §16.5,
 * RD-30, RD-40). Loaded only when the build has the native picker and
 * manipulator. Nothing is uploaded:
 * - A photo is resized just enough to cover the card, re-encoded as JPEG
 *   (which drops its metadata, location included), and kept as base64 in
 *   memory. The picker's own copy (`exif: false` only keeps EXIF out of the
 *   result; the file still has it) and the re-encoded file are deleted at
 *   once.
 * - A video stays the picker's own copy in the app's cache, played and
 *   encoded on the iPhone. The composer deletes it when it is replaced,
 *   removed, or the composer closes (`deleteLocalImage`).
 */

export type CardPhoto = {
  kind: "photo";
  base64: string;
  width: number;
  height: number;
};
export type CardVideo = {
  kind: "video";
  uri: string;
  seconds: number;
  bytes: number;
  width: number;
  height: number;
};
export type CardMedia = CardPhoto | CardVideo;

export type CardMediaResult =
  | CardMedia
  | null
  | "denied"
  | "no-camera"
  | "too-short"
  | "too-large"
  | "failed";

export type CardMediaFrom = "camera" | "library";

function release(o: { release?: () => void }) {
  try {
    o.release?.();
  } catch {
    // Already released.
  }
}

async function photoFrom(
  asset: ImagePicker.ImagePickerAsset,
): Promise<CardPhoto | "failed"> {
  let savedUri: string | null = null;
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    const resize = coverResize(asset.width, asset.height);
    if (resize) context.resize(resize);
    const image = await context.renderAsync();
    const saved = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.9,
      base64: true,
    });
    savedUri = saved.uri;
    release(image);
    release(context);
    return saved.base64
      ? {
          kind: "photo",
          base64: saved.base64,
          width: saved.width,
          height: saved.height,
        }
      : "failed";
  } catch {
    return "failed";
  } finally {
    deleteLocalImage(asset.uri);
    deleteLocalImage(savedUri);
  }
}

/** A picked or recorded video, checked against the card limits. */
export function videoFrom(
  asset: Pick<
    ImagePicker.ImagePickerAsset,
    "uri" | "duration" | "fileSize" | "width" | "height"
  >,
): CardVideo | "too-short" | "too-large" | "failed" {
  const seconds = (asset.duration ?? 0) / 1000;
  const bytes = asset.fileSize ?? 0;
  const check = checkCardVideo({ seconds, bytes });
  if (check !== "ok") {
    deleteLocalImage(asset.uri);
    return check;
  }
  if (!asset.uri.startsWith("file://")) return "failed";
  return {
    kind: "video",
    uri: asset.uri,
    seconds,
    bytes,
    width: asset.width,
    height: asset.height,
  };
}

/**
 * The clip's displayed size, from the native module (RD-61): the track's
 * orientation applied, the same numbers the export frames with. The
 * picker's own width and height stay when the module can't say.
 */
export async function withDisplaySize(video: CardVideo): Promise<CardVideo> {
  try {
    const info = await cardVideoModule()?.videoInfo(video.uri);
    if (
      info &&
      Number.isFinite(info.width) &&
      Number.isFinite(info.height) &&
      info.width > 0 &&
      info.height > 0
    ) {
      // R5: the asset's own length too, so the range and the export line
      // use the exact seconds the export does.
      const seconds =
        Number.isFinite(info.seconds) && info.seconds > 0
          ? info.seconds
          : video.seconds;
      return { ...video, width: info.width, height: info.height, seconds };
    }
  } catch {
    // An older build, or an unreadable track: keep the picker's size.
  }
  return video;
}

/**
 * The camera (photo or video, stopping at 60 s) or the library. The library
 * is the system picker, which needs no photos permission; the camera asks
 * the first time. Cancel resolves null and changes nothing.
 */
export async function pickCardMedia(
  from: CardMediaFrom,
  options: { video: boolean },
): Promise<CardMediaResult> {
  const mediaTypes: ImagePicker.MediaType[] = options.video
    ? ["images", "videos"]
    : ["images"];
  let picked: ImagePicker.ImagePickerResult;
  try {
    if (from === "camera") {
      // The system picker ends the app when asked for a camera that isn't
      // there, so ask the device first.
      const available = await cardVideoModule()
        ?.cameraAvailable()
        .catch(() => false);
      if (!available) return "no-camera";
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return "denied";
      picked = await ImagePicker.launchCameraAsync({
        mediaTypes,
        // R5 (RD-78): the card limit; the installed picker takes it as is.
        videoMaxDuration: CARD_VIDEO.maxSeconds,
        quality: 1,
        exif: false,
      });
    } else {
      picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes,
        allowsMultipleSelection: false,
        quality: 1,
        exif: false,
      });
    }
  } catch {
    if (from === "library") {
      const perm = await ImagePicker.getMediaLibraryPermissionsAsync().catch(
        () => null,
      );
      if (perm && perm.status === "denied") return "denied";
    }
    return "failed";
  }
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0];
  if (asset.type === "video") {
    if (!options.video) {
      deleteLocalImage(asset.uri);
      return "failed";
    }
    const video = videoFrom(asset);
    return typeof video === "string" ? video : withDisplaySize(video);
  }
  return photoFrom(asset);
}
