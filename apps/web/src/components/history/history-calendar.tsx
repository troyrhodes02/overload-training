"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type {
  CalendarEntryDto,
  HistoryMonthDto,
} from "@overload/shared/contracts/history";
import {
  DAY_MARK_LEGEND,
  dayAccessibilityLabel,
  dayMarks,
  entryContext,
  entryMark,
  entryStateLabel,
  entryTitle,
  isOpenable,
  selectedDateFor,
} from "@overload/shared/history/calendar";
import {
  WEEKDAY_HEADINGS,
  dateHeading,
  monthGrid,
  monthLabel,
} from "@overload/shared/history/month";
import { addDays } from "@overload/shared/plan/calendar";
import { cn } from "@/lib/utils";
import { DayMark } from "./day-mark";
import { calendarHref, workoutFromCalendarHref } from "./calendar-links";

/**
 * The History Calendar (Pitch 26, design Screens 2 and 3; preview.tsx). An
 * interactive island over the server's month (spec RD-17): it fetches
 * nothing and calls no action. It owns only the selected date and keyboard
 * focus; changing months is a server navigation.
 */
/**
 * Set just before PageUp/PageDown changes month, so the next month's grid
 * takes keyboard focus when it mounts instead of leaving it on the page.
 */
const FOCUS_ON_MOUNT = "overload.history-calendar.focus";

export function HistoryCalendar({
  month,
  requestedDate,
}: {
  month: HistoryMonthDto;
  requestedDate: string | null;
}) {
  const router = useRouter();
  // Unique per instance: Next keeps recently visited routes alive but hidden
  // (cacheComponents), so two calendars can share the document.
  const titleId = useId();
  // The address is the truth for the selected date: after a selection it
  // carries ?date= (replaceState), which a restored page may not have been
  // rendered with (review #1).
  const params = useSearchParams();
  const [selected, setSelected] = useState<string | null>(() =>
    selectedDateFor(month, params?.get("date") ?? requestedDate),
  );
  const [focused, setFocused] = useState<string | null>(null);
  const cells = useRef(new Map<string, HTMLButtonElement>());
  const byDate = useMemo(
    () => new Map(month.days.map((d) => [d.dateIso, d.entries])),
    [month.days],
  );
  const grid = useMemo(() => monthGrid(month.month), [month.month]);
  const first = month.days[0]?.dateIso ?? "";
  const last = month.days[month.days.length - 1]?.dateIso ?? "";
  const tabStop =
    selected ?? (byDate.has(month.todayIso) ? month.todayIso : first);

  useEffect(() => {
    if (window.sessionStorage.getItem(FOCUS_ON_MOUNT) !== "1") return;
    window.sessionStorage.removeItem(FOCUS_ON_MOUNT);
    cells.current.get(tabStop)?.focus();
    // Once, on mount: the month this grid shows never changes (keyed).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = useCallback(
    (iso: string, focus = false) => {
      setSelected(iso);
      // In place (no new history entry), so Back from a workout returns here.
      window.history.replaceState(null, "", calendarHref(month.month, iso));
      if (focus) {
        setFocused(iso);
        cells.current.get(iso)?.focus();
      }
    },
    [month.month],
  );

  const onKeyDown = (e: React.KeyboardEvent, iso: string) => {
    const col = (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
    let to: string | null = null;
    switch (e.key) {
      case "ArrowLeft":
        to = addDays(iso, -1);
        break;
      case "ArrowRight":
        to = addDays(iso, 1);
        break;
      case "ArrowUp":
        to = addDays(iso, -7);
        break;
      case "ArrowDown":
        to = addDays(iso, 7);
        break;
      case "Home":
        to = addDays(iso, -col);
        break;
      case "End":
        to = addDays(iso, 6 - col);
        break;
      case "PageUp":
        if (month.prevMonth) {
          window.sessionStorage.setItem(FOCUS_ON_MOUNT, "1");
          router.push(calendarHref(month.prevMonth));
        }
        e.preventDefault();
        return;
      case "PageDown":
        if (month.nextMonth) {
          window.sessionStorage.setItem(FOCUS_ON_MOUNT, "1");
          router.push(calendarHref(month.nextMonth));
        }
        e.preventDefault();
        return;
      default:
        return;
    }
    e.preventDefault();
    // Stay inside the month: the ends stop, they don't change month.
    if (to < first) to = first;
    if (to > last) to = last;
    select(to, true);
  };

  const selectedEntries = selected ? (byDate.get(selected) ?? []) : [];
  const empty = month.days.every((d) => d.entries.length === 0);

  return (
    <div className="space-y-4 md:flex md:items-start md:gap-6 md:space-y-0">
      <div className="min-w-0 flex-1 space-y-3 rounded-lg border border-border bg-card p-3">
        <MonthHeader month={month} titleId={titleId} />
        <div role="grid" aria-labelledby={titleId} className="w-full">
          <div role="row" className="grid grid-cols-7 pb-1">
            {WEEKDAY_HEADINGS.map((w) => (
              <span
                key={w.long}
                role="columnheader"
                aria-label={w.long}
                className="text-center text-xs text-muted-foreground"
              >
                <span className="sm:hidden">{w.letter}</span>
                <span className="hidden sm:inline">{w.short}</span>
              </span>
            ))}
          </div>
          {grid.map((row, r) => (
            <div role="row" key={r} className="grid grid-cols-7">
              {row.map((iso, c) =>
                iso === null ? (
                  <span
                    key={c}
                    role="gridcell"
                    aria-hidden
                    className="min-h-12"
                  />
                ) : (
                  <DayCell
                    key={iso}
                    iso={iso}
                    entries={byDate.get(iso) ?? []}
                    selected={iso === selected}
                    today={iso === month.todayIso}
                    tabbable={iso === (focused ?? tabStop)}
                    register={(el) => {
                      if (el) cells.current.set(iso, el);
                      else cells.current.delete(iso);
                    }}
                    onSelect={() => {
                      setFocused(iso);
                      select(iso);
                    }}
                    onKeyDown={(e) => onKeyDown(e, iso)}
                    onFocus={() => setFocused(iso)}
                  />
                ),
              )}
            </div>
          ))}
        </div>
        <ul
          aria-label="What the marks mean"
          className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"
        >
          {DAY_MARK_LEGEND.map((m) => (
            <li key={m.kind} className="flex items-center gap-1.5">
              <DayMark kind={m.kind} />
              {m.label}
            </li>
          ))}
        </ul>
      </div>
      <div className="md:w-72 md:shrink-0">
        <DayPanel
          month={month.month}
          date={selected}
          entries={selectedEntries}
          emptyMonth={empty}
        />
      </div>
    </div>
  );
}

function MonthHeader({
  month,
  titleId,
}: {
  month: HistoryMonthDto;
  titleId: string;
}) {
  const arrow = (dir: "prev" | "next", target: string | null) => {
    const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
    return target ? (
      <Link
        href={calendarHref(target)}
        aria-label={dir === "prev" ? "Previous month" : "Next month"}
        className="-m-2 flex size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Icon className="size-4" />
      </Link>
    ) : (
      <span className="-m-2 size-11" aria-hidden />
    );
  };
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        {arrow("prev", month.prevMonth)}
        <h2
          id={titleId}
          aria-live="polite"
          className="text-base font-medium"
          data-month-title
        >
          {month.monthLabel}
        </h2>
        {arrow("next", month.nextMonth)}
      </div>
      {month.isThisMonth ? null : (
        <div className="text-right text-xs">
          <Link
            href={calendarHref(month.thisMonth)}
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            This month
          </Link>
        </div>
      )}
    </div>
  );
}

function DayCell({
  iso,
  entries,
  selected,
  today,
  tabbable,
  register,
  onSelect,
  onKeyDown,
  onFocus,
}: {
  iso: string;
  entries: CalendarEntryDto[];
  selected: boolean;
  today: boolean;
  tabbable: boolean;
  register: (el: HTMLButtonElement | null) => void;
  onSelect: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onFocus: () => void;
}) {
  const { marks, more } = dayMarks(entries);
  return (
    <button
      ref={register}
      type="button"
      role="gridcell"
      aria-selected={selected}
      tabIndex={tabbable ? 0 : -1}
      aria-label={dayAccessibilityLabel(iso, entries)}
      aria-current={today ? "date" : undefined}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      className="flex min-h-12 w-full flex-col items-center justify-start gap-1 rounded-md pt-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-full text-sm tabular-nums",
          selected
            ? "bg-primary font-medium text-primary-foreground"
            : today
              ? "font-semibold ring-1 ring-border"
              : "",
        )}
      >
        {Number(iso.slice(8))}
      </span>
      <span aria-hidden className="flex h-2 items-center gap-0.5">
        {marks.map((m, i) => (
          <DayMark key={i} kind={m} />
        ))}
        {more ? (
          <span className="text-[9px] leading-none text-muted-foreground">
            +
          </span>
        ) : null}
      </span>
    </button>
  );
}

