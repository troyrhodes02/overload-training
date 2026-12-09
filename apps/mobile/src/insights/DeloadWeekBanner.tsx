import { View } from "react-native";
import { SCHEDULED_DELOAD_FACTOR } from "@overload/shared/progression/config";
import { HelpButton } from "../help/HelpButton";
import type { HelpPlace } from "../help/HelpSheet";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/** The web banner's words, with the shared factor (never a literal 90). */
export const DELOAD_WEEK_BANNER = `Deload week · ${Math.round(
  SCHEDULED_DELOAD_FACTOR * 100,
)}% load across the split`;

/**
 * The scheduled-deload week (Pitch 21g design §6, RD-11): planned recovery
 * across the whole split, shown on the workout and on Today for every plan.
 * Deliberately quiet and unlike a reactive Deload chip ("two deloads, two
 * voices"). It shows only when the SERVER's workout or day says the date is
 * in a deload week; the phone never works the calendar out itself.
 */
export function DeloadWeekBanner({
  message = DELOAD_WEEK_BANNER,
  help,
}: {
  /** The summary's line instead of the week banner (one look, two places). */
  message?: string;
  /**
   * Overload 2.0 A5 CX3: the "?" that explains the deload week, on the
   * workout and on Today (the summary's line has none).
   */
  help?: HelpPlace;
} = {}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      testID="deload-week-banner"
      style={{
        backgroundColor: colors.muted,
        borderRadius: radius.lg,
        paddingLeft: spacing.md,
        paddingRight: help ? spacing.xs : spacing.md,
        paddingVertical: help ? 0 : spacing.sm,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
      }}
    >
      <Text
        size="sm"
        weight="medium"
        tone="muted"
        style={{ flex: 1, paddingVertical: help ? spacing.sm : 0 }}
      >
        {message}
      </Text>
      {help ? <HelpButton context="workout.deloadWeek" place={help} /> : null}
    </View>
  );
}
