import { useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { router, Stack } from "expo-router";
import type { MesocycleWeekDto } from "@overload/shared/contracts/plan";
import {
  activatedMessage,
  activationBody,
  defaultStartDate,
  PLAN_LIBRARY_COPY,
  startDateOptions,
  usedAgainMessage,
} from "@overload/shared/plan/library";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import { dayName } from "@overload/shared/plan/calendar";
import { ApiError } from "../api/errors";
import { useIntentKey } from "../api/idempotency";
import {
  LIBRARY_KEYS,
  useActivateBlock,
  useArchiveBlock,
  useDuplicateBlock,
  useLibraryBlock,
} from "../api/library";
import { useRefetchWhenFocused } from "../api/training";
import { webOrigin } from "../config/env";
import { shareWorkoutHref } from "../sharing/share-model";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { ChipGroup } from "../ui/ChipGroup";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { changeFailureMessage } from "../workout/messages";
import {
  activationBlockedLine,
  blockMetaLines,
  blockWorkouts,
  STATUS_LABEL,
} from "./library-model";
import { blockHref } from "./PlanLibraryScreen";
import { exerciseCountLabel, sessionHref } from "./plan-model";

function failureText(error: unknown, doing: string): string {
  return error instanceof ApiError && error.code !== "internal_error"
    ? error.message
    : changeFailureMessage(error, doing);
}

/**
 * L2 Block (Pitch 27C design §3.8): one block's whole structure, any status,
 * and its lifecycle actions. Activation always names the block it replaces
 * and changes nothing until confirmed (RD-7); the server re-checks under a
 * lock and refuses a stale confirmation. Editing stays on the web (RD-10).
 */
export function BlockScreen({ mesocycleId }: { mesocycleId: string }) {
  const { colors, spacing } = useTheme();
  const query = useLibraryBlock(mesocycleId);
  useRefetchWhenFocused(LIBRARY_KEYS.block(mesocycleId));
  const d = query.data;

  return (
    <>
      <Stack.Screen options={{ title: d?.block.name ?? "Block" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.mutedForeground}
          />
        }
      >
        {!d ? (
          query.isError ? (
            query.error.status === 404 ? (
              <StateView
                icon="list.bullet.rectangle"
                title={PLAN_LIBRARY_COPY.notFound}
                action={{
                  label: PLAN_LIBRARY_COPY.title,
                  onPress: () => router.replace("/plan/library"),
                }}
              />
            ) : (
              <LoadErrorState
                error={query.error}
                subject="This block"
                request="GET /mesocycles/{id}"
                onRetry={() => void query.refetch()}
                retrying={query.isFetching}
              />
            )
          ) : (
            <View style={{ gap: spacing.lg }}>
              <SkeletonCard rows={3} />
              <SkeletonCard rows={4} />
            </View>
          )
        ) : (
          <BlockBody block={d.block} today={d.today} />
        )}
      </ScrollView>
    </>
  );
}

function BlockBody({
  block,
  today,
}: {
  block: MesocycleWeekDto;
  today: string;
}) {
  const { spacing } = useTheme();
  const workouts = blockWorkouts(block);
  const open = (sessionId: string) =>
    router.push(sessionHref(block.id, sessionId));
  const cardio = block.cardio.filter(
    (c): c is NonNullable<typeof c> => c !== null,
  );

  return (
    <>
      <Surface
        accessible
        accessibilityLabel={[
          block.name,
          STATUS_LABEL[block.status],
          ...blockMetaLines(block),
          PLAN_LIBRARY_COPY.stateNote[block.status],
        ].join(", ")}
        style={{ gap: spacing.xs }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.sm,
          }}
        >
          <Text size="lg" weight="semibold" style={{ flex: 1 }}>
            {block.name}
          </Text>
          <Chip
            label={STATUS_LABEL[block.status]}
            tone={block.status === "active" ? "primary" : "muted"}
          />
        </View>
        {blockMetaLines(block).map((line) => (
          <Text key={line} size="sm" tone="muted">
            {line}
          </Text>
        ))}
        <Text size="sm">{PLAN_LIBRARY_COPY.stateNote[block.status]}</Text>
      </Surface>

      <Actions block={block} today={today} />

      {workouts.scheduled.length + workouts.unscheduled.length === 0 ? (
        <StateView variant="plain" title="No workouts yet" />
      ) : null}
      {workouts.scheduled.length > 0 ? (
        <GroupedList header="Workouts">
          {workouts.scheduled.map(({ day, session }) => (
            <ListRow
              key={session.id}
              title={`${day} · ${session.name}`}
              value={exerciseCountLabel(session.exerciseCount)}
              accessory="chevron"
              accessibilityHint="Opens its exercises, sets, and rep ranges"
              onPress={() => open(session.id)}
            />
          ))}
        </GroupedList>
      ) : null}
      {workouts.unscheduled.length > 0 ? (
        <GroupedList header="Not on the schedule">
          {workouts.unscheduled.map((session) => (
            <ListRow
              key={session.id}
              title={session.name}
              value={exerciseCountLabel(session.exerciseCount)}
              accessory="chevron"
              onPress={() => open(session.id)}
            />
          ))}
        </GroupedList>
      ) : null}
      {cardio.length > 0 ? (
        <GroupedList header="Cardio">
          {cardio.map((c) => (
            <ListRow
              key={c.id}
              title={dayName(c.dayOfWeek)}
              value={`${c.type} · ${c.durationMin} min`}
            />
          ))}
        </GroupedList>
      ) : null}
    </>
  );
}

