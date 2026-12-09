import { Skeleton } from "@/components/ui/skeleton";

/** Goal history's skeleton in its final shape: a title and grouped rows. */
export default function Loading() {
  return (
    <section
      className="grid gap-4"
      aria-busy="true"
      aria-label="Loading goal history"
    >
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-7 w-36" />
      <div className="layered-card divide-y divide-edge rounded-card">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-2 px-4 py-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </section>
  );
}
