import type { ComponentRef, Ref } from "react";
import {
  Pressable,
  ScrollView,
  Text as RNText,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  LISTED_TOURS,
  tourCardLabel,
  type TourDefinition,
  type TourId,
} from "@overload/shared/tour/tours";
import { Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { helpSymbol } from "./help-model";

/** A tour card's width (design §6, `p3h-help-*`). */
const CARD_WIDTH = 172;
const DISC = 36;

/**
 * HC1 Guided tours (Overload 2.0 A5, spec §12; design §6, §13): the four
 * listed tours as a horizontal, snapping row of cards. Each shows its disc,
 * title and "60 sec · replay any time", and reads "Your first workout,
 * 60-second tour, replay any time" (design §21). No tour is ever marked done
 * (RD-A5-32). Tapping one starts it; from Help it goes back to You's root
 * first (RD-A5-16).
 */
export function GuidedTours({
  onStart,
  headerRef,
  onLayout,
}: {
  onStart: (id: TourId) => void;
  headerRef?: Ref<ComponentRef<typeof RNText>>;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  const { spacing } = useTheme();
  return (
    <View
      testID="help-guided-tours"
      style={{ gap: spacing.sm }}
      onLayout={onLayout}
    >
      <Text
        ref={headerRef}
        variant="label"
        tone="muted"
        accessibilityRole="header"
      >
        {HELP_COPY.guidedTours}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + spacing.sm + 2}
        decelerationRate="fast"
        style={{ marginHorizontal: -spacing.lg }}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          gap: spacing.sm + 2,
        }}
      >
        {LISTED_TOURS.map((t) => (
          <TourCard key={t.id} tour={t} onPress={() => onStart(t.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

export function TourCard({
  tour,
  onPress,
}: {
  tour: TourDefinition;
  onPress: () => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <Pressable
      testID={`help-tour-${tour.id}`}
      accessibilityRole="button"
      accessibilityLabel={tourCardLabel(tour)}
      onPress={onPress}
      style={{ width: CARD_WIDTH }}
    >
      {({ pressed }) => (
        <Surface
          style={[
            { flex: 1, gap: spacing.md, minHeight: 128 },
            pressed ? { backgroundColor: colors.surfaceRaised } : null,
          ]}
        >
          <View
            style={{
              width: DISC,
              height: DISC,
              borderRadius: DISC / 2,
              backgroundColor: colors.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Symbol
              name={helpSymbol(tour.icon) as never}
              size={17}
              color={colors.primaryForeground}
            />
          </View>
          <View style={{ gap: spacing.xxs }}>
            <Text variant="bodyStrong">{tour.title}</Text>
            <Text variant="caption" tone="muted">
              {`${HELP_COPY.sec(tour.seconds)} · ${HELP_COPY.replayAnyTime}`}
            </Text>
          </View>
        </Surface>
      )}
    </Pressable>
  );
}
