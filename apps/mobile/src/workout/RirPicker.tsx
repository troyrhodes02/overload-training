import { Pressable, View } from "react-native";
import {
  RIR_VALUES,
  formatRir,
  rirAccessibleName,
} from "@overload/shared/logging/rir";
import { HelpButton } from "../help/HelpButton";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * The optional reps-in-reserve choice (Pitch 21f design §6; RD-8): five chips
 * `0 1 2 3 4+` from the shared scale. Nothing is selected to begin with, a tap
 * selects, and a tap on the selected chip clears it. `null` means "not
 * recorded" and is never 0. The selected chip is a neutral fill, never the
 * primary color: RIR is a note beside the set, not the action.
 *
 * A chip is a Pressable, not an input, so pressing one never takes focus from
 * the weight or reps field and the keyboard stays where it is.
 *
 * With the A5 "What is RIR?" (`help`), the label and its "?" sit on a line of
 * their own above the chips, so the "?" never widens the chip row and the
 * five chips stay on one line at the standard text size (RD-A5-108).
 */
export function RirPicker({
  value,
  onChange,
  setNumber,
  showLabel = true,
  disabled = false,
  help = false,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  /** For each chip's spoken name: "Set 2 RIR 1". */
  setNumber: number;
  /** The muted "RIR" prefix on the card; the edit sheet has its own heading. */
  showLabel?: boolean;
  disabled?: boolean;
  /**
   * Overload 2.0 A5 CX3: the label's "What is RIR?" on the workout card. It
   * opens help over the workout and never touches the set.
   */
  help?: boolean;
}) {
  const { colors, radius, spacing } = useTheme();
  const chips = RIR_VALUES.map((r) => {
    const selected = value === r;
    return (
      <Pressable
        key={r}
        accessibilityRole="button"
        accessibilityLabel={`Set ${setNumber} RIR ${rirAccessibleName(r)}`}
        accessibilityHint={
          selected
            ? "Reps in reserve. Tap to clear."
            : "Reps in reserve, optional."
        }
        accessibilityState={{ selected, disabled }}
        disabled={disabled}
        onPress={() => onChange(selected ? null : r)}
        style={({ pressed }) => ({
          minWidth: 44,
          minHeight: 44,
          paddingHorizontal: spacing.sm,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.lg,
          borderWidth: selected ? 2 : 1,
          borderColor: selected ? colors.foreground : colors.input,
          backgroundColor: selected ? colors.accent : colors.card,
          opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        })}
      >
        <Text weight="medium" tone={selected ? "default" : "muted"}>
          {formatRir(r)}
        </Text>
      </Pressable>
    );
  });
  const row = {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  } as const;
  if (showLabel && help) {
    return (
      <View testID="rir-picker" style={{ gap: spacing.xxs }}>
        <View
          testID="rir-label-row"
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginVertical: -spacing.sm,
          }}
        >
          <Text
            size="sm"
            tone="muted"
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            RIR
          </Text>
          <HelpButton context="workout.rir" place="workout" />
        </View>
        <View testID="rir-chips" style={row}>
          {chips}
        </View>
      </View>
    );
  }
  return (
    <View testID="rir-picker" style={row}>
      {showLabel ? (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text
            size="sm"
            tone="muted"
            style={{ width: 48 }}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            RIR
          </Text>
        </View>
      ) : null}
      {chips}
    </View>
  );
}
