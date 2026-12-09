import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import type {
  HistoryWeekDto,
  LoggedHistoryDay,
} from "@overload/shared/contracts/history";
import {
  cardioHref,
  cardioLabel,
  cardioTarget,
  type CardioTarget,
} from "../cardio/cardio-model";
import type {
  WeekDayDto,
  WeekDayState,
} from "@overload/shared/contracts/logging";
import { useHistoryWeek, useRefetchWhenFocused } from "../api/training";
import {
  HISTORY_COPY,
  HISTORY_SEGMENTS,
  historyBlockLine,
  historyRowChip,
  historyRowMeta,
  historyWeekLabel,
  dateColumnParts,
  NEW_BEST_COPY,
} from "@overload/shared/progression/logged-exercise-list";
import { CARDIO_LABEL, STATE_LABEL, STATE_TONE } from "./day-state";
import { useAccountToday } from "./account-today";
import { HistoryCalendarScreen } from "./HistoryCalendarScreen";
import { HistoryExercisesView } from "./HistoryExercisesView";
import { HistoryFrame } from "./HistoryFrame";
import {
  historyViewParam,
  setHistoryView,
  useHistoryView,
  type HistoryView,
} from "./view-store";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { DateColumnRow } from "../ui/DateColumnRow";
import { TourAnchor } from "../tour/anchors";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { NewBestTag } from "../ui/NewBestTag";
import { SectionLabel } from "../ui/SectionLabel";
import { Chip, Surface } from "../ui/Surface";
import { Skeleton, SkeletonCard } from "../ui/Skeleton";
import { LoadErrorState } from "../ui/LoadErrorState";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { loggedWorkoutHref } from "../workout/routes";

/** One row of the week list: a workout or a cardio line. */
export type HistoryRow =
  | {
      kind: "workout";
      key: string;
      dateIso: string;
      dateLabel: string;
      sessionName: string;
      state: WeekDayState;
      loggedSessionId: string | null;
    }
  | {
      kind: "cardio";
      key: string;
      dateIso: string;
      dateLabel: string;
      label: string;
      state: string | null;
      /**
       * What tapping the line opens (Pitch 21f): a record to correct, or a
       * due day to log. Null for a day that hasn't come.
       */
      target: CardioTarget | null;
    };

/**
 * The week's rows in date order, lifting before cardio on the same date (the
 * web's grouping). Only what the server sent: nothing is inferred here.
 */
export function historyRows(week: HistoryWeekDto): HistoryRow[] {
  const rows: (HistoryRow & { order: number })[] = [];
  if (week.view.kind === "active") {
    week.view.days.forEach((d: WeekDayDto, i) =>
      rows.push({
        kind: "workout",
        key: `w-${d.dateIso}-${i}`,
        dateIso: d.dateIso,
        order: 0,
        dateLabel: d.dayLabel,
        sessionName: d.sessionName,
        state: d.state,
        loggedSessionId: d.loggedSessionId,
      }),
    );
    // Pitch 25: Wing-It workouts belong to no block, so the planned days
    // never show them; each sits on its day, after that day's workout.
    (week.view.wingItWorkouts ?? []).forEach((w) =>
      rows.push({
        kind: "workout",
        key: `wi-${w.loggedSessionId}`,
        dateIso: w.dateIso,
        order: 0.5,
        dateLabel: w.dayLabel,
        sessionName: w.sessionName,
        state: w.state,
        loggedSessionId: w.loggedSessionId,
      }),
    );
    week.view.cardio.forEach((c, i) => {
      const shown = c.log ?? c.planned;
      rows.push({
        kind: "cardio",
        key: `c-${c.dateIso}-${i}`,
        dateIso: c.dateIso,
        order: 1,
        dateLabel: c.dateLabel,
        label: cardioLabel(shown),
        state: CARDIO_LABEL[c.state] ?? null,
        target: cardioTarget(c),
      });
    });
  } else {
    week.view.days.forEach((d: LoggedHistoryDay) => {
      d.workouts.forEach((w, i) =>
        rows.push({
          kind: "workout",
          key: `w-${w.loggedSessionId}-${i}`,
          dateIso: d.dateIso,
          order: 0,
          dateLabel: d.dayLabel,
          sessionName: w.sessionName,
          state: w.state,
          loggedSessionId: w.loggedSessionId,
        }),
      );
      d.cardio.forEach((c, i) =>
        rows.push({
          kind: "cardio",
          key: `c-${c.cardioLogId}-${i}`,
          dateIso: d.dateIso,
          order: 1,
          dateLabel: d.dayLabel,
          label: cardioLabel(c),
          state: "Done",
          // An earlier block's record: its plan isn't part of this read.
          target: {
            mode: "edit",
            cardioLogId: c.cardioLogId,
            dateLabel: d.dayLabel,
            logged: { type: c.type, durationMin: c.durationMin },
            planned: null,
          },
        }),
      );
    });
  }
  return rows
    .sort((a, b) =>
      a.dateIso === b.dateIso
        ? a.order - b.order
        : a.dateIso < b.dateIso
          ? -1
          : 1,
    )
    .map(({ order: _o, ...row }) => row as HistoryRow);
}

