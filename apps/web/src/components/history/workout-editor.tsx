"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, PencilLine, Plus, Star } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RirPicker } from "@/components/logging/rir-picker";
import { saveWorkoutEditsAction } from "@/app/(app)/history/actions";
import type { EditCandidate } from "@/lib/logging/corrections";
import { cn } from "@/lib/utils";
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  type MuscleGroupValue,
} from "@overload/shared/exercises/taxonomy";
import type { LoggedWorkoutDetailDto } from "@overload/shared/contracts/logging";
import type { WorkoutEdit } from "@overload/shared/contracts/requests";
import {
  CORRECTION_COPY,
  EDIT_COPY,
  nextDraftSetNumber,
} from "@overload/shared/logging/corrections";
import { checkLoggedReps } from "@overload/shared/logging/reps";
import { checkWeightLbs } from "@overload/shared/logging/weight";

/**
 * Edit workout (Workout Corrections & Recovery, OVE-320, design §6.6): a
 * finished workout's draft. Nothing is written until Save changes, which
 * sends the whole draft as one list of edits the server applies as one
 * change or not at all. Cancel discards it. Saved sets have no remove
 * (nothing is deleted); a new, unsaved row can be removed. The pickers
 * filter the server-rendered candidate list, so there is no client fetch.
 */

type Values = { weight: string; reps: string; rir: number | null };
export type DraftSet = Values & {
  key: string;
  loggedSetId: string | null;
  setNumber: number;
  original: Values | null;
};
export type DraftExercise = {
  key: string;
  /** Null for an exercise added in this draft (Wing-It only). */
  loggedExerciseId: string | null;
  exerciseId: string;
  /** What it was when the page loaded; null for an added one. */
  original: { exerciseId: string; name: string } | null;
  name: string;
  primaryMuscle: MuscleGroupValue | null;
  requiresExternalWeight: boolean;
  /** Null for an open-ended (Wing-It) exercise. */
  plannedSets: number | null;
  notDone: boolean;
  archived: boolean;
  sets: DraftSet[];
};

type RowErrors = { weight?: string; reps?: string; row?: string };

const asNumber = (v: string) => (v.trim() === "" ? Number.NaN : Number(v));
const blank = (s: Values) => s.weight.trim() === "" && s.reps.trim() === "";
const sameWeight = (a: string, b: string) =>
  a.trim() === "" && b.trim() === "" ? true : asNumber(a) === asNumber(b);
const sameValues = (a: Values, b: Values) =>
  sameWeight(a.weight, b.weight) &&
  asNumber(a.reps) === asNumber(b.reps) &&
  a.rir === b.rir;

/** The draft as the page loaded it. */
export function initialDraft(detail: LoggedWorkoutDetailDto): DraftExercise[] {
  return detail.exercises.map((ex) => ({
    key: ex.loggedExerciseId,
    loggedExerciseId: ex.loggedExerciseId,
    exerciseId: ex.exerciseId,
    original: { exerciseId: ex.exerciseId, name: ex.performedName },
    name: ex.performedName,
    primaryMuscle: ex.primaryMuscle ?? null,
    requiresExternalWeight: ex.requiresExternalWeight,
    plannedSets: ex.openEnded ? null : ex.plannedSets,
    notDone: ex.skipped,
    archived: ex.archived,
    sets: ex.sets.map((s) => {
      const values = {
        weight: s.weightLbs === null ? "" : String(s.weightLbs),
        reps: String(s.reps),
        rir: s.rir,
      };
      return {
        key: s.loggedSetId,
        loggedSetId: s.loggedSetId,
        setNumber: s.setNumber,
        ...values,
        original: values,
      };
    }),
  }));
}

function isEdited(s: DraftSet): boolean {
  return s.original !== null && !sameValues(s, s.original);
}

/** A new row left empty after the last filled one is simply not saved. */
function ignoredBlank(ex: DraftExercise, i: number): boolean {
  const s = ex.sets[i]!;
  if (s.loggedSetId || !blank(s)) return false;
  return ex.sets.slice(i + 1).every((t) => !t.loggedSetId && blank(t));
}

