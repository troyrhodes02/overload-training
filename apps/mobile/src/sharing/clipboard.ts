import * as ReactNative from "react-native";

/**
 * Copy link (Pitch 27B RD-34, superseding 27A RD-30): React Native core's
 * Clipboard. Its native module (RCTClipboard) is compiled into every build,
 * so this needs no new native dependency and leaves the runtime fingerprint
 * unchanged. The JS accessor is deprecated upstream (it warns once in
 * development); it is read lazily here so nothing else touches it. False
 * when the module isn't there, so the screen can say so.
 */
export function copyText(text: string): boolean {
  try {
    const clip = (
      ReactNative as unknown as {
        Clipboard?: { setString: (s: string) => void };
      }
    ).Clipboard;
    if (!clip) return false;
    clip.setString(text);
    return true;
  } catch {
    return false;
  }
}
