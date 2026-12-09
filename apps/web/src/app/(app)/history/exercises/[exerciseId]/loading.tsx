import { Skeleton } from "@/components/ui/skeleton";

/**
 * One exercise from History → Exercises while it loads (A4 design.md §6 H5),
 * shaped like the exercise page: the back link, the title, the records and
 * the trend. From 1024 px the list pane's column is held, empty, as the
 * client pane fills it after the page arrives.
 */
export default function Loading() {
  return (
    <section
      className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start"
      aria-busy="true"
      aria-label="Loading exercise"
    >
      <div className="hidden lg:block" />
      <div className="grid gap-6">
        <Skeleton className="h-4 w-24" />
        <div className="grid gap-2">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-20 rounded-card" />
          <Skeleton className="h-20 rounded-card" />
          <Skeleton className="h-20 rounded-card" />
          <Skeleton className="h-20 rounded-card" />
        </div>
        <Skeleton className="h-[220px] w-full rounded-card" />
      </div>
    </section>
  );
}
