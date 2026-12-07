import { Pressable, View } from "react-native";
import { Text } from "./Text";

/**
 * A Layered section label (Overload 2.0 design.md §5.1): the `label` role in
 * `textSecondary` ("STRENGTH BLOCK 2", "UP NEXT"), with an optional trailing
 * text link in the accent text color.
 */
export function SectionLabel({
  children,
  action,
}: {
  children: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 24,
      }}
    >
      <Text variant="label" tone="muted" accessibilityRole="header">
        {children}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={action.onPress}
        >
          <Text variant="callout" tone="primary">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
