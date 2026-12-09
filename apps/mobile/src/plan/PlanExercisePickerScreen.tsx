import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Alert, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import type { ExerciseListItemDto } from "@overload/shared/contracts/exercises";
import type { PlanSessionDto } from "@overload/shared/contracts/plan";
import {
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type MuscleGroupValue,
} from "@overload/shared/exercises/taxonomy";
import { useReplacePlannedExercise } from "../api/plan-builder";
import {
  LIBRARY_MAX_LIMIT,
  useExercises,
  usePlanSession,
} from "../api/resources";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { SegmentedControl } from "../ui/SegmentedControl";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { useModalClose, useModalDismiss } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { ExerciseChoiceList } from "../workout/ExerciseChoiceList";
import { LoadErrorState } from "../ui/LoadErrorState";
import {
  BUILDER_COPY,
  BUILDER_HREF,
  isEditable,
  replaceConfirm,
  saveFailure,
} from "./builder-model";
import { FormScroll, ModalHeader } from "./builder-ui";
import { takePlanPick, type PlanPick } from "./pick-store";

const CHIPS = ["all", ...MUSCLE_GROUPS] as const;

type Choice = {
  id: string;
  name: string;
  isFavorite: boolean;
  detail: string;
};

const toChoice = (e: ExerciseListItemDto): Choice => ({
  id: e.id,
  name: e.name,
  isFavorite: e.isFavorite,
  detail: `${e.primaryMuscleLabel} · ${e.equipmentLabel}`,
});

/**
 * X1 Exercise picker (A4b design X1): the workout pickers' look (RD-31).
 * Add mode opens Sets & reps (E1) with every field empty; replace mode
 * (from E1) asks "Replace A with B?" and keeps sets and reps (E11), then
 * closes both modals. Exercises already in the session read "In this
 * session" and can't be chosen. Nothing here picks for the lifter.
 */