/** The shared field rules, for a new or changed row (design §6.6). */
export function rowErrors(ex: DraftExercise, i: number): RowErrors | null {
  const s = ex.sets[i]!;
  if (s.loggedSetId && !isEdited(s)) return null;
  if (ignoredBlank(ex, i)) return null;
  const errors: RowErrors = {};
  if (ex.requiresExternalWeight) {
    const w = checkWeightLbs(asNumber(s.weight));
    if (!w.ok) errors.weight = w.message;
  }
  const r = checkLoggedReps(asNumber(s.reps));
  if (!r.ok) errors.reps = r.message;
  return Object.keys(errors).length > 0 ? errors : null;
}

/** The draft as the edits Save changes sends (spec §8). */
export function buildEdits(draft: DraftExercise[]): WorkoutEdit[] {
  const edits: WorkoutEdit[] = [];
  const values = (ex: DraftExercise, s: DraftSet) => ({
    weightLbs: ex.requiresExternalWeight ? asNumber(s.weight) : null,
    reps: asNumber(s.reps),
    rir: s.rir,
  });
  for (const ex of draft) {
    const filled = ex.sets.filter(
      (s, i) => !s.loggedSetId && !ignoredBlank(ex, i),
    );
    if (ex.loggedExerciseId === null) {
      if (filled.length === 0) continue; // an added exercise left empty
      edits.push({ kind: "add_exercise", exerciseId: ex.exerciseId });
      for (const s of filled) {
        edits.push({
          kind: "add_set",
          exerciseId: ex.exerciseId,
          setNumber: s.setNumber,
          ...values(ex, s),
        });
      }
      continue;
    }
    if (ex.original && ex.exerciseId !== ex.original.exerciseId) {
      edits.push({
        kind: "change_exercise",
        loggedExerciseId: ex.loggedExerciseId,
        exerciseId: ex.exerciseId,
      });
    }
    for (const s of ex.sets) {
      if (s.loggedSetId && isEdited(s)) {
        edits.push({
          kind: "edit_set",
          loggedSetId: s.loggedSetId,
          ...values(ex, s),
        });
      }
    }
    for (const s of filled) {
      edits.push({
        kind: "add_set",
        loggedExerciseId: ex.loggedExerciseId,
        setNumber: s.setNumber,
        ...values(ex, s),
      });
    }
  }
  return edits;
}

/** New rows numbered in order after a removal, so the draft never has a gap. */
function renumberNew(ex: DraftExercise): DraftSet[] {
  const taken = ex.sets.filter((s) => s.loggedSetId).map((s) => s.setNumber);
  return ex.sets.map((s) => {
    if (s.loggedSetId) return s;
    const n = nextDraftSetNumber(ex.plannedSets, taken);
    taken.push(n);
    return { ...s, setNumber: n };
  });
}

let keySeq = 0;
const newKey = () => `draft-${++keySeq}`;

type Picker = { mode: "change"; key: string } | { mode: "add" } | null;

