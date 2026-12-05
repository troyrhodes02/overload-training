import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { coverResize } from "@overload/shared/cards/content";
import { deleteLocalImage } from "../account/screenshot-files";

/**
 * The card photo (spec §7.2, RD-10). Loaded only when the build has the
 * native picker and manipulator (`hasScreenshotModules`). The photo is picked
 * without EXIF, resized just enough to cover the card, re-encoded as JPEG
 * (dropping any remaining metadata), and kept as base64 in the composer's
 * memory only: both local files are deleted at once, and nothing is uploaded.
 */

export type PickedCardPhoto = { base64: string };
export type CardPhotoResult = PickedCardPhoto | null | "denied" | "failed";

function release(o: { release?: () => void }) {
  try {
    o.release?.();
  } catch {
    // Already released.
  }
}

export async function pickCardPhoto(): Promise<CardPhotoResult> {
  let picked: ImagePicker.ImagePickerResult;
  try {
    picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: false,
      quality: 1,
      exif: false,
    });
  } catch {
    const perm = await ImagePicker.getMediaLibraryPermissionsAsync().catch(
      () => null,
    );
    return perm && perm.status === "denied" ? "denied" : "failed";
  }
  if (picked.canceled || !picked.assets?.[0]) return null;
  const asset = picked.assets[0];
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
    return saved.base64 ? { base64: saved.base64 } : "failed";
  } catch {
    return "failed";
  } finally {
    deleteLocalImage(asset.uri);
    deleteLocalImage(savedUri);
  }
}
