import { useRef, useState } from "react";
import { AccessibilityInfo, Alert, View } from "react-native";
import { router } from "expo-router";
import type {
  PlannedExerciseDto,
  PlanSessionDto,
} from "@overload/shared/contracts/plan";
import { PLAN_BUILDER_COPY } from "@overload/shared/plan/builder-copy";
import { switchRepMode, type RepMode } from "@overload/shared/plan/rep-target";
import { useIntentKey, useIntentKeys } from "../api/idempotency";
import {
  useAddPlannedExercise,
  useRemovePlannedExercise,
  useUpdatePlannedExercise,
} from "../api/plan-builder";
import { usePlanSession } from "../api/resources";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SegmentedControl } from "../ui/SegmentedControl";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import type { TextInputHandle } from "../ui/TextField";
import { useModalClose, useModalDismiss } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import {
  addExerciseRequest,
  BUILDER_HREF,
  fieldErrors,
  isEditable,
  prescriptionFilled,
  prescriptionForm,
  prescriptionRequest,
  removeExerciseAlert,
  samePrescription,
  saveFailure,
  slotDetail,
  type PrescriptionForm,
} from "./builder-model";
import {
  confirmDiscard,
  FormScroll,
  ModalHeader,
  NumberField,
  SectionCount,
} from "./builder-ui";

type Field = "plannedSets" | "targetRepMin" | "targetRepMax";
const FIELDS: readonly Field[] = [
  "plannedSets",
  "targetRepMin",
  "targetRepMax",
];

export type SetsRepsTarget =
  | { kind: "edit"; slotId: string }
  | { kind: "add"; exerciseId: string; name: string; detail: string | null };

/**
 * E1 Sets & reps (A4b design E1): sets, and reps as a Range or one Fixed
 * target, every field typed by the lifter (nothing is suggested, D50). Add
 * (from the picker) starts empty and enables once every field has a value
 * (RD-24), then closes the picker too (RD-25). Edit sends absolute values
 * and enables when something changed; it also offers Replace exercise and
 * Remove from session. A failed save keeps every typed value.
 */
export function SetsRepsScreen({
  mesocycleId,
  sessionId,
  target,
}: {
  mesocycleId: string;
  sessionId: string;
  target: SetsRepsTarget;
}) {
  const close = useModalClose();
  const query = usePlanSession(mesocycleId, sessionId, {
    enabled: mesocycleId !== "" && sessionId !== "",
  });
  const s = query.data;
  const title = target.kind === "add" ? target.name : "Sets & reps";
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
            <SkeletonCard rows={4} />
          )}
        </FormScroll>
      </>
    );
  }
  const slot =
    target.kind === "edit"
      ? s.exercises.find((e) => e.id === target.slotId)
      : undefined;
  if ((target.kind === "edit" && !slot) || !isEditable(s.mesocycle.status)) {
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
    <SetsRepsForm
      session={s}
      mesocycleId={mesocycleId}
      slot={slot ?? null}
      add={target.kind === "add" ? target : null}
      close={close}
    />
  );
}

