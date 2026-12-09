import { Skeleton } from "@/components/ui/skeleton";

/** Goals' skeleton in its final shape (A4 design.md G1): title, GoalCards, a row. */
export default function Loading() {
  return (
    <section
      data-wide-page
      className="grid gap-4"
      aria-busy="true"
      aria-label="Loading goals"
    >
      <Skeleton className="h-8 w-24" />
      <div className="grid gap-3 lg:grid-cols-2">
        {Array.from({ length: 3 }, (_, i) => (
          <div
            key={i}
            className="layered-card flex items-center gap-4 rounded-card p-4"
          >
            <Skeleton className="size-14 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-14 w-full rounded-card" />
    </section>
  );
}
