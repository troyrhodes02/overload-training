import { useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, View } from "react-native";
import { router, type Href } from "expo-router";
import type {
  ThisWeekDay,
  ThisWeekDto,
  ThisWeekWorkout,
} from "@overload/shared/contracts/schedule";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import {
  blockSegments,
  blockTitle,
  deloadLine,
} from "@overload/shared/today/today";
import { ApiError } from "../api/errors";
import { useMoveWorkout, useSkipUpcomingWorkout } from "../api/schedule";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { Chip, Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { tint } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { sheetAnimation, useReduceMotion } from "../ui/useReduceMotion";
import { useAnnounce } from "../ui/announce";
import { useLargeText, WEEK_CELL_MAX_SCALE } from "../ui/dynamic-type";
import { tabRole, tabRowRole } from "../ui/tab-roles";
import { loggedWorkoutHref, workoutHref } from "../workout/routes";
import type { QuietAction } from "./quiet-actions";
import {
  afterSwapLines,
  cellLabel,
  dayActions,
  dayLabel,
  previewDateLine,
  skipConfirmation,
  stateWord,
  swapOptions,
  trainTodayConfirmation,
  weekHeading,
  type SwapOption,
} from "./week-model";

/** Points between two day cells' touch areas (A6 §10.2 item 7). */
export const WEEK_TOUCH_GAP = 8;
/** How far a day cell's look reaches past its touch area on each side. */
export const WEEK_CELL_OVERHANG = 3;

/** A change the server refused: its words, and Reload when the week is stale. */
export type ScheduleFailure = { message: string; stale: boolean };

export function failureOf(error: unknown): ScheduleFailure {
  if (error instanceof ApiError) {
    return { message: error.message, stale: error.code === "conflict" };
  }
  return {
    message: "Couldn't change your week. Nothing was changed.",
    stale: false,
  };
}

/**
 * The seven days of this block week (OVE-241; chore spec §3): today marked
 * and selected first; a finished workout checked, a skipped one struck
 * through, rest days quiet. Selecting a day only changes what shows below.
 */
export function WeekStrip({
  week,
  selectedIso,
  onSelect,
}: {
  week: ThisWeekDto;
  selectedIso: string;
  onSelect: (iso: string) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const large = useLargeText();
  const segments = blockSegments(week);
  const deload = deloadLine(week);
  // Overload 2.0 A3 (design.md §5.2 BlockCard, r3c-today-*): ONE card — the
  // block's name and "Week 4 of 6", the seven day cells (still the tabs that
  // pick the day shown below), a dashed divider, the week segments, and the
  // Deload tag with the next deload week's date.
  return (
    <Surface style={{ gap: spacing.md }}>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={weekHeading(week)}
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: spacing.sm,
        }}
      >
        <Text
          variant="label"
          tone="muted"
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          {blockTitle(week)}
        </Text>
        <Text variant="bodyStrong" style={{ color: colors.accentText }}>
          {`Week ${week.weekNumber} of ${week.lengthWeeks}`}
        </Text>
      </View>
      <View
        testID="week-strip-days"
        // The day cells are tabs: buttons in a tab bar on iOS, where React
        // Native gives `tab` no trait (A6 RD-A6-117).
        accessibilityRole={tabRowRole()}
        // The hit layer: 8 points between the cells' touch areas (A6 §10.2
        // item 7, RD-A6-32, RD-A6-118). Each cell's look reaches 3 points
        // past its touch area on either side, so the drawn cells keep their
        // 2-point gap and the strip its width (-6 + 3 = the shipped -6 for
        // the drawn cells).
        style={{
          flexDirection: "row",
          gap: WEEK_TOUCH_GAP,
          marginHorizontal: -WEEK_CELL_OVERHANG,
        }}
      >
        {week.days.map((day) => {
          const selected = day.dateIso === selectedIso;
          const w = day.workout;
          const skippedOnly = !w && day.skipped.length > 0;
          const today = day.isToday;
          return (
            <Pressable
              key={day.dateIso}
              testID={`week-day-${day.dateIso}`}
              accessibilityRole={tabRole()}
              accessibilityLabel={dayLabel(day)}
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) void haptic.selection();
                onSelect(day.dateIso);
              }}
              style={{ flex: 1, minHeight: 72 }}
            >
              {({ pressed }) => (
                <View
                  testID={`week-day-cell-${day.dateIso}`}
                  // The drawn cell overhangs its Pressable, and the New
                  // Architecture hit-tests that overhang (a child outside
                  // its parent's bounds still takes touches). It takes none,
                  // so the touch area is the Pressable alone, 8 points from
                  // the next (RD-A6-118).
                  pointerEvents="none"
                  style={{
                    flex: 1,
                    marginHorizontal: -WEEK_CELL_OVERHANG,
                    paddingVertical: spacing.xs,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 2,
                    borderRadius: radius.panel,
                    borderWidth: 2,
                    borderColor:
                      selected && !today ? colors.accentEdge : "transparent",
                    backgroundColor: today ? colors.primary : "transparent",
                    opacity: pressed ? 0.7 : 1,
                  }}
                >
                  <Text
                    variant="caption"
                    maxFontSizeMultiplier={WEEK_CELL_MAX_SCALE}
                    style={{
                      fontSize: 12,
                      lineHeight: 16,
                      color: today
                        ? colors.primaryForeground
                        : colors.textSecondary,
                    }}
                  >
                    {/* Two lines at accessibility sizes (A6 RD-A6-31): the
                        weekday's letter and the date; the session is in the
                        cell's spoken label and in the day shown below. */}
                    {large ? day.weekday.charAt(0) : day.weekday}
                  </Text>
                  <Text
                    variant={today || w ? "headline" : "body"}
                    maxFontSizeMultiplier={WEEK_CELL_MAX_SCALE}
                    style={{
                      fontSize: 19,
                      lineHeight: 24,
                      color: today
                        ? colors.primaryForeground
                        : w
                          ? colors.foreground
                          : colors.textSecondary,
                    }}
                  >
                    {day.dayOfMonth}
                  </Text>
                  {large ? null : (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 1,
                        maxWidth: "100%",
                        paddingHorizontal: 1,
                      }}
                    >
                      {w?.state === "complete" ? (
                        <Symbol
                          name="checkmark"
                          size={9}
                          color={
                            today ? colors.primaryForeground : colors.accentText
                          }
                        />
                      ) : null}
                      <Text
                        variant="caption"
                        numberOfLines={1}
                        maxFontSizeMultiplier={WEEK_CELL_MAX_SCALE}
                        style={[
                          {
                            flexShrink: 1,
                            fontSize: 11.5,
                            lineHeight: 15,
                            color: today
                              ? colors.primaryForeground
                              : w
                                ? colors.foreground
                                : colors.textSecondary,
                          },
                          skippedOnly
                            ? { textDecorationLine: "line-through" }
                            : null,
                        ]}
                      >
                        {cellLabel(day)}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <View
        style={{
          height: 1,
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: colors.edgeStrong,
          borderRadius: 1,
        }}
      />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: spacing.sm,
        }}
      >
        <View
          accessible
          accessibilityLabel={`Block weeks: week ${week.weekNumber} of ${week.lengthWeeks}`}
          style={{ flexDirection: "row", gap: 4, flex: 1, minWidth: 120 }}
        >
          {segments.map((seg) => (
            <View
              key={seg.week}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 3,
                backgroundColor: seg.deload
                  ? colors.deloadSegment
                  : seg.state === "past"
                    ? tint(colors.primary, 0.55)
                    : seg.state === "current"
                      ? colors.primary
                      : colors.surfaceInset,
              }}
            />
          ))}
        </View>
        {deload ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <Chip label="Deload" tone="deload" />
            <Text variant="caption" tone="muted">
              {deload}
            </Text>
          </View>
        ) : null}
      </View>
      {week.blockedReason ? (
        <Text size="sm" tone="muted">
          {week.blockedReason}
        </Text>
      ) : null}
    </Surface>
  );
}

