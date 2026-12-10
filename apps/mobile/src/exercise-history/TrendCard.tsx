import { useState } from "react";
import { View } from "react-native";
import type { ExerciseHistoryDto } from "@overload/shared/contracts/exercise-history";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { HelpButton } from "../help/HelpButton";
import { LockLine } from "../ui/LockLine";
import { SectionLabel } from "../ui/SectionLabel";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import {
  TREND_LOCKED_COPY,
  trendFootnote,
  trendSegments,
  trendSentence,
  type TrendSegment,
  type TrendView,
} from "./history-model";

/**
 * The trend card (Overload 2.0 A4 design H5, RD-A4-9): e1RM · Weight · Reps
 * segments over the native SVG chart. A Free account's withheld series are
 * locked segments: choosing one says so in the card, never with a number.
 * A bodyweight lift shows its Reps trend without segments. Fewer than two
 * points is a sentence, never a chart; "Show values" lists every point.
 */
export function TrendCard({
  history,
  scopeName,
  noGymScope,
  planUnknown = false,
  chart,
}: {
  history: ExerciseHistoryDto;
  scopeName: string | null;
  noGymScope: boolean;
  /**
   * Overload 2.0 A6 (RD-A6-12): the read that carries the plan failed or is
   * paused, so the e1RM and Weight segments are not drawn (never locked).
   */
  planUnknown?: boolean;
  chart: (series: Extract<TrendView, { kind: "series" }>) => React.ReactNode;
}) {
  const { spacing } = useTheme();
  const model = trendSegments(history, { planUnknown });
  const [chosen, setChosen] = useState<TrendSegment["key"] | null>(null);
  const [showValues, setShowValues] = useState(false);
  if (!model) return null;
  const key =
    chosen && model.segments.some((s) => s.key === chosen)
      ? chosen
      : model.initial;
  const segment = model.segments.find((s) => s.key === key)!;
  const view = segment.view;
  const sentence = view ? trendSentence(view) : null;
  return (
    <View style={{ gap: spacing.sm }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginVertical: -spacing.sm,
        }}
      >
        <SectionLabel>Trend</SectionLabel>
        {/* A5 CX3: how the estimate behind the trend is made; a bodyweight
            lift's trend is reps, with no estimate (RD-A5-104). */}
        {model.segments.some((s) => s.key === "e1rm") ? (
          <HelpButton context="exercise.trend" place="page" />
        ) : null}
      </View>
      <Surface testID="trend-card" style={{ gap: spacing.md }}>
        {model.segments.length > 1 ? (
          <SegmentedControl
            label="Trend"
            options={model.segments.map((s) => ({
              value: s.key,
              label: s.label,
              locked: s.locked,
            }))}
            value={key}
            onChange={(k) => {
              setChosen(k);
              setShowValues(false);
            }}
          />
        ) : null}
        {segment.locked || !view ? (
          // A6 (RD-A6-4): the shared trend lock line, the same as the web's.
          <LockLine>{TREND_LOCKED_COPY}</LockLine>
        ) : (
          <>
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: spacing.sm,
              }}
            >
              <Text variant="caption" tone="muted">
                {view.title}
              </Text>
              {!sentence && view.trend.latest !== null ? (
                <Text variant="caption" tone="muted">
                  {`${view.latestLabel} `}
                  <Text variant="bodyStrong">{`${view.trend.latest} ${view.unit}`}</Text>
                </Text>
              ) : null}
            </View>
            {sentence ? (
              <Text variant="callout" tone="muted">
                {sentence}
              </Text>
            ) : (
              <>
                {chart(view)}
                <Text variant="caption" tone="muted">
                  {trendFootnote(view, scopeName, noGymScope)}
                </Text>
                <View style={{ alignItems: "flex-start" }}>
                  <Button
                    label={showValues ? "Hide values" : "Show values"}
                    variant="text"
                    accessibilityState={{ expanded: showValues }}
                    onPress={() => setShowValues((v) => !v)}
                  />
                </View>
                {showValues ? (
                  <GroupedList>
                    {view.trend.points
                      .slice()
                      .reverse()
                      .map((p, i) => (
                        <ListRow
                          key={`${p.dateIso}-${i}`}
                          title={`${p.dateLabel}${p.scheduledDeload ? " · deload week" : ""}`}
                          subtitle={p.setsLabel}
                          value={`${p.value} ${view.unit}`}
                        />
                      ))}
                  </GroupedList>
                ) : null}
              </>
            )}
          </>
        )}
      </Surface>
    </View>
  );
}
