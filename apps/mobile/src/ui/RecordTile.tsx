import { LOCK_COPY } from "@overload/shared/entitlements/copy";
import { View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { Surface } from "./Surface";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * A record tile (Overload 2.0 A4 design H5, RD-A4-10): the label in
 * `caption`, the value in `title2` with tabular figures and its unit, and a
 * caption note. `locked` (a Pro value the server withheld) shows a lock and
 * "Part of Pro" and never a number. One element for VoiceOver.
 */
export function RecordTile({
  label,
  value,
  unit,
  note,
  locked = false,
  spoken,
}: {
  label: string;
  value?: string | null;
  unit?: string | null;
  note?: string | null;
  locked?: boolean;
  /** The whole tile as one sentence ("Best set, 185 pounds for 8, Dec 3"). */
  spoken: string;
}) {
  const { colors, spacing } = useTheme();
  return (
    <Surface
      accessible
      accessibilityLabel={spoken}
      testID={locked ? "record-tile-locked" : "record-tile"}
      style={{ flex: 1, minHeight: 92, padding: spacing.md + 2 }}
    >
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      {locked ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.xs + 2,
            marginTop: spacing.sm + 2,
          }}
        >
          <Symbol
            name={icons.locked.sf as never}
            size={14}
            color={colors.textSecondary}
          />
          <Text variant="callout" tone="muted">
            {LOCK_COPY.tile}
          </Text>
        </View>
      ) : (
        <>
          <Text variant="title2" style={{ marginTop: spacing.xs + 2 }}>
            {value ?? ""}
            {unit ? (
              <Text variant="caption" tone="muted">
                {` ${unit}`}
              </Text>
            ) : null}
          </Text>
          {note ? (
            <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
              {note}
            </Text>
          ) : null}
        </>
      )}
    </Surface>
  );
}
