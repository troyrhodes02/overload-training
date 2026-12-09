import { Skeleton } from "@/components/ui/skeleton";

/** Account details' skeleton: back link, title, the form's two cards. */
export default function Loading() {
  return (
    <section
      data-wide-page
      className="mx-auto grid w-full max-w-[720px] gap-5"
      aria-busy="true"
      aria-label="Loading account details"
    >
      <Skeleton className="h-5 w-20" />
      <Skeleton className="h-[34px] w-52" />
      <Skeleton className="h-72 w-full rounded-card" />
      <Skeleton className="h-28 w-full rounded-card" />
    </section>
  );
}
