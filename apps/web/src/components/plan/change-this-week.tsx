"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { CalendarSync } from "lucide-react";
import type { ThisWeekDto } from "@overload/shared/contracts/schedule";
import {
  CHANGE_THIS_WEEK_COPY,
  canChangeThisWeek,
  firstChangeableDay,
} from "@overload/shared/plan/plan-root";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { tourAnchor } from "@/lib/tour/steps";
import {
  DayCell,
  DayPreview,
  SkipDialog,
  SwapDialog,
  TrainTodayDialog,
  type OpenDialog,
} from "@/components/logging/this-week-strip";

/**
 * Plan → Change this week (Overload 2.0 A4 design.md §7 P1; RD-A4-12): a row
 * that opens a sheet holding the shipped week controls from Today (OVE-240):
 * the day cells, the chosen day's preview and its actions (Swap day, Skip
 * workout, Train today), each with its shipped confirmation and the same
 * server actions. A change applies to this week only, exactly as on Today;
 * nothing here adds a rule or a write. The row shows only while some workout
 * this week can still change; once open, the sheet stays until closed.
 */
export function ChangeThisWeek({ week }: { week: ThisWeekDto }) {
  const [open, setOpen] = useState(false);
  const show = canChangeThisWeek(week);
  if (!show && !open) return null;
  return (
    <>
      {show ? (
        <GroupedList label={CHANGE_THIS_WEEK_COPY.row}>
          <Row
            lead={<IconTile icon={CalendarSync} />}
            title={CHANGE_THIS_WEEK_COPY.row}
            subtitle={CHANGE_THIS_WEEK_COPY.rowSubtitle}
            onClick={() => setOpen(true)}
            data={tourAnchor("plan-change-week")}
          />
        </GroupedList>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          data-testid="change-this-week"
          className="max-h-[90dvh] gap-4 overflow-y-auto rounded-card border-edge-strong bg-surface p-5 max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-b-none max-md:pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-xl md:p-6"
        >
          <DialogHeader className="pr-10 text-left">
            <DialogTitle className="text-[17px] leading-[22px] font-semibold">
              {CHANGE_THIS_WEEK_COPY.title}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-text-secondary tabular-nums">
              {`Week ${week.weekNumber} of ${week.lengthWeeks} · ${week.rangeLabel}`}
            </DialogDescription>
          </DialogHeader>
          <WeekChanges week={week} />
          <p className="text-center text-[13px] text-text-secondary">
            {CHANGE_THIS_WEEK_COPY.note}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The day cells (a tablist) and the chosen day's preview with its actions. */
function WeekChanges({ week }: { week: ThisWeekDto }) {
  const panelId = useId();
  const [selectedIso, setSelectedIso] = useState(() =>
    firstChangeableDay(week),
  );
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected =
    week.days.find((d) => d.dateIso === selectedIso) ??
    week.days.find((d) => d.isToday) ??
    week.days[0];
  const todayDay = week.days.find((d) => d.isToday) ?? null;
  if (!selected) return null;

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = week.days.findIndex((d) => d.dateIso === selected!.dateIso);
    const last = week.days.length - 1;
    const next =
      e.key === "ArrowRight"
        ? Math.min(i + 1, last)
        : e.key === "ArrowLeft"
          ? Math.max(i - 1, 0)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    setSelectedIso(week.days[next].dateIso);
    tabs.current[next]?.focus();
  }

  return (
    <div className="grid gap-4">
      <div
        role="tablist"
        aria-label={CHANGE_THIS_WEEK_COPY.daysLabel}
        onKeyDown={onKeyDown}
        className="grid grid-cols-7 gap-1 md:gap-2"
      >
        {week.days.map((day, i) => (
          <DayCell
            key={day.dateIso}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            day={day}
            panelId={panelId}
            selected={day.dateIso === selected.dateIso}
            onSelect={() => setSelectedIso(day.dateIso)}
          />
        ))}
      </div>
      <div
        id={panelId}
        role="tabpanel"
        aria-label={selected.isToday ? "Today" : selected.dayLabel}
      >
        <DayPreview
          day={selected}
          todayDay={todayDay}
          blockedReason={week.blockedReason}
          onOpen={setDialog}
        />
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
    </div>
  );
}
