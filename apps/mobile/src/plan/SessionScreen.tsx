import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, View } from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { Stack, router } from "expo-router";
import type {
  PlannedExerciseDto,
  PlanSessionDto,
} from "@overload/shared/contracts/plan";
import { icons } from "@overload/shared/design/icons";
import { moveInOrder } from "@overload/shared/plan/order";
import { formatPrescription } from "@overload/shared/plan/rep-target";
import { usePlanSession } from "../api/resources";
import { useReorderPlannedExercises } from "../api/plan-builder";
import { ApiError } from "../api/errors";
import { Banner } from "../ui/Banner";
import { ExerciseImage } from "../ui/ExerciseImage";
import { GroupedList } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { HeaderCapsule } from "../ui/HeaderCapsule";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { Button } from "../ui/Button";
import { shareWorkoutHref } from "../sharing/share-model";
import { headerActions } from "../ui/stackOptions";
import {
  BUILDER_COPY,
  BUILDER_HREF,
  cardioText,
  isEditable,
  saveFailure,
  slotAccessibilityLabel,
  slotDetail,
} from "./builder-model";
import { MoveButton } from "./builder-ui";
import { useSessionActions } from "./session-actions";
import { PLAN_FOOTNOTE, sessionContextLine } from "./session-model";

/**
 * P2/S1 Session (Pitch 21h design §6; Overload 2.0 A4b design S1): one
 * planned session, editable unless its block is archived. A row opens its
 * Sets & reps (E1); an archived slot says "Replace or remove it." (RD-28).
 * Reorder mode moves one place at a time with Move up / Move down, and every
 * step sends the whole new order (absolute, RD-3); a 409 loads the latest
 * order. Share session and Add exercise hide while reordering (RD-27).
 * Opening it never starts a workout, and nothing here writes logged history.
 * `exerciseHref` is where a row of an archived block opens the exercise.
 * `openSlot` (from B1's To finish) opens that slot's E1 once loaded.
 */
