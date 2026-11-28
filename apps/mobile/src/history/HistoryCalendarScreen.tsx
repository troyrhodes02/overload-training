import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { router } from "expo-router";
import type {
  CalendarEntryDto,
  HistoryMonthDto,
} from "@overload/shared/contracts/history";
import {
  DAY_MARK_LEGEND,
  dayAccessibilityLabel,
  dayMarks,
  entryContext,
  entryMark,
  entryStateLabel,
  entryTitle,
  isOpenable,
  selectedDateFor,
} from "@overload/shared/history/calendar";
import {
  WEEKDAY_HEADINGS,
  dateHeading,
  monthGrid,
} from "@overload/shared/history/month";
import {
  TRAINING_KEYS,
  useHistoryMonth,
  useRefetchWhenFocused,
} from "../api/training";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SectionHeader } from "../ui/ScreenHeader";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface, type ChipTone } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { loggedWorkoutHref } from "../workout/routes";
import { DayMark } from "./DayMark";
import { HistoryFrame } from "./HistoryFrame";

/** The grid numerals grow with Dynamic Type up to this, so seven columns fit. */
const NUMERAL_MAX_SCALE = 1.4;

/**
 * H1 History, Calendar (Pitch 26 design §15): one month of the server's
 * History weeks, flattened by date (`GET /history/calendar`). Nothing is
 * inferred here: every entry, word, and id is the server's. ‹ and › stop
 * where the server says; a date cell is the whole target; a logged workout
 * opens H2 on the History stack, and back returns with the month and date.
 */
export function HistoryCalendarScreen({
  viewSwitch,
}: {
  viewSwitch: React.ReactNode;
}) {
  const { spacing } = useTheme();
  const [month, setMonth] = useState<string | null>(null);
  const query = useHistoryMonth(month);
  useRefetchWhenFocused(TRAINING_KEYS.historyMonth(month));
  const data = query.data;
  const moving = query.isPlaceholderData && query.isFetching;

  // The date picked in each month this screen has shown: kept when
  // returning from a workout or paging back, else the month's default.
  const [picked, setPicked] = useState<Record<string, string>>({});
  const selected = data
    ? (picked[data.month] ?? selectedDateFor(data, null))
    : null;

  const body = (() => {
    if (!data) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject={month ? "That month" : "History"}
          request={
            month
              ? `GET /history/calendar?month=${month}`
              : "GET /history/calendar"
          }
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
          secondaryAction={
            month
              ? { label: "Back to this month", onPress: () => setMonth(null) }
              : undefined
          }
        />
      ) : (
        <SkeletonCard rows={6} />
      );
    }
    if (!data.hasAnyHistory) {
      return (
        <StateView
          icon="clock.arrow.circlepath"
          title="No workouts yet."
          message="Finish your first workout and it shows up here, week by week, for as long as you train."
        />
      );
    }
    return (
      <View style={{ gap: spacing.lg }}>
        <MonthHeader
          month={data}
          loading={moving}
          // This month is the plain read, so its cached answer is reused.
          onMove={(to) => setMonth(to === data.thisMonth ? null : to)}
        />
        {query.isError ? (
          <Banner message="Couldn't refresh this month. Pull to try again." />
        ) : null}
        <View style={{ opacity: moving ? 0.5 : 1, gap: spacing.lg }}>
          <MonthGrid
            month={data}
            selected={selected}
            onSelect={(date) => {
              void haptic.selection();
              setPicked((p) => ({ ...p, [data.month]: date }));
            }}
          />
          <DayPanel month={data} date={selected} />
        </View>
      </View>
    );
  })();

  return (
    <HistoryFrame
      viewSwitch={viewSwitch}
      refreshing={query.isRefetching && !query.isPlaceholderData}
      onRefresh={() => void query.refetch()}
    >
      {body}
    </HistoryFrame>
  );
}

function MonthHeader({
  month,
  loading,
  onMove,
}: {
  month: HistoryMonthDto;
  loading: boolean;
  onMove: (month: string) => void;
}) {
  const { colors, radius, spacing, controlHeight } = useTheme();
  const arrow = (direction: "prev" | "next", target: string | null) => {
    const disabled = target === null || loading;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          direction === "prev" ? "Previous month" : "Next month"
        }
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => target && onMove(target)}
        style={({ pressed }) => ({
          width: controlHeight.touchMin,
          height: controlHeight.touchMin,
          borderRadius: radius.lg,
          backgroundColor: colors.secondary,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        })}
      >
        <Symbol
          name={direction === "prev" ? "chevron.left" : "chevron.right"}
          size={16}
          color={colors.foreground}
          weight="semibold"
        />
      </Pressable>
    );
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <Surface
        padded={false}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          padding: spacing.xs + 2,
        }}
      >
        {arrow("prev", month.prevMonth)}
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: spacing.xs,
          }}
        >
          <Text weight="semibold" accessibilityRole="header">
            {month.monthLabel}
          </Text>
          {loading ? (
            <ActivityIndicator size="small" color={colors.mutedForeground} />
          ) : null}
        </View>
        {arrow("next", month.nextMonth)}
      </Surface>
      {!month.isThisMonth ? (
        <View style={{ alignItems: "flex-end" }}>
          <Button
            label="This month"
            variant="text"
            onPress={() => onMove(month.thisMonth)}
          />
        </View>
      ) : null}
    </View>
  );
}