/** The week header's second line (the shared block line, A4 design H1). */
export function weekSubtitle(week: HistoryWeekDto): string {
  return historyBlockLine(week.view);
}

/**
 * A week's rows newest date first (A4 design H1: the boards stack the week
 * newest first); on one date, lifting stays before cardio.
 */
export function newestFirst(rows: HistoryRow[]): HistoryRow[] {
  return rows
    .map((row, i) => ({ row, i }))
    .sort((a, b) =>
      a.row.dateIso === b.row.dateIso
        ? a.i - b.i
        : a.row.dateIso < b.row.dateIso
          ? 1
          : -1,
    )
    .map((x) => x.row);
}

const openable = (row: HistoryRow) =>
  row.kind === "workout" &&
  row.loggedSessionId !== null &&
  (row.state === "complete" || row.state === "in_progress");

/**
 * H1 History (Pitch 21e design §6; Overload 2.0 A4 design H1, RD-A4-1):
 * Workouts · Calendar · Exercises. `/history?view=exercises` (the Spotlight's
 * "All exercises") selects a segment; the choice is then kept for the run.
 */
export function HistoryScreen() {
  const view = useHistoryView();
  const params = useLocalSearchParams<{ view?: string }>();
  const fromLink = historyViewParam(params?.view);
  useEffect(() => {
    if (fromLink) setHistoryView(fromLink);
  }, [fromLink]);
  const viewSwitch = (
    <SegmentedControl<HistoryView>
      label={HISTORY_COPY.segmentsLabel}
      options={HISTORY_SEGMENTS.map((s) => ({ value: s.key, label: s.label }))}
      value={view}
      onChange={setHistoryView}
    />
  );
  if (view === "calendar") {
    return <HistoryCalendarScreen viewSwitch={viewSwitch} />;
  }
  if (view === "exercises") {
    return <HistoryExercisesView viewSwitch={viewSwitch} />;
  }
  return <HistoryListScreen viewSwitch={viewSwitch} />;
}

/**
 * Workouts (A4 RD-A4-6): weeks newest first in one continuous scroll. Each
 * week is still one read of the shipped one-week API (`GET /history?week=`);
 * the week before loads as the lifter nears the end (or with the button
 * that ends the list), and "That's everything." follows the earliest week.
 * Earlier blocks start the list at a past block's first week.
 */
