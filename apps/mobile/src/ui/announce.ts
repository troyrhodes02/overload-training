import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * VoiceOver announcements (Overload 2.0 A6 §10.2 item 4, RD-A6-29). iOS
 * ignores `accessibilityLiveRegion` (Android only), so a message that appears
 * without the lifter moving focus to it (a banner, a field error, a logged
 * set, a failure line) is spoken through `announceForAccessibility`. React
 * Native core, so it ships by OTA. Speaks nothing when VoiceOver is off.
 */
export function announce(message: string | null | undefined): void {
  const text = message?.trim();
  if (!text) return;
  AccessibilityInfo.announceForAccessibility(text);
}

/**
 * Speak `message` when it appears and again whenever it changes to other
 * words; nothing while it is empty. A component that mounts with a message
 * speaks it once.
 */
export function useAnnounce(message: string | null | undefined): void {
  useEffect(() => {
    announce(message);
  }, [message]);
}
