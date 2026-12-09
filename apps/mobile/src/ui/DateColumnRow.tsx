import { Pressable, View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { dateColumnParts } from "@overload/shared/progression/logged-exercise-list";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * A History row (Overload 2.0 A4 design H1, §15 `DateColumnRow`): a date
 * column (the weekday in `caption` over the day number in `title2`, tabular),
 * the title in `bodyStrong` (today's planned row in the accent text), a
 * caption meta line, a trailing tag or chip, and a chevron when it opens
 * something. The row reads as one element; it is at least 44 points tall.
 */
export function DateColumnRow({
  dateIso,
  title,
  accentTitle = false,
  meta,
  trailing,
  first,
  onPress,
  accessibilityLabel,
  accessibilityHint,
}: {
  dateIso: string;
  title: string;
  accentTitle?: boolean;
  meta?: string | null;
  trailing?: React.ReactNode;
  first: boolean;
  onPress?: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
}) {
  const { colors, spacing } = useTheme();
  const col = dateColumnParts(dateIso);
  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 60,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm + 2,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.edge,
      }}
    >
      <View style={{ width: 40, alignItems: "center" }}>
        <Text variant="caption" tone="muted">
          {col.weekday}
        </Text>
        <Text variant="title2" tone={accentTitle ? "primary" : "default"}>
          {col.day}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" tone={accentTitle ? "primary" : "default"}>
          {title}
        </Text>
        {meta ? (
          <Text variant="caption" tone="muted">
            {meta}
          </Text>
        ) : null}
      </View>
      {trailing}
      {onPress ? (
        <Symbol
          name={icons.disclosure.sf as never}
          size={13}
          color={colors.textSecondary}
        />
      ) : null}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.surfaceInset : "transparent",
      })}
    >
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={accessibilityLabel}>
      {content}
    </View>
  );
}
