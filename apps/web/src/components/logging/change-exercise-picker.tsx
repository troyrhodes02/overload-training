"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { HelpButton } from "@/components/help/help-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { correctExerciseAction } from "@/app/(app)/log/actions";
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
} from "@overload/shared/exercises/taxonomy";
import {
  CORRECTION_COPY,
  changeExerciseConfirmation,
} from "@overload/shared/logging/corrections";
import type {
  CorrectionContextDto,
  SwapCandidate,
} from "@overload/shared/contracts/logging";
import { cn } from "@/lib/utils";

/**
 * Change exercise (OVE-319, design §6.5): the swap picker's muscle select and
 * search, for a card whose sets are already logged. Choosing an exercise asks
 * first (RD-8): the confirmation names both exercises and how many sets move,
 * and says they stay as logged. Only "Change exercise" saves; Cancel changes
 * nothing. Client island; calls correctExerciseAction.
 */
export function ChangeExercisePicker({
  context,
}: {
  context: CorrectionContextDto;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<SwapCandidate | null>(null);
  const [pending, startTransition] = useTransition();
  const [loading, startLoading] = useTransition();
  const [pendingMuscle, setPendingMuscle] = useState<string | null>(null);
  const shownMuscle =
    loading && pendingMuscle ? pendingMuscle : context.selectedMuscle;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? context.candidates.filter((c) => c.name.toLowerCase().includes(q))
      : context.candidates;
  }, [query, context.candidates]);

  const confirm = chosen
    ? changeExerciseConfirmation({
        from: context.currentExerciseName,
        to: chosen.name,
        sets: context.loggedSetCount,
      })
    : null;

  function changeMuscle(muscle: string) {
    setError(null);
    setPendingMuscle(muscle);
    const href =
      muscle === context.currentMuscle
        ? pathname
        : `${pathname}?muscle=${encodeURIComponent(muscle)}`;
    startLoading(() => router.replace(href, { scroll: false }));
  }

  function save(exerciseId: string) {
    setError(null);
    startTransition(async () => {
      const res = await correctExerciseAction({
        loggedExerciseId: context.loggedExerciseId,
        exerciseId,
      });
      setChosen(null);
      if (res.ok) {
        router.push(
          `/log/${context.loggedSessionId}?exercise=${context.loggedExerciseId}`,
        );
      } else setError(res.error.message);
    });
  }

  function choose(c: SwapCandidate) {
    // Nothing logged yet: nothing moves, so nothing to confirm.
    if (context.loggedSetCount === 0) save(c.id);
    else setChosen(c);
  }

  return (
    <section className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{CORRECTION_COPY.pickerTitle}</p>
          <p className="text-sm text-muted-foreground">
            {CORRECTION_COPY.instead(context.currentExerciseName)}
            {context.loggedSetCount > 0
              ? ` · ${CORRECTION_COPY.moves(context.loggedSetCount)}`
              : ""}
          </p>
        </div>
        {/* A5 CX3: what Correct does to the sets already logged. */}
        <HelpButton context="workout.correct" className="-mt-2 -mr-2" />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="change-muscle">Muscle group</Label>
        <Select
          value={shownMuscle}
          onValueChange={changeMuscle}
          disabled={pending}
        >
          <SelectTrigger id="change-muscle" className="h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MUSCLE_GROUPS.map((m) => (
              <SelectItem key={m} value={m}>
                {MUSCLE_GROUP_LABELS[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div
        className={cn("space-y-3 transition-opacity", loading && "opacity-60")}
        aria-busy={loading}
      >
        {context.candidates.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-4">
            <p className="text-sm">{CORRECTION_COPY.noMatches}</p>
          </div>
        ) : (
          <>
            <Input
              placeholder="Search exercises…"
              aria-label="Search exercises"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-11"
            />
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {filtered.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={pending || loading}
                    onClick={() => choose(c)}
                    className="flex min-h-14 w-full items-center gap-2 px-4 text-left text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
          </>
        )}
      </div>

      <AlertDialog
        open={chosen !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setChosen(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending} autoFocus>
              {confirm?.cancel}
            </AlertDialogCancel>
            <Button
              onClick={() => chosen && save(chosen.id)}
              disabled={pending}
            >
              {pending ? "Changing…" : confirm?.confirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
