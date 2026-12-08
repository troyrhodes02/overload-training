import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { PlanBlockDto, PlanDayDto } from "@overload/shared/contracts/plan";
import { dayName, formatPlanRange } from "@overload/shared/plan/calendar";
import { cadenceLine, positionLine } from "@overload/shared/plan/block-lines";
import {
  CARDIO_STATE_LABEL,
  HISTORY_STATE_LABEL,
} from "@overload/shared/history/calendar";
import type { MesocycleSummaryDto } from "@/lib/plan/queries";
import { LayeredCard } from "@/components/layered/card";
import { SectionLabel } from "@/components/layered/section-label";
import { Tag, type TagTone } from "@/components/layered/tag";
import { ShareWorkoutButton } from "@/components/sharing/share-workout-button";

/**
 * Plan's top half on the web (OVE-341), in the order the owner asked for on
 * both clients: the active block card with Share inside it, This week
 * directly under it, then Sessions. Read from the same overview the phone's
 * Plan reads (`getPlanOverview`), so both show the same week, states and
 * shifts. Nothing here writes.
 */

const STATE_TONE: Record<keyof typeof HISTORY_STATE_LABEL, TagTone> = {
  upcoming: "neutral",
  in_progress: "accent",
  complete: "progress",
  skipped: "neutral",
  shifted: "neutral",
};

const sessionHref = (mesocycleId: string, sessionId: string) =>
  `/plan/${mesocycleId}/sessions/${sessionId}`;

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  timeZone: "UTC",
});

/** The date column from the ISO date (never the display label): "SUN", "6". */
function dateColumn(iso: string): { weekday: string; day: string } {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return { weekday: "", day: iso };
  return { weekday: WEEKDAY.format(d), day: String(d.getUTCDate()) };
}

