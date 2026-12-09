import { Stack } from "expo-router";
import { diagnosticsAvailable } from "../../../diagnostics/availability";
import { stackScreenOptions } from "../../../ui/stackOptions";
import { useTheme } from "../../../ui/ThemeProvider";

/**
 * A4 review: a deep link into Settings still has You underneath, so Back
 * reaches it and Take a tour (which goes back to You first) always can.
 */
export const unstable_settings = { initialRouteName: "index" };

export default function TabStack() {
  const theme = useTheme();
  return (
    <Stack screenOptions={stackScreenOptions(theme)}>
      {/* Developer builds only: a deep link elsewhere lands on More. */}
      <Stack.Protected guard={diagnosticsAvailable()} redirectTo="/more">
        <Stack.Screen name="diagnostics" />
      </Stack.Protected>
    </Stack>
  );
}