export function PlanExercisePickerScreen({
  mesocycleId,
  sessionId,
  replaceSlotId,
}: {
  mesocycleId: string;
  sessionId: string;
  replaceSlotId?: string;
}) {
  const close = useModalClose();
  const query = usePlanSession(mesocycleId, sessionId, {
    enabled: mesocycleId !== "" && sessionId !== "",
  });
  const title = replaceSlotId ? "Replace exercise" : "Add exercise";
  const s = query.data;
  if (!s) {
    return (
      <>
        <ModalHeader title={title} onCancel={close} />
        <FormScroll>
          {query.isError ? (
            <LoadErrorState
              error={query.error}
              subject="This session"
              request="GET /mesocycles/{id}/sessions/{id}"
              byId
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : (
            <SkeletonCard rows={6} />
          )}
        </FormScroll>
      </>
    );
  }
  const slot = replaceSlotId
    ? s.exercises.find((e) => e.id === replaceSlotId)
    : undefined;
  if ((replaceSlotId && !slot) || !isEditable(s.mesocycle.status)) {
    return (
      <>
        <ModalHeader title={title} onCancel={close} />
        <FormScroll>
          <StateView
            icon="list.bullet.rectangle"
            title="This exercise isn't in the session anymore"
            action={{ label: "Close", onPress: close }}
          />
        </FormScroll>
      </>
    );
  }
  return (
    <Picker
      title={title}
      session={s}
      mesocycleId={mesocycleId}
      slot={slot ?? null}
      close={close}
    />
  );
}

function Picker({
  title,
  session,
  mesocycleId,
  slot,
  close,
}: {
  title: string;
  session: PlanSessionDto;
  mesocycleId: string;
  slot: PlanSessionDto["exercises"][number] | null;
  close: () => void;
}) {
  const { spacing } = useTheme();
  const [view, setView] = useState<"all" | "favorites">("all");
  const [muscle, setMuscle] = useState<MuscleGroupValue | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const list = useExercises({
    view,
    muscle,
    q: "",
    limit: LIBRARY_MAX_LIMIT,
  });
  const replace = useReplacePlannedExercise();
  // Replace closes this picker and the Sets & reps under it (RD-25).
  const dismissBoth = useModalDismiss(2);
  const saving = useRef(false);
  const inSession = new Set(session.exercises.map((e) => e.exerciseId));

  async function runReplace(to: PlanPick) {
    if (!slot || saving.current) return;
    saving.current = true;
    setFailure(null);
    try {
      await replace.mutateAsync({
        mesocycleId,
        sessionId: session.id,
        slotId: slot.id,
        body: { exerciseId: to.id },
      });
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        `${slot.exerciseName} replaced with ${to.name}`,
      );
      dismissBoth();
    } catch (error) {
      void haptic.warning();
      setFailure(saveFailure(error));
    } finally {
      saving.current = false;
    }
  }

  function choose(c: PlanPick) {
    setFailure(null);
    if (slot) {
      const { title: t, body } = replaceConfirm(
        slot.exerciseName,
        c.name,
        slot,
      );
      Alert.alert(t, body, [
        { text: "Cancel", style: "cancel" },
        { text: "Replace", onPress: () => void runReplace(c) },
      ]);
      return;
    }
    router.push(
      BUILDER_HREF.addExercise(mesocycleId, session.id, {
        id: c.id,
        name: c.name,
        detail: c.detail,
      }),
    );
  }

  // A custom exercise made from "Add … as a custom exercise" comes back here
  // as chosen.
  const latestChoose = useRef(choose);
  useEffect(() => {
    latestChoose.current = choose;
  });
  useFocusEffect(
    useCallback(() => {
      const pick = takePlanPick();
      if (pick) latestChoose.current(pick);
    }, []),
  );

  const items = (list.data?.items ?? []).map(toChoice);
  const noFavorites =
    view === "favorites" &&
    list.data !== undefined &&
    !list.data.hasAnyFavorites;

  const intro = (
    <View style={{ gap: spacing.md }}>
      <Text size="sm" tone="muted">
        {slot
          ? `Replacing ${slot.exerciseName} in ${session.name}.`
          : `Adding to ${session.name}.`}
      </Text>
      <SegmentedControl
        label="Exercises"
        options={[
          { value: "all", label: "All" },
          { value: "favorites", label: "Favorites" },
        ]}
        value={view}
        onChange={(v) => setView(v)}
      />
    </View>
  );

  return (
    <>
      <ModalHeader title={title} onCancel={close} />
      {list.data === undefined ? (
        <FormScroll>
          {intro}
          {list.isError ? (
            <LoadErrorState
              error={list.error}
              subject="The exercise library"
              request="GET /exercises"
              onRetry={() => void list.refetch()}
              retrying={list.isFetching}
            />
          ) : (
            <SkeletonCard rows={6} />
          )}
        </FormScroll>
      ) : (
        <ExerciseChoiceList
          intro={intro}
          chips={CHIPS}
          selected={muscle ?? "all"}
          onSelectMuscle={(m) => {
            void haptic.selection();
            setMuscle(m === "all" ? null : (m as MuscleGroupValue));
          }}
          chipLabel={(m) =>
            m === "all" ? "All" : MUSCLE_GROUP_LABELS[m as MuscleGroupValue]
          }
          candidates={items}
          onChoose={(c) => choose(c)}
          disabled={replace.isPending}
          dimmed={list.isPlaceholderData}
          detail={(c) => c.detail}
          unavailable={(c) =>
            inSession.has(c.id) ? BUILDER_COPY.inSession : null
          }
          emptyGroup={
            noFavorites
              ? { title: BUILDER_COPY.noFavorites }
              : { title: "No exercises in this group." }
          }
          noMatch={(q, clear) =>
            q === ""
              ? {
                  title: "No exercises match.",
                  action: { label: "Clear search", onPress: clear },
                }
              : {
                  title: `No exercise matches “${q}”.`,
                  action: {
                    label: `Add “${q}” as a custom exercise`,
                    onPress: () =>
                      router.push(
                        `/exercise-new?name=${encodeURIComponent(q)}&from=plan`,
                      ),
                  },
                }
          }
          hint={
            slot
              ? "Asks before replacing; sets and reps stay"
              : "Opens sets and reps for this exercise"
          }
          footer={
            <>
              {failure ? <Banner message={failure} /> : null}
              {noFavorites ? (
                <View style={{ alignItems: "flex-start" }}>
                  <Button
                    label="Browse all exercises"
                    variant="text"
                    onPress={() => setView("all")}
                  />
                </View>
              ) : null}
            </>
          }
        />
      )}
    </>
  );
}
