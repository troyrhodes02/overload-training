import { Pressable, View } from "react-native";
import { HELP_SUGGESTED } from "@overload/shared/help/catalog";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * The four suggested questions (design §6, RD-A5-6): raised pills with an
 * edge ring that wrap onto as many lines as the text size needs. A chip fills
 * the search with its phrase, so the lifter sees the best match and its
 * action. Each is at least 44 points tall. The group has no spoken label of
 * its own (a label on a plain View is never read); each chip's hint says what
 * it does.
 */
export function SuggestionChips({
  onPick,
}: {
  onPick: (phrase: string) => void;
}) {
  const { colors, controlHeight, radius, spacing } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {HELP_SUGGESTED.map((s) => (
        <Pressable
          key={s.phrase}
          accessibilityRole="button"
          accessibilityLabel={s.phrase}
          accessibilityHint="Searches help for this question"
          onPress={() => {
            void haptic.selection();
            onPick(s.phrase);
          }}
          style={({ pressed }) => ({
            minHeight: controlHeight.touchMin,
            maxWidth: "100%",
            justifyContent: "center",
            paddingHorizontal: spacing.md + 2,
            paddingVertical: spacing.xs + 2,
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: colors.edgeStrong,
            backgroundColor: pressed
              ? colors.surfaceInset
              : colors.surfaceRaised,
          })}
        >
          <Text variant="callout">{s.phrase}</Text>
        </Pressable>
      ))}
    </View>
  );
}