/**
 * Skip, Train today, and Swap (chore spec §3): each confirmed first, sent
 * once (a ref guards a double tap), and shown as done only after the server
 * answers. A refusal keeps the lifter where they are, in the server's words.
 */
export function useWeekChanges(opts: {
  week: ThisWeekDto;
  onDone: (note: string) => void;
  /** Train today: the usual start (gym choice, unfinished warning) after the move. */
  startMoved: (w: ThisWeekWorkout) => void;
}) {
  const skip = useSkipUpcomingWorkout();
  const move = useMoveWorkout();
  const [failure, setFailure] = useState<ScheduleFailure | null>(null);
  const [swapFrom, setSwapFrom] = useState<{
    day: ThisWeekDay;
    workout: ThisWeekWorkout;
  } | null>(null);
  const busy = useRef(false);
  const pending = skip.isPending || move.isPending;

  /** Runs one change; true only when the server confirmed it. */
  async function guarded(run: () => Promise<void>): Promise<boolean> {
    if (busy.current) return false;
    busy.current = true;
    setFailure(null);
    try {
      await run();
      return true;
    } catch (error) {
      void haptic.warning();
      setFailure(failureOf(error));
      return false;
    } finally {
      busy.current = false;
    }
  }

  function askSkip(day: ThisWeekDay, w: ThisWeekWorkout) {
    const ask = skipConfirmation(day, w);
    Alert.alert(ask.title, ask.message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Skip workout",
        style: "destructive",
        onPress: () =>
          void guarded(async () => {
            await skip.mutateAsync({
              mesocycleId: opts.week.mesocycleId,
              body: { sessionId: w.sessionId, scheduledFor: w.scheduledFor },
            });
            void haptic.success();
            opts.onDone(`${w.sessionName} skipped this week.`);
          }),
      },
    ]);
  }

  function askTrainToday(day: ThisWeekDay, w: ThisWeekWorkout) {
    const ask = trainTodayConfirmation(day, w);
    Alert.alert(ask.title, ask.message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Move to today",
        onPress: () =>
          void guarded(async () => {
            await move.mutateAsync({
              mesocycleId: opts.week.mesocycleId,
              body: {
                sessionId: w.sessionId,
                scheduledFor: w.scheduledFor,
                from: day.dateIso,
                to: opts.week.today,
                occupant: null,
              },
            });
            void haptic.success();
            opts.onDone(
              `${w.sessionName} moved to today. Next week is unchanged.`,
            );
            opts.startMoved(w);
          }),
      },
    ]);
  }

  /** True when the swap was confirmed (a refusal keeps the chosen day). */
  async function confirmSwap(target: ThisWeekDay): Promise<boolean> {
    const from = swapFrom;
    if (!from) return false;
    return guarded(async () => {
      await move.mutateAsync({
        mesocycleId: opts.week.mesocycleId,
        body: {
          sessionId: from.workout.sessionId,
          scheduledFor: from.workout.scheduledFor,
          from: from.day.dateIso,
          to: target.dateIso,
          occupant: target.workout
            ? {
                sessionId: target.workout.sessionId,
                scheduledFor: target.workout.scheduledFor,
              }
            : null,
        },
      });
      void haptic.success();
      setSwapFrom(null);
      opts.onDone("Week updated. Next week is unchanged.");
    });
  }

  return {
    failure,
    clearFailure: () => setFailure(null),
    pending,
    askSkip,
    askTrainToday,
    swapFrom,
    openSwap: (day: ThisWeekDay, workout: ThisWeekWorkout) => {
      setFailure(null);
      setSwapFrom({ day, workout });
    },
    closeSwap: () => setSwapFrom(null),
    confirmSwap,
  };
}