/** The active block: what it is, where today sits in it, and Share. */
export function ActiveBlockCard({
  active,
  block,
}: {
  active: MesocycleSummaryDto;
  block: PlanBlockDto | null;
}) {
  const range =
    active.startDate && active.endDate
      ? formatPlanRange(active.startDate, active.endDate)
      : null;
  return (
    <LayeredCard className="space-y-1 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 text-[19px] leading-7 font-semibold">
          <Link
            href={`/plan/${active.id}`}
            className="rounded-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {active.name}
          </Link>
        </h2>
        <Tag tone="accent">Active</Tag>
      </div>
      {range ? (
        <p className="text-[15px] text-text-secondary tabular-nums">{range}</p>
      ) : null}
      {block ? (
        <p className="text-[15px] font-medium">{positionLine(block)}</p>
      ) : null}
      <p className="text-[15px] text-text-secondary tabular-nums">
        {active.lengthWeeks} {active.lengthWeeks === 1 ? "week" : "weeks"} ·{" "}
        {active.splitLabel} · {active.sessionCount}{" "}
        {active.sessionCount === 1 ? "session" : "sessions"}
      </p>
      {block ? (
        <p className="text-[15px] text-text-secondary tabular-nums">
          {cadenceLine(block)}
        </p>
      ) : null}
      {active.issueCount > 0 ? (
        <p className="text-[15px] text-text-secondary">
          {active.issueCount}{" "}
          {active.issueCount === 1 ? "item needs" : "items need"} attention
        </p>
      ) : null}
      {/* OVE-341: Share sits in the card, beside the way into the block,
          instead of a row of its own under it. */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <Link
          href={`/plan/${active.id}`}
          className="inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-accent-text hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Open block
          <ChevronRight aria-hidden className="size-4" />
        </Link>
        <ShareWorkoutButton
          source={{ kind: "block", mesocycleId: active.id }}
          title={active.name}
          buttonClassName="h-11"
        />
      </div>
    </LayeredCard>
  );
}

function DayRow({
  day,
  mesocycleId,
}: {
  day: PlanDayDto;
  mesocycleId: string;
}) {
  const { weekday, day: date } = dateColumn(day.dateIso);
  const rest = day.sessions.length === 0;
  return (
    <li className="flex min-h-14 items-start gap-3 px-4 py-2.5">
      <div
        className={
          day.isToday
            ? "w-12 shrink-0 text-center text-accent-text"
            : "w-12 shrink-0 text-center"
        }
      >
        <p className="text-[12px] leading-4 font-semibold tracking-[0.06em] uppercase">
          {weekday}
        </p>
        <p className="text-[17px] leading-6 font-semibold tabular-nums">
          {date}
        </p>
        {day.isToday ? (
          <p className="text-[12px] leading-4 font-medium">Today</p>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        {rest ? (
          <p className="flex min-h-11 items-center text-[15px] text-text-secondary">
            Rest
          </p>
        ) : null}
        {day.sessions.map((s, i) => (
          <p
            key={`${s.sessionId}-${i}`}
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href={sessionHref(mesocycleId, s.sessionId)}
              className="inline-flex min-h-11 items-center text-[15px] font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {s.sessionName}
            </Link>
            <Tag tone={STATE_TONE[s.state]}>{HISTORY_STATE_LABEL[s.state]}</Tag>
          </p>
        ))}
        {day.cardio.map((c, i) => (
          <p
            key={`${c.scheduledFor}-${i}`}
            className="flex flex-wrap items-center gap-2 text-[13px] text-text-secondary"
          >
            Cardio · {c.planned.type} · {c.planned.durationMin} min
            <Tag tone={c.state === "complete" ? "progress" : "neutral"}>
              {CARDIO_STATE_LABEL[c.state]}
            </Tag>
          </p>
        ))}
      </div>
    </li>
  );
}

/** This week of the active block, dated, with shifts applied (read-only). */
export function PlanThisWeek({ block }: { block: PlanBlockDto }) {
  const w = block.week;
  return (
    <section aria-labelledby="plan-this-week" className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="plan-this-week"
          className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
        >
          {w.isCurrentWeek ? "This week" : "Week"}
        </h2>
        <p className="text-[13px] text-text-secondary tabular-nums">
          {w.scheduledDeloadWeek
            ? `Week ${w.weekNumber} · ${w.rangeLabel} · Deload week`
            : `Week ${w.weekNumber} · ${w.rangeLabel}`}
        </p>
      </div>
      <ul className="divide-y divide-edge overflow-hidden rounded-card border border-edge-strong bg-card">
        {w.days.map((day) => (
          <DayRow key={day.dateIso} day={day} mesocycleId={block.summary.id} />
        ))}
      </ul>
    </section>
  );
}

/** The block's sessions by weekday, then any not on the schedule. */
export function PlanSessions({ block }: { block: PlanBlockDto }) {
  const scheduled = block.template.flatMap((s, i) =>
    s ? [{ day: dayName(i + 1), session: s }] : [],
  );
  const rows = [
    ...scheduled.map(({ day, session }) => ({
      key: session.id,
      title: `${day} · ${session.name}`,
      session,
    })),
    ...block.unscheduled.map((session) => ({
      key: session.id,
      title: `${session.name} · not on the schedule`,
      session,
    })),
  ];
  if (rows.length === 0) return null;
  return (
    <section className="space-y-2">
      <SectionLabel>Sessions</SectionLabel>
      <ul className="divide-y divide-edge overflow-hidden rounded-card border border-edge-strong bg-card">
        {rows.map((r) => (
          <li key={r.key}>
            <Link
              href={sessionHref(block.summary.id, r.session.id)}
              className="flex min-h-12 items-center gap-3 px-4 py-2 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1 truncate text-[15px]">
                {r.title}
              </span>
              <span className="text-[13px] text-text-secondary tabular-nums">
                {r.session.exerciseCount}{" "}
                {r.session.exerciseCount === 1 ? "exercise" : "exercises"}
              </span>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-text-secondary"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
