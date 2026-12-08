import { View } from "react-native";
import { TabScreen } from "../ui/TabScreen";
import { useTheme } from "../ui/ThemeProvider";

/**
 * The History tab's frame (Pitch 26): the header, its tour anchor, pull to
 * refresh, and the List / Calendar switch above whichever view is shown.
 * One component, so the tour's History step finds its anchor on either view.
 */
export function HistoryFrame({
  viewSwitch,
  onRefresh,
  children,
}: {
  viewSwitch: React.ReactNode;
  onRefresh: () => unknown;
  children: React.ReactNode;
}) {
  const { spacing } = useTheme();
  return (
    <TabScreen
      eyebrow="Every workout you've logged"
      title="History"
      tourAnchor="history-header"
      onRefresh={onRefresh}
    >
      <View style={{ gap: spacing.xl }}>
        {viewSwitch}
        {children}
      </View>
    </TabScreen>
  );
}
