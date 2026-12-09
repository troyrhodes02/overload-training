"use client";

import {
  createContext,
  use,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarSync, Check, SkipForward, Zap } from "lucide-react";
import { Tag } from "@/components/layered/tag";
import {
  blockSegments,
  blockTitle,
  deloadLine,
} from "@overload/shared/today/today";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { tourAnchor } from "@/lib/tour/steps";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import {
  rescheduleWorkoutAction,
  skipUpcomingWorkoutAction,
} from "@/app/(app)/log/actions";
import type {
  ThisWeekDay,
  ThisWeekDto,
  ThisWeekWorkout,
} from "@/lib/logging/this-week";

/**
 * Overload 2.0 A3: the workout card's schedule actions (Swap day, Skip
 * workout) open this strip's dialogs through this context, so the actions sit
 * under Start workout (design.md §5.2 WorkoutCard) while the dialogs, the
 * selected day and the rules stay here. Null outside a strip.
 */
type WeekActions = {
  /** Today's workout when this week can still change it, else null. */
  today: { day: ThisWeekDay; workout: ThisWeekWorkout } | null;
  open: (d: OpenDialog) => void;
};
const WeekActionsContext = createContext<WeekActions | null>(null);

/**
 * The quiet schedule actions under Start workout (design.md §5.2; Swap day ·
 * Skip workout · Wing-It). Swap and skip appear only while today's workout can
 * still change this week (the server re-checks); Wing-It is the start link.
 */
export function TodayScheduleActions({
  wingItHref,
  pills = false,
}: {
  wingItHref: string | null;
  /** Desktop: outlined pills with the "this week only" note (p3w-dToday-*). */
  pills?: boolean;
}) {
  const actions = use(WeekActionsContext);
  const t = actions?.today ?? null;
  if (!t && !wingItHref) return null;
  const item = cn(
    "inline-flex h-11 items-center gap-1.5 rounded-full text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4",
    pills
      ? "border border-edge-strong bg-surface-raised px-4 text-foreground hover:bg-surface-inset"
      : "px-2 text-[13.5px] text-text-secondary hover:bg-surface-raised hover:text-foreground",
  );
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1",
        pills ? "gap-2" : "justify-center gap-0",
      )}
      {...tourAnchor("today-schedule")}
    >
      {t ? (
        <>
          <span className="sr-only">
            Change today&apos;s {t.workout.sessionName}:
          </span>
          <button
            type="button"
            className={item}
            onClick={() => actions!.open({ kind: "swap", ...t })}
          >
            <CalendarSync aria-hidden strokeWidth={1.75} /> Swap day
          </button>
          <button
            type="button"
            className={item}
            onClick={() => actions!.open({ kind: "skip", ...t })}
          >
            <SkipForward aria-hidden strokeWidth={1.75} /> Skip workout
          </button>
        </>
      ) : null}
      {wingItHref ? (
        <Link
          href={wingItHref}
          className={item}
          aria-label="Start Wing-It workout"
        >
          <Zap aria-hidden strokeWidth={1.75} /> Wing-It
        </Link>
      ) : null}
      {pills && t ? (
        <span className="ml-2 text-[13px] text-text-secondary">
          Changes this week only; each asks first
        </span>
      ) : null}
    </div>
  );
}

/**
 * Today's week strip (OVE-240), web only. Seven days of the current block
 * week; today is selected first. Selecting a day only changes what is shown
 * below it: today shows Today as always (passed in as `children`), another
 * day shows a preview of that day. Nothing is written until the lifter
 * confirms one of this week's adjustments in a dialog: skip a workout, train
 * a later workout today, or swap two days. The plan itself never changes, and
 * next week keeps its normal schedule. Client island; the server re-checks
 * every rule.
 *
 * Overload 2.0 A3: drawn as the one block card (design.md §5.2 BlockCard):
 * the block's name and "Week 4 of 6", the seven day cells (still the tabs
 * that pick the day shown below), a dashed divider, the block's week
 * segments, and the Deload tag with the next deload week's date. Today's
 * swap and skip moved into the workout card (TodayScheduleActions).
 */

export type OpenDialog =
  | { kind: "skip"; day: ThisWeekDay; workout: ThisWeekWorkout }
  | { kind: "train-today"; day: ThisWeekDay; workout: ThisWeekWorkout }
  | { kind: "swap"; day: ThisWeekDay; workout: ThisWeekWorkout };

const STATE_WORDS: Record<ThisWeekWorkout["state"], string> = {
  upcoming: "planned",
  in_progress: "in progress",
  complete: "done",
  skipped: "skipped",
};

