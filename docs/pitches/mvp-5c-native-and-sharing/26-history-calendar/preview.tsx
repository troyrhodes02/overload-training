/**
 * Pitch 26 — History Calendar: UI preview (the approved visual contract for
 * the WEB calendar; the native contract is design.md §15, which this file
 * mirrors in the "iPhone" frame for side-by-side review).
 *
 * Self-contained: inline mock data, no data imports, no network. Preview
 * chrome (frame, state, appearance switches) sits outside the product frame.
 */
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type State =
  | "complete"
  | "in_progress"
  | "upcoming"
  | "skipped"
  | "shifted"
  | "cardio_done"
  | "cardio_planned";

type Entry = {
  id: string;
  name: string;
  kind: "planned" | "wing_it" | "cardio";
  state: State;
  context: string;
  openable: boolean;
};

const WORD: Record<State, string> = {
  complete: "Done",
  in_progress: "In progress",
  upcoming: "Upcoming",
  skipped: "Skipped",
  shifted: "Shifted",
  cardio_done: "Done",
  cardio_planned: "Upcoming",
};

type Mark = "workout" | "wing_it" | "in_progress" | "planned" | "skipped" | "cardio";

function markFor(e: Entry): Mark | null {
  if (e.kind === "cardio") return e.state === "cardio_done" ? "cardio" : null;
  if (e.state === "in_progress") return "in_progress";
  if (e.state === "complete") return e.kind === "wing_it" ? "wing_it" : "workout";
  if (e.state === "upcoming") return "planned";
  return "skipped";
}

function DayMark({ mark }: { mark: Mark }) {
  const base = "inline-block shrink-0";
  switch (mark) {
    case "workout":
      return <span className={`${base} size-1.5 rounded-full bg-foreground`} />;
    case "wing_it":
      return <span className={`${base} size-1.5 rounded-[1px] bg-primary`} />;
    case "in_progress":
      return <span className={`${base} size-1.5 rounded-full border-2 border-primary`} />;
    case "planned":
      return <span className={`${base} size-1.5 rounded-full border border-muted-foreground`} />;
    case "skipped":
      return <span className={`${base} h-px w-2 bg-muted-foreground`} />;
    case "cardio":
      return (
        <span
          className={`${base} size-0 border-x-[3px] border-b-[6px] border-x-transparent border-b-muted-foreground`}
        />
      );
  }
}

const LEGEND: [Mark, string][] = [
  ["workout", "Workout"],
  ["wing_it", "Wing-It"],
  ["in_progress", "In progress"],
  ["planned", "Planned"],
  ["skipped", "Skipped or shifted"],
  ["cardio", "Cardio"],
];

