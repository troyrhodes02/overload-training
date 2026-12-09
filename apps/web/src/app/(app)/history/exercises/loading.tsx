import { Skeleton } from "@/components/ui/skeleton";
import { LoggedExerciseListSkeleton } from "@/components/history/logged-exercise-list-skeleton";

/**
 * History → Exercises while it loads (A4 design.md §6 H3), shaped like the
 * list: History's header, then the search field, the count and sort line and
 * the rows. From 1024 px a quiet detail pane sits beside it, as the page
 * does. The exercise page has its own skeleton.
 */
export default function Loading() {
  return (
    <section
      className="grid gap-6"
      aria-busy="true"
      aria-label="Loading exercises"
    >
      <div className="grid gap-4 lg:flex lg:items-center lg:justify-between">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-9 w-full rounded-full lg:w-[380px]" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        <LoggedExerciseListSkeleton />
        <Skeleton className="hidden h-96 w-full rounded-card lg:block" />
      </div>
    </section>
  );
}
