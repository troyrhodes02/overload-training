import { Stack } from "expo-router";
import { stackScreenOptions } from "../../../ui/stackOptions";
import { useTheme } from "../../../ui/ThemeProvider";

/**
 * Pitch 27C review: a deep link into this tab (Activate now → a block)
 * still has Plan underneath, so Back always reaches it.
 */
export const unstable_settings = { initialRouteName: "index" };

export default function TabStack() {
  const theme = useTheme();
  return <Stack screenOptions={stackScreenOptions(theme)} />;
}