export function WorkoutEditor({
  detail,
  candidates,
}: {
  detail: LoggedWorkoutDetailDto;
  candidates: EditCandidate[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => initialDraft(detail));
  const [picker, setPicker] = useState<Picker>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [failure, setFailure] = useState<
    { conflict: true } | { conflict: false; message: string } | null
  >(null);
  const [pending, startTransition] = useTransition();
  const leaving = useRef(false);
  const wingIt = detail.kind === "wing_it";
  const backHref = `/history/${detail.loggedSessionId}`;

  const edits = useMemo(() => buildEdits(draft), [draft]);
  const errors = useMemo(
    () => draft.map((ex) => ex.sets.map((_, i) => rowErrors(ex, i))),
    [draft],
  );
  const invalid = errors.some((rows) => rows.some((e) => e !== null));
  const dirty = edits.length > 0;
  const canSave = dirty && !invalid && !pending;

  // Leaving with unsaved changes by the browser asks first (design §6.6).
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (leaving.current) return;
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (key: string, fn: (ex: DraftExercise) => DraftExercise) =>
    setDraft((d) => d.map((ex) => (ex.key === key ? fn(ex) : ex)));

  function setValue(key: string, setKey: string, patch: Partial<Values>) {
    setFailure(null);
    update(key, (ex) => ({
      ...ex,
      sets: ex.sets.map((s) => (s.key === setKey ? { ...s, ...patch } : s)),
    }));
  }

  function addSet(key: string) {
    setFailure(null);
    update(key, (ex) => ({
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

  function removeSet(key: string, setKey: string) {
    setFailure(null);
    setDraft((d) =>
      d.flatMap((ex) => {
        if (ex.key !== key) return [ex];
        const sets = ex.sets.filter((s) => s.key !== setKey);
        // An added exercise with no row left is no longer part of the draft.
        if (ex.loggedExerciseId === null && sets.length === 0) return [];
        return [{ ...ex, sets: renumberNew({ ...ex, sets }) }];
      }),
    );
  }

  function choose(c: EditCandidate) {
    setFailure(null);
    if (picker?.mode === "change") {
      update(picker.key, (ex) => ({
        ...ex,
        exerciseId: c.id,
        name: c.name,
        primaryMuscle: c.primaryMuscle,
        requiresExternalWeight: c.requiresExternalWeight,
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
          primaryMuscle: c.primaryMuscle,
          requiresExternalWeight: c.requiresExternalWeight,
          plannedSets: null,
          notDone: false,
          archived: false,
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

  function leave() {
    leaving.current = true;
    router.push(backHref);
  }

  function requestLeave() {
    if (dirty) setDiscardOpen(true);
    else leave();
  }

  function save() {
    if (!canSave) return;
    setFailure(null);
    startTransition(async () => {
      const res = await saveWorkoutEditsAction({
        loggedSessionId: detail.loggedSessionId,
        edits,
      });
      if (res.ok) {
        leaving.current = true;
        router.push(`${backHref}?saved=1`);
        return;
      }
      setFailure(
        res.error.code === "conflict"
          ? { conflict: true }
          : { conflict: false, message: res.error.message },
      );
    });
  }

  function reload() {
    leaving.current = true;
    window.location.reload();
  }

  // What a picker may offer: not an exercise already shown in the draft,
  // and for a section with sets, only the same loading mode (RD-12).
  const shown = new Set(draft.map((ex) => ex.exerciseId));
  const changing =
    picker?.mode === "change"
      ? (draft.find((ex) => ex.key === picker.key) ?? null)
      : null;
  const pickable = candidates.filter((c) => {
    if (shown.has(c.id)) return false;
    if (changing && changing.sets.length > 0) {
      return c.requiresExternalWeight === changing.requiresExternalWeight;
    }
    return true;
  });
  const savedSetsOf = (ex: DraftExercise) =>
    ex.sets.filter((s) => s.loggedSetId).length;

  const headerLine = [detail.sessionName, detail.dateLabel, detail.gymName]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="space-y-3 pb-24 md:pb-0">
      <button
        type="button"
        onClick={requestLeave}
        className="flex items-center text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-4" /> Back to workout
      </button>

      <div
        className="rounded-lg border border-border bg-card p-4"
        aria-label={`${EDIT_COPY.editing(detail.sessionName, detail.dateLabel)}. ${EDIT_COPY.nothingUntilSave}`}
      >
        <p className="flex items-center gap-2 text-sm font-medium">
          <PencilLine aria-hidden className="size-4" />
          Editing {headerLine}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {EDIT_COPY.nothingUntilSave}
        </p>
      </div>

      {failure ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription className="space-y-2">
            <p>
              {failure.conflict
                ? EDIT_COPY.conflict
                : /Nothing was saved\.?$/.test(failure.message)
                  ? failure.message
                  : `${failure.message} ${EDIT_COPY.nothingSaved}`}
            </p>
            {failure.conflict ? (
              <Button variant="outline" size="sm" onClick={reload}>
                {EDIT_COPY.reload}
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <div
        className={cn("space-y-3", pending && "pointer-events-none opacity-70")}
        aria-busy={pending}
        inert={pending}
      >
        {draft.map((ex, exIndex) => {
          const changed =
            ex.original !== null && ex.exerciseId !== ex.original.exerciseId;
          const draftsOnNotDone =
            ex.notDone && ex.sets.some((s) => !s.loggedSetId);
          return (
            <div
              key={ex.key}
              className="rounded-lg border border-border bg-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {ex.name}
                    {ex.archived ? (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · archived
                      </span>
                    ) : null}
                    {ex.notDone && !draftsOnNotDone ? (
                      <span className="font-normal text-muted-foreground">
                        {` · ${EDIT_COPY.notDone}`}
                      </span>
                    ) : null}
                    {ex.loggedExerciseId === null ? (
                      <span className="font-normal text-muted-foreground">
                        {` · ${EDIT_COPY.newSet}`}
                      </span>
                    ) : null}
                  </p>
                  {changed && ex.original ? (
                    <p className="text-xs text-muted-foreground">
                      {EDIT_COPY.changedFrom(ex.original.name)}
                    </p>
                  ) : null}
                </div>
                {ex.loggedExerciseId !== null ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 shrink-0"
                    onClick={() => setPicker({ mode: "change", key: ex.key })}
                  >
                    {CORRECTION_COPY.change}
                  </Button>
                ) : null}
              </div>

              <div className="mt-3 space-y-3">
                {ex.sets.map((s, i) => {
                  const err = errors[exIndex]?.[i] ?? null;
                  const edited = isEdited(s);
                  const extra =
                    ex.plannedSets !== null && s.setNumber > ex.plannedSets;
                  const id = `${ex.key}-${s.key}`;
                  return (
                    <div key={s.key} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium tabular-nums">
                          Set {s.setNumber}
                          {extra ? (
                            <span className="font-normal text-muted-foreground">
                              {" "}
                              · extra
                            </span>
                          ) : null}
                          {edited ? (
                            <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                              <span
                                aria-hidden
                                className="size-1.5 rounded-full bg-primary"
                              />
                              {EDIT_COPY.edited}
                            </span>
                          ) : null}
                          {!s.loggedSetId ? (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              {EDIT_COPY.newSet}
                            </span>
                          ) : null}
                        </span>
                        {!s.loggedSetId ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-9 text-muted-foreground"
                            onClick={() => removeSet(ex.key, s.key)}
                            aria-label={`Remove set ${s.setNumber}`}
                          >
                            {EDIT_COPY.removeDraftSet}
                          </Button>
                        ) : null}
                      </div>
                      <div className="flex items-start gap-2">
                        {ex.requiresExternalWeight ? (
                          <div className="flex-1 space-y-1">
                            <Label htmlFor={`${id}-w`} className="sr-only">
                              Set {s.setNumber} weight in pounds
                            </Label>
                            <div className="flex items-center gap-1.5">
                              <Input
                                id={`${id}-w`}
                                inputMode="decimal"
                                value={s.weight}
                                aria-invalid={err?.weight ? true : undefined}
                                onChange={(e) =>
                                  setValue(ex.key, s.key, {
                                    weight: e.target.value,
                                  })
                                }
                                className="h-11 tabular-nums"
                              />
                              <span className="text-sm text-muted-foreground">
                                lbs
                              </span>
                            </div>
                            {err?.weight ? (
                              <p className="text-xs text-destructive">
                                {err.weight}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                        <div className="flex-1 space-y-1">
                          <Label htmlFor={`${id}-r`} className="sr-only">
                            Set {s.setNumber} reps
                          </Label>
                          <div className="flex items-center gap-1.5">
                            <Input
                              id={`${id}-r`}
                              inputMode="numeric"
                              value={s.reps}
                              aria-invalid={err?.reps ? true : undefined}
                              onChange={(e) =>
                                setValue(ex.key, s.key, {
                                  reps: e.target.value,
                                })
                              }
                              className="h-11 tabular-nums"
                            />
                            <span className="text-sm text-muted-foreground">
                              reps
                            </span>
                          </div>
                          {err?.reps ? (
                            <p className="text-xs text-destructive">
                              {err.reps}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <RirPicker
                        value={s.rir}
                        onChange={(rir) => setValue(ex.key, s.key, { rir })}
                        label={`Set ${s.setNumber} RIR`}
                      />
                    </div>
                  );
                })}
                {draftsOnNotDone ? (
                  <p className="text-xs text-muted-foreground">
                    {EDIT_COPY.notDoneHint}
                  </p>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-11 px-0 text-primary"
                  onClick={() => addSet(ex.key)}
                >
                  <Plus aria-hidden className="size-4" /> {EDIT_COPY.addSet}
                </Button>
              </div>
            </div>
          );
        })}

        {wingIt ? (
          <Button
            variant="outline"
            className="h-11 w-full"
            onClick={() => setPicker({ mode: "add" })}
          >
            <Plus aria-hidden className="size-4" /> {EDIT_COPY.addExercise}
          </Button>
        ) : null}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 flex gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0 md:pt-2 md:backdrop-blur-none">
        <Button
          variant="outline"
          className="h-11 flex-1"
          disabled={pending}
          onClick={requestLeave}
        >
          {EDIT_COPY.cancel}
        </Button>
        <Button className="h-11 flex-1" disabled={!canSave} onClick={save}>
          {pending ? EDIT_COPY.saving : EDIT_COPY.save}
        </Button>
      </div>

      <ExerciseChoiceDialog
        open={picker !== null}
        onOpenChange={(open) => {
          if (!open) setPicker(null);
        }}
        title={
          picker?.mode === "add"
            ? EDIT_COPY.addExercise
            : CORRECTION_COPY.pickerTitle
        }
        description={
          changing
            ? [
                CORRECTION_COPY.instead(changing.name),
                savedSetsOf(changing) > 0
                  ? CORRECTION_COPY.moves(savedSetsOf(changing))
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")
            : "Choose an exercise to add to this workout."
        }
        initialMuscle={changing?.primaryMuscle ?? "all"}
        candidates={pickable}
        onChoose={choose}
      />

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle>{EDIT_COPY.discardTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {EDIT_COPY.discardMessage}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel autoFocus>
              {EDIT_COPY.keepEditing}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={leave}
            >
              {EDIT_COPY.discard}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

/**
 * Edit workout's picker (design §6.6): the muscle select, a search box, and
 * the list, over the server-rendered candidates. Choosing only changes the
 * draft; the Save is the confirmation.
 */
function ExerciseChoiceDialog({
  open,
  onOpenChange,
  title,
  description,
  initialMuscle,
  candidates,
  onChoose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  initialMuscle: MuscleGroupValue | "all";
  candidates: EditCandidate[];
  onChoose: (c: EditCandidate) => void;
}) {
  const [muscle, setMuscle] = useState<string>(initialMuscle);
  const [query, setQuery] = useState("");
  // Each opening starts on the section's group with an empty search.
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  if (open && openedWith !== initialMuscle) {
    setOpenedWith(initialMuscle);
    setMuscle(initialMuscle);
    setQuery("");
  }
  if (!open && openedWith !== null) setOpenedWith(null);

  const q = query.trim().toLowerCase();
  const inGroup = candidates.filter(
    (c) => muscle === "all" || c.primaryMuscle === muscle,
  );
  const shownList = q
    ? inGroup.filter((c) => c.name.toLowerCase().includes(q))
    : inGroup;
  const ordered = [
    ...shownList.filter((c) => c.isFavorite),
    ...shownList.filter((c) => !c.isFavorite),
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="edit-picker-muscle">Muscle group</Label>
            <Select value={muscle} onValueChange={setMuscle}>
              <SelectTrigger id="edit-picker-muscle" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All muscle groups</SelectItem>
                {MUSCLE_GROUPS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {MUSCLE_GROUP_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {inGroup.length === 0 ? (
            <p className="rounded-lg border border-border p-4 text-sm">
              {CORRECTION_COPY.noMatches}
            </p>
          ) : (
            <>
              <Input
                placeholder="Search exercises…"
                aria-label="Search exercises"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-11"
              />
              {ordered.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No exercises match “{query.trim()}”.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {ordered.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => onChoose(c)}
                        className="flex min-h-12 w-full items-center gap-2 px-4 text-left text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <span className="w-4 text-muted-foreground">
                          {c.isFavorite ? (
                            <Star className="size-3.5" aria-label="Favorite" />
                          ) : null}
                        </span>
                        {c.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