// November 2026: Hypertrophy Block 3 (Mon Upper A, Wed Lower A, Fri Upper B, Sat Lower B).
const NOV: Record<number, Entry[]> = {
  2: [{ id: "a", name: "Upper A", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Downtown Gym · 5 exercises", openable: true }],
  4: [{ id: "b", name: "Lower A", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Downtown Gym · 4 exercises", openable: true }],
  6: [{ id: "c", name: "Upper B", kind: "planned", state: "skipped", context: "Hypertrophy Block 3", openable: false }],
  7: [
    { id: "d", name: "Lower B", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Downtown Gym · 4 exercises", openable: true },
    { id: "e", name: "Cardio · Incline Walk · 20 min", kind: "cardio", state: "cardio_done", context: "", openable: false },
  ],
  9: [{ id: "f", name: "Upper A", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Downtown Gym · 5 exercises", openable: true }],
  11: [{ id: "g", name: "Lower A", kind: "planned", state: "shifted", context: "Hypertrophy Block 3", openable: false }],
  12: [{ id: "h", name: "Lower A", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Downtown Gym · 4 exercises", openable: true }],
  16: [{ id: "i", name: "Upper A", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Campus Rec Center · 5 exercises", openable: true }],
  18: [{ id: "j", name: "Wing-It workout", kind: "wing_it", state: "complete", context: "Home Garage · 3 exercises", openable: true }],
  20: [
    { id: "k", name: "Upper B", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Downtown Gym · 5 exercises", openable: true },
    { id: "l", name: "Wing-It workout", kind: "wing_it", state: "complete", context: "Home Garage · 2 exercises", openable: true },
  ],
  23: [{ id: "m", name: "Upper A", kind: "planned", state: "complete", context: "Hypertrophy Block 3 · Downtown Gym · 5 exercises", openable: true }],
  25: [{ id: "n", name: "Lower A", kind: "planned", state: "upcoming", context: "Hypertrophy Block 3", openable: false }],
  27: [
    { id: "o", name: "Upper B", kind: "planned", state: "upcoming", context: "Hypertrophy Block 3", openable: false },
    { id: "p", name: "Wing-It workout", kind: "wing_it", state: "complete", context: "Harbor Barbell · 4 exercises", openable: true },
  ],
  28: [
    { id: "q", name: "Lower B", kind: "planned", state: "in_progress", context: "Hypertrophy Block 3 · Downtown Gym · 2 exercises", openable: true },
    { id: "r", name: "Cardio · Cycling · 30 min", kind: "cardio", state: "cardio_planned", context: "", openable: false },
  ],
  30: [{ id: "s", name: "Upper A", kind: "planned", state: "upcoming", context: "Hypertrophy Block 3", openable: false }],
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG_WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
// Nov 1 2026 is a Sunday → Monday-first offset 6.
const OFFSET = 6;
const DAYS = 30;
const TODAY = 28;

function dateName(d: number) {
  return `${LONG_WEEKDAYS[(OFFSET + d - 1) % 7]}, November ${d}`;
}

function cellLabel(d: number, entries: Entry[]) {
  if (entries.length === 0) return `${dateName(d)}: nothing logged`;
  return `${dateName(d)}: ${entries.map((e) => `${e.name}, ${WORD[e.state]}`).join("; ")}`;
}

function Grid({
  data,
  selected,
  onSelect,
  compact,
}: {
  data: Record<number, Entry[]>;
  selected: number | null;
  onSelect: (d: number) => void;
  compact: boolean;
}) {
  const cells: (number | null)[] = [
    ...Array.from({ length: OFFSET }, () => null),
    ...Array.from({ length: DAYS }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  return (
    <div role="grid" aria-labelledby="month-title" className="w-full">
      <div role="row" className="grid grid-cols-7 pb-1">
        {WEEKDAYS.map((w, i) => (
          <span
            key={w}
            role="columnheader"
            aria-label={LONG_WEEKDAYS[i]}
            className="text-center text-xs text-muted-foreground"
          >
            {compact ? w[0] : w}
          </span>
        ))}
      </div>
      {rows.map((row, r) => (
        <div role="row" key={r} className="grid grid-cols-7">
          {row.map((d, c) => {
            if (d === null) return <span key={c} role="gridcell" aria-hidden className="min-h-12" />;
            const entries = data[d] ?? [];
            const marks = entries.map(markFor).filter((m): m is Mark => m !== null);
            const isSel = d === selected;
            const isToday = d === TODAY;
            return (
              <button
                key={c}
                type="button"
                role="gridcell"
                aria-selected={isSel}
                aria-label={cellLabel(d, entries)}
                tabIndex={isSel || (selected === null && isToday) ? 0 : -1}
                onClick={() => onSelect(d)}
                className="flex min-h-12 flex-col items-center justify-start gap-1 rounded-md pt-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span
                  className={[
                    "flex size-8 items-center justify-center rounded-full text-sm tabular-nums",
                    isSel
                      ? "bg-primary font-medium text-primary-foreground"
                      : isToday
                        ? "font-semibold ring-1 ring-border"
                        : "",
                  ].join(" ")}
                >
                  {d}
                </span>
                <span aria-hidden className="flex h-2 items-center gap-0.5">
                  {marks.slice(0, 3).map((m, i) => (
                    <DayMark key={i} mark={m} />
                  ))}
                  {entries.length > 3 ? (
                    <span className="text-[9px] leading-none text-muted-foreground">+</span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <ul aria-label="What the marks mean" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {LEGEND.map(([m, w]) => (
        <li key={m} className="flex items-center gap-1.5">
          <DayMark mark={m} />
          {w}
        </li>
      ))}
    </ul>
  );
}

function DayPanel({ day, entries, emptyMonth }: { day: number | null; entries: Entry[]; emptyMonth: boolean }) {
  if (day === null) {
    return (
      <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
        {emptyMonth ? "Nothing logged or planned in October." : "Choose a date to see what's on it."}
      </p>
    );
  }
  return (
    <section aria-labelledby="day-title" className="space-y-2">
      <h3 id="day-title" className="text-sm font-medium">
        {dateName(day)}
      </h3>
      {entries.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          Nothing logged or planned on this day.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {entries.map((e) => {
            const m = markFor(e);
            const row = (
              <div className="flex min-h-11 items-start gap-3 px-4 py-3 text-sm">
                <span className="flex h-5 w-2 items-center justify-center">{m ? <DayMark mark={m} /> : null}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{e.name}</span>
                  {e.context ? (
                    <span className="block truncate text-xs text-muted-foreground">{e.context}</span>
                  ) : null}
                </span>
                <span className={e.state === "complete" || e.state === "cardio_done" ? "text-foreground" : "text-muted-foreground"}>
                  {WORD[e.state]}
                </span>
                {e.openable ? <ChevronRight className="size-4 self-center text-muted-foreground" /> : null}
              </div>
            );
            return (
              <li key={e.id}>
                {e.openable ? (
                  <a href="#" className="block hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    {row}
                  </a>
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

function ViewSwitch({ view }: { view: "list" | "calendar" }) {
  return (
    <nav aria-label="History view" className="inline-flex rounded-lg bg-muted p-0.5 text-sm">
      {(["list", "calendar"] as const).map((v) => (
        <a
          key={v}
          href="#"
          aria-current={v === view ? "page" : undefined}
          className={[
            "min-h-9 rounded-md px-4 py-1.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            v === view ? "bg-card font-medium shadow-sm" : "text-muted-foreground",
          ].join(" ")}
        >
          {v === "list" ? "List" : "Calendar"}
        </a>
      ))}
    </nav>
  );
}

function MonthHeader({ label, isThisMonth }: { label: string; isThisMonth: boolean }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <a href="#" aria-label="Previous month" className="-m-2 flex size-11 items-center justify-center text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" />
        </a>
        <h2 id="month-title" aria-live="polite" className="text-base font-medium">
          {label}
        </h2>
        <a href="#" aria-label="Next month" className="-m-2 flex size-11 items-center justify-center text-muted-foreground hover:text-foreground">
          <ChevronRight className="size-4" />
        </a>
      </div>
      {isThisMonth ? null : (
        <div className="text-right text-xs">
          <a href="#" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            This month
          </a>
        </div>
      )}
    </div>
  );
}

type PreviewState = "populated" | "empty-month" | "no-history" | "loading";

function WebCalendar({ state, wide }: { state: PreviewState; wide: boolean }) {
  const [selected, setSelected] = useState<number | null>(27);
  const data = state === "empty-month" ? {} : NOV;
  if (state === "no-history") {
    return (
      <section className="space-y-4">
        <ViewSwitch view="calendar" />
        <p className="font-medium">No training logged yet.</p>
        <p className="text-sm text-muted-foreground">
          Activate a mesocycle to start your training week. <a href="#" className="underline">Plan →</a>
        </p>
      </section>
    );
  }
  if (state === "loading") {
    return (
      <section className="space-y-3" aria-busy="true" aria-label="Loading history">
        <Skeleton className="h-9 w-44 rounded-lg" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </section>
    );
  }
  const sel = state === "empty-month" ? null : selected;
  return (
    <section className="space-y-3">
      <ViewSwitch view="calendar" />
      <div className={wide ? "flex items-start gap-6" : "space-y-4"}>
        <div className="min-w-0 flex-1 space-y-3 rounded-lg border border-border bg-card p-3">
          <MonthHeader label={state === "empty-month" ? "October 2026" : "November 2026"} isThisMonth={state !== "empty-month"} />
          <Grid data={data} selected={sel} onSelect={setSelected} compact={!wide} />
          <Legend />
        </div>
        <div className={wide ? "w-72 shrink-0" : ""}>
          <DayPanel day={sel} entries={sel ? (data[sel] ?? []) : []} emptyMonth={state === "empty-month"} />
        </div>
      </div>
    </section>
  );
}

/** The iPhone frame: the same marks and words, in the native layout (design §15). */
function PhoneCalendar() {
  const [selected, setSelected] = useState<number | null>(27);
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Every workout you've logged</p>
        <p className="text-2xl font-semibold tracking-tight">History</p>
      </div>
      <div className="flex rounded-lg bg-muted p-0.5 text-sm">
        <span className="flex-1 py-2 text-center text-muted-foreground">List</span>
        <span className="flex-1 rounded-md bg-card py-2 text-center font-medium">Calendar</span>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5">
        <span className="flex size-11 items-center justify-center rounded-lg bg-secondary">
          <ChevronLeft className="size-4" />
        </span>
        <span className="flex-1 text-center font-semibold">November 2026</span>
        <span className="flex size-11 items-center justify-center rounded-lg bg-secondary">
          <ChevronRight className="size-4" />
        </span>
      </div>
      <div className="space-y-3 rounded-xl border border-border bg-card p-2">
        <Grid data={NOV} selected={selected} onSelect={setSelected} compact />
        <div className="px-1 pb-1">
          <Legend />
        </div>
      </div>
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {selected ? dateName(selected) : ""}
      </p>
      <DayPanel day={selected} entries={selected ? (NOV[selected] ?? []) : []} emptyMonth={false} />
    </div>
  );
}

export default function HistoryCalendarPreview() {
  const [frame, setFrame] = useState<"phone-web" | "desktop-web" | "iphone">("phone-web");
  const [state, setState] = useState<PreviewState>("populated");
  const [dark, setDark] = useState(false);
  const width = useMemo(() => (frame === "desktop-web" ? "w-[960px]" : "w-[390px]"), [frame]);
  return (
    <div className={dark ? "dark" : ""}>
      {/* Preview chrome — not product UI. */}
      <div className="flex flex-wrap gap-2 bg-neutral-200 p-3 text-xs dark:bg-neutral-800">
        {(["phone-web", "desktop-web", "iphone"] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFrame(f)} className={`rounded px-2 py-1 ${frame === f ? "bg-white text-black" : ""}`}>
            {f}
          </button>
        ))}
        <span className="mx-2">|</span>
        {(["populated", "empty-month", "no-history", "loading"] as const).map((s) => (
          <button key={s} type="button" onClick={() => setState(s)} className={`rounded px-2 py-1 ${state === s ? "bg-white text-black" : ""}`}>
            {s}
          </button>
        ))}
        <span className="mx-2">|</span>
        <button type="button" onClick={() => setDark((d) => !d)} className="rounded px-2 py-1">
          {dark ? "light" : "dark"}
        </button>
      </div>
      <div className="flex justify-center bg-background p-6 text-foreground">
        <div className={width}>
          {frame === "iphone" ? <PhoneCalendar /> : <WebCalendar state={state} wide={frame === "desktop-web"} />}
        </div>
      </div>
    </div>
  );
}
