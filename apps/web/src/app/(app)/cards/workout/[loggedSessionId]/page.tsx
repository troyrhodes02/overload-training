import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireAccount } from "@/lib/data/account";
import { getWorkoutCardSets } from "@/lib/cards/sources";
import { CardNotice } from "@/components/cards/card-notice";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { formatCardSet } from "@overload/shared/cards/content";

export const metadata = { title: "Choose a set · Overload" };

/** W3 — pick the one set a card shows (Pitch 28). Nothing is stored. */
export default async function ChooseSetPage({
  params,
}: {
  params: Promise<{ loggedSessionId: string }>;
}) {
  await connection();
  const account = await requireAccount();
  const { loggedSessionId } = await params;
  const result = await getWorkoutCardSets(account, loggedSessionId);
  if (result.kind === "not_found") notFound();
  const backHref = `/history/${loggedSessionId}`;
  if (result.kind === "not_eligible") {
    return (
      <CardNotice
        title={CARD_COPY.pickerTitle}
        text={CARD_COPY.notFinished}
        backHref={backHref}
        backLabel="Workout"
      />
    );
  }
  const workout = result.source;
  return (
    <section className="space-y-5">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground"
      >
        <ChevronLeft aria-hidden className="size-4" /> {workout.title}
      </Link>
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">{CARD_COPY.pickerTitle}</h1>
        <p className="text-sm text-muted-foreground">{CARD_COPY.pickerIntro}</p>
      </div>
      {workout.exercises.length === 0 ? (
        <p className="text-sm text-muted-foreground">{CARD_COPY.noSets}</p>
      ) : (
        workout.exercises.map((e) => (
          <div key={e.loggedExerciseId} className="space-y-2">
            <h2 className="text-sm font-semibold">{e.exerciseName}</h2>
            <ul className="divide-y divide-border rounded-lg border border-border bg-card text-sm tabular-nums">
              {e.sets.map((s) => (
                <li key={s.loggedSetId}>
                  <Link
                    href={`/cards/set/${s.loggedSetId}`}
                    className="flex min-h-11 items-center gap-3 px-4 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="flex-1 text-muted-foreground">
                      Set {s.setNumber}
                    </span>
                    <span>{formatCardSet(s.weightLbs, s.reps)}</span>
                    <ChevronRight
                      aria-hidden
                      className="size-4 text-muted-foreground"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
