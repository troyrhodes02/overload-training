import type { ReactNode } from "react";
import { View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * The lock line (Overload 2.0 A6 L1; design §4 and §6; spec §9.1; RD-A6-4,
 * RD-A6-47): one quiet line that marks a single withheld value. The icon
 * map's `locked` (SF `lock`) in `textSecondary`, the words in `callout`
 * `textSecondary`, and never a dismiss, a link or a price. Sparkles belong to
 * the Pro note, which explains; a lock withholds.
 *
 * - plain (the trend): no fill;
 * - `boxed` (the Spotlight): the shipped raised box, `surfaceRaised` with a
 *   1 pt `edge` border at radius `lg`, as `p3x-spotlight-*` and
 *   `p3e-freeToday-*` draw the lock inside it.
 *
 * The icon is hidden from VoiceOver (`Symbol`): the words carry the meaning.
 */
export function LockLine({
  children,
  boxed = false,
  testID,
}: {
  children: ReactNode;
  boxed?: boolean;
  testID?: string;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      testID={testID ?? "lock-line"}
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing.sm,
        ...(boxed
          ? {
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.edge,
              backgroundColor: colors.surfaceRaised,
            }
          : null),
      }}
    >
      <View style={{ paddingTop: 2 }}>
        <Symbol
          name={icons.locked.sf as never}
          size={16}
          color={colors.textSecondary}
        />
      </View>
      <Text variant="callout" tone="muted" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}
