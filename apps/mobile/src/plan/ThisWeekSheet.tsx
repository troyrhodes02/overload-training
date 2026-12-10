import { useState } from "react";
import { View } from "react-native";
import { Stack, router, type Href } from "expo-router";
import type { ThisWeekDto } from "@overload/shared/contracts/schedule";
import {
  CHANGE_THIS_WEEK_COPY,
  firstChangeableDay,
} from "@overload/shared/plan/plan-root";
import { useThisWeek } from "../api/schedule";
import {
  ChangeFailure,
  DayPreview,
  SwapSheet,
  WeekStrip,
  useWeekChanges,
} from "../today/WeekSchedule";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { headerActions } from "../ui/stackOptions";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { FormScroll } from "./builder-ui";

/**
 * Plan → Change this week (Overload 2.0 A4 design.md §7 P1; RD-A4-12): a
 * sheet over the shipped week controls from Today (OVE-241): the block week
 * card with its day cells, the chosen day's preview and its actions (Swap
 * day, Skip workout, Train today), each with its shipped confirmation and the
 * same writes (`GET /this-week`, the schedule skip and move). A change applies
 * to this week only, exactly as on Today; nothing here adds a rule or a
 * write. Train today, once the server moved the workout, closes the sheet and
 * opens Today, where Start asks for the gym as always.
 */
export function ThisWeekSheet() {
  const close = useModalClose();
  const query = useThisWeek();
  const week = query.data?.week;

  const body = (() => {
    if (!query.data) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="This week"
          request="GET /this-week"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={5} />
      );
    }
    if (!week) {
      return (
        <StateView
          icon="calendar"
          title={CHANGE_THIS_WEEK_COPY.none}
          action={{ label: "Done", onPress: close }}
        />
      );
    }
    return (
      <WeekChanges
        key={week.mesocycleId + week.weekNumber}
        week={week}
        onReload={() => void query.refetch()}
        onTrainToday={() => {
          close();
          router.navigate("/today");
        }}
        onOpen={(href) => {
          // Close first, so the workout never opens inside the sheet (review).
          close();
          router.navigate(href);
        }}
      />
    );
  })();

  return (
    <>
      <Stack.Screen
        options={{
          title: CHANGE_THIS_WEEK_COPY.title,
          ...headerActions({
            right: (
              <Button
                label="Done"
                variant="text"
                accessibilityHint="Closes this week's days"
                onPress={close}
              />
            ),
          }),
        }}
      />
      <FormScroll>{body}</FormScroll>
    </>
  );
}

function WeekChanges({
  week,
  onReload,
  onTrainToday,
  onOpen,
}: {
  week: ThisWeekDto;
  onReload: () => void;
  onTrainToday: () => void;
  onOpen: (href: Href) => void;
}) {
  const [selectedIso, setSelectedIso] = useState(() =>
    firstChangeableDay(week),
  );
  const { spacing } = useTheme();
  const [note, setNote] = useState<string | null>(null);
  const changes = useWeekChanges({
    week,
    onDone: (n) => setNote(n),
    startMoved: () => onTrainToday(),
  });
  // After midnight (or a refresh into another week) fall back to today.
  const selected =
    week.days.find((d) => d.dateIso === selectedIso) ??
    week.days.find((d) => d.isToday) ??
    week.days[0];
  if (!selected) return null;
  return (
    <View style={{ gap: spacing.lg }}>
      <WeekStrip
        week={week}
        selectedIso={selected.dateIso}
        onSelect={(iso) => {
          setNote(null);
          changes.clearFailure();
          setSelectedIso(iso);
        }}
      />
      {note ? <Banner tone="info" announce message={note} /> : null}
      {changes.swapFrom ? null : (
        <ChangeFailure failure={changes.failure} onReload={onReload} />
      )}
      <DayPreview
        week={week}
        day={selected}
        changes={changes}
        onOpen={onOpen}
      />
      <Text variant="caption" tone="muted" align="center">
        {CHANGE_THIS_WEEK_COPY.note}
      </Text>
      <SwapSheet week={week} changes={changes} onReload={onReload} />
    </View>
  );
}
