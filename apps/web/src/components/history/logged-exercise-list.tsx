"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpDown, Check, Dumbbell, Search, X } from "lucide-react";
import type { LoggedExerciseListDto } from "@overload/shared/contracts/exercise-history";
import {
  filterLoggedExercises,
  listCallTag,
  LOGGED_EXERCISES_COPY,
  loggedExerciseMeta,
  loggedExerciseSpoken,
  sortLoggedExercises,
  type LoggedExerciseSort,
} from "@overload/shared/progression/logged-exercise-list";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { GroupedList, Row } from "@/components/layered/grouped-list";
import { NewBestTag } from "@/components/layered/new-best-tag";
import { Tag } from "@/components/layered/tag";
import { CallTag } from "@/components/progression/call-tag";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * History → Exercises (A4 design.md §6 H3; RD-A4-2–5): every lift the account
 * has logged, archived ones included and marked, most recent first. Search
 * (case- and accent-blind) and the Recent / A–Z sort run here over the whole
 * list the server sent. Pro rows carry the lift's call tag; a Free account's
 * list has no `calls` at all, and one Pro note ends it when a call was
 * withheld (`locked`). Rows open `historyHref` (the exercise page).
 */
export function LoggedExerciseList({
  data,
  todayIso,
  selectedId = null,
  selectedWide = false,
  autoFocusSearch = false,
  notice = null,
}: {
  data: LoggedExerciseListDto;
  todayIso: string;
  /** The exercise the desktop detail pane shows. */
  selectedId?: string | null;
  /** An index route's default detail: marked from 1024 px only. */
  selectedWide?: boolean;
  /** History's search capsule opens the list with its field focused. */
  autoFocusSearch?: boolean;
  /**
   * Overload 2.0 A6 (spec §6.3): the plan-check line, in the Pro note's
   * place, when the page could not check the plan (the list then has no
   * calls and nothing locked).
   */
  notice?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<LoggedExerciseSort>("recent");
  const shown = useMemo(
    () =>
      sortLoggedExercises(filterLoggedExercises(data.exercises, query), sort),
    [data.exercises, query, sort],
  );

  if (data.exercises.length === 0) {
    const empty = (
      <div className="layered-card grid gap-1 rounded-card p-6 text-center">
        <p className="text-base font-semibold">
          {LOGGED_EXERCISES_COPY.emptyTitle}
        </p>
        <p className="text-[15px] text-text-secondary">
          {LOGGED_EXERCISES_COPY.emptyBody}
        </p>
      </div>
    );
    return notice ? (
      <div className="grid gap-4">
        {empty}
        {notice}
      </div>
    ) : (
      empty
    );
  }

  return (
    <div className="grid gap-3">
      <label className="flex min-h-11 items-center gap-2 rounded-control bg-surface-raised px-3 ring-1 ring-edge ring-inset focus-within:ring-2 focus-within:ring-ring">
        <Search
          aria-hidden
          strokeWidth={1.75}
          className="size-4 shrink-0 text-text-secondary"
        />
        <span className="sr-only">{LOGGED_EXERCISES_COPY.searchLabel}</span>
        <input
          type="search"
          value={query}
          // History's search capsule lands here to type (RD-A4-13).
          autoFocus={autoFocusSearch}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={LOGGED_EXERCISES_COPY.searchPlaceholder}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-text-secondary [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={LOGGED_EXERCISES_COPY.clearSearch}
            className="-mr-2 inline-flex size-11 items-center justify-center rounded-full text-text-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </label>

      <div className="flex items-center justify-between gap-3 px-1">
        <p
          aria-live="polite"
          className="text-[13px] leading-[18px] text-text-secondary"
        >
          {LOGGED_EXERCISES_COPY.count(shown.length, sort)}
        </p>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={LOGGED_EXERCISES_COPY.sortMenuLabel(sort)}
            className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-accent-text hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ArrowUpDown aria-hidden strokeWidth={2} className="size-4" />
            {LOGGED_EXERCISES_COPY.sortLabels[sort]}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(["recent", "az"] as const).map((key) => (
              <DropdownMenuItem
                key={key}
                onSelect={() => setSort(key)}
                aria-checked={key === sort}
                role="menuitemradio"
                className="min-h-11"
              >
                <Check
                  aria-hidden
                  className={key === sort ? "size-4" : "size-4 opacity-0"}
                />
                {LOGGED_EXERCISES_COPY.sortLabels[key]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {shown.length === 0 ? (
        <div className="layered-card grid justify-items-center gap-2 rounded-card p-6 text-center">
          <p className="text-[15px]">{LOGGED_EXERCISES_COPY.noMatch(query)}</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="inline-flex min-h-11 items-center rounded-full px-3.5 text-[15px] font-semibold text-accent-text hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {LOGGED_EXERCISES_COPY.clearSearch}
          </button>
        </div>
      ) : (
        <GroupedList>
          {shown.map((item) => {
            const meta = loggedExerciseMeta(item, todayIso);
            const call = data.calls?.[item.exerciseId];
            const tag = listCallTag(call);
            return (
              <Row
                key={item.exerciseId}
                href={item.historyHref}
                selected={
                  item.exerciseId === selectedId
                    ? selectedWide
                      ? "wide"
                      : true
                    : false
                }
                label={loggedExerciseSpoken(item, meta, call)}
                lead={
                  <span
                    aria-hidden
                    className="inline-flex size-9 items-center justify-center rounded-control bg-surface-inset text-text-secondary"
                  >
                    <Dumbbell strokeWidth={1.75} className="size-[18px]" />
                  </span>
                }
                title={item.name}
                subtitle={meta}
                trail={
                  item.newBest || tag || item.isArchived ? (
                    <span className="flex flex-col items-end gap-1">
                      {item.newBest ? <NewBestTag /> : null}
                      {tag ? <CallTag tag={tag} /> : null}
                      {item.isArchived ? (
                        <Tag tone="neutral">
                          {LOGGED_EXERCISES_COPY.archived}
                        </Tag>
                      ) : null}
                    </span>
                  ) : undefined
                }
              />
            );
          })}
        </GroupedList>
      )}

      {notice ? (
        notice
      ) : data.locked ? (
        <UpgradeNote
          surface="history-exercises"
          variant="block"
          title={LOGGED_EXERCISES_COPY.proNoteTitle}
          message={LOGGED_EXERCISES_COPY.proNoteBody}
        />
      ) : null}
    </div>
  );
}
