import { useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, Pressable, TextInput, View } from "react-native";
import { router } from "expo-router";
import type {
  LoggedExerciseCall,
  LoggedExerciseListDto,
  LoggedExerciseListItemDto,
} from "@overload/shared/contracts/exercise-history";
import { icons } from "@overload/shared/design/icons";
import {
  filterLoggedExercises,
  listCallTag,
  LOGGED_EXERCISES_COPY,
  loggedExerciseMeta,
  loggedExerciseSpoken,
  sortLoggedExercises,
  type LoggedExerciseSort,
} from "@overload/shared/progression/logged-exercise-list";
import { ApiError } from "../api/errors";
import {
  TRAINING_KEYS,
  useLoggedExercises,
  useRefetchWhenFocused,
} from "../api/training";
import {
  exerciseHistoryHref,
  scopeFromHistoryHref,
} from "../exercise-history/history-model";
import { ProgressChip } from "../insights/ProgressChip";
import { CallsFailedLine } from "../insights/CallsFailedLine";
import { ProNote } from "../insights/ProNote";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import { chipFor } from "../workout/insight-model";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { NewBestTag } from "../ui/NewBestTag";
import { Skeleton } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { type TextInputHandle } from "../ui/TextField";
import { fontFamily, inputTextSize } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { useAccountToday } from "./account-today";
import { HistoryFrame } from "./HistoryFrame";
import { listReadUnconfirmed, withoutCalls } from "./logged-exercises-model";
import { useExerciseSearchRequest } from "./view-store";

/** Where a row opens: the exercise page in the History stack, with its gym. */
export function loggedExerciseRoute(item: LoggedExerciseListItemDto): string {
  return exerciseHistoryHref(
    "history",
    item.exerciseId,
    scopeFromHistoryHref(item.historyHref),
  );
}

/**
 * History → Exercises on the iPhone (Overload 2.0 A4 design H3, spec §8.2):
 * every lift the lifter has logged, from `GET /history/exercises`, searched
 * and sorted on the phone (RD-A4-5). Pro rows carry the server's call tag;
 * a Free answer has no `calls` at all, and one quiet Pro note ends the list
 * when the server says something was withheld (RD-A4-4). A row opens the
 * exercise page in the History stack.
 */
export function HistoryExercisesView({
  viewSwitch,
}: {
  viewSwitch: React.ReactNode;
}) {
  const query = useLoggedExercises();
  useRefetchWhenFocused(TRAINING_KEYS.loggedExercises);
  return (
    <HistoryFrame viewSwitch={viewSwitch} onRefresh={() => query.refetch()}>
      <ExercisesBody
        data={query.data}
        error={query.isError ? query.error : null}
        isError={query.isError}
        isPaused={query.isPaused}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    </HistoryFrame>
  );
}

