"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HistoryWeekDto } from "@overload/shared/contracts/history";
import {
  HISTORY_COPY,
  historyBlockLine,
  historyWeekLabel,
} from "@overload/shared/progression/logged-exercise-list";
import { loadHistoryWeekAction } from "@/app/(app)/history/actions";
import { CardioHistoryLine } from "@/components/cardio/cardio-history-line";
import { GroupedList, Row } from "@/components/layered/grouped-list";
import { tourAnchor } from "@/lib/tour/steps";
import { NewBestTag } from "@/components/layered/new-best-tag";
import { Tag } from "@/components/layered/tag";
import { DateColumn } from "./date-column";
import { latestFinished, weekRows } from "./week-rows";

/**
 * History → Workouts (A4 design.md §6 H1; RD-A4-6, amended): weeks stacked
 * newest first in one continuous scroll. The first week arrives with the
 * page; each earlier one is read when the end comes into view, through the
 * existing one-week read (`loadHistoryWeekAction` → `getHistoryWeek`), with
 * a quiet skeleton row while it loads, Retry when it fails, and "That's
 * everything." after the earliest week. A quiet "Show the week before"
 * button at the end does the same for the keyboard and without
 * IntersectionObserver. The parent keys this by its first week, so a new
 * first week starts the scroll over.
 */
