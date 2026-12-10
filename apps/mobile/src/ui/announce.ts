import { useEffect, useRef } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * VoiceOver announcements (Overload 2.0 A6 §10.2 item 4, RD-A6-29). iOS
 * ignores `accessibilityLiveRegion` (Android only), so a message that appears
 * without the lifter moving focus to it (a banner, a field error, a logged
 * set, a failure line) is spoken through `announceForAccessibilityWithOptions`.
 * React Native core, so it ships by OTA. Speaks nothing when VoiceOver is off.
 *
 * Queued by default (RD-A6-119): the announcement waits behind what VoiceOver
 * is already saying (a focus move, a screen change, the previous field
 * error) instead of cutting it off. `queue: false` replaces the speech in
 * progress; only the trend chart's readout uses it, so each tap says the
 * latest point rather than a backlog.
 */
export function announce(
  message: string | null | undefined,
  { queue = true }: { queue?: boolean } = {},
): void {
  const text = message?.trim();
  if (!text) return;
  AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue });
}

export type AnnounceWhen = {
  /**
   * Speak only while this is true (default true). A message that appears or
   * changes while it is false is spoken once it turns true, unless the same
   * words were already spoken.
   */
  when?: boolean;
  /**
   * Wait this long (ms) with the words and `when` unchanged before speaking
   * (default 0, at once). Any change in between starts the wait again.
   */
  settleMs?: number;
};

/**
 * Speak `message` when it appears and again whenever it changes to other
 * words; nothing while it is empty. A component that mounts with a message
 * speaks it once. The same words are never spoken twice in a row.
 */
export function useAnnounce(
  message: string | null | undefined,
  { when = true, settleMs = 0 }: AnnounceWhen = {},
): void {
  const spoken = useRef<string | null>(null);
  const text = message?.trim() || null;
  useEffect(() => {
    if (!text) {
      spoken.current = null;
      return;
    }
    if (!when || text === spoken.current) return;
    const speak = () => {
      spoken.current = text;
      announce(text);
    };
    if (settleMs <= 0) {
      speak();
      return;
    }
    const timer = setTimeout(speak, settleMs);
    return () => clearTimeout(timer);
  }, [text, when, settleMs]);
}
