import { Skeleton } from "@/components/ui/skeleton";

/** Plan's skeleton in its final shape (A4 design.md P1): title, block card, rows. */
export default function Loading() {
  return (
    <section className="grid gap-6" aria-busy="true" aria-label="Loading plan">
      <Skeleton className="h-8 w-20" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
          <Skeleton className="h-40 w-full rounded-card" />
          <Skeleton className="h-64 w-full rounded-card" />
        </div>
        <div className="grid content-start gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-44 w-full rounded-card" />
          <Skeleton className="h-14 w-full rounded-card" />
        </div>
      </div>
    </section>
  );
}
