import { Skeleton } from "@/components/ui/skeleton";

/** Profile & privacy's skeleton: back link, title and line, the form card. */
export default function Loading() {
  return (
    <section
      data-wide-page
      className="mx-auto grid w-full max-w-[720px] gap-5"
      aria-busy="true"
      aria-label="Loading profile and privacy"
    >
      <Skeleton className="h-5 w-20" />
      <Skeleton className="h-[34px] w-56" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-96 w-full rounded-card" />
    </section>
  );
}
