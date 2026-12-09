import type { ExerciseListItemDto } from "@/lib/exercises/queries";
import { GOALS_COPY } from "@overload/shared/goals/goal-card";
import { ExerciseThumb } from "@/components/exercises/exercise-thumb";
import { GroupedList, Row } from "@/components/layered/grouped-list";
import { Tag } from "@/components/layered/tag";

/**
 * Library results for "New goal — pick the lift" (design Screen 2; Overload
 * 2.0 A4 design.md G2): Layered rows (active exercises only; imported and
 * custom alike). An exercise that already has an active goal carries the
 * "Goal set" tag and links to THAT goal — a second active goal is never
 * offered (R6).
 */
export function GoalExercisePicker({
  items,
  activeGoalByExercise,
}: {
  items: ExerciseListItemDto[];
  activeGoalByExercise: Map<string, string>;
}) {
  return (
    <GroupedList label="Exercises">
      {items.map((e) => {
        const goalId = activeGoalByExercise.get(e.id);
        const meta = `${e.primaryMuscleLabel} · ${e.equipmentLabel}`;
        return (
          <Row
            key={e.id}
            href={goalId ? `/goals/${goalId}` : `/goals/new/${e.id}`}
            lead={<ExerciseThumb name={e.name} imageUrl={e.imageUrl} />}
            title={
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{e.name}</span>
                {e.isCustom ? <Tag>Custom</Tag> : null}
              </span>
            }
            subtitle={meta}
            label={[
              e.name,
              e.isCustom ? "custom" : null,
              meta,
              goalId ? GOALS_COPY.goalSet : null,
            ]
              .filter(Boolean)
              .join(", ")}
            trail={goalId ? <Tag>{GOALS_COPY.goalSet}</Tag> : undefined}
            chevron={!goalId}
          />
        );
      })}
    </GroupedList>
  );
}