export type WeekChanges = ReturnType<typeof useWeekChanges>;

/** The refusal banner, with Reload when the week changed under the lifter. */
export function ChangeFailure({
  failure,
  onReload,
}: {
  failure: ScheduleFailure | null;
  onReload: () => void;
}) {
  if (!failure) return null;
  return (
    <Banner
      message={failure.message}
      action={
        failure.stale
          ? {
              label: "Reload",
              hint: "Reads this week again",
              onPress: onReload,
            }
          : undefined
      }
    />
  );
}

/**
 * Overload 2.0 A3: today's Swap day and Skip workout as the workout card's
 * quiet actions (QuietActionsContext), or none when today's workout can't
 * change this week.
 */
export function todayQuietActions(
  week: ThisWeekDto,
  changes: WeekChanges,
): QuietAction[] {
  const day = week.days.find((d) => d.isToday);
  const w = day?.workout;
  if (!day || !w || !dayActions(week, day).swap) return [];
  return [
    {
      key: "swap",
      label: "Swap day",
      hint: `Trade today's ${w.sessionName} with another day this week`,
      disabled: changes.pending,
      onPress: () => changes.openSwap(day, w),
    },
    {
      key: "skip",
      label: "Skip workout",
      hint: `Marks today's ${w.sessionName} skipped`,
      disabled: changes.pending,
      onPress: () => changes.askSkip(day, w),
    },
  ];
}

