import { Share } from "react-native";
import { Directory, File, Paths } from "expo-file-system";

/**
 * Sharing a card image (spec §7.2, RD-12, RD-13): the image is written to a
 * temporary file in the app's cache (`progress-cards/`), handed to the iOS
 * share sheet, and deleted however the sheet ends. The folder is also emptied
 * when the composer opens, so an interrupted share never lingers. Nothing is
 * uploaded and nothing is saved to the account.
 *
 * "Save Image" is excluded: iOS needs a photo-library-add purpose string for
 * it, which only a new native build can add (RD-12). Save to Files remains.
 */

export const SAVE_TO_CAMERA_ROLL = "com.apple.UIKit.activity.SaveToCameraRoll";

export type CardShareOutcome = "shared" | "dismissed";

const cardsDir = () => new Directory(Paths.cache, "progress-cards");

/** Empty the card folder. Best effort: never throws. */
export function clearCardFiles(): void {
  try {
    const dir = cardsDir();
    if (dir.exists) dir.delete();
  } catch {
    // A leftover in the app's own cache is removed next time.
  }
}

export class CardWriteFailed extends Error {
  constructor() {
    super("The card image couldn't be written.");
    this.name = "CardWriteFailed";
  }
}

/** Write, share, and always delete. A dismissed sheet is not an error. */
export async function shareCardImage(
  base64: string,
  fileName: string,
  deps: { share?: typeof Share.share } = {},
): Promise<CardShareOutcome> {
  clearCardFiles();
  let file: File;
  try {
    const dir = cardsDir();
    dir.create({ intermediates: true, idempotent: true });
    file = new File(dir, fileName);
    file.create({ overwrite: true });
    await file.write(base64, { encoding: "base64" });
  } catch {
    clearCardFiles();
    throw new CardWriteFailed();
  }
  try {
    const result = await (deps.share ?? Share.share)(
      { url: file.uri },
      { excludedActivityTypes: [SAVE_TO_CAMERA_ROLL] },
    );
    return result.action === Share.sharedAction ? "shared" : "dismissed";
  } finally {
    clearCardFiles();
  }
}
