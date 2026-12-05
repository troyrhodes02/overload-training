import { Share } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import { cardVideoModule } from "../../modules/overload-card-video";

/**
 * Sharing a card image (spec §7.2, RD-12, RD-13): the image is written to a
 * temporary file in the app's cache (`progress-cards/`), handed to the iOS
 * share sheet, and deleted however the sheet ends. The folder is also emptied
 * when the composer opens, so an interrupted share never lingers. Nothing is
 * uploaded and nothing is saved to the account.
 *
 * "Save Image" / "Save Video" need the photo-library-add purpose string,
 * which only the R1 build carries (RD-12, RD-32): an older build excludes
 * them (Save to Files remains). Videos use the same folder (RD-40).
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

/**
 * Whether the share sheet may offer Save Image / Save Video. Only a build
 * with the R1 card video module also carries the photo-library-add purpose
 * string (RD-32); an older build would end the app on that choice.
 */
export function canSaveToPhotos(module: () => unknown = cardVideoModule) {
  return module() !== null;
}

/** Hand one card file to the iOS share sheet, then delete everything. */
export async function shareCardFile(
  file: File,
  deps: { share?: typeof Share.share; saveToPhotos?: boolean } = {},
): Promise<CardShareOutcome> {
  try {
    const save = deps.saveToPhotos ?? canSaveToPhotos();
    const result = await (deps.share ?? Share.share)(
      { url: file.uri },
      save ? {} : { excludedActivityTypes: [SAVE_TO_CAMERA_ROLL] },
    );
    return result.action === Share.sharedAction ? "shared" : "dismissed";
  } finally {
    clearCardFiles();
  }
}

/** Write the image, share it, and always delete. Dismissing is not an error. */
export async function shareCardImage(
  base64: string,
  fileName: string,
  deps: { share?: typeof Share.share; saveToPhotos?: boolean } = {},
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
  return shareCardFile(file, deps);
}