export function SessionScreen({
  mesocycleId,
  sessionId,
  exerciseHref,
  openSlot,
}: {
  mesocycleId: string;
  sessionId: string;
  exerciseHref: ((exerciseId: string) => string) | null;
  openSlot?: string;
}) {
  const { colors, spacing } = useTheme();
  // A link without its block can't name a session: not found, no request
  // (review #8).
  const query = usePlanSession(mesocycleId, sessionId, {
    enabled: mesocycleId !== "" && sessionId !== "",
  });
  const s = query.data;
  const notFound =
    mesocycleId === "" ||
    sessionId === "" ||
    (query.error instanceof ApiError && query.error.code === "not_found");
  const editable = s ? isEditable(s.mesocycle.status) : false;
  const menu = useSessionActions({
    mesocycleId,
    status: s?.mesocycle.status ?? "archived",
    where: "header",
    onRemoved: () => router.back(),
  });

  // B1's To finish opens a slot's fix: S1, then that slot's E1, once.
  const opened = useRef(false);
  useEffect(() => {
    if (!openSlot || opened.current || !s || !editable) return;
    opened.current = true;
    if (s.exercises.some((e) => e.id === openSlot)) {
      router.push(BUILDER_HREF.editExercise(mesocycleId, sessionId, openSlot));
    }
  }, [openSlot, s, editable, mesocycleId, sessionId]);

  const body = (() => {
    if (!s) {
      if (notFound) {
        return (
          <StateView
            icon="list.bullet.rectangle"
            title="This session isn't in your plan anymore"
            message="It may have been changed or removed."
            action={{ label: "Back to Plan", onPress: () => router.back() }}
          />
        );
      }
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="This session"
          request="GET /mesocycles/{id}/sessions/{id}"
          byId
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={5} />
      );
    }
    return (
      <SessionBody
        session={s}
        mesocycleId={mesocycleId}
        editable={editable}
        failure={menu.failure}
        exerciseHref={exerciseHref}
      />
    );
  })();

  return (
    <>
      <Stack.Screen
        options={{
          title: s?.name ?? "Session",
          ...headerActions({
            right:
              s && editable ? (
                <HeaderCapsule
                  icon={icons.moreActions.sf as never}
                  label="Session actions"
                  showLabel={false}
                  onPress={() =>
                    menu.open({
                      id: s.id,
                      name: s.name,
                      exerciseCount: s.exercises.length,
                    })
                  }
                />
              ) : null,
          }),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
      >
        {body}
      </ScrollView>
    </>
  );
}

function SessionBody({
  session: s,
  mesocycleId,
  editable,
  failure,
  exerciseHref,
}: {
  session: PlanSessionDto;
  mesocycleId: string;
  editable: boolean;
  failure: string | null;
  exerciseHref: ((exerciseId: string) => string) | null;
}) {
  const { colors, spacing } = useTheme();
  const reorder = useReorderPlannedExercises();
  const [reordering, setReordering] = useState(false);
  // The order the lifter sees while reordering: applied at once, sent whole.
  const [local, setLocal] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<{
    tone: "error" | "info";
    text: string;
  } | null>(null);

  const byId = new Map(s.exercises.map((e) => [e.id, e]));
  const serverOrder = s.exercises.map((e) => e.id);
  const order =
    local &&
    local.length === serverOrder.length &&
    local.every((id) => byId.has(id))
      ? local
      : serverOrder;
  const slots = order
    .map((id) => byId.get(id))
    .filter((e): e is PlannedExerciseDto => e !== undefined);

  function move(id: string, direction: "up" | "down") {
    if (reorder.isPending) return;
    const previous = order;
    const next = moveInOrder(previous, id, direction);
    if (next === previous) return;
    setNotice(null);
    setLocal(next);
    void haptic.selection();
    const moved = byId.get(id);
    const position = next.indexOf(id) + 1;
    if (moved) {
      AccessibilityInfo.announceForAccessibility(
        `${moved.exerciseName}, position ${position} of ${next.length}`,
      );
    }
    reorder
      .mutateAsync({
        mesocycleId,
        sessionId: s.id,
        body: { order: next },
      })
      .catch((error: unknown) => {
        void haptic.warning();
        if (error instanceof ApiError && error.code === "conflict") {
          // The list changed elsewhere: the hook re-reads it; show the latest.
          setLocal(null);
          setNotice({ tone: "info", text: BUILDER_COPY.staleOrder });
        } else {
          // The write may have landed even though the answer was lost: show
          // the order the server re-reads, never a guess (PR review).
          setLocal(null);
          setNotice({ tone: "error", text: saveFailure(error) });
        }
      });
  }

  function toggleReorder() {
    setNotice(null);
    if (reordering) setLocal(null);
    setReordering((r) => !r);
  }

  const canReorder = editable && s.exercises.length > 1;

  return (
    <View style={{ gap: spacing.lg }}>
      {failure ? <Banner message={failure} /> : null}
      {notice ? (
        <Banner tone={notice.tone} announce message={notice.text} />
      ) : null}
      <View style={{ gap: spacing.xxs, paddingHorizontal: spacing.xs }}>
        {/* RD-26: the whole name wraps here; the navigation title truncates. */}
        <Text size="xl" weight="semibold" accessibilityRole="header">
          {s.name}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.md,
          }}
        >
          <Text size="sm" tone="muted" style={{ flex: 1 }}>
            {sessionContextLine(s, s.exercises.length)}
          </Text>
          {canReorder ? (
            <Button
              label={reordering ? "Done" : "Reorder"}
              variant="text"
              accessibilityHint={
                reordering
                  ? "Ends reordering"
                  : "Shows Move up and Move down on each exercise"
              }
              onPress={toggleReorder}
            />
          ) : null}
        </View>
      </View>

      {slots.length === 0 ? (
        <Surface>
          <Text tone="muted">
            {editable ? BUILDER_COPY.emptySession : "No exercises."}
          </Text>
        </Surface>
      ) : (
        <GroupedList>
          {slots.map((e, i) =>
            reordering ? (
              <ReorderRow
                key={e.id}
                slot={e}
                first={i === 0}
                last={i === slots.length - 1}
                busy={reorder.isPending}
                onMove={(dir) => move(e.id, dir)}
              />
            ) : (
              <SlotRow
                key={e.id}
                slot={e}
                href={
                  editable
                    ? BUILDER_HREF.editExercise(mesocycleId, s.id, e.id)
                    : exerciseHref
                      ? exerciseHref(e.exerciseId)
                      : null
                }
              />
            ),
          )}
        </GroupedList>
      )}

      {s.cardio ? (
        <GroupedList header="Cardio">
          <Pressable
            accessibilityRole={editable ? "button" : undefined}
            accessibilityLabel={`Planned cardio, ${cardioText(s.cardio)}`}
            disabled={!editable}
            onPress={() =>
              s.cardio &&
              router.push(
                BUILDER_HREF.cardio(mesocycleId, { cardioId: s.cardio.id }),
              )
            }
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              minHeight: 48,
              paddingHorizontal: spacing.lg,
              backgroundColor:
                pressed && editable ? colors.secondaryPressed : "transparent",
            })}
          >
            <Text style={{ flex: 1 }}>{cardioText(s.cardio)}</Text>
            {editable ? (
              <Symbol
                name="chevron.right"
                size={13}
                color={colors.mutedForeground}
              />
            ) : null}
          </Pressable>
        </GroupedList>
      ) : null}

      {!reordering ? (
        <View style={{ gap: spacing.sm }}>
          {s.exercises.length > 0 ? (
            <Button
              label="Share session"
              variant="secondary"
              accessibilityHint="Creates a link a friend can use to add a copy"
              onPress={() => router.push(shareWorkoutHref("template", s.id))}
            />
          ) : null}
          {editable ? (
            <Button
              label="Add exercise"
              size="lg"
              accessibilityHint={`Chooses an exercise to add to ${s.name}`}
              onPress={() => router.push(BUILDER_HREF.pick(mesocycleId, s.id))}
            />
          ) : null}
        </View>
      ) : null}

      {!editable ? (
        <Text size="sm" tone="muted" style={{ paddingHorizontal: spacing.xs }}>
          {PLAN_FOOTNOTE}
        </Text>
      ) : null}
    </View>
  );
}

