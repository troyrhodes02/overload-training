import { View } from "react-native";
import type { DayMarkKind } from "@overload/shared/history/calendar";
import { useTheme } from "../ui/ThemeProvider";

/**
 * One History Calendar day mark (Pitch 26 design §3): a shape and a token,
 * the same as the web's. Decorative: hidden from VoiceOver, because the date
 * cell's label and the day panel say everything in words.
 */
export function DayMark({ kind }: { kind: DayMarkKind }) {
  const { colors } = useTheme();
  const hidden = {
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants" as const,
    testID: `mark-${kind}`,
  };
  switch (kind) {
    case "workout":
      return (
        <View
          {...hidden}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: colors.foreground,
          }}
        />
      );
    case "wing_it":
      return (
        <View
          {...hidden}
          style={{
            width: 6,
            height: 6,
            borderRadius: 1,
            backgroundColor: colors.primary,
          }}
        />
      );
    case "in_progress":
      return (
        <View
          {...hidden}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            borderWidth: 2,
            borderColor: colors.primary,
          }}
        />
      );
    case "planned":
      return (
        <View
          {...hidden}
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            borderWidth: 1,
            borderColor: colors.mutedForeground,
          }}
        />
      );
    case "skipped":
      return (
        <View
          {...hidden}
          style={{
            width: 8,
            height: 1.5,
            backgroundColor: colors.mutedForeground,
          }}
        />
      );
    case "cardio":
      return (
        <View
          {...hidden}
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: 3,
            borderRightWidth: 3,
            borderBottomWidth: 6,
            borderLeftColor: "transparent",
            borderRightColor: "transparent",
            borderBottomColor: colors.mutedForeground,
          }}
        />
      );
  }
}
