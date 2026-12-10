import { useMemo, useRef, useState } from "react";
import { Alert, Modal, ScrollView, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import type { LoggedWorkoutDetailDto } from "@overload/shared/contracts/logging";
import {
  MUSCLE_GROUP_LABELS,
  type MuscleGroupValue,
} from "@overload/shared/exercises/taxonomy";
import {
  CORRECTION_COPY,
  EDIT_COPY,
  canAddDraftSet,
  nextDraftSetNumber,
} from "@overload/shared/logging/corrections";
import {
  buildEdits,
  initialDraft,
  isEdited,
  renumberNew,
  rowErrors,
  type DraftExercise,
  type DraftValues,
} from "@overload/shared/logging/workout-draft";
import { ApiError } from "../api/errors";
import { useIntentKey } from "../api/idempotency";
import {
  useAddExerciseCandidates,
  useCorrectionCandidates,
  useLoggedWorkout,
  useSaveWorkoutEdits,
} from "../api/training";
import { longDateLabel } from "../today/date";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { fontFamily, inputTextSize } from "../ui/theme";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { sheetAnimation, useReduceMotion } from "../ui/useReduceMotion";
import { HelpButton } from "../help/HelpButton";
import { headerActions } from "../ui/stackOptions";
import { ADD_CHIPS } from "./AddExerciseScreen";
import { ExerciseChoiceList, type ExerciseChoice } from "./ExerciseChoiceList";
import { changeFailureMessage } from "./messages";
import { RirPicker } from "./RirPicker";
import { muscleChips } from "./SwapScreen";
import { AddedTag } from "./AddedTag";

let keySeq = 0;
const newKey = () => `draft-${++keySeq}`;

type Picker =
  | { mode: "change"; key: string; loggedExerciseId: string }
  | { mode: "add" }
  | null;

type Failure = { conflict: true } | { conflict: false; message: string };

/**
 * Edit workout (Workout Corrections & Recovery, OVE-320, design §15): a
 * full-screen modal over a FINISHED workout's record, with swipe-to-dismiss
 * off so the draft can't be lost by a gesture (RD-24). Nothing is sent until
 * Save; the draft goes as one keyed POST the server applies as one change or
 * none. Cancel with changes asks first. Pickers are page sheets, so the draft
 * survives them. The draft rules are the web's (`workout-draft`).
 */
export function EditWorkoutScreen({
  loggedSessionId,
}: {
  loggedSessionId: string;
}) {
  const query = useLoggedWorkout(loggedSessionId);
  const detail = query.data?.detail;
  const close = useModalClose();
  const { spacing, colors } = useTheme();

  if (!detail || detail.finished === false) {
    return (
      <>
        <Stack.Screen
          options={{
            title: EDIT_COPY.editWorkout,
            ...headerActions({
              left: (
                <Button
                  label={EDIT_COPY.cancel}
                  variant="text"
                  onPress={close}
                />
              ),
            }),
          }}
        />
        <View
          style={{
            flex: 1,
            padding: spacing.lg,
            gap: spacing.lg,
            backgroundColor: colors.background,
          }}
        >
          {query.isError ? (
            <LoadErrorState
              error={query.error}
              subject="This workout"
              request={`GET /history/${loggedSessionId}`}
              byId
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : detail ? (
            <Text tone="muted">
              This workout is still in progress. Change it in the workout.
            </Text>
          ) : (
            <SkeletonCard rows={5} />
          )}
        </View>
      </>
    );
  }
  return (
    <Editor
      key={detail.loggedSessionId}
      detail={detail}
      onReload={async () => (await query.refetch()).data?.detail ?? null}
      close={close}
    />
  );
}

function Editor({
  detail,
  onReload,
  close,
}: {
  detail: LoggedWorkoutDetailDto;
  /** Reads the record again; resolves to the latest detail, if any. */
  onReload: () => Promise<LoggedWorkoutDetailDto | null>;
  close: () => void;
}) {
  const { colors, spacing } = useTheme();
  const [draft, setDraft] = useState(() => initialDraft(detail));
  const [picker, setPicker] = useState<Picker>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const save = useSaveWorkoutEdits();
  const sending = useRef(false);
  const edits = useMemo(() => buildEdits(draft), [draft]);
  // One save intent, one key: resending the same draft carries the same key.
  const key = useIntentKey(edits);
  const errors = useMemo(
    () => draft.map((ex) => ex.sets.map((_, i) => rowErrors(ex, i))),
    [draft],
  );
  const invalid = errors.some((rows) => rows.some((e) => e !== null));
  const dirty = edits.length > 0;
  const canSave = dirty && !invalid && !save.isPending;

  const update = (k: string, fn: (ex: DraftExercise) => DraftExercise) =>
    setDraft((d) => d.map((ex) => (ex.key === k ? fn(ex) : ex)));

  function setValue(k: string, setKey: string, patch: Partial<DraftValues>) {
    setFailure(null);
    update(k, (ex) => ({
      ...ex,
      sets: ex.sets.map((s) => (s.key === setKey ? { ...s, ...patch } : s)),
    }));
  }

  function addSet(k: string) {
    setFailure(null);
    update(k, (ex) => ({
      ...ex,
      sets: [
        ...ex.sets,
        {
          key: newKey(),
          loggedSetId: null,
          setNumber: nextDraftSetNumber(
            ex.plannedSets,
            ex.sets.map((s) => s.setNumber),
          ),
          weight: "",
          reps: "",
          rir: null,
          original: null,
        },
      ],
    }));
  }

  function removeSet(k: string, setKey: string) {
    setFailure(null);
    setDraft((d) =>
      d.flatMap((ex) => {
        if (ex.key !== k) return [ex];
        const sets = ex.sets.filter((s) => s.key !== setKey);
        if (ex.loggedExerciseId === null && sets.length === 0) return [];
        return [{ ...ex, sets: renumberNew({ ...ex, sets }) }];
      }),
    );
  }

  function choose(c: Choice, muscle: MuscleGroupValue | null) {
    setFailure(null);
    if (picker?.mode === "change") {
      update(picker.key, (ex) => ({
        ...ex,
        exerciseId: c.id,
        name: c.name,
        primaryMuscle: muscle ?? ex.primaryMuscle,
        requiresExternalWeight:
          c.requiresExternalWeight ?? ex.requiresExternalWeight,
        archived: false,
      }));
    } else if (picker?.mode === "add") {
      setDraft((d) => [
        ...d,
        {
          key: newKey(),
          loggedExerciseId: null,
          exerciseId: c.id,
          original: null,
          name: c.name,
          primaryMuscle: muscle,
          requiresExternalWeight: c.requiresExternalWeight ?? true,
          plannedSets: null,
          notDone: false,
          archived: false,
          // A3b: on a planned workout it's added to this workout only.
          added: detail.kind === "planned",
          sets: [
            {
              key: newKey(),
              loggedSetId: null,
              setNumber: 1,
              weight: "",
              reps: "",
              rir: null,
              original: null,
            },
          ],
        },
      ]);
    }
    setPicker(null);
  }

  function cancel() {
    if (!dirty) return close();
    Alert.alert(EDIT_COPY.discardTitle, EDIT_COPY.discardMessage, [
      { text: EDIT_COPY.keepEditing, style: "cancel" },
      { text: EDIT_COPY.discard, style: "destructive", onPress: close },
    ]);
  }

  async function submit() {
    // A synchronous guard: a second tap before the re-render sends nothing.
    if (!canSave || sending.current) return;
    sending.current = true;
    setFailure(null);
    try {
      await save.mutateAsync({
        loggedSessionId: detail.loggedSessionId,
        edits,
        key,
      });
      void haptic.light();
      close();
    } catch (error) {
      void haptic.warning();
      setFailure(
        // Only a set number taken since the editor opened means the workout
        // changed elsewhere; any other refusal says its own reason.
        error instanceof ApiError &&
          error.code === "conflict" &&
          error.details.setNumber
          ? { conflict: true }
          : {
              conflict: false,
              message: changeFailureMessage(error, "save your changes"),
            },
      );
    } finally {
      sending.current = false;
    }
  }

  // The draft starts over from the record as it is NOW (review finding 2),
  // so a set another device added is in it and Add set numbers past it.
  async function reload() {
    const latest = await onReload();
    setFailure(null);
    setDraft(initialDraft(latest ?? detail));
  }

  const shown = new Set(draft.map((ex) => ex.exerciseId));
  const changing =
    picker?.mode === "change"
      ? (draft.find((ex) => ex.key === picker.key) ?? null)
      : null;
  const savedSetsOf = (ex: DraftExercise) =>
    ex.sets.filter((s) => s.loggedSetId).length;

  const dateLine = [
    detail.sessionName,
    longDateLabel(detail.dateIso),
    detail.gymName,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Stack.Screen
        options={{
          title: EDIT_COPY.editWorkout,
          ...headerActions({
            left: (
              <Button
                label={EDIT_COPY.cancel}
                variant="text"
                disabled={save.isPending}
                accessibilityHint={
                  dirty ? "Asks before discarding your changes" : undefined
                }
                onPress={cancel}
              />
            ),
            right: (
              <Button
                label={save.isPending ? EDIT_COPY.saving : "Save"}
                variant="text"
                disabled={!canSave}
                accessibilityLabel={EDIT_COPY.save}
                onPress={() => void submit()}
              />
            ),
          }),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <Surface
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.xs,
            backgroundColor: colors.muted,
          }}
        >
          <View
            accessible
            accessibilityLabel={`${EDIT_COPY.editing(detail.sessionName, longDateLabel(detail.dateIso))}. ${EDIT_COPY.nothingUntilSave}`}
            style={{ flex: 1, gap: spacing.xxs }}
          >
            <View
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                alignItems: "center",
              }}
            >
              <Symbol name="pencil" size={14} color={colors.foreground} />
              <Text weight="medium" style={{ flexShrink: 1 }}>
                Editing {dateLine}
              </Text>
            </View>
            <Text size="sm" tone="muted">
              {EDIT_COPY.nothingUntilSave}
            </Text>
          </View>
          {/* A5 CX3: what Edit workout changes and what it never does. */}
          <View style={{ margin: -spacing.sm }}>
            <HelpButton context="history.editWorkout" place="page" />
          </View>
        </Surface>

        {failure ? (
          <View style={{ gap: spacing.sm }}>
            <Banner
              message={
                failure.conflict
                  ? EDIT_COPY.conflict
                  : /Nothing was saved\.?$/.test(failure.message)
                    ? failure.message
                    : `${failure.message} ${EDIT_COPY.nothingSaved}`
              }
            />
            {failure.conflict ? (
              <Button
                label={EDIT_COPY.reload}
                variant="secondary"
                onPress={() => void reload()}
              />
            ) : null}
          </View>
        ) : null}

        <View
          style={{ gap: spacing.lg, opacity: save.isPending ? 0.6 : 1 }}
          pointerEvents={save.isPending ? "none" : "auto"}
        >
          {draft.map((ex, exIndex) => (
            <ExerciseSection
              key={ex.key}
              ex={ex}
              errors={errors[exIndex] ?? []}
              onChange={() =>
                ex.loggedExerciseId &&
                setPicker({
                  mode: "change",
                  key: ex.key,
                  loggedExerciseId: ex.loggedExerciseId,
                })
              }
              onValue={(setKey, patch) => setValue(ex.key, setKey, patch)}
              onAddSet={() => addSet(ex.key)}
              onRemoveSet={(setKey) => removeSet(ex.key, setKey)}
            />
          ))}
          {/* Every workout (A3b): on a planned one, this workout only. */}
          <Button
            label={EDIT_COPY.addExercise}
            variant="secondary"
            onPress={() => setPicker({ mode: "add" })}
          />
          <Text size="xs" tone="muted" align="center">
            {EDIT_COPY.footerNote}
          </Text>
        </View>
      </ScrollView>

      <PickerSheet
        picker={picker}
        loggedSessionId={detail.loggedSessionId}
        changing={changing}
        movedSets={changing ? savedSetsOf(changing) : 0}
        exclude={shown}
        onClose={() => setPicker(null)}
        onChoose={choose}
      />
    </>
  );
}

