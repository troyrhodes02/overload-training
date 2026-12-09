import Link from "next/link";
import { Search } from "lucide-react";
import {
  HISTORY_COPY,
  HISTORY_SEGMENTS,
  type HistorySegment,
} from "@overload/shared/progression/logged-exercise-list";
import { SegmentedControl } from "@/components/layered/segmented-control";
import { tourAnchor } from "@/lib/tour/steps";

/**
 * History's header (A4 design.md §6 H1; RD-A4-1, RD-A4-13): the title, a
 * search capsule that opens Exercises with its field focused, and the
 * Workouts · Calendar · Exercises segments as links (each is its own URL).
 * From 1024 px the segments sit on the title row's right (`p3w-dHistory-*`).
 */
export function HistoryHeader({
  segment,
  calendarHref = "/history?view=calendar",
}: {
  segment: HistorySegment;
  calendarHref?: string;
}) {
  const hrefs: Record<HistorySegment, string> = {
    workouts: "/history",
    calendar: calendarHref,
    exercises: "/history/exercises",
  };
  return (
    <div className="grid gap-4 lg:flex lg:items-center lg:justify-between">
      <div className="flex items-center justify-between gap-3">
        <h1
          className="text-[28px] leading-[34px] font-semibold tracking-[-0.01em]"
          {...tourAnchor("page-history")}
        >
          {HISTORY_COPY.title}
        </h1>
        <Link
          href="/history/exercises?search=1"
          aria-label={HISTORY_COPY.searchLabel}
          className="inline-flex size-11 items-center justify-center rounded-full bg-surface-raised text-foreground ring-1 ring-edge ring-inset hover:bg-surface-inset focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
        >
          <Search aria-hidden strokeWidth={1.75} className="size-5" />
        </Link>
      </div>
      <SegmentedControl
        label={HISTORY_COPY.segmentsLabel}
        value={segment}
        className="lg:w-[380px]"
        segments={HISTORY_SEGMENTS.map((s) => ({
          key: s.key,
          label: s.label,
          href: hrefs[s.key],
        }))}
      />
    </div>
  );
}
