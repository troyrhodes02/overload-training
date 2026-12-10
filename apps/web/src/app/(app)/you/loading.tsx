import { Skeleton } from "@/components/ui/skeleton";

/**
 * Your profile's skeleton in its final shape (design §8 "Loading"): the
 * header row, the avatar and three count blocks that hold their width, the
 * name and handle lines, the two buttons, the rows card, the tab strip and
 * four tiles. From 1024 px the side column's two cards sit beside it.
 */
export default function Loading() {
  return (
    <section
      data-wide-page
      aria-busy="true"
      aria-label="Loading your profile"
      className="mx-auto grid w-full gap-4 md:max-w-[720px] md:gap-5 lg:max-w-[1200px] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:gap-x-6"
    >
      <div className="grid content-start gap-4 lg:col-start-1 lg:row-start-1">
        <div className="flex items-center gap-2 md:hidden">
          <Skeleton className="h-[22px] w-32 flex-1 md:flex-none" />
          <Skeleton className="size-11 rounded-full" />
          <Skeleton className="size-11 rounded-full" />
        </div>
        <div className="flex items-center gap-4 md:gap-6">
          <Skeleton className="size-[88px] shrink-0 rounded-full md:size-28" />
          <div className="grid flex-1 grid-cols-3 gap-1 md:hidden">
            {[0, 1, 2].map((i) => (
              <span key={i} className="grid justify-items-center gap-1.5">
                <Skeleton className="h-6 w-9" />
                <Skeleton className="h-3 w-16" />
              </span>
            ))}
          </div>
          <div className="hidden flex-1 gap-2.5 md:grid">
            <Skeleton className="h-[34px] w-56" />
            <Skeleton className="h-5 w-72" />
            <Skeleton className="h-9 w-80 rounded-full" />
          </div>
        </div>
        <div className="grid gap-2 md:hidden">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <div className="flex gap-2.5 md:hidden">
          <Skeleton className="h-11 flex-1 rounded-full" />
          <Skeleton className="h-11 flex-1 rounded-full" />
        </div>
        <Skeleton className="h-[120px] w-full rounded-card md:hidden" />
      </div>
      <div className="hidden content-start gap-3.5 md:grid md:grid-cols-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:grid-cols-1">
        <Skeleton className="h-40 w-full rounded-card" />
        <Skeleton className="h-28 w-full rounded-card" />
      </div>
      <div className="grid content-start gap-4 lg:col-start-1 lg:row-start-2">
        <Skeleton className="h-[46px] w-full rounded-none" />
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-card" />
          ))}
        </div>
      </div>
    </section>
  );
}
