"use client";

import { useEffect, useState } from "react";
import type { LoggedExerciseListDto } from "@overload/shared/contracts/exercise-history";
import { loadLoggedExercisesAction } from "@/app/(app)/history/actions";
import { LoggedExerciseList } from "./logged-exercise-list";
import { LoggedExerciseListSkeleton } from "./logged-exercise-list-skeleton";

/** The list-and-detail breakpoint (RD-A4-25): Tailwind's `lg`. */
export const LIST_PANE_QUERY = "(min-width: 1024px)";

/**
 * The exercise page's desktop list pane (A4 design.md §6 H5; RD-A4-25). The
 * pane is hidden below 1024 px, so the list (and its Pro calls) is read only
 * once the viewport is that wide, after mount, through the read-only
 * `loadLoggedExercisesAction`. A phone view of an exercise (every Spotlight,
 * goal and workout-record link lands here) never reads it; widening the
 * window later loads it then, once.
 */
export function LoggedExerciseListPane({
  todayIso,
  selectedId,
}: {
  todayIso: string;
  selectedId: string;
}) {
  const [data, setData] = useState<LoggedExerciseListDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(LIST_PANE_QUERY);
    const update = () => setWide(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!wide || data || failed) return;
    let cancelled = false;
    loadLoggedExercisesAction().then(
      (result) => {
        if (cancelled) return;
        if (result.ok) setData(result.data);
        else setFailed(true);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [wide, data, failed]);

  if (!wide) return null;
  if (failed) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-panel bg-surface-raised px-4 py-3 text-[15px] ring-1 ring-edge ring-inset"
      >
        <span>Couldn&rsquo;t load your exercises.</span>
        <button
          type="button"
          onClick={() => setFailed(false)}
          className="inline-flex min-h-11 items-center rounded-full px-3.5 font-semibold text-accent-text hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Retry
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <div aria-busy="true" aria-label="Loading exercises">
        <LoggedExerciseListSkeleton />
      </div>
    );
  }
  return (
    <LoggedExerciseList
      data={data}
      todayIso={todayIso}
      selectedId={selectedId}
    />
  );
}
