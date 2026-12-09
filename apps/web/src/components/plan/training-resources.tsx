import { BuildingComplex, Dumbbell } from "lucide-react";
import { PLAN_ROOT_COPY } from "@overload/shared/plan/plan-root";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { tourAnchor } from "@/lib/tour/steps";

/**
 * Plan → Training resources (Overload 2.0 A2, design.md §6; A4 P1,
 * `p3p-plan-*`): Exercises and Gyms moved out of the top-level navigation and
 * live here, as rows with their icon tiles. Plan library is this page, so it
 * is not repeated. Their URLs are unchanged.
 */
export function TrainingResources() {
  const rows = [
    {
      href: "/exercises",
      label: PLAN_ROOT_COPY.exercises,
      hint: PLAN_ROOT_COPY.exercisesSubtitle,
      icon: Dumbbell,
    },
    {
      href: "/gyms",
      label: PLAN_ROOT_COPY.gyms,
      hint: PLAN_ROOT_COPY.gymsSubtitle,
      icon: BuildingComplex,
    },
  ];
  return (
    <section
      aria-labelledby="training-resources"
      className="space-y-2"
      {...tourAnchor("plan-resources")}
    >
      <h2
        id="training-resources"
        className="text-[12px] leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
      >
        {PLAN_ROOT_COPY.trainingResources}
      </h2>
      <GroupedList>
        {rows.map((r) => (
          <Row
            key={r.href}
            href={r.href}
            lead={<IconTile icon={r.icon} />}
            title={r.label}
            subtitle={r.hint}
          />
        ))}
      </GroupedList>
    </section>
  );
}
