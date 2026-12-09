import { Skeleton } from "@/components/ui/skeleton";

/** Settings' skeleton in its final shape: the title, then grouped lists. */
export default function Loading() {
  return (
    <section
      data-wide-page
      className="mx-auto grid w-full max-w-[720px] gap-5"
      aria-busy="true"
      aria-label="Loading settings"
    >
      <Skeleton className="h-[34px] w-36" />
      {/* Account, Plan, App, Help, Your data: their rows' heights. */}
      {["h-[180px]", "h-[60px]", "h-[180px]", "h-[120px]", "h-[120px]"].map(
        (height, i) => (
          <div key={i} className="grid gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className={`w-full rounded-card ${height}`} />
          </div>
        ),
      )}
    </section>
  );
}