function HistoryListScreen({ viewSwitch }: { viewSwitch: React.ReactNode }) {
  const { spacing } = useTheme();
  const client = useQueryClient();
  const today = useAccountToday();
  // The first week shown (null: this week) and the earlier weeks loaded.
  const [weeks, setWeeks] = useState<(string | null)[]>([null]);
  const head = useHistoryWeek(weeks[0]);
  const last = useHistoryWeek(weeks[weeks.length - 1]);
  useRefetchWhenFocused(["history-week"]);
  const headData = head.isPlaceholderData ? undefined : head.data;
  const lastData = last.isPlaceholderData ? undefined : last.data;
  // Overload 2.0 A5 (RD-A5-125): the tour's Open a workout step points at
  // the newest finished workout among every loaded week, as on the web. Each
  // week reports whether it has one (null while it loads).
  const [finished, setFinished] = useState<
    Readonly<Record<string, boolean | null>>
  >({});
  const reportFinished = useCallback(
    (key: string, has: boolean | null) =>
      setFinished((prev) =>
        prev[key] === has ? prev : { ...prev, [key]: has },
      ),
    [],
  );
  const tourWeek = tourWeekIndex(weeks.map((w) => finished[weekKey(w)]));

  // "This week" is keyed null, so a refetch after the app stayed open across
  // a week boundary makes it the NEW week while the earlier weeks keep their
  // fixed dates, and the week in between would vanish from the list. When
  // the head's resolved week changes, the list starts over from it (the
  // week before then loads as usual). Adjusted during render, so the stale
  // list never paints.
  const headWeekStart =
    weeks[0] === null ? (headData?.weekStart ?? null) : null;
  const [seenHeadWeek, setSeenHeadWeek] = useState<string | null>(null);
  if (headWeekStart !== null && headWeekStart !== seenHeadWeek) {
    setSeenHeadWeek(headWeekStart);
    if (seenHeadWeek !== null && weeks.length > 1) setWeeks([null]);
  }

  const loadEarlier = () => {
    const prev = lastData?.prevWeekStart ?? null;
    if (!prev || weeks.includes(prev)) return;
    setWeeks((w) => (w.includes(prev) ? w : [...w, prev]));
  };
  const jumpTo = (weekStart: string | null) => setWeeks([weekStart]);
  const refresh = () =>
    client.refetchQueries({ queryKey: ["history-week"], type: "active" });

  const body = (() => {
    if (!headData) {
      // A failed week never strands the lifter (review #3): retry it, or go
      // back to this week.
      return head.isError ? (
        <LoadErrorState
          error={head.error}
          subject={weeks[0] ? "That week" : "History"}
          request={weeks[0] ? `GET /history?week=${weeks[0]}` : "GET /history"}
          onRetry={() => void head.refetch()}
          retrying={head.isFetching}
          secondaryAction={
            weeks[0]
              ? { label: "Back to this week", onPress: () => jumpTo(null) }
              : undefined
          }
        />
      ) : (
        <SkeletonCard rows={5} />
      );
    }
    if (!headData.hasAnyHistory) {
      return (
        <StateView
          icon="clock.arrow.circlepath"
          title={HISTORY_COPY.neverTitle}
          message={HISTORY_COPY.neverBody}
        />
      );
    }
    return (
      <View style={{ gap: spacing.xl }}>
        {weeks[0] !== null ? (
          <View style={{ alignItems: "flex-start" }}>
            <Button
              label="Back to this week"
              variant="text"
              onPress={() => jumpTo(null)}
            />
          </View>
        ) : null}
        {head.isError ? (
          <Banner message="Couldn't refresh this week. Pull to try again." />
        ) : null}
        {weeks.map((w, i) => (
          <View key={weekKey(w)} style={{ gap: spacing.xl }}>
            <WeekSection
              week={w}
              today={today}
              tourFirstRow={i === tourWeek}
              onFinished={reportFinished}
            />
            {/*
              Earlier blocks sit under the first week: the end of a
              continuous list keeps moving, so they stay reachable here.
            */}
            {i === 0 && headData.earlierBlocks.length > 0 ? (
              <GroupedList header={HISTORY_COPY.earlierBlocks}>
                {headData.earlierBlocks.map((b) => (
                  <ListRow
                    key={b.mesocycleId}
                    title={b.name}
                    subtitle={b.rangeLabel}
                    accessory="chevron"
                    accessibilityHint="Opens this block's first week"
                    onPress={() => jumpTo(b.weekStart)}
                  />
                ))}
              </GroupedList>
            ) : null}
          </View>
        ))}
        {lastData ? (
          lastData.prevWeekStart === null ? (
            <Text variant="caption" tone="muted" align="center">
              {HISTORY_COPY.everything}
            </Text>
          ) : (
            <View style={{ alignItems: "center" }}>
              <Button
                label={HISTORY_COPY.loadEarlier}
                variant="text"
                onPress={loadEarlier}
              />
            </View>
          )
        ) : null}
      </View>
    );
  })();

  return (
    <HistoryFrame
      viewSwitch={viewSwitch}
      onRefresh={refresh}
      onNearEnd={loadEarlier}
    >
      {body}
    </HistoryFrame>
  );
}

/** A loaded week's key in the list ("current" for this week). */
const weekKey = (week: string | null) => week ?? "current";

/**
 * The week whose newest finished workout is the tour's "Open a workout"
 * target (RD-A5-125): the first week with one, once every week above it is
 * known to have none; -1 while a week above is still loading, or with none.
 */
export function tourWeekIndex(
  finished: readonly (boolean | null | undefined)[],
): number {
  for (let i = 0; i < finished.length; i++) {
    if (finished[i] === true) return i;
    if (finished[i] !== false) return -1;
  }
  return -1;
}

/** The newest finished workout's row in a week's rows, or -1. */
function firstFinishedRow(rows: HistoryRow[]): number {
  return rows.findIndex(
    (r) =>
      r.kind === "workout" &&
      r.state === "complete" &&
      r.loggedSessionId !== null,
  );
}

