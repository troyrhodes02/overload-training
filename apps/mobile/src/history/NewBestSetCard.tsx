import { View } from "react-native";
import type { NewBestSetDto } from "@overload/shared/contracts/logging";
import {
  formatBestSet,
  NEW_BEST_COPY,
} from "@overload/shared/progression/logged-exercise-list";
import { formatMonthDay } from "@overload/shared/plan/calendar";
import { Button } from "../ui/Button";
import { NewBestTag } from "../ui/NewBestTag";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * The summary's New best set card (Overload 2.0 A4 design §10 entry 2,
 * `p3t-summary-*`; RD-A4-22): the record pair's tag, the lift, the set at
 * the Spotlight's figure size, the best it beat, and "Make a progress card",
 * which opens the composer on that set. The word "best" stays on the
 * lifter's own summary; the card the composer makes never says it
 * (Pitch 28). Free: the lifter's own sets, from the workout record.
 */
export function NewBestSetCard({
  exerciseName,
  best,
  referenceIso,
  onMakeCard,
}: {
  exerciseName: string;
  best: NewBestSetDto;
  /** For the year on the previous best's date. */
  referenceIso: string;
  onMakeCard: () => void;
}) {
  const { spacing } = useTheme();
  const set = formatBestSet(best);
  const previous = NEW_BEST_COPY.previous(
    formatBestSet(best.previousBest),
    formatMonthDay(best.previousBest.dateIso, referenceIso),
  );
  return (
    <Surface testID="new-best-set-card" style={{ gap: spacing.xs }}>
      <View
        accessible
        accessibilityLabel={`${NEW_BEST_COPY.cardTag}, ${exerciseName}, ${set}. ${previous}`}
        style={{ gap: spacing.xxs }}
      >
        <NewBestTag variant="card" />
        <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
          {exerciseName}
        </Text>
        <Text variant="display" testID="new-best-set-figure">
          {set}
        </Text>
        <Text variant="caption" tone="muted">
          {previous}
        </Text>
      </View>
      <View style={{ marginTop: spacing.sm }}>
        <Button
          label={NEW_BEST_COPY.makeCard}
          variant="secondary"
          accessibilityLabel={`${NEW_BEST_COPY.makeCard} of your new best ${exerciseName} set`}
          onPress={onMakeCard}
        />
      </View>
    </Surface>
  );
}
