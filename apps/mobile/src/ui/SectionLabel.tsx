import { Pressable, View } from "react-native";
import { Text } from "./Text";

const SECTION_ROW_HEIGHT = 24;
/** The action's touch height (A6 RD-A6-32). */
export const SECTION_ACTION_HEIGHT = 44;

/**
 * A Layered section label (Overload 2.0 design.md §5.1): the `label` role in
 * `textSecondary` ("STRENGTH BLOCK 2", "UP NEXT"), with an optional trailing
 * text link in the accent text color. The link's touch area is 44 points
 * tall (A6 RD-A6-32); negative margins keep the row its shipped height.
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
        minHeight: SECTION_ROW_HEIGHT,
      }}
    >
      <Text variant="label" tone="muted" accessibilityRole="header">
        {children}
      </Text>
      {action ? (
        <Pressable
          testID="section-label-action"
          accessibilityRole="button"
          hitSlop={{ left: 10, right: 10 }}
          onPress={action.onPress}
          style={{
            minHeight: SECTION_ACTION_HEIGHT,
            marginVertical: -(SECTION_ACTION_HEIGHT - SECTION_ROW_HEIGHT) / 2,
            justifyContent: "center",
          }}
        >
          <Text variant="callout" tone="primary">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
