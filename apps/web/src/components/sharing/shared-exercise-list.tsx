import { muscleGroupLabel } from "@overload/shared/exercises/taxonomy";
import {
  sharedRowLabel,
  sharedSchemeLine,
} from "@overload/shared/sharing/copy";
import type { SharedExerciseDto } from "@overload/shared/contracts/sharing";

/** Pitch 27: a shared workout's exercises, in order (preview.tsx ExerciseList). */
export function SharedExerciseList({
  exercises,
}: {
  exercises: SharedExerciseDto[];
}) {
  return (
    <ol className="layered-card divide-y divide-edge overflow-hidden rounded-card">
      {exercises.map((e) => (
        <li
          key={e.position}
          aria-label={sharedRowLabel(e)}
          className="flex items-start gap-3 px-4 py-3"
        >
          <span
            aria-hidden
            className="w-5 pt-0.5 text-right text-[13px] leading-[21px] text-text-secondary tabular-nums"
          >
            {e.position}
          </span>
          <div aria-hidden className="min-w-0 flex-1">
            <p className="text-[15px] leading-[21px] font-semibold">{e.name}</p>
            <p className="text-[13px] leading-[18px] text-text-secondary">
              {muscleGroupLabel(e.primaryMuscle)}
              {e.custom ? " · Custom" : ""}
              {e.available ? "" : " · Not available"}
            </p>
          </div>
          <span
            aria-hidden
            className="pt-0.5 text-[15px] leading-[21px] font-medium text-text-secondary tabular-nums"
          >
            {sharedSchemeLine(e)}
          </span>
        </li>
      ))}
    </ol>
  );
}