/** One week of the continuous list: its label, block line, and rows. */
function WeekSection({
  week,
  today,
  tourFirstRow = false,
  onFinished,
}: {
  week: string | null;
  today: string;
  /**
   * Overload 2.0 A5: this week holds the newest finished workout loaded, so
   * its row is the Fix a logged workout tour's "Open a workout" target. With
   * none loaded the step is said in words.
   */
  tourFirstRow?: boolean;
  /** Tells the list whether this week has a finished workout (RD-A5-125). */
  onFinished?: (key: string, has: boolean | null) => void;
}) {
  const { spacing } = useTheme();
  const query = useHistoryWeek(week);
  const data = query.isPlaceholderData ? undefined : query.data;
  const rows = data ? newestFirst(historyRows(data)) : null;
  const has = rows ? firstFinishedRow(rows) >= 0 : null;
  useEffect(() => {
    onFinished?.(weekKey(week), has);
  }, [onFinished, week, has]);
  if (!data || !rows) {
    return query.isError ? (
      <View testID="history-week-failed" style={{ gap: spacing.sm }}>
        <Text variant="callout" tone="muted">
          {HISTORY_COPY.earlierFailed}
        </Text>
        <View style={{ alignItems: "flex-start" }}>
          <Button
            label={HISTORY_COPY.retry}
            variant="secondary"
            loading={query.isFetching}
            onPress={() => void query.refetch()}
          />
        </View>
      </View>
    ) : (
      <View
        testID="history-week-loading"
        accessibilityLabel="Loading"
        style={{ gap: spacing.sm }}
      >
        <Skeleton width={90} height={12} />
        <SkeletonCard rows={1} />
      </View>
    );
  }
  const tourRow = tourFirstRow ? firstFinishedRow(rows) : -1;
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ gap: spacing.xxs, paddingHorizontal: spacing.xs }}>
        <SectionLabel>{historyWeekLabel(data, today)}</SectionLabel>
        <Text variant="caption" tone="muted">
          {weekSubtitle(data)}
        </Text>
      </View>
      {rows.length === 0 ? (
        <Surface>
          <Text tone="muted" align="center">
            {data.view.kind === "active"
              ? HISTORY_COPY.emptyActiveWeek
              : HISTORY_COPY.emptyWeek}
          </Text>
        </Surface>
      ) : (
        <Surface padded={false}>
          {rows.map((row, i) => (
            <MaybeAnchor key={row.key} on={i === tourRow}>
              <HistoryRowView
                row={row}
                week={data}
                today={today}
                first={i === 0}
                onPress={
                  openable(row) && row.kind === "workout"
                    ? () =>
                        router.push(
                          loggedWorkoutHref(row.loggedSessionId!) +
                            (row.state === "in_progress"
                              ? "?inProgress=1"
                              : ""),
                        )
                    : row.kind === "cardio" && row.target
                      ? () => router.push(cardioHref(row.target!))
                      : undefined
                }
              />
            </MaybeAnchor>
          ))}
        </Surface>
      )}
    </View>
  );
}

/** The tour's "Open a workout" target (Overload 2.0 A5), or the row alone. */
function MaybeAnchor({
  on,
  children,
}: {
  on: boolean;
  children: React.ReactNode;
}) {
  if (!on) return <>{children}</>;
  return <TourAnchor name="history-first-row">{children}</TourAnchor>;
}

/** A server date's column: "MON" over "9" (the server's date, UTC-formatted). */
export function dateColumn(iso: string): { weekday: string; day: string } {
  const parts = dateColumnParts(iso);
  return { weekday: parts.weekday.toUpperCase(), day: parts.day };
}

/**
 * One row of the week (A4 design H1): the date column, the name, the meta
 * line from the server's facts ("Northside Strength · 9 sets"), New best,
 * and the state chip for anything but Done. Without facts (an older server)
 * a row shows its name and state only.
 */
function HistoryRowView({
  row,
  week,
  today,
  first,
  onPress,
}: {
  row: HistoryRow;
  week: HistoryWeekDto;
  today: string;
  first: boolean;
  onPress?: () => void;
}) {
  if (row.kind === "cardio") {
    const chip = row.state && row.state !== "Done" ? row.state : null;
    return (
      <DateColumnRow
        dateIso={row.dateIso}
        title="Cardio"
        meta={row.label}
        first={first}
        trailing={chip ? <Chip label={chip} /> : null}
        onPress={onPress}
        accessibilityLabel={`${row.label}, ${row.dateLabel}${row.state ? `, ${row.state}` : ""}`}
        accessibilityHint={
          row.target?.mode === "edit"
            ? "Opens this cardio to correct it"
            : "Opens this cardio to log it"
        }
      />
    );
  }
  const facts = row.loggedSessionId
    ? week.rowFacts?.[row.loggedSessionId]
    : undefined;
  const isToday = row.dateIso === today;
  const meta = historyRowMeta({ state: row.state, facts, isToday });
  const chip = historyRowChip(row.state, isToday);
  const newBest = facts?.newBest === true;
  const label = [
    row.sessionName,
    row.dateLabel,
    meta,
    newBest ? NEW_BEST_COPY.spoken : null,
    STATE_LABEL[row.state],
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <DateColumnRow
      dateIso={row.dateIso}
      title={row.sessionName}
      accentTitle={isToday && row.state === "upcoming"}
      meta={meta}
      first={first}
      trailing={
        newBest ? (
          <NewBestTag />
        ) : chip ? (
          <Chip label={STATE_LABEL[chip]} tone={STATE_TONE[chip]} />
        ) : null
      }
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityHint="Opens this workout"
    />
  );
}
