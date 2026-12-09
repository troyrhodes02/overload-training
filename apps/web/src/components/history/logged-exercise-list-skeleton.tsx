import { Skeleton } from "@/components/ui/skeleton";

/**
 * History → Exercises while it loads (A4 design.md §6 H3): the search field,
 * the count and sort line, and a grouped list of rows with an icon tile, a
 * name and a meta line. Shared by the Exercises routes' `loading.tsx` and the
 * exercise page's desktop list pane.
 */
export function LoggedExerciseListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="grid gap-3" aria-hidden>
      <Skeleton className="h-11 w-full rounded-control" />
      <div className="flex items-center justify-between px-1">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-16" />
      </div>
      <div className="layered-card grid rounded-card [&>div+div]:border-t [&>div+div]:border-edge">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex min-h-16 items-center gap-3 px-4 py-3">
            <Skeleton className="size-9 shrink-0 rounded-control" />
            <div className="grid flex-1 gap-1.5">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3.5 w-3/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