export function HistoryWeeks({
  initial,
  todayIso,
  selectedId = null,
  selectedWide = false,
}: {
  initial: HistoryWeekDto;
  todayIso: string;
  /** The workout the desktop detail pane shows (`aria-current`). */
  selectedId?: string | null;
  /** An index route's default detail: marked from 1024 px only. */
  selectedWide?: boolean;
}) {
  const [weeks, setWeeks] = useState<HistoryWeekDto[]>([initial]);
  const [status, setStatus] = useState<"idle" | "loading" | "failed">("idle");
  const sentinel = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  // Set when the server answers a week already shown: the scroll stops there
  // ("That's everything.") instead of asking for the same week again.
  const [ended, setEnded] = useState(false);

  const next = ended ? null : weeks[weeks.length - 1].prevWeekStart;
  // The tours' Open a workout step points at the newest finished workout.
  const tourRowId =
    weeks
      .map((w) => latestFinished(weekRows(w, todayIso)))
      .find((id) => id !== null) ?? null;

  const loadEarlier = useCallback(async () => {
    if (!next || inFlight.current) return;
    inFlight.current = true;
    setStatus("loading");
    const result = await loadHistoryWeekAction({ weekStart: next });
    inFlight.current = false;
    if (!result.ok) {
      setStatus("failed");
      return;
    }
    if (weeks.some((w) => w.weekStart === result.data.weekStart)) {
      setEnded(true);
    } else {
      setWeeks((ws) => [...ws, result.data]);
    }
    setStatus("idle");
  }, [next, weeks]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const el = sentinel.current;
    if (!el || !next || status !== "idle") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadEarlier();
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [next, status, loadEarlier]);

  return (
    <div className="grid gap-6">
      {!initial.isThisWeek ? (
        <Link
          href="/history"
          className="inline-flex min-h-11 items-center self-start text-[15px] font-medium text-accent-text hover:underline"
        >
          Back to this week
        </Link>
      ) : null}
      {weeks.map((w) => (
        <WeekSection
          key={w.weekStart}
          week={w}
          todayIso={todayIso}
          selectedId={selectedId}
          selectedWide={selectedWide}
          tourRowId={tourRowId}
        />
      ))}

      <div ref={sentinel} aria-live="polite" className="grid gap-3">
        {status === "loading" ? <WeekSkeleton /> : null}
        {status === "failed" ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-panel bg-surface-raised px-4 py-3 text-[15px] ring-1 ring-edge ring-inset"
          >
            <span>{HISTORY_COPY.earlierFailed}</span>
            <button
              type="button"
              onClick={() => void loadEarlier()}
              className="inline-flex min-h-11 items-center rounded-full px-3.5 font-semibold text-accent-text hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {HISTORY_COPY.retry}
            </button>
          </div>
        ) : null}
        {!next ? (
          <p className="px-1 text-center text-[13px] text-text-secondary">
            {HISTORY_COPY.everything}
          </p>
        ) : status === "idle" ? (
          <button
            type="button"
            onClick={() => void loadEarlier()}
            className="inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[15px] font-semibold text-accent-text hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {HISTORY_COPY.loadEarlier}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** One week: its section label, block line, and rows (or its empty line). */
export function WeekSection({
  week,
  todayIso,
  selectedId,
  selectedWide = false,
  tourRowId = null,
}: {
  week: HistoryWeekDto;
  todayIso: string;
  selectedId: string | null;
  selectedWide?: boolean;
  /** The row the tours' Open a workout step points at, if it is here. */
  tourRowId?: string | null;
}) {
  const rows = weekRows(week, todayIso);
  const label = historyWeekLabel(week, todayIso);
  const headingId = `week-${week.weekStart}`;
  return (
    <section aria-labelledby={headingId} className="grid gap-2">
      <div className="px-1">
        <h2
          id={headingId}
          className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
        >
          {label}
        </h2>
        <p className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">
          {historyBlockLine(week.view)}
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="layered-card rounded-card px-4 py-4 text-[15px] text-text-secondary">
          {week.view.kind === "active"
            ? HISTORY_COPY.emptyActiveWeek
            : HISTORY_COPY.emptyWeek}
        </p>
      ) : (
        <GroupedList>
          {rows.map((r) => {
            const lead = (
              <DateColumn
                dateIso={r.dateIso}
                blank={!r.firstOfDay}
                accent={
                  r.kind === "workout" && r.isToday && r.state === "upcoming"
                }
              />
            );
            if (r.kind === "cardio") {
              return (
                <li key={r.key}>
                  {r.entry ? (
                    <CardioHistoryLine entry={r.entry} lead={lead} />
                  ) : (
                    <div className="flex min-h-11 items-center gap-3 px-4 py-3">
                      <span className="shrink-0">{lead}</span>
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className="text-base leading-[22px] font-semibold">
                          Cardio
                        </span>
                        <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
                          {r.type} · {r.durationMin} min
                        </span>
                      </span>
                    </div>
                  )}
                </li>
              );
            }
            return (
              <Row
                key={r.key}
                href={r.openable ? `/history/${r.loggedSessionId}` : undefined}
                selected={
                  selectedId !== null && r.loggedSessionId === selectedId
                    ? selectedWide
                      ? "wide"
                      : true
                    : false
                }
                label={r.spoken}
                data={
                  tourRowId !== null && r.loggedSessionId === tourRowId
                    ? tourAnchor("history-first-row")
                    : undefined
                }
                lead={lead}
                title={r.name}
                titleClassName={
                  r.isToday && r.state === "upcoming"
                    ? "text-accent-text"
                    : undefined
                }
                subtitle={r.meta}
                trail={
                  r.newBest ? (
                    <NewBestTag />
                  ) : r.chip ? (
                    <Tag tone="neutral">{r.chip}</Tag>
                  ) : undefined
                }
              />
            );
          })}
        </GroupedList>
      )}
    </section>
  );
}

/** A quiet skeleton row in the week's shape (static under Reduce Motion). */
export function WeekSkeleton({ rows = 1 }: { rows?: number }) {
  return (
    <div aria-hidden className="layered-card grid rounded-card">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 px-4 py-3 [&+&]:border-t [&+&]:border-edge"
        >
          <span className="block size-9 rounded-control bg-surface-inset" />
          <span className="grid flex-1 gap-1.5">
            <span className="block h-3.5 w-1/2 rounded-md bg-surface-inset" />
            <span className="block h-3 w-3/4 rounded-md bg-surface-inset" />
          </span>
        </div>
      ))}
    </div>
  );
}