function dayAriaLabel(day: ThisWeekDay): string {
  const parts = [day.dayLabel];
  if (day.isToday) parts.push("today");
  if (day.workout) {
    parts.push(`${day.workout.sessionName}, ${STATE_WORDS[day.workout.state]}`);
  } else {
    parts.push("rest day");
  }
  for (const s of day.skipped) parts.push(`${s.sessionName} skipped`);
  return parts.join(", ");
}

export function ThisWeekStrip({
  week,
  children,
}: {
  week: ThisWeekDto;
  children: ReactNode;
}) {
  const [selectedIso, setSelectedIso] = useState(week.today);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  // After midnight (or a refresh into another week) fall back to today.
  const selected =
    week.days.find((d) => d.dateIso === selectedIso) ??
    week.days.find((d) => d.isToday) ??
    week.days[0];
  const todayDay = week.days.find((d) => d.isToday) ?? null;
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Tabs pattern: arrows, Home, and End move the selected day.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = week.days.findIndex((d) => d.dateIso === selected.dateIso);
    const next =
      e.key === "ArrowRight"
        ? Math.min(i + 1, week.days.length - 1)
        : e.key === "ArrowLeft"
          ? Math.max(i - 1, 0)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? week.days.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    setSelectedIso(week.days[next].dateIso);
    tabs.current[next]?.focus();
  }

  const segments = blockSegments(week);
  const deload = deloadLine(week);
  const todayAdjustable =
    !week.blockedReason && todayDay?.workout?.adjustable
      ? { day: todayDay, workout: todayDay.workout }
      : null;

  return (
    <WeekActionsContext value={{ today: todayAdjustable, open: setDialog }}>
      <section
        aria-labelledby="this-week-heading"
        className="layered-card rounded-card p-4 md:p-6"
        {...tourAnchor("today-block")}
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="this-week-heading"
            className="min-w-0 truncate text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase md:text-[13px]"
          >
            {blockTitle(week)}
            <span className="sr-only">, this week</span>
          </h2>
          <p className="shrink-0 text-[15px] font-medium text-accent-text tabular-nums">
            Week {week.weekNumber} of {week.lengthWeeks}
          </p>
        </div>
        <div
          className="mt-3 -mx-1.5 grid grid-cols-7 gap-0.5 md:mx-0 md:gap-2"
          role="tablist"
          aria-labelledby="this-week-heading"
          onKeyDown={onKeyDown}
        >
          {week.days.map((day, i) => (
            <DayCell
              key={day.dateIso}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              day={day}
              selected={day.dateIso === selected.dateIso}
              onSelect={() => setSelectedIso(day.dateIso)}
            />
          ))}
        </div>
        <div
          aria-hidden
          className="my-3.5 border-t border-dashed border-edge-strong"
        />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <ol
            aria-label={`Block weeks, week ${week.weekNumber} of ${week.lengthWeeks}`}
            className="flex min-w-32 flex-1 items-start gap-1 md:gap-1.5"
          >
            {segments.map((s) => (
              <li key={s.week} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span
                  aria-hidden
                  data-state={s.state}
                  className={cn(
                    "h-1.5 rounded-full",
                    s.deload
                      ? "bg-deload-segment"
                      : s.state === "past"
                        ? "bg-primary/55"
                        : s.state === "current"
                          ? "bg-primary"
                          : "bg-surface-inset",
                  )}
                />
                <span
                  className={cn(
                    "hidden text-xs tabular-nums md:block",
                    s.state === "current"
                      ? "font-semibold text-accent-text"
                      : s.deload
                        ? "font-semibold text-deload-text"
                        : "text-text-secondary",
                  )}
                >
                  <span className="sr-only">
                    {s.state === "past"
                      ? "Done: "
                      : s.state === "current"
                        ? "This week: "
                        : ""}
                  </span>
                  W{s.week}
                  {s.deload ? <span className="sr-only"> (deload)</span> : null}
                </span>
              </li>
            ))}
          </ol>
          {deload ? (
            <p className="flex items-center gap-2 text-[13px] text-text-secondary tabular-nums">
              <Tag tone="deload">Deload</Tag>
              {deload}
            </p>
          ) : null}
        </div>
      </section>

      <div
        id="this-week-panel"
        role="tabpanel"
        aria-label={selected.isToday ? "Today" : selected.dayLabel}
        className="space-y-6"
      >
        {selected.isToday ? (
          children
        ) : (
          <DayPreview
            day={selected}
            todayDay={todayDay}
            blockedReason={week.blockedReason}
            onOpen={setDialog}
            onBackToToday={() => setSelectedIso(week.today)}
          />
        )}
      </div>

      {dialog?.kind === "skip" ? (
        <SkipDialog
          mesocycleId={week.mesocycleId}
          day={dialog.day}
          workout={dialog.workout}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === "train-today" ? (
        <TrainTodayDialog
          mesocycleId={week.mesocycleId}
          today={week.today}
          day={dialog.day}
          workout={dialog.workout}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === "swap" ? (
        <SwapDialog
          week={week}
          day={dialog.day}
          workout={dialog.workout}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </WeekActionsContext>
  );
}

export function DayCell({
  ref,
  day,
  selected,
  onSelect,
  panelId = "this-week-panel",
}: {
  ref: (el: HTMLButtonElement | null) => void;
  day: ThisWeekDay;
  selected: boolean;
  onSelect: () => void;
  /** The tab panel the cell controls (A4: Plan's sheet has its own). */
  panelId?: string;
}) {
  const w = day.workout;
  const label = w ? w.sessionName : day.skipped.length > 0 ? "Skipped" : "Rest";
  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      onClick={onSelect}
      aria-selected={selected}
      aria-controls={panelId}
      tabIndex={selected ? 0 : -1}
      aria-label={dayAriaLabel(day)}
      aria-current={day.isToday ? "date" : undefined}
      data-testid={`week-day-${day.dateIso}`}
      className={cn(
        // Design.md §5.2: weekday, date, planned label; today a solid accent
        // cell (no glow, OD-15); desktop draws raised tiles.
        "flex min-h-18 min-w-0 flex-col items-center justify-center gap-0.5 rounded-panel px-0 py-2 md:px-0.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-20 md:ring-1",
        day.isToday
          ? "bg-primary text-primary-foreground md:ring-transparent"
          : cn(
              "md:bg-surface-raised md:ring-edge hover:bg-surface-raised",
              selected &&
                "ring-2 ring-accent-edge md:ring-2 md:ring-accent-edge",
            ),
      )}
    >
      <span
        className={cn(
          "text-[12px] leading-4",
          day.isToday ? "text-primary-foreground/85" : "text-text-secondary",
        )}
      >
        {day.weekday}
      </span>
      <span
        className={cn(
          "text-[19px] leading-6 tabular-nums md:text-xl",
          day.isToday || w ? "font-semibold" : "text-text-secondary",
        )}
      >
        {day.dayOfMonth}
      </span>
      <span
        className={cn(
          "flex w-full min-w-0 items-center justify-center gap-0.5 text-[11.5px] leading-4 tracking-[-0.01em] md:text-[12px] md:tracking-normal",
          day.isToday
            ? "text-primary-foreground md:font-medium"
            : w
              ? "text-foreground"
              : "text-text-secondary",
          !w && day.skipped.length > 0 ? "line-through" : null,
        )}
      >
        {w?.state === "complete" ? (
          <Check
            aria-hidden
            className={cn(
              "size-3 shrink-0",
              day.isToday ? "text-primary-foreground" : "text-accent-text",
            )}
          />
        ) : null}
        <span className="truncate">{label}</span>
      </span>
    </button>
  );
}

/**
 * A day of the week: what sits on it, and what can change. On Today it shows
 * another day (today shows Today itself); on Plan's Change this week sheet
 * (Overload 2.0 A4, RD-A4-12) it shows any day, today included, where Train
 * today is never offered and there is no Back to today.
 */
export function DayPreview({
  day,
  todayDay,
  blockedReason,
  onOpen,
  onBackToToday,
}: {
  day: ThisWeekDay;
  todayDay: ThisWeekDay | null;
  blockedReason: string | null;
  onOpen: (d: OpenDialog) => void;
  onBackToToday?: () => void;
}) {
  const w = day.workout;
  // Today's own workout never "takes" today from itself.
  const todayTaken = day.isToday ? null : (todayDay?.workout ?? null);
  return (
    <div
      className="layered-card rounded-card p-5 md:p-6"
      data-testid="week-day-preview"
    >
      <p className="text-sm text-text-secondary">
        {day.dayLabel}
        {day.isPast ? " · earlier this week" : ""}
      </p>
      {w ? (
        <>
          <p className="mt-1 font-medium">
            {w.sessionName}
            {w.state !== "upcoming" ? (
              <span className="font-normal text-text-secondary">
                {" "}
                · {STATE_WORDS[w.state]}
              </span>
            ) : null}
          </p>
          {w.movedFrom ? (
            <p className="mt-0.5 text-sm text-text-secondary">
              Moved this week from {formatPlanDate(w.movedFrom)}.
            </p>
          ) : null}
          {w.state === "upcoming" && w.exercises.length > 0 ? (
            <ul className="mt-3 space-y-1.5 text-sm">
              {w.exercises.map((e, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="min-w-0">{e.name}</span>
                  <span className="shrink-0 tabular-nums text-text-secondary">
                    {e.scheme}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {w.loggedSessionId && w.state === "in_progress" ? (
              <Button asChild className="h-11">
                <Link href={`/log/${w.loggedSessionId}`}>Resume workout</Link>
              </Button>
            ) : null}
            {w.loggedSessionId && w.state === "complete" ? (
              <Button asChild variant="secondary" className="h-11">
                <Link href={`/history/${w.loggedSessionId}`}>View workout</Link>
              </Button>
            ) : null}
            {w.adjustable && !blockedReason ? (
              <>
                {todayTaken === null && !day.isToday ? (
                  <Button
                    className="h-11"
                    onClick={() =>
                      onOpen({ kind: "train-today", day, workout: w })
                    }
                  >
                    Train today
                  </Button>
                ) : null}
                <Button
                  variant="secondary"
                  className="h-11"
                  onClick={() => onOpen({ kind: "swap", day, workout: w })}
                >
                  Swap day
                </Button>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => onOpen({ kind: "skip", day, workout: w })}
                >
                  Skip workout
                </Button>
              </>
            ) : null}
          </div>
          {w.adjustable && !blockedReason && todayTaken !== null ? (
            <p className="mt-3 text-sm text-text-secondary">
              {todayTaken.adjustable
                ? `Today already has ${todayTaken.sessionName}. To train ${w.sessionName} today, swap the two days.`
                : `Today already has ${todayTaken.sessionName}, so ${w.sessionName} stays on another day.`}
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-1 font-medium">Rest day</p>
      )}
      {day.skipped.map((s) => (
        <p key={s.sessionId} className="mt-2 text-sm text-text-secondary">
          {s.sessionName} is skipped this week.
        </p>
      ))}
      {w?.adjustable && blockedReason ? (
        <p className="mt-3 text-sm text-text-secondary">{blockedReason}</p>
      ) : null}
      {onBackToToday ? (
        <button
          type="button"
          onClick={onBackToToday}
          className="mt-4 text-sm text-accent-text underline-offset-4 hover:underline"
        >
          Back to today
        </button>
      ) : null}
    </div>
  );
}

function useAdjustment() {
  const router = useRouter();
  const [error, setError] = useState<{
    message: string;
    stale: boolean;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  return { router, error, setError, pending, startTransition };
}

function ErrorNote({
  error,
  onReload,
}: {
  error: { message: string; stale: boolean } | null;
  onReload: () => void;
}) {
  if (!error) return null;
  return (
    <Alert variant="destructive" role="alert">
      <AlertDescription>
        {error.message}
        {error.stale ? (
          <>
            {" "}
            <button type="button" className="underline" onClick={onReload}>
              Reload
            </button>
          </>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

export function SkipDialog({
  mesocycleId,
  day,
  workout,
  onClose,
}: {
  mesocycleId: string;
  day: ThisWeekDay;
  workout: ThisWeekWorkout;
  onClose: () => void;
}) {
  const { router, error, setError, pending, startTransition } = useAdjustment();
  function confirm() {
    setError(null);
    startTransition(async () => {
      const res = await skipUpcomingWorkoutAction({
        mesocycleId,
        sessionId: workout.sessionId,
        scheduledFor: workout.scheduledFor,
      });
      if (!res.ok) {
        setError({
          message: res.error.message,
          stale: res.error.code === "conflict",
        });
        return;
      }
      toast.info(`${workout.sessionName} skipped this week.`);
      onClose();
      router.refresh();
    });
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Skip {workout.sessionName} this week?</DialogTitle>
          <DialogDescription>
            {workout.sessionName} on {day.isToday ? "today" : day.dayLabel} is
            marked skipped. It won&apos;t come back as a missed workout, and
            next week is unchanged. A skip can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <ErrorNote error={error} onReload={() => router.refresh()} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={pending}>
            {pending ? "Skipping…" : "Skip workout"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TrainTodayDialog({
  mesocycleId,
  today,
  day,
  workout,
  onClose,
}: {
  mesocycleId: string;
  today: string;
  day: ThisWeekDay;
  workout: ThisWeekWorkout;
  onClose: () => void;
}) {
  const { router, error, setError, pending, startTransition } = useAdjustment();
  function confirm() {
    setError(null);
    startTransition(async () => {
      const res = await rescheduleWorkoutAction({
        mesocycleId,
        sessionId: workout.sessionId,
        scheduledFor: workout.scheduledFor,
        from: day.dateIso,
        to: today,
        occupant: null,
      });
      if (!res.ok) {
        setError({
          message: res.error.message,
          stale: res.error.code === "conflict",
        });
        return;
      }
      // The existing start flow (gym choice, unfinished-workout warning).
      router.push(
        `/log/start?${new URLSearchParams({
          sessionId: workout.sessionId,
          scheduledFor: workout.scheduledFor,
        })}`,
      );
    });
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Train {workout.sessionName} today?</DialogTitle>
          <DialogDescription>
            {workout.sessionName} moves from {day.dayLabel} to today, for this
            week only. {day.weekday} becomes a rest day. Next week is unchanged.
            Then choose your gym to start.
          </DialogDescription>
        </DialogHeader>
        <ErrorNote error={error} onReload={() => router.refresh()} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={pending}>
            {pending ? "Moving…" : "Move to today"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SwapDialog({
  week,
  day,
  workout,
  onClose,
}: {
  week: ThisWeekDto;
  day: ThisWeekDay;
  workout: ThisWeekWorkout;
  onClose: () => void;
}) {
  const { router, error, setError, pending, startTransition } = useAdjustment();
  const options = week.days.filter(
    (d) => !d.isPast && d.dateIso !== day.dateIso,
  );
  const [target, setTarget] = useState<string | null>(null);
  const chosen = options.find((d) => d.dateIso === target) ?? null;
  const reasonBlocked = (d: ThisWeekDay): string | null =>
    d.workout && !d.workout.adjustable
      ? d.workout.state === "complete"
        ? "done"
        : d.workout.state === "in_progress"
          ? "started"
          : "can't move"
      : null;

  function confirm() {
    if (!chosen) return;
    setError(null);
    startTransition(async () => {
      const res = await rescheduleWorkoutAction({
        mesocycleId: week.mesocycleId,
        sessionId: workout.sessionId,
        scheduledFor: workout.scheduledFor,
        from: day.dateIso,
        to: chosen.dateIso,
        occupant: chosen.workout
          ? {
              sessionId: chosen.workout.sessionId,
              scheduledFor: chosen.workout.scheduledFor,
            }
          : null,
      });
      if (!res.ok) {
        setError({
          message: res.error.message,
          stale: res.error.code === "conflict",
        });
        return;
      }
      toast.info("Week updated. Next week is unchanged.");
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Swap {workout.sessionName} with…</DialogTitle>
          <DialogDescription>
            Pick a day this week. The two days trade places for this week only;
            your plan and next week are unchanged.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={target ?? ""}
          onValueChange={setTarget}
          aria-label="Day to swap with"
          className="gap-1"
        >
          {options.map((d) => {
            const blocked = reasonBlocked(d);
            const id = `swap-${d.dateIso}`;
            return (
              <div
                key={d.dateIso}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md px-2",
                  blocked ? "opacity-50" : "hover:bg-accent/60",
                )}
              >
                <RadioGroupItem
                  value={d.dateIso}
                  id={id}
                  disabled={blocked !== null}
                />
                <Label
                  htmlFor={id}
                  className="flex flex-1 justify-between gap-3 py-2 font-normal"
                >
                  <span>{d.isToday ? "Today" : d.dayLabel}</span>
                  <span className="text-muted-foreground">
                    {d.workout ? d.workout.sessionName : "Rest"}
                    {blocked ? ` · ${blocked}` : ""}
                  </span>
                </Label>
              </div>
            );
          })}
        </RadioGroup>
        {chosen ? (
          <div
            className="rounded-md bg-muted/50 p-3 text-sm"
            aria-live="polite"
          >
            <p className="font-medium">This week after the swap</p>
            <p className="mt-1">
              {day.isToday ? "Today" : day.dayLabel}:{" "}
              {chosen.workout ? chosen.workout.sessionName : "Rest"}
            </p>
            <p>
              {chosen.isToday ? "Today" : chosen.dayLabel}:{" "}
              {workout.sessionName}
            </p>
          </div>
        ) : null}
        <ErrorNote error={error} onReload={() => router.refresh()} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={pending || !chosen}>
            {pending ? "Swapping…" : "Swap days"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
