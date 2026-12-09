import { ScrollView } from "react-native";
import { PullRefresh } from "./PullRefresh";
import { TourScrollProvider, useTourScroll } from "../tour/anchors";
import { ScreenHeader } from "./ScreenHeader";
import { useTheme } from "./ThemeProvider";

/**
 * A tab's root screen (Pitch 21e Checkpoint A, RD-24): the scroll view under
 * the system status bar and above the tab bar, the shared header, then the
 * content. The route hides its stack header (`headerShown: false`), so the
 * title is always visible and never doubled.
 */
export function TabScreen({
  eyebrow,
  title,
  subtitle,
  onRefresh,
  tourAnchor,
  header,
  trailing,
  onNearEnd,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  /** Pull to refresh; return the refetch's promise (OVE-339). */
  onRefresh?: () => unknown;
  /** The tour points at this screen's title (Pitch 21k). */
  tourAnchor?: string;
  /**
   * A screen's own header in place of the title block (Overload 2.0 A3:
   * Today's brand row and greeting). `title` still names the screen.
   */
  header?: React.ReactNode;
  /** Header capsules on the title's row (ScreenHeader). */
  trailing?: React.ReactNode;
  /**
   * Overload 2.0 A4 (RD-A4-6): called while the lifter scrolls within a
   * screen's height of the end, so a continuous list loads what comes next.
   */
  onNearEnd?: () => void;
  children: React.ReactNode;
}) {
  const { colors, spacing } = useTheme();
  // The tour can bring an anchor on this screen into view (Pitch 21k RD-14).
  const tour = useTourScroll();
  return (
    <ScrollView
      {...tour.scrollProps}
      onScroll={(e) => {
        tour.scrollProps.onScroll(e);
        if (!onNearEnd) return;
        const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
        if (
          contentOffset.y + layoutMeasurement.height >=
          contentSize.height - layoutMeasurement.height
        ) {
          onNearEnd();
        }
      }}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.xxl,
        gap: spacing.xl,
      }}
      refreshControl={
        onRefresh ? <PullRefresh onRefresh={onRefresh} /> : undefined
      }
    >
      <TourScrollProvider scroller={tour.scroller}>
        {header ?? (
          <ScreenHeader
            eyebrow={eyebrow}
            title={title}
            subtitle={subtitle}
            tourAnchor={tourAnchor}
            trailing={trailing}
          />
        )}
        {children}
      </TourScrollProvider>
    </ScrollView>
  );
}
