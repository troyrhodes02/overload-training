import { View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { NEW_BEST_COPY } from "@overload/shared/progression/logged-exercise-list";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * The New best set tag (Overload 2.0 A4 design §4; RD-A4-8): the record pair
 * (blue, never gold) with the trophy. "New best" in lists, "New best set" on
 * a workout record. Words always carry the meaning; VoiceOver reads them as
 * part of the row or card around it.
 */
export function NewBestTag({
  variant = "list",
}: {
  variant?: "list" | "card";
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      testID="new-best-tag"
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        minHeight: 24,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.full,
        backgroundColor: colors.recordFill,
      }}
    >
      <Symbol
        name={icons.newBestSet.sf as never}
        size={12}
        color={colors.recordText}
        weight="semibold"
      />
      <Text size="xs" weight="semibold" style={{ color: colors.recordText }}>
        {variant === "card" ? NEW_BEST_COPY.cardTag : NEW_BEST_COPY.tag}
      </Text>
    </View>
  );
}