function MonthGrid({
  month,
  selected,
  onSelect,
}: {
  month: HistoryMonthDto;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const { spacing } = useTheme();
  const grid = useMemo(() => monthGrid(month.month), [month.month]);
  const byDate = useMemo(
    () => new Map(month.days.map((d) => [d.dateIso, d.entries])),
    [month.days],
  );
  return (
    <Surface padded={false} style={{ padding: spacing.sm, gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row" }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {WEEKDAY_HEADINGS.map((w) => (
          <View key={w.long} style={{ flex: 1, alignItems: "center" }}>
            <Text size="xs" weight="medium" tone="muted">
              {w.letter}
            </Text>
          </View>
        ))}
      </View>
      <View>
        {grid.map((row, r) => (
          <View key={r} style={{ flexDirection: "row" }}>
            {row.map((iso, c) =>
              iso === null ? (
                <View
                  key={c}
                  style={{ flex: 1, minHeight: 48 }}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              ) : (
                <DayCell
                  key={iso}
                  iso={iso}
                  entries={byDate.get(iso) ?? []}
                  selected={iso === selected}
                  today={iso === month.todayIso}
                  onPress={() => onSelect(iso)}
                />
              ),
            )}
          </View>
        ))}
      </View>
      <View
        accessible
        accessibilityLabel={`Marks: ${DAY_MARK_LEGEND.map((m) => m.label).join(", ")}`}
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          columnGap: spacing.md,
          rowGap: spacing.xs,
          paddingHorizontal: spacing.xs,
        }}
      >
        {DAY_MARK_LEGEND.map((m) => (
          <View
            key={m.kind}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.xs,
            }}
          >
            <DayMark kind={m.kind} />
            <Text size="xs" tone="muted">
              {m.label}
            </Text>
          </View>
        ))}
      </View>
    </Surface>
  );
}

function DayCell({
  iso,
  entries,
  selected,
  today,
  onPress,
}: {
  iso: string;
  entries: CalendarEntryDto[];
  selected: boolean;
  today: boolean;
  onPress: () => void;
}) {
  const { colors, spacing } = useTheme();
  const { marks, more } = dayMarks(entries);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dayAccessibilityLabel(iso, entries)}
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={`day-${iso}`}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 48,
        alignItems: "center",
        paddingTop: spacing.xxs,
        gap: spacing.xxs,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          minWidth: 34,
          minHeight: 34,
          paddingHorizontal: 2,
          borderRadius: 17,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: selected ? colors.primary : "transparent",
          borderWidth: today && !selected ? 1 : 0,
          borderColor: colors.border,
        }}
      >
        <Text
          weight={selected || today ? "semibold" : "regular"}
          tone={selected ? "inverse" : "default"}
          maxFontSizeMultiplier={NUMERAL_MAX_SCALE}
        >
          {String(Number(iso.slice(8)))}
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 2,
          height: 8,
        }}
      >
        {marks.map((m, i) => (
          <DayMark key={i} kind={m} />
        ))}
        {more ? (
          <Text
            size="xs"
            tone="muted"
            style={{ fontSize: 9, lineHeight: 9 }}
            maxFontSizeMultiplier={1}
          >
            +
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const CHIP_TONE = (e: CalendarEntryDto): ChipTone => {
  if (e.type === "cardio") return e.state === "complete" ? "progress" : "muted";
  if (e.state === "complete") return "progress";
  if (e.state === "in_progress") return "primary";
  return "muted";
};

function DayPanel({
  month,
  date,
}: {
  month: HistoryMonthDto;
  date: string | null;
}) {
  const { colors, spacing } = useTheme();
  const empty = month.days.every((d) => d.entries.length === 0);
  if (date === null) {
    return (
      <Surface>
        <Text tone="muted" align="center">
          {empty
            ? `Nothing logged or planned in ${month.monthLabel.split(" ")[0]}.`
            : "Choose a date to see what's on it."}
        </Text>
      </Surface>
    );
  }
  const entries = month.days.find((d) => d.dateIso === date)?.entries ?? [];
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={dateHeading(date)} />
      {entries.length === 0 ? (
        <Surface>
          <Text tone="muted" align="center">
            Nothing logged or planned on this day.
          </Text>
        </Surface>
      ) : (
        <Surface padded={false}>
          {entries.map((e, i) => {
            const mark = entryMark(e);
            const context = entryContext(e);
            const state = entryStateLabel(e);
            const title = entryTitle(e);
            const content = (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.md,
                  minHeight: 60,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: colors.border,
                }}
              >
                <View
                  style={{ width: 10, alignItems: "center" }}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  {mark ? <DayMark kind={mark} /> : null}
                </View>
                <View style={{ flex: 1, gap: spacing.xxs }}>
                  <Text weight="medium">{title}</Text>
                  {context ? (
                    <Text size="sm" tone="muted">
                      {context}
                    </Text>
                  ) : null}
                </View>
                <Chip label={state} tone={CHIP_TONE(e)} />
                {isOpenable(e) ? (
                  <Symbol
                    name="chevron.right"
                    size={13}
                    color={colors.mutedForeground}
                  />
                ) : null}
              </View>
            );
            const label = `${title}, ${state}${context ? `, ${context}` : ""}`;
            const key =
              e.type === "workout" ? (e.loggedSessionId ?? `p-${i}`) : `c-${i}`;
            return isOpenable(e) ? (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint="Opens this workout"
                onPress={() =>
                  router.push(
                    loggedWorkoutHref(e.loggedSessionId) +
                      (e.state === "in_progress" ? "?inProgress=1" : ""),
                  )
                }
                style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
              >
                {content}
              </Pressable>
            ) : (
              <View key={key} accessible accessibilityLabel={label}>
                {content}
              </View>
            );
          })}
        </Surface>
      )}
    </View>
  );
}