function DayPanel({
  month,
  date,
  entries,
  emptyMonth,
}: {
  month: string;
  date: string | null;
  entries: CalendarEntryDto[];
  emptyMonth: boolean;
}) {
  const dayTitleId = useId();
  const note = (text: string) => (
    <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
      {text}
    </p>
  );
  if (date === null) {
    return note(
      emptyMonth
        ? `Nothing logged or planned in ${monthLabel(month).split(" ")[0]}.`
        : "Choose a date to see what's on it.",
    );
  }
  return (
    <section aria-labelledby={dayTitleId} className="space-y-2" data-day-panel>
      <h3 id={dayTitleId} className="text-sm font-medium" data-day-title>
        {dateHeading(date)}
      </h3>
      {entries.length === 0 ? (
        note("Nothing logged or planned on this day.")
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {entries.map((e, i) => {
            const mark = entryMark(e);
            const context = entryContext(e);
            const state = entryStateLabel(e);
            const done =
              e.state === "complete" &&
              (e.type === "cardio" || e.loggedSessionId !== null);
            const row = (
              <div className="flex min-h-11 items-start gap-3 px-4 py-3 text-sm">
                <span className="flex h-5 w-2 items-center justify-center">
                  {mark ? <DayMark kind={mark} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{entryTitle(e)}</span>
                  {context ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {context}
                    </span>
                  ) : null}
                </span>
                <span
                  className={done ? "text-foreground" : "text-muted-foreground"}
                >
                  {state}
                </span>
                {isOpenable(e) ? (
                  <ChevronRight
                    aria-hidden
                    className="size-4 self-center text-muted-foreground"
                  />
                ) : null}
              </div>
            );
            return (
              <li
                key={
                  e.type === "workout"
                    ? (e.loggedSessionId ?? `p${i}`)
                    : `c${i}`
                }
              >
                {isOpenable(e) ? (
                  <Link
                    href={workoutFromCalendarHref(
                      e.loggedSessionId,
                      month,
                      date,
                    )}
                    className="block hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {row}
                  </Link>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
