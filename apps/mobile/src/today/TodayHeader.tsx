import { Image, View } from "react-native";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { TourAnchor } from "../tour/anchors";
import { longDateLabel, splitGreeting } from "@overload/shared/today/today";

const MARK = require("../../assets/splash-icon.png");

/**
 * Today's first two rows (Overload 2.0 A3; design.md §6 order 1–2,
 * r3c-today-*): the compact mark and the long date, then the greeting in the
 * `greeting` role, its second clause in the secondary text color. The
 * greeting is the screen's header for VoiceOver; the tour's "today-header"
 * points at it.
 */
export function TodayHeader({
  greeting,
  today,
}: {
  greeting: string | undefined;
  /** The account's calendar date (IsoDate), or undefined while loading. */
  today: string | undefined;
}) {
  const { spacing } = useTheme();
  const [lead, rest] = splitGreeting(greeting ?? "");
  return (
    <View style={{ gap: spacing.sm, paddingHorizontal: spacing.xs }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm + 2,
          minHeight: 28,
        }}
      >
        <Image
          source={MARK}
          accessible
          accessibilityRole="image"
          accessibilityLabel="Overload"
          style={{ width: 22, height: 22 }}
          resizeMode="contain"
        />
        {today ? (
          <Text variant="body" tone="muted">
            {longDateLabel(today)}
          </Text>
        ) : null}
      </View>
      <TourAnchor name="today-header" style={{ alignSelf: "flex-start" }}>
        <Text variant="greeting" accessibilityRole="header">
          {greeting ? lead : "Today"}
          {greeting && rest ? (
            <Text variant="greeting" tone="muted">{` ${rest}`}</Text>
          ) : null}
        </Text>
      </TourAnchor>
    </View>
  );
}
