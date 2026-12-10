import { Pressable, View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { PRO_NOTE } from "@overload/shared/entitlements/copy";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import {
  dismissProNote,
  useProNoteDismissed,
  type ProNoteSurface,
} from "./pro-note-store";

/**
 * The quiet Pro note (Pitch 21g design §6, RD-12): one plain sentence where
 * the server withheld a call from a Free account, and a dismiss control.
 * Deliberately no link, price, or button: there is no purchase flow in the
 * app. It renders only when the server marked the result `locked`.
 *
 * Overload 2.0 A4 (RD-A4-28): the boards' tinted note, `accentSoft` with the
 * `accentEdge` ring and the sparkles mark, with an optional lead sentence in
 * `bodyStrong`. No glow (OD-15).
 *
 * Overload 2.0 A6 (spec §9.1; RD-A6-3, RD-A6-18): the words are the shared
 * `PRO_NOTE` for the surface, the same as the web's note without its link,
 * and the dismissal is keyed by the shared map. Form unchanged.
 */
export function ProNote({ surface }: { surface: ProNoteSurface }) {
  const { title, message } = PRO_NOTE[surface];
  const { colors, spacing, radius } = useTheme();
  const dismissed = useProNoteDismissed(surface);
  if (dismissed) return null;
  const spoken = title ? `${title} ${message}` : message;
  return (
    <View
      testID="pro-note"
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing.sm,
        paddingLeft: spacing.md,
        borderRadius: radius.panel,
        borderWidth: 1,
        borderColor: colors.accentEdge,
        backgroundColor: colors.accentSoft,
      }}
    >
      <View style={{ paddingTop: spacing.md }}>
        <Symbol
          name={icons.proNote.sf as never}
          size={15}
          color={colors.accentText}
        />
      </View>
      <View
        accessible
        accessibilityLabel={spoken}
        style={{ flex: 1, paddingVertical: spacing.md - 2, gap: 2 }}
      >
        {title ? <Text variant="bodyStrong">{title}</Text> : null}
        <Text variant="callout" tone="muted">
          {message}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Dismiss: ${spoken}`}
        hitSlop={4}
        onPress={() => dismissProNote(surface)}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed ? colors.surfaceInset : "transparent",
          borderRadius: radius.panel,
        })}
      >
        <Symbol
          name={icons.close.sf as never}
          size={14}
          color={colors.textSecondary}
        />
      </Pressable>
    </View>
  );
}
