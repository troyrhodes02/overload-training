import { Asset } from "expo-asset";
import { File } from "expo-file-system";

/**
 * The card's bundled assets as base64 for the web view (spec §7.2, RD-17):
 * the same Geist faces the app already ships (Overload 2.0 RD-2), and the Overload mark (the
 * splash glyph, the same image the web draws). Nothing is downloaded from the
 * network: `downloadAsync` copies a bundled asset to the device. A missing
 * one degrades quietly (the system font, or the wordmark alone).
 */

const FONTS = {
  "400": require("@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf"),
  "500": require("@expo-google-fonts/geist/500Medium/Geist_500Medium.ttf"),
  "600": require("@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf"),
} as const;
const MARK = require("../../assets/splash-icon.png");

export type CardInitAssets = {
  fonts: Record<"400" | "500" | "600", string | null>;
  mark: string | null;
};

async function base64Of(moduleId: number): Promise<string | null> {
  try {
    const asset = Asset.fromModule(moduleId);
    await asset.downloadAsync();
    const uri = asset.localUri ?? asset.uri;
    if (!uri) return null;
    return await new File(uri).base64();
  } catch {
    return null;
  }
}

let cached: Promise<CardInitAssets> | null = null;

/** Loaded once per app run. */
export function loadCardAssets(): Promise<CardInitAssets> {
  cached ??= (async () => {
    const [f400, f500, f600, mark] = await Promise.all([
      base64Of(FONTS["400"]),
      base64Of(FONTS["500"]),
      base64Of(FONTS["600"]),
      base64Of(MARK),
    ]);
    return { fonts: { "400": f400, "500": f500, "600": f600 }, mark };
  })();
  return cached;
}
