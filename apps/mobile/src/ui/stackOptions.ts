import type { Stack } from "expo-router";
import { fontFamily, textSize } from "./theme";
import type { Theme } from "./theme";

type ScreenOptions = Exclude<
  NonNullable<React.ComponentProps<typeof Stack>["screenOptions"]>,
  (...args: never[]) => unknown
>;

/**
 * Native stack header styling from the tokens (design §15).
 *
 * Always the standard inline title. Tab roots draw their own header and hide
 * this one (21e RD-24), so the only screens that ever showed the native large
 * title were pushed ones, and on the device it rendered as an empty band
 * above their content (21e RD-24: "configured but not rendering"; Pitch 21h
 * OVE-237). Don't turn it back on per stack.
 */
export function stackScreenOptions(theme: Theme): ScreenOptions {
  const { colors } = theme;
  return {
    headerLargeTitle: false,
    headerLargeTitleShadowVisible: false,
    headerShadowVisible: false,
    // The bar's own appearance. Without it the header follows the navigation
    // theme, which the app never sets, so expo-router's light default pinned
    // every navigation bar to light: on iOS 26 the back button's and bar
    // items' Liquid Glass rendered light gray over a dark screen (dark-mode
    // button contrast chore). A bar already on screen keeps its style until
    // its screen's options update; the next screen opens in the new one.
    headerUserInterfaceStyle: theme.scheme,
    headerStyle: { backgroundColor: colors.background },
    headerLargeTitleStyle: {
      fontFamily: fontFamily.semibold,
      color: colors.foreground,
    },
    headerTitleStyle: {
      fontFamily: fontFamily.semibold,
      fontSize: textSize("base").fontSize,
      color: colors.foreground,
    },
    // The back chevron and any native bar item: the accent at text contrast.
    headerTintColor: colors.primaryText,
    headerBackButtonDisplayMode: "minimal",
    contentStyle: { backgroundColor: colors.background },
  };
}

type HeaderItems = Pick<
  ScreenOptions,
  "unstable_headerLeftItems" | "unstable_headerRightItems"
>;

/**
 * A screen's own header actions (Cancel, Save, Finish, Share), always set
 * through here, never with `headerLeft` / `headerRight` (a guard test).
 *
 * On iOS 26 a custom header view is placed on the bar's shared Liquid Glass
 * background: in dark mode a light-gray capsule behind our accent-blue label,
 * which reads poorly (dark-mode button contrast chore, 2026-11-28). Each
 * action is passed as a custom item with `hidesSharedBackground`, so it draws
 * as a plain text action on the header, as on earlier iOS, with the shared
 * Button's own colors and pressed state. Both keys are always present, so an
 * action that goes away (no exercises to share) also leaves the header.
 *
 * `hidesSharedBackground` is UIKit's, carried by react-native-screens'
 * header subview; the installed development build already has it (the
 * runtime fingerprint is unchanged). Earlier iOS ignores it.
 */
export function headerActions({
  left,
  right,
}: {
  left?: React.ReactElement | null;
  right?: React.ReactElement | null;
}): HeaderItems {
  return {
    unstable_headerLeftItems: left
      ? () => [{ type: "custom", element: left, hidesSharedBackground: true }]
      : undefined,
    unstable_headerRightItems: right
      ? () => [{ type: "custom", element: right, hidesSharedBackground: true }]
      : undefined,
  };
}