function ExerciseSection({
  ex,
  errors,
  onChange,
  onValue,
  onAddSet,
  onRemoveSet,
}: {
  ex: DraftExercise;
  errors: (ReturnType<typeof rowErrors> | undefined)[];
  onChange: () => void;
  onValue: (setKey: string, patch: Partial<DraftValues>) => void;
  onAddSet: () => void;
  onRemoveSet: (setKey: string) => void;
}) {
  const { colors, spacing, radius } = useTheme();
  const changed =
    ex.original !== null && ex.exerciseId !== ex.original.exerciseId;
  const draftsOnNotDone = ex.notDone && ex.sets.some((s) => !s.loggedSetId);
  const field = {
    minHeight: 44,
    minWidth: 72,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    color: colors.foreground,
    backgroundColor: colors.card,
    fontFamily: fontFamily.regular,
    fontVariant: ["tabular-nums" as const],
    ...inputTextSize("base"),
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: spacing.sm,
          paddingHorizontal: spacing.xs,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          {/* A3b (design §5): added to this workout only. */}
          {ex.added ? <AddedTag /> : null}
          <Text weight="semibold" accessibilityRole="header">
            {[
              ex.name,
              ex.archived ? "archived" : null,
              ex.notDone && !draftsOnNotDone ? EDIT_COPY.notDone : null,
              ex.loggedExerciseId === null ? EDIT_COPY.newSet : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {changed && ex.original ? (
            <Text size="xs" tone="muted">
              {EDIT_COPY.changedFrom(ex.original.name)}
            </Text>
          ) : null}
        </View>
        {ex.loggedExerciseId !== null ? (
          <Button
            label="Change"
            variant="text"
            accessibilityLabel={`${CORRECTION_COPY.change}: ${ex.name}`}
            onPress={onChange}
          />
        ) : null}
      </View>
      <Surface style={{ gap: spacing.md }}>
        {ex.sets.map((s, i) => {
          const err = errors[i] ?? null;
          const edited = isEdited(s);
          return (
            <View key={s.key} style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                }}
              >
                <Text weight="medium" style={{ minWidth: 48 }}>
                  Set {s.setNumber}
                </Text>
                {ex.requiresExternalWeight ? (
                  <TextInput
                    value={s.weight}
                    onChangeText={(t) => onValue(s.key, { weight: t })}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    accessibilityLabel={`Set ${s.setNumber} weight in pounds`}
                    accessibilityHint={err?.weight}
                    style={{
                      ...field,
                      borderColor: err?.weight
                        ? colors.destructive
                        : colors.input,
                    }}
                  />
                ) : null}
                {ex.requiresExternalWeight ? (
                  <Text size="sm" tone="muted">
                    lb
                  </Text>
                ) : null}
                <TextInput
                  value={s.reps}
                  onChangeText={(t) => onValue(s.key, { reps: t })}
                  keyboardType="number-pad"
                  selectTextOnFocus
                  accessibilityLabel={`Set ${s.setNumber} reps`}
                  accessibilityHint={err?.reps}
                  style={{
                    ...field,
                    minWidth: 56,
                    borderColor: err?.reps ? colors.destructive : colors.input,
                  }}
                />
                <Text size="sm" tone="muted" style={{ flex: 1 }}>
                  {edited ? `reps · ${EDIT_COPY.edited}` : "reps"}
                  {!s.loggedSetId ? ` · ${EDIT_COPY.newSet}` : ""}
                </Text>
                {!s.loggedSetId ? (
                  <Button
                    label={EDIT_COPY.removeDraftSet}
                    variant="destructive-text"
                    accessibilityLabel={`Remove set ${s.setNumber}`}
                    onPress={() => onRemoveSet(s.key)}
                  />
                ) : null}
              </View>
              {err?.weight || err?.reps ? (
                <Text size="xs" style={{ color: colors.destructive }}>
                  {err.weight ?? err.reps}
                </Text>
              ) : null}
              <RirPicker
                setNumber={s.setNumber}
                value={s.rir}
                onChange={(rir) => onValue(s.key, { rir })}
              />
            </View>
          );
        })}
        {draftsOnNotDone ? (
          <Text size="xs" tone="muted">
            {EDIT_COPY.notDoneHint}
          </Text>
        ) : null}
        <Button
          label={EDIT_COPY.addSet}
          variant="text"
          accessibilityLabel={`${EDIT_COPY.addSet} to ${ex.name}`}
          disabled={
            !canAddDraftSet(
              ex.plannedSets,
              ex.sets.map((s) => s.setNumber),
            )
          }
          onPress={onAddSet}
        />
      </Surface>
    </View>
  );
}

