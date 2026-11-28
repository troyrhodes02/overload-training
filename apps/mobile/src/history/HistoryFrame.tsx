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
  refreshing,
  onRefresh,
  children,
}: {
  viewSwitch: React.ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}) {
  const { spacing } = useTheme();
  return (
    <TabScreen
      eyebrow="Every workout you've logged"
      title="History"
      tourAnchor="history-header"
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <View style={{ gap: spacing.xl }}>
        {viewSwitch}
        {children}
      </View>
    </TabScreen>
  );
}
