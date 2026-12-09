import { createContext, use } from "react";
import { Pressable, View } from "react-native";
import { TourAnchor } from "../tour/anchors";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { haptic } from "../ui/haptics";
import { icons } from "@overload/shared/design/icons";

/**
 * Overload 2.0 A3: the workout card's quiet schedule actions (design.md §5.2
 * WorkoutCard: Swap day · Skip workout · Wing-It, directly under Start). The
 * week section supplies swap and skip (its sheets and rules stay there);
 * Today supplies Wing-It's start. Each is a confirmed change, as shipped.
 */
export type QuietAction = {
  key: "swap" | "skip" | "wingIt";
  label: string;
  /** What VoiceOver says, when the visible word is shorter ("Wing-It"). */
  spoken?: string;
  hint: string;
  disabled?: boolean;
  onPress: () => void;
};

export const QuietActionsContext = createContext<{
  week: QuietAction[];
  wingIt: QuietAction | null;
}>({ week: [], wingIt: null });

const SYMBOL = {
  swap: icons.swapDay.sf,
  skip: icons.skipWorkout.sf,
  wingIt: icons.wingIt.sf,
} as const;

/** The row itself, read from the context: nothing when nothing applies. */
export function QuietActions() {
  const { colors, spacing } = useTheme();
  const { week, wingIt } = use(QuietActionsContext);
  const all = wingIt ? [...week, wingIt] : week;
  if (all.length === 0) return null;
  // Overload 2.0 A5: the tour's Change today step points at these.
  return (
    <TourAnchor name="today-schedule" style={{ alignSelf: "center" }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: spacing.xs,
        }}
      >
        {all.map((a) => (
          <Pressable
            key={a.key}
            testID={`today-action-${a.key}`}
            accessibilityRole="button"
            accessibilityLabel={a.spoken ?? a.label}
            accessibilityHint={a.hint}
            accessibilityState={{ disabled: !!a.disabled }}
            disabled={a.disabled}
            onPress={() => {
              void haptic.selection();
              a.onPress();
            }}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              minHeight: 44,
              paddingHorizontal: spacing.sm,
              borderRadius: 999,
              backgroundColor: pressed ? colors.surfaceRaised : "transparent",
              opacity: a.disabled ? 0.5 : 1,
            })}
          >
            <Symbol
              name={SYMBOL[a.key] as never}
              size={15}
              color={colors.textSecondary}
            />
            <Text variant="callout" tone="muted">
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </TourAnchor>
  );
}