/** A slot (design S1): name with its tags, meta, prescription, the fix. */
function SlotRow({
  slot: e,
  href,
}: {
  slot: PlannedExerciseDto;
  href: string | null;
}) {
  const { colors, spacing } = useTheme();
  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: spacing.md,
      }}
    >
      <ExerciseImage
        uri={e.imageUrl}
        name={e.exerciseName}
        archived={e.isArchived}
      />
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            flexWrap: "wrap",
          }}
        >
          <Text weight="medium" style={{ flexShrink: 1 }}>
            {e.exerciseName}
          </Text>
          {e.isArchived ? (
            <Chip label="Archived" />
          ) : e.isCustom ? (
            <Chip label="Custom" />
          ) : null}
        </View>
        <Text size="sm" tone="muted">
          {slotDetail(e)}
        </Text>
        <Text size="sm">{formatPrescription(e)}</Text>
        {e.isArchived ? (
          <Text size="sm" style={{ color: colors.attention }}>
            {BUILDER_COPY.archivedSlot}
          </Text>
        ) : null}
      </View>
      {href ? (
        <Symbol name="chevron.right" size={13} color={colors.mutedForeground} />
      ) : null}
    </View>
  );
  const label = slotAccessibilityLabel(e);
  return href ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens its sets and reps"
      onPress={() => router.push(href)}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.secondaryPressed : "transparent",
      })}
    >
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label}>
      {content}
    </View>
  );
}

/** Reorder mode: Move up / Move down, 44 × 44, and the same as actions. */
function ReorderRow({
  slot: e,
  first,
  last,
  busy,
  onMove,
}: {
  slot: PlannedExerciseDto;
  first: boolean;
  last: boolean;
  busy: boolean;
  onMove: (direction: "up" | "down") => void;
}) {
  const { spacing } = useTheme();
  const actions = [
    ...(first ? [] : [{ name: "moveUp", label: "Move up" }]),
    ...(last ? [] : [{ name: "moveDown", label: "Move down" }]),
  ];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        minHeight: 64,
        paddingVertical: spacing.sm,
        paddingLeft: spacing.lg,
        paddingRight: spacing.md,
      }}
    >
      <View
        accessible
        accessibilityLabel={slotAccessibilityLabel(e)}
        accessibilityActions={actions}
        onAccessibilityAction={(event) => {
          if (busy) return;
          if (event.nativeEvent.actionName === "moveUp") onMove("up");
          if (event.nativeEvent.actionName === "moveDown") onMove("down");
        }}
        style={{ flex: 1, gap: 2 }}
      >
        <Text weight="medium">{e.exerciseName}</Text>
        <Text size="sm" tone="muted">
          {`${formatPrescription(e)}${e.isArchived ? " · Archived" : ""}`}
        </Text>
      </View>
      <MoveButton
        direction="up"
        name={e.exerciseName}
        disabled={first || busy}
        onPress={() => onMove("up")}
      />
      <MoveButton
        direction="down"
        name={e.exerciseName}
        disabled={last || busy}
        onPress={() => onMove("down")}
      />
    </View>
  );
}
