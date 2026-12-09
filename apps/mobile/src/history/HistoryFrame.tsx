import { View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { HISTORY_COPY } from "@overload/shared/progression/logged-exercise-list";
import { HeaderCapsule } from "../ui/HeaderCapsule";
import { TabScreen } from "../ui/TabScreen";
import { useTheme } from "../ui/ThemeProvider";
import { requestExerciseSearch } from "./view-store";

/**
 * The History tab's frame (Pitch 26; Overload 2.0 A4 design H1): the title
 * "History" alone (the eyebrow went, as on the other tab roots in the
 * boards), the search capsule that opens Exercises with its field focused
 * (RD-A4-13), its tour anchor, pull to refresh, and the Workouts · Calendar ·
 * Exercises switch above whichever view is shown. One component, so the
 * tour's History step finds its anchor on every view.
 */
export function HistoryFrame({
  viewSwitch,
  onRefresh,
  onNearEnd,
  children,
}: {
  viewSwitch: React.ReactNode;
  onRefresh: () => unknown;
  onNearEnd?: () => void;
  children: React.ReactNode;
}) {
  const { spacing } = useTheme();
  return (
    <TabScreen
      title={HISTORY_COPY.title}
      tourAnchor="history-header"
      onRefresh={onRefresh}
      onNearEnd={onNearEnd}
      trailing={
        <HeaderCapsule
          icon={icons.search.sf as never}
          label={HISTORY_COPY.searchLabel}
          showLabel={false}
          hint="Opens Exercises with its search field"
          onPress={requestExerciseSearch}
        />
      }
    >
      <View style={{ gap: spacing.xl }}>
        {viewSwitch}
        {children}
      </View>
    </TabScreen>
  );
}