type Choice = ExerciseChoice & { requiresExternalWeight?: boolean };

/**
 * Edit workout's pickers as page sheets over the editor (design §15): the
 * Change list (`correction-candidates`) or the Add list
 * (`exercise-candidates?purpose=edit`). Choosing only changes the draft.
 * Exercises already in the draft are not offered, and a section with sets
 * is offered only the same loading mode (RD-12).
 */
function PickerSheet({
  picker,
  loggedSessionId,
  changing,
  movedSets,
  exclude,
  onClose,
  onChoose,
}: {
  picker: Picker;
  loggedSessionId: string;
  changing: DraftExercise | null;
  movedSets: number;
  exclude: ReadonlySet<string>;
  onClose: () => void;
  onChoose: (c: Choice, muscle: MuscleGroupValue | null) => void;
}) {
  const { colors, spacing } = useTheme();
  const reduceMotion = useReduceMotion();
  const [muscle, setMuscle] = useState<MuscleGroupValue | null>(null);
  const open = picker !== null;
  // Each opening starts on the section's group: reset as the sheet closes.
  const dismiss = () => {
    setMuscle(null);
    onClose();
  };
  const changeId = picker?.mode === "change" ? picker.loggedExerciseId : "";
  const change = useCorrectionCandidates(changeId, muscle, {
    enabled: picker?.mode === "change",
  });
  const add = useAddExerciseCandidates(loggedSessionId, muscle, {
    purpose: "edit",
    enabled: picker?.mode === "add",
  });
  const query = picker?.mode === "add" ? add : change;
  const startMuscle =
    picker?.mode === "change"
      ? (change.data?.currentMuscle ?? changing?.primaryMuscle ?? null)
      : null;
  // The server lists from the SAVED workout, so it never offers the row's
  // own saved exercise: after a change in the draft, offer it back (review
  // finding 4), so a change can be undone without discarding the draft.
  const revert: Choice[] =
    changing?.original &&
    changing.original.exerciseId !== changing.exerciseId &&
    !exclude.has(changing.original.exerciseId)
      ? [
          {
            id: changing.original.exerciseId,
            name: changing.original.name,
            isFavorite: false,
            requiresExternalWeight: changing.original.requiresExternalWeight,
          },
        ]
      : [];
  const all = [
    ...revert,
    ...((query.data?.candidates ?? []) as Choice[]).filter(
      (c) => !revert.some((r) => r.id === c.id),
    ),
  ];
  const candidates = all.filter((c) => {
    if (exclude.has(c.id)) return false;
    if (
      changing &&
      changing.sets.length > 0 &&
      c.requiresExternalWeight !== undefined
    ) {
      return c.requiresExternalWeight === changing.requiresExternalWeight;
    }
    return true;
  });
  const chips: readonly string[] =
    picker?.mode === "change" && startMuscle
      ? muscleChips(startMuscle)
      : ADD_CHIPS.map((m) => m ?? "all");
  const selected =
    picker?.mode === "change"
      ? (muscle ?? startMuscle ?? "")
      : (muscle ?? "all");

  return (
    <Modal
      visible={open}
      animationType={sheetAnimation(reduceMotion)}
      presentationStyle="pageSheet"
      onRequestClose={dismiss}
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
          <Button label={EDIT_COPY.cancel} variant="text" onPress={dismiss} />
          <Text weight="semibold" accessibilityRole="header" numberOfLines={1}>
            {picker?.mode === "add"
              ? EDIT_COPY.addExercise
              : CORRECTION_COPY.pickerTitle}
          </Text>
          <View style={{ width: 64 }} />
        </View>
        {!query.data ? (
          <View style={{ padding: spacing.lg }}>
            {query.isError ? (
              <LoadErrorState
                error={query.error}
                subject="The exercise list"
                request={
                  picker?.mode === "add"
                    ? `GET /workouts/${loggedSessionId}/exercise-candidates?purpose=edit`
                    : `GET /logged-exercises/${changeId}/correction-candidates`
                }
                onRetry={() => void query.refetch()}
                retrying={query.isFetching}
              />
            ) : (
              <SkeletonCard rows={6} />
            )}
          </View>
        ) : (
          <ExerciseChoiceList<Choice>
            intro={
              changing ? (
                <View style={{ gap: spacing.xxs }}>
                  <Text weight="medium">
                    {CORRECTION_COPY.instead(changing.name)}
                  </Text>
                  {movedSets > 0 ? (
                    <Text size="sm" tone="muted">
                      {CORRECTION_COPY.moves(movedSets)}
                    </Text>
                  ) : null}
                </View>
              ) : (
                <Text tone="muted">
                  Choose an exercise to add to this workout.
                </Text>
              )
            }
            chips={chips}
            selected={selected}
            chipLabel={(m) =>
              m === "all"
                ? "All"
                : (MUSCLE_GROUP_LABELS[m as MuscleGroupValue] ?? m)
            }
            onSelectMuscle={(m) =>
              setMuscle(
                m === "all" || m === startMuscle
                  ? null
                  : (m as MuscleGroupValue),
              )
            }
            candidates={candidates}
            onChoose={(c) => {
              onChoose(
                c,
                picker?.mode === "change"
                  ? (muscle ?? startMuscle)
                  : (muscle ?? null),
              );
              setMuscle(null);
            }}
            dimmed={query.isPlaceholderData}
            emptyGroup={{ title: CORRECTION_COPY.noMatches }}
            hint="Changes your draft; nothing is saved until you save"
          />
        )}
      </View>
    </Modal>
  );
}
