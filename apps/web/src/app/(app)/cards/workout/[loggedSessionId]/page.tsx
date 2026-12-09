import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireAccount } from "@/lib/data/account";
import { getWorkoutCardSets } from "@/lib/cards/sources";
import { CardNotice } from "@/components/cards/card-notice";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { formatCardSet } from "@overload/shared/cards/content";
import { LayeredCard } from "@/components/layered/card";
import { GroupedList, Row } from "@/components/layered/grouped-list";
import { BACK_LINK, TITLE } from "@/components/cards/card-classes";

export const metadata = { title: "Choose a set · Overload" };

/**
 * W3 — pick the one set a card shows (Pitch 28). Nothing is stored. The
 * iPhone summary's and the web summary's Make a progress card land here
 * (A4 design §10); restyled in Layered only (RD-A4-31).
 */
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
    <section className="grid gap-4">
      <div className="grid gap-1">
        <Link href={backHref} className={BACK_LINK}>
          <ChevronLeft aria-hidden className="size-4" /> {workout.title}
        </Link>
        <h1 className={TITLE}>{CARD_COPY.pickerTitle}</h1>
        <p className="text-[15px] leading-[21px] text-text-secondary">
          {CARD_COPY.pickerIntro}
        </p>
      </div>
      {workout.exercises.length === 0 ? (
        <LayeredCard>
          <p className="text-[15px] leading-[21px] text-text-secondary">
            {CARD_COPY.noSets}
          </p>
        </LayeredCard>
      ) : (
        workout.exercises.map((e) => (
          <div key={e.loggedExerciseId} className="grid gap-1.5">
            <h2 className="px-1 text-[17px] leading-[22px] font-semibold">
              {e.exerciseName}
            </h2>
            <GroupedList label={e.exerciseName}>
              {e.sets.map((s) => (
                <Row
                  key={s.loggedSetId}
                  href={`/cards/set/${s.loggedSetId}`}
                  title={`Set ${s.setNumber}`}
                  titleClassName="font-medium text-text-secondary"
                  trail={
                    <span className="text-[15px] font-semibold tabular-nums">
                      {formatCardSet(s.weightLbs, s.reps)}
                    </span>
                  }
                />
              ))}
            </GroupedList>
          </div>
        ))
      )}
    </section>
  );
}
