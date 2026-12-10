import { LOCK_COPY } from "@overload/shared/entitlements/copy";
import { Pressable, View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { haptic } from "./haptics";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { tabRole, tabRowRole } from "./tab-roles";
import { useTheme } from "./ThemeProvider";

/**
 * A two-or-three-way switch, as iOS's segmented control (Pitch 21h design L1:
 * All / Favorites). Each segment is a tab with its selected state; on iOS
 * that is a button in a tab bar, because React Native gives `tab` and
 * `tablist` no iOS trait (A6 §10.2 item 5, RD-A6-30, RD-A6-117). VoiceOver
 * reaches each segment on its own and does not speak the group's `label`;
 * it is kept for Android, where TalkBack reads the tab list. Each segment
 * is 44 points tall with the track's padding.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  /**
   * `locked` (Overload 2.0 A4 RD-A4-9): a Pro segment the server withheld.
   * It shows a lock, reads "part of Pro", and can still be chosen, so the
   * card says what it holds instead of a number.
   */
  options: readonly { value: T; label: string; locked?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors, radius, spacing, controlHeight } = useTheme();
  return (
    <View
      accessibilityRole={tabRowRole()}
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        backgroundColor: colors.secondary,
        borderRadius: radius.lg,
        padding: 2,
      }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole={tabRole()}
            accessibilityLabel={
              o.locked ? `${o.label}${LOCK_COPY.spokenSuffix}` : o.label
            }
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on) return;
              void haptic.selection();
              onChange(o.value);
            }}
            style={{
              flex: 1,
              minHeight: controlHeight.touchMin - 4,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radius.md,
              paddingHorizontal: spacing.sm,
              // Raised off the track in both appearances (dark mode's card is
              // darker than the track, so the selection read as a hole).
              backgroundColor: on ? colors.segmentSelected : "transparent",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
              }}
            >
              {o.locked ? (
                <Symbol
                  name={icons.locked.sf as never}
                  size={12}
                  color={on ? colors.foreground : colors.textSecondary}
                />
              ) : null}
              <Text size="sm" weight="medium" tone={on ? "default" : "muted"}>
                {o.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
