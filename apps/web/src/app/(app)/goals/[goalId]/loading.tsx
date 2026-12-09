import { Skeleton } from "@/components/ui/skeleton";

/** The goal's skeleton in its final shape (A4 design.md G2). */
export default function Loading() {
  return (
    <section className="grid gap-5" aria-busy="true" aria-label="Loading goal">
      <Skeleton className="h-4 w-16" />
      <div className="grid justify-items-center gap-3">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="size-[104px] rounded-full" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Skeleton className="h-32 w-full rounded-card" />
      <Skeleton className="h-14 w-full rounded-card" />
    </section>
  );
}