/**
 * A day of the week: what sits on it, and what can change (chore §3). On
 * Today it shows another day; on Plan's Change this week sheet (Overload 2.0
 * A4, RD-A4-12) any day, today included, with no Back to today.
 */
export function DayPreview({
  week,
  day,
  changes,
  onBackToToday,
  onOpen = (href) => router.push(href),
}: {
  week: ThisWeekDto;
  day: ThisWeekDay;
  changes: WeekChanges;
  onBackToToday?: () => void;
  /**
   * Opens a workout. Today pushes it; a modal (Plan's Change this week)
   * closes itself first, so the workout never opens inside the sheet.
   */
  onOpen?: (href: Href) => void;
}) {
  const { spacing } = useTheme();
  const w = day.workout;
  const actions = dayActions(week, day);
  const state = w ? stateWord(w) : null;
  return (
    <Surface testID="week-day-preview" style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Text size="sm" tone="muted">
          {previewDateLine(day)}
        </Text>
        {w ? (
          <Text size="lg" weight="semibold" accessibilityRole="header">
            {w.sessionName}
            {state ? <Text size="lg" tone="muted">{` · ${state}`}</Text> : null}
          </Text>
        ) : (
          <Text size="lg" weight="semibold" accessibilityRole="header">
            Rest day
          </Text>
        )}
        {w?.movedFrom ? (
          <Text size="sm" tone="muted">
            {`Moved this week from ${formatPlanDate(w.movedFrom)}.`}
          </Text>
        ) : null}
      </View>
      {w && w.state === "upcoming" && w.exercises.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          {w.exercises.map((e, i) => (
            <View
              key={i}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: spacing.md,
              }}
            >
              <Text size="sm" style={{ flex: 1 }}>
                {e.name}
              </Text>
              <Text size="sm" tone="muted">
                {e.scheme}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {day.skipped.map((s) => (
        <Text key={s.sessionId} size="sm" tone="muted">
          {`${s.sessionName} is skipped this week.`}
        </Text>
      ))}
      <View style={{ gap: spacing.sm }}>
        {w?.loggedSessionId && w.state === "in_progress" ? (
          <Button
            label="Resume workout"
            onPress={() => onOpen(workoutHref(w.loggedSessionId!))}
          />
        ) : null}
        {w?.loggedSessionId && w.state === "complete" ? (
          <Button
            label="View workout"
            variant="secondary"
            onPress={() => onOpen(loggedWorkoutHref(w.loggedSessionId!))}
          />
        ) : null}
        {w && actions.trainToday ? (
          <Button
            label="Train today"
            disabled={changes.pending}
            onPress={() => changes.askTrainToday(day, w)}
          />
        ) : null}
        {w && actions.swap ? (
          <Button
            label="Swap day"
            variant="secondary"
            disabled={changes.pending}
            onPress={() => changes.openSwap(day, w)}
          />
        ) : null}
        {w && actions.skip ? (
          <Button
            label="Skip workout"
            variant="secondary"
            disabled={changes.pending}
            onPress={() => changes.askSkip(day, w)}
          />
        ) : null}
      </View>
      {actions.takenNote ? (
        <Text size="sm" tone="muted">
          {actions.takenNote}
        </Text>
      ) : null}
      {w?.adjustable && week.blockedReason ? (
        <Text size="sm" tone="muted">
          {week.blockedReason}
        </Text>
      ) : null}
      {onBackToToday && !day.isToday ? (
        <View style={{ alignItems: "flex-start" }}>
          <Button
            label="Back to today"
            variant="text"
            onPress={onBackToToday}
          />
        </View>
      ) : null}
    </Surface>
  );
}

/**
 * Swap with… (chore spec §3): a page sheet listing this week's days from
 * today on; a day whose workout can't move is shown, disabled, with why.
 * Choosing one shows the week after the swap; Swap days confirms.
 */
export function SwapSheet({
  week,
  changes,
  onReload,
}: {
  week: ThisWeekDto;
  changes: WeekChanges;
  /** Read the week again (after a stale-week refusal). */
  onReload: () => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const from = changes.swapFrom;
  const reduceMotion = useReduceMotion();
  const [target, setTarget] = useState<string | null>(null);
  const options: SwapOption[] = from ? swapOptions(week, from.day) : [];
  const chosen = options.find((o) => o.day.dateIso === target) ?? null;
  const preview =
    from && chosen ? afterSwapLines(from.day, from.workout, chosen.day) : null;
  // iOS ignores the live region: the week after the swap is spoken each time
  // a day is chosen (A6 RD-A6-29).
  useAnnounce(
    preview ? ["This week after the swap", ...preview].join(". ") : null,
  );
  const close = () => {
    setTarget(null);
    changes.closeSwap();
  };
  return (
    <Modal
      visible={from !== null}
      animationType={sheetAnimation(reduceMotion)}
      presentationStyle="pageSheet"
      onRequestClose={close}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <Button label="Cancel" variant="text" onPress={close} />
          <Text
            weight="semibold"
            accessibilityRole="header"
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {from ? `Swap ${from.workout.sessionName} with…` : ""}
          </Text>
          <View style={{ width: 60 }} />
        </View>
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        >
          <Text size="sm" tone="muted">
            Pick a day this week. The two days trade places for this week only;
            your plan and next week are unchanged.
          </Text>
          <View
            accessibilityRole="radiogroup"
            style={{
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              overflow: "hidden",
            }}
          >
            {options.map((o, i) => {
              const selected = o.day.dateIso === target;
              return (
                <Pressable
                  key={o.day.dateIso}
                  accessibilityRole="radio"
                  accessibilityLabel={`${o.label}, ${o.holds}${o.blocked ? `, ${o.blocked}` : ""}`}
                  accessibilityState={{
                    checked: selected,
                    disabled: o.blocked !== null,
                  }}
                  disabled={o.blocked !== null}
                  onPress={() => {
                    void haptic.selection();
                    setTarget(o.day.dateIso);
                  }}
                  style={({ pressed }) => ({
                    minHeight: 48,
                    paddingHorizontal: spacing.lg,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.md,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: colors.border,
                    opacity: o.blocked ? 0.45 : pressed ? 0.7 : 1,
                  })}
                >
                  <View
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      borderWidth: 2,
                      borderColor: selected
                        ? colors.primary
                        : colors.mutedForeground,
                      backgroundColor: selected
                        ? colors.primary
                        : "transparent",
                    }}
                  />
                  <Text style={{ flex: 1 }}>{o.label}</Text>
                  <Text tone="muted">
                    {o.holds}
                    {o.blocked ? ` · ${o.blocked}` : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {preview ? (
            <View
              accessibilityLiveRegion="polite"
              style={{
                borderRadius: radius.lg,
                padding: spacing.md,
                gap: spacing.xxs,
                backgroundColor: tint(colors.mutedForeground, 0.1),
              }}
            >
              <Text weight="semibold">This week after the swap</Text>
              {preview.map((l) => (
                <Text key={l}>{l}</Text>
              ))}
            </View>
          ) : null}
          <ChangeFailure
            failure={changes.failure}
            onReload={() => {
              close();
              onReload();
            }}
          />
          <Button
            label="Swap days"
            size="lg"
            loading={changes.pending}
            disabled={!chosen}
            onPress={() => {
              if (chosen)
                void changes.confirmSwap(chosen.day).then((ok) => {
                  if (ok) setTarget(null);
                });
            }}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}