function SetsRepsForm({
  session,
  mesocycleId,
  slot,
  add,
  close,
}: {
  session: PlanSessionDto;
  mesocycleId: string;
  slot: PlannedExerciseDto | null;
  add: Extract<SetsRepsTarget, { kind: "add" }> | null;
  close: () => void;
}) {
  const { spacing } = useTheme();
  const create = useAddPlannedExercise();
  const update = useUpdatePlannedExercise();
  const remove = useRemovePlannedExercise();
  const removeKeys = useIntentKeys();
  // Add closes this and the picker under it (RD-25).
  const dismissBoth = useModalDismiss(2);
  // Set once: a refetch never wipes what was typed.
  const [initial] = useState<PrescriptionForm>(() => prescriptionForm(slot));
  const [form, setForm] = useState<PrescriptionForm>(initial);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const saving = useRef(false);
  const setsRef = useRef<TextInputHandle>(null);
  const minRef = useRef<TextInputHandle>(null);
  const maxRef = useRef<TextInputHandle>(null);
  const name = slot?.exerciseName ?? add?.name ?? "";
  const exerciseId = slot?.exerciseId ?? add?.exerciseId ?? "";
  const meta = slot ? slotDetail(slot) : add?.detail;
  const addKey = useIntentKey({ exerciseId, form });
  const pending = create.isPending || update.isPending || remove.isPending;
  const dirty = add
    ? form.plannedSets !== "" ||
      form.targetRepMin !== "" ||
      form.targetRepMax !== ""
    : !samePrescription(form, initial);
  const canSave = add ? prescriptionFilled(form) : dirty;

  function set(k: Field, v: string) {
    setForm((f) =>
      // In Fixed mode the one target lives in targetRepMin (shared rule).
      ({ ...f, [k]: v }),
    );
    setErrors((e) => ({ ...e, [k]: undefined }));
  }

  function setMode(mode: RepMode) {
    setForm((f) => ({ ...switchRepMode(f, mode), mode }));
    setErrors((e) => ({
      ...e,
      targetRepMin: undefined,
      targetRepMax: undefined,
    }));
  }

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setFailure(null);
    try {
      if (add) {
        const parsed = addExerciseRequest(exerciseId, form);
        if (!parsed.ok) {
          setErrors(parsed.details as Partial<Record<Field, string>>);
          void haptic.warning();
          return;
        }
        await create.mutateAsync({
          key: addKey,
          mesocycleId,
          sessionId: session.id,
          body: parsed.value,
        });
        void haptic.success();
        AccessibilityInfo.announceForAccessibility(
          `${name} added to ${session.name}`,
        );
        dismissBoth();
      } else if (slot) {
        const parsed = prescriptionRequest(form);
        if (!parsed.ok) {
          setErrors(parsed.details as Partial<Record<Field, string>>);
          void haptic.warning();
          return;
        }
        await update.mutateAsync({
          mesocycleId,
          sessionId: session.id,
          slotId: slot.id,
          body: parsed.value,
        });
        void haptic.success();
        AccessibilityInfo.announceForAccessibility("Saved");
        close();
      }
    } catch (error) {
      void haptic.warning();
      const fields = fieldErrors(error, FIELDS);
      if (fields) setErrors(fields);
      // Design §7: the fields stay as typed.
      else setFailure(saveFailure(error));
    } finally {
      saving.current = false;
    }
  }

  function confirmRemove() {
    if (!slot) return;
    const { title, body } = removeExerciseAlert(name, session.name);
    Alert.alert(title, body, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        onPress: () => {
          setFailure(null);
          const intent = `remove:${slot.id}`;
          remove
            .mutateAsync({
              key: removeKeys.keyFor(intent),
              mesocycleId,
              sessionId: session.id,
              slotId: slot.id,
            })
            .then(() => {
              removeKeys.done(intent);
              void haptic.success();
              AccessibilityInfo.announceForAccessibility(
                `${name} removed from ${session.name}`,
              );
              close();
            })
            .catch((error: unknown) => {
              void haptic.warning();
              setFailure(saveFailure(error));
            });
        },
      },
    ]);
  }

  const fixed = form.mode === "fixed";

  return (
    <>
      <ModalHeader
        title={name}
        onCancel={() => confirmDiscard(dirty, close)}
        confirm={{
          label: add ? "Add" : "Save",
          disabled: !canSave || pending,
          loading: create.isPending || update.isPending,
          hint: add
            ? `Adds ${name} to ${session.name}`
            : "Saves the sets and reps",
          onPress: () => void save(),
        }}
      />
      <FormScroll>
        {failure ? <Banner message={failure} /> : null}
        {meta ? (
          <Text
            size="sm"
            tone="muted"
            style={{ paddingHorizontal: spacing.xs }}
          >
            {meta}
          </Text>
        ) : null}
        <View style={{ flexDirection: "row" }}>
          <NumberField
            ref={setsRef}
            testID="plan-sets"
            label="Sets"
            value={form.plannedSets}
            error={errors.plannedSets}
            onChangeText={(t) => set("plannedSets", t)}
            onNext={() => minRef.current?.focus()}
          />
          <View style={{ flex: 1 }} />
        </View>
        <View style={{ gap: spacing.sm }}>
          <SectionCount title="Reps" />
          <SegmentedControl
            label="Reps"
            options={[
              { value: "range", label: "Range" },
              { value: "fixed", label: "Fixed" },
            ]}
            value={form.mode}
            onChange={setMode}
          />
          <View
            style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}
          >
            <NumberField
              ref={minRef}
              testID="plan-rep-min"
              label={fixed ? "Target" : "From"}
              value={form.targetRepMin}
              error={errors.targetRepMin}
              onChangeText={(t) => set("targetRepMin", t)}
              onPrevious={() => setsRef.current?.focus()}
              onNext={fixed ? undefined : () => maxRef.current?.focus()}
            />
            {fixed ? null : (
              <NumberField
                ref={maxRef}
                testID="plan-rep-max"
                label="To"
                value={form.targetRepMax}
                error={errors.targetRepMax}
                onChangeText={(t) => set("targetRepMax", t)}
                onPrevious={() => minRef.current?.focus()}
              />
            )}
          </View>
        </View>
        {session.mesocycle.status === "active" ? (
          <Text
            size="sm"
            tone="muted"
            style={{ paddingHorizontal: spacing.xs }}
          >
            {PLAN_BUILDER_COPY.appliesFromNextWorkout}
          </Text>
        ) : null}
        {slot ? (
          <GroupedList>
            <ListRow
              title="Replace exercise"
              tone="primary"
              accessibilityHint="Chooses another exercise; sets and reps stay"
              onPress={() =>
                router.push(BUILDER_HREF.pick(mesocycleId, session.id, slot.id))
              }
            />
            {/* RD-12: authoring, not destructive. */}
            <ListRow
              title="Remove from session"
              tone="primary"
              onPress={confirmRemove}
            />
          </GroupedList>
        ) : null}
      </FormScroll>
    </>
  );
}
