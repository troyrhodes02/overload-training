import { Platform, type AccessibilityRole } from "react-native";

/**
 * The roles for a row of tabs: a segmented control's segments and the week
 * strip's days (Overload 2.0 A6 RD-A6-117).
 *
 * On iOS, React Native 0.88's New Architecture gives `tab`, `tablist` and
 * `radiogroup` no trait (`accessibilityPropsConversions.h`, `fromString` for
 * `AccessibilityTraits`: they fall through to `None`), so a tab is read as
 * plain text, never as something to tap, and a group's label is never
 * spoken. So on iOS each tab is a `button` (UIAccessibilityTraitButton) with
 * `selected` (UIAccessibilityTraitSelected), and the row is a `tabbar`
 * (UIAccessibilityTraitTabBar). The row stays a container, not an element of
 * its own, so VoiceOver reaches each tab. A tab is read as a button
 * ("Favorites, button"), or, where VoiceOver honours the row's tab-bar
 * trait, as a tab with its place ("Favorites, tab, 1 of 3"). Which one is a
 * device check. The row's own label is not spoken either way.
 * Android keeps `tab` and `tablist`, which TalkBack reads as written.
 *
 * `Platform.OS`, not `Platform.select`: the iOS `select` ignores `OS`, so
 * only this form can be tested for Android.
 */
export function tabRole(): AccessibilityRole {
  return Platform.OS === "ios" ? "button" : "tab";
}

/** The row holding `tabRole()` items. */
export function tabRowRole(): AccessibilityRole {
  return Platform.OS === "ios" ? "tabbar" : "tablist";
}
