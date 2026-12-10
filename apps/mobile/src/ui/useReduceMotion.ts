import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** The iOS accessibility settings the app follows (Overload 2.0 A6 §10.2). */
type SettingChange =
  "reduceMotionChanged" | "darkerSystemColorsChanged" | "boldTextChanged";

/**
 * One iOS accessibility setting, read once and followed while it changes.
 * React Native core only (`AccessibilityInfo`), so it ships by OTA. A read
 * that fails leaves the setting off.
 */
export function useAccessibilitySetting(
  read: () => Promise<boolean>,
  change: SettingChange,
): boolean {
  // Off until the read answers (A6 RD-A6-122): the first render uses the
  // standard palette and weights, so with Increase Contrast or Bold Text on,
  // the launch can show them for a frame before the setting applies. The
  // read is asynchronous and there is no synchronous one, so this is
  // accepted rather than holding the first paint.
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    read()
      .then((v) => {
        if (alive) setOn(v === true);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(change, (v: boolean) =>
      setOn(v === true),
    );
    return () => {
      alive = false;
      sub?.remove();
    };
    // `read` and `change` name one fixed setting per call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return on;
}

/**
 * Reduce Motion (Overload 2.0 A6 §10.2 item 1, RD-A6-28; moved here from the
 * tour, which re-exports it): sliding sheets fade, the swipe's snap-back
 * fades, rings sit at their final value.
 */
export function useReduceMotion(): boolean {
  return useAccessibilitySetting(
    () => AccessibilityInfo.isReduceMotionEnabled(),
    "reduceMotionChanged",
  );
}

/**
 * The modal animation for a sheet that slides up: a fade under Reduce Motion
 * (A6 §10.2 item 1). `HelpSheet` already did this.
 */
export function sheetAnimation(reduceMotion: boolean): "fade" | "slide" {
  return reduceMotion ? "fade" : "slide";
}
