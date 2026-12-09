import { Skeleton } from "@/components/ui/skeleton";

/** The goal form's skeleton in its final shape: the lift, then the fields. */
export default function Loading() {
  return (
    <section
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading goal form"
    >
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-7 w-32" />
      <div className="flex items-center gap-3">
        <Skeleton className="size-12 rounded-control" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-11 flex-1 rounded-control" />
        <Skeleton className="h-11 flex-1 rounded-control" />
      </div>
      <Skeleton className="h-11 w-full rounded-full" />
    </section>
  );
}
