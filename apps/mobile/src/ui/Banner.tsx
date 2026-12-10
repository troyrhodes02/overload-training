import { Pressable, View } from "react-native";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { buttonAppearance } from "./Button";
import { useTheme } from "./ThemeProvider";
import { useAnnounce } from "./announce";

/**
 * An inline message above an action (design §8): never a floating toast.
 * VoiceOver hears it when it appears and when its words change (A6 RD-A6-29;
 * iOS ignores the live region, which stays for Android).
 */
export function Banner({
  tone = "error",
  message,
  action,
}: {
  tone?: "error" | "info";
  message: string;
  /** One text action at the end ("Undo", "View"; Pitch 21h). */
  action?: { label: string; onPress: () => void; hint?: string };
}) {
  const theme = useTheme();
  const { colors, radius, spacing } = theme;
  const error = tone === "error";
  useAnnounce(message);
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        alignItems: "flex-start",
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: error ? colors.destructive : colors.border,
        backgroundColor: error ? colors.card : colors.muted,
      }}
    >
      <Symbol
        name={error ? "exclamationmark.triangle" : "info.circle"}
        size={18}
        color={error ? colors.destructive : colors.mutedForeground}
      />
      <Text
        size="sm"
        tone={error ? "destructive" : "muted"}
        style={{ flex: 1 }}
      >
        {message}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          accessibilityHint={action.hint}
          hitSlop={12}
          onPress={action.onPress}
          // The shared text-button press: a quiet wash, the label at AA.
          style={({ pressed }) => ({
            borderRadius: radius.md,
            // Room for the pressed wash, without moving the label.
            paddingHorizontal: spacing.xs,
            marginHorizontal: -spacing.xs,
            backgroundColor: buttonAppearance(theme, "text", { pressed })
              .background,
          })}
        >
          {({ pressed }) => (
            <Text
              size="sm"
              weight="semibold"
              style={{
                color: buttonAppearance(theme, "text", { pressed }).label,
              }}
            >
              {action.label}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}