function Actions({ block, today }: { block: MesocycleWeekDto; today: string }) {
  const { spacing } = useTheme();
  const activate = useActivateBlock();
  const duplicate = useDuplicateBlock();
  const archive = useArchiveBlock();
  const [chosen, setChosen] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Review NB1: one key per copy intent; a finished copy starts a new one,
  // so Duplicate again (after coming back) makes a second draft.
  const [copies, setCopies] = useState(0);
  const start = chosen ?? defaultStartDate(today, block.startDate);
  const expectedActiveId = block.activeOther?.id ?? null;
  const activateKey = useIntentKey({ a: block.id, expectedActiveId, start });
  const duplicateKey = useIntentKey({ d: block.id, copies });
  const archiveKey = useIntentKey({ x: block.id });
  const blocked = activationBlockedLine(block);
  const busy = activate.isPending || duplicate.isPending || archive.isPending;

  async function runActivate() {
    setFailure(null);
    try {
      await activate.mutateAsync({
        id: block.id,
        key: activateKey,
        expectedActiveId,
        startDate: start,
      });
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        activatedMessage(block.name, block.activeOther?.name ?? null),
      );
      router.replace("/plan/library");
    } catch (error) {
      void haptic.warning();
      setFailure(failureText(error, "activate the block"));
    }
  }

  function onActivate() {
    if (!block.activeOther) {
      // RD-7: nothing is replaced, so the explicit button is the confirmation.
      void runActivate();
      return;
    }
    Alert.alert(
      PLAN_LIBRARY_COPY.confirmTitle,
      activationBody({
        next: block.name,
        current: block.activeOther.name,
        startDate: start,
      }).join("\n\n"),
      [
        { text: PLAN_LIBRARY_COPY.keep, style: "cancel" },
        {
          text: PLAN_LIBRARY_COPY.activateNew,
          onPress: () => void runActivate(),
        },
      ],
    );
  }

  async function runDuplicate() {
    setFailure(null);
    try {
      const r = await duplicate.mutateAsync({
        id: block.id,
        key: duplicateKey,
      });
      setCopies((n) => n + 1);
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        block.status === "archived"
          ? usedAgainMessage(block.name)
          : PLAN_LIBRARY_COPY.duplicated,
      );
      router.push(blockHref(r.id));
    } catch (error) {
      void haptic.warning();
      setFailure(failureText(error, "make the copy"));
    }
  }

  function onArchive() {
    Alert.alert(
      PLAN_LIBRARY_COPY.archiveDraftTitle,
      PLAN_LIBRARY_COPY.archiveDraftBody,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: PLAN_LIBRARY_COPY.archiveDraft,
          style: "destructive",
          onPress: () => {
            setFailure(null);
            archive
              .mutateAsync({ id: block.id, key: archiveKey })
              .then(() => {
                void haptic.light();
                AccessibilityInfo.announceForAccessibility(
                  PLAN_LIBRARY_COPY.archivedDraft,
                );
                router.replace("/plan/library");
              })
              .catch((error: unknown) => {
                void haptic.warning();
                setFailure(failureText(error, "archive the draft"));
              });
          },
        },
      ],
    );
  }

  const share = (
    <Button
      label={SHARE_COPY.shareBlock}
      variant="secondary"
      accessibilityHint="Send this block to someone, or share a link"
      onPress={() => router.push(shareWorkoutHref("block", block.id))}
    />
  );

  return (
    <View style={{ gap: spacing.md }}>
      {failure ? <Banner message={failure} /> : null}
      {block.status === "draft" ? (
        <>
          {blocked ? (
            <Text size="sm" tone="muted">
              {blocked}
            </Text>
          ) : (
            <View style={{ gap: spacing.xs }}>
              <Text size="sm" weight="medium">
                {PLAN_LIBRARY_COPY.starts}
              </Text>
              <ChipGroup
                label={PLAN_LIBRARY_COPY.starts}
                layout="row"
                options={startDateOptions(today, block.startDate).map((o) => ({
                  value: o.iso,
                  label: o.label,
                }))}
                selected={[start]}
                onToggle={(iso) => setChosen(iso)}
                disabled={busy}
              />
            </View>
          )}
          <Button
            label={PLAN_LIBRARY_COPY.activate}
            size="lg"
            accessibilityLabel={`${PLAN_LIBRARY_COPY.activate} ${block.name}`}
            disabled={blocked !== null || busy}
            loading={activate.isPending}
            onPress={onActivate}
          />
          <Button
            label={PLAN_LIBRARY_COPY.duplicate}
            variant="secondary"
            disabled={busy}
            loading={duplicate.isPending}
            onPress={() => void runDuplicate()}
          />
          {share}
          <View
            style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}
          >
            {webOrigin() ? (
              <Button
                label="Edit on the web"
                variant="text"
                onPress={() =>
                  void Linking.openURL(
                    `${webOrigin()}/plan/${encodeURIComponent(block.id)}`,
                  )
                }
              />
            ) : null}
            <Button
              label={PLAN_LIBRARY_COPY.archiveDraft}
              variant="destructive-text"
              disabled={busy}
              onPress={onArchive}
            />
          </View>
        </>
      ) : block.status === "archived" ? (
        <>
          <Button
            label={PLAN_LIBRARY_COPY.useAgain}
            size="lg"
            disabled={busy}
            loading={duplicate.isPending}
            onPress={() => void runDuplicate()}
          />
          {share}
        </>
      ) : (
        <>
          <Button
            label={PLAN_LIBRARY_COPY.duplicate}
            variant="secondary"
            disabled={busy}
            loading={duplicate.isPending}
            onPress={() => void runDuplicate()}
          />
          {share}
        </>
      )}
    </View>
  );
}