function ExercisesBody({
  data: answer,
  error,
  isError,
  isPaused,
  retrying,
  onRetry,
}: {
  data: LoggedExerciseListDto | undefined;
  error: ApiError | null;
  /** The latest fetch failed (a cached answer may still be on hand). */
  isError: boolean;
  /** The read is waiting for a connection. */
  isPaused: boolean;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const today = useAccountToday();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<LoggedExerciseSort>("recent");
  const input = useRef<TextInputHandle>(null);
  const focusRequest = useExerciseSearchRequest();
  // Overload 2.0 A6 (RD-A6-42): a cached list whose refresh failed or is
  // paused keeps its Free rows, never its calls or its Pro note.
  const unconfirmed = !!answer && listReadUnconfirmed({ isError, isPaused });
  const data = useMemo(
    () => (answer && unconfirmed ? withoutCalls(answer) : answer),
    [answer, unconfirmed],
  );
  const callsLine = unconfirmed ? (
    <Surface>
      <CallsFailedLine
        testID="list-calls-failed"
        message={PLAN_CHECK_COPY.listCalls}
        retrying={retrying}
        onRetry={onRetry}
      />
    </Surface>
  ) : null;
  useEffect(() => {
    if (focusRequest > 0) input.current?.focus();
  }, [focusRequest]);

  const shown = useMemo(
    () =>
      data
        ? sortLoggedExercises(
            filterLoggedExercises(data.exercises, search),
            sort,
          )
        : [],
    [data, search, sort],
  );

  if (!data) {
    if (error) {
      // A server without this read (spec §9): say so, with Retry.
      if (error instanceof ApiError && error.status === 404) {
        return (
          <StateView
            icon="questionmark.circle"
            title={LOGGED_EXERCISES_COPY.unavailable}
            action={{
              label: "Retry",
              onPress: onRetry,
              loading: retrying,
            }}
          />
        );
      }
      return (
        <LoadErrorState
          error={error}
          subject="Exercises"
          request="GET /history/exercises"
          onRetry={onRetry}
          retrying={retrying}
        />
      );
    }
    return <ExercisesSkeleton />;
  }

  if (data.exercises.length === 0) {
    const empty = (
      <StateView
        icon={icons.exercises.sf as never}
        title={LOGGED_EXERCISES_COPY.emptyTitle}
        message={LOGGED_EXERCISES_COPY.emptyBody}
      />
    );
    return callsLine ? (
      <View style={{ gap: spacing.md }}>
        {empty}
        {callsLine}
      </View>
    ) : (
      empty
    );
  }

  const chooseSort = () => {
    const options: LoggedExerciseSort[] = ["recent", "az"];
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [
          ...options.map((o) => LOGGED_EXERCISES_COPY.sortLabels[o]),
          "Cancel",
        ],
        cancelButtonIndex: options.length,
      },
      (index) => {
        const chosen = options[index];
        if (chosen && chosen !== sort) {
          void haptic.selection();
          setSort(chosen);
        }
      },
    );
  };

  return (
    <View style={{ gap: spacing.md }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          minHeight: 44,
          borderRadius: radius.control,
          borderWidth: 1,
          borderColor: colors.edge,
          backgroundColor: colors.surfaceRaised,
          paddingHorizontal: spacing.md,
        }}
      >
        <Symbol
          name={icons.search.sf as never}
          size={16}
          color={colors.textSecondary}
        />
        <TextInput
          ref={input}
          value={search}
          onChangeText={setSearch}
          placeholder={LOGGED_EXERCISES_COPY.searchPlaceholder}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={LOGGED_EXERCISES_COPY.searchLabel}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="search"
          style={{
            flex: 1,
            minHeight: 44,
            color: colors.foreground,
            fontFamily: fontFamily.regular,
            ...inputTextSize("base"),
          }}
        />
      </View>

      {shown.length === 0 ? (
        <View
          style={{ alignItems: "center", gap: spacing.sm, padding: spacing.xl }}
        >
          <Text variant="callout" tone="muted" align="center">
            {LOGGED_EXERCISES_COPY.noMatch(search.trim())}
          </Text>
          <Button
            label={LOGGED_EXERCISES_COPY.clearSearch}
            variant="text"
            onPress={() => setSearch("")}
          />
        </View>
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: spacing.sm,
              paddingHorizontal: spacing.xs,
            }}
          >
            <Text variant="caption" tone="muted" style={{ flexShrink: 1 }}>
              {LOGGED_EXERCISES_COPY.count(shown.length, sort)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={LOGGED_EXERCISES_COPY.sortMenuLabel(sort)}
              accessibilityHint="Chooses how the list is sorted"
              onPress={chooseSort}
              hitSlop={4}
              style={({ pressed }) => ({
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
                paddingHorizontal: spacing.xs,
                borderRadius: radius.control,
                backgroundColor: pressed ? colors.surfaceInset : "transparent",
              })}
            >
              <Symbol
                name={icons.sort.sf as never}
                size={14}
                color={colors.accentText}
              />
              <Text variant="bodyStrong" tone="primary">
                {LOGGED_EXERCISES_COPY.sortLabels[sort]}
              </Text>
            </Pressable>
          </View>
          <Surface padded={false}>
            {shown.map((item, i) => (
              <LiftRow
                key={item.exerciseId}
                item={item}
                meta={loggedExerciseMeta(item, today)}
                call={data.calls?.[item.exerciseId]}
                first={i === 0}
              />
            ))}
          </Surface>
        </>
      )}

      {callsLine ??
        (data.locked ? (
          <ProNote
            surface="history-exercises"
            title={LOGGED_EXERCISES_COPY.proNoteTitle}
            message={LOGGED_EXERCISES_COPY.proNoteBody}
          />
        ) : null)}
    </View>
  );
}

/** One lift: name, meta line, New best, the Pro call, Archived. */
function LiftRow({
  item,
  meta,
  call,
  first,
}: {
  item: LoggedExerciseListItemDto;
  meta: string;
  call: LoggedExerciseCall | undefined;
  first: boolean;
}) {
  const { colors, spacing } = useTheme();
  const chip = chipFor(listCallTag(call));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={loggedExerciseSpoken(item, meta, call)}
      accessibilityHint="Opens this exercise's records and trend"
      onPress={() => router.push(loggedExerciseRoute(item))}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.surfaceInset : "transparent",
      })}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          minHeight: 60,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm + 2,
          borderTopWidth: first ? 0 : 1,
          borderTopColor: colors.edge,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">{item.name}</Text>
          <Text variant="caption" tone="muted">
            {meta}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: spacing.xs }}>
          {item.newBest ? <NewBestTag /> : null}
          <ProgressChip chip={chip} />
          {item.isArchived ? (
            <Chip label={LOGGED_EXERCISES_COPY.archived} />
          ) : null}
        </View>
        <Symbol
          name={icons.disclosure.sf as never}
          size={13}
          color={colors.textSecondary}
        />
      </View>
    </Pressable>
  );
}

/** Loading: six rows in the list's shape (static under Reduce Motion). */
function ExercisesSkeleton() {
  const { spacing } = useTheme();
  return (
    <View accessibilityLabel="Loading" style={{ gap: spacing.md }}>
      <Skeleton height={44} />
      <Surface padded={false}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View
            key={i}
            style={{
              gap: 6,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
            }}
          >
            <Skeleton width="55%" />
            <Skeleton width="75%" height={11} />
          </View>
        ))}
      </Surface>
    </View>
  );
}
