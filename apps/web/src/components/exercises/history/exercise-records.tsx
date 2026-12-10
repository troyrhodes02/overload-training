import type {
  ExerciseRecordsDto,
  RecordSetDto,
} from "@overload/shared/progression/history-types";
import { ChevronRight } from "lucide-react";
import { formatLoad } from "@overload/shared/progression/history-format";
import { RecordTile } from "@/components/layered/record-tile";

/**
 * The records of one scope (Exercise History design §4.3; Overload 2.0 A4
 * design §6 H5, RD-A4-10): four record tiles — Best set, Best e1RM (an
 * estimate, and says so), Heaviest weight, and Rep records as a count with
 * its load range — then "All rep records" for the full frontier table. A
 * record is never a reward: no tag colour, badge or "new" marker (AC-3). On
 * Free the withheld tiles say "Part of Pro" and render no number. Tiles sit
 * two across, four across from 1024 px.
 *
 * A tile is locked only from a resolved read, where a null Best e1RM or Rep
 * records means withheld (RD-A6-6). With `planUnknown` (Overload 2.0 A6,
 * RD-A6-48) the plan was never checked, so neither Pro tile is drawn: Best
 * set and Heaviest weight stay, and nothing reads "Part of Pro".
 */
export function ExerciseRecords({
  records,
  scopeName,
  planUnknown = false,
}: {
  records: ExerciseRecordsDto;
  /** The gym, for a machine or cable; null otherwise. */
  scopeName: string | null;
  /** The page could not check the plan: no Pro tile is drawn (RD-A6-48). */
  planUnknown?: boolean;
}) {
  const heading = (
    <h2
      id="records-heading"
      className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
    >
      Records
      {scopeName ? <span> · {scopeName}</span> : null}
    </h2>
  );
  const footnote = (
    <p className="px-1 text-[13px] text-text-secondary">
      Working sets of finished workouts. Deload weeks don&apos;t count.
    </p>
  );

  if (records.kind === "bodyweight") {
    return (
      <section aria-labelledby="records-heading" className="grid gap-2">
        {heading}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <RecordTile
            label="Most reps in a set"
            value={records.mostReps.reps}
            unit="reps"
            note={records.mostReps.dateLabel}
            spoken={`Most reps in a set, ${records.mostReps.reps} reps, ${records.mostReps.dateLabel}`}
          />
        </div>
        {footnote}
      </section>
    );
  }

  const { bestSet, heaviest, bestE1rm, repRecords } = records;
  const loads = repRecords?.map((r) => r.weightLbs) ?? [];
  const range =
    loads.length === 0
      ? null
      : Math.min(...loads) === Math.max(...loads)
        ? `at ${formatLoad(loads[0])} lb`
        : `${formatLoad(Math.min(...loads))}–${formatLoad(Math.max(...loads))} lb`;
  return (
    <section aria-labelledby="records-heading" className="grid gap-2">
      {heading}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <RecordTile
          label="Best set"
          value={<SetText set={bestSet} />}
          unit="lb"
          note={bestSet.dateLabel}
          spoken={`Best set, ${formatLoad(bestSet.weightLbs)} pounds for ${bestSet.reps}, ${bestSet.dateLabel}`}
        />
        {planUnknown ? null : (
          <RecordTile
            label="Best e1RM · estimate"
            locked={bestE1rm === null}
            value={bestE1rm ?? undefined}
            unit="lb"
            note={
              <>
                from <SetText set={bestSet} />
              </>
            }
            spoken={`Best e1RM, an estimate, ${bestE1rm} pounds, from ${formatLoad(bestSet.weightLbs)} for ${bestSet.reps}`}
          />
        )}
        <RecordTile
          label="Heaviest weight"
          value={<SetText set={heaviest} />}
          note={heaviest.dateLabel}
          spoken={`Heaviest weight, ${formatLoad(heaviest.weightLbs)} pounds for ${heaviest.reps}, ${heaviest.dateLabel}`}
        />
        {planUnknown ? null : (
          <RecordTile
            label="Rep records"
            locked={repRecords === null}
            value={repRecords?.length}
            note={range}
            spoken={`Rep records, ${repRecords?.length ?? 0}${range ? `, ${range}` : ""}`}
          />
        )}
      </div>
      {/* The rep-record frontier is Pro (null when withheld on Free). */}
      {!planUnknown && repRecords !== null && repRecords.length > 0 ? (
        <details className="layered-card group rounded-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-[15px] font-semibold text-accent-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            All rep records
            <ChevronRight
              aria-hidden
              className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none"
            />
          </summary>
          <div className="px-4 pb-3">
            <table className="w-full text-[15px] tabular-nums">
              <caption className="pb-1 text-left text-[13px] text-text-secondary">
                Rep records · most reps at this weight or heavier
              </caption>
              <thead>
                <tr className="text-[13px] text-text-secondary">
                  <th scope="col" className="pb-0.5 text-left font-normal">
                    Weight
                  </th>
                  <th scope="col" className="pb-0.5 text-right font-normal">
                    Reps
                  </th>
                  <th scope="col" className="pb-0.5 text-right font-normal">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody>
                {repRecords.map((r) => (
                  <tr
                    key={`${r.weightLbs}-${r.reps}`}
                    className="border-t border-edge"
                  >
                    <td className="py-2">{formatLoad(r.weightLbs)} lb</td>
                    <td className="py-2 text-right">{r.reps}</td>
                    <td className="py-2 text-right text-[13px] text-text-secondary">
                      {r.dateLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
      {footnote}
    </section>
  );
}

function SetText({ set }: { set: RecordSetDto }) {
  return (
    <>
      {formatLoad(set.weightLbs)} × {set.reps}
    </>
  );
}
