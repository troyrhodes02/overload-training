"use client";

import { useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { HelpButton } from "@/components/help/help-button";
import { LockLine } from "@/components/layered/lock-line";
import { SegmentedControl } from "@/components/layered/segmented-control";
import { LOCK_COPY } from "@overload/shared/entitlements/copy";
import { Toggle } from "@/components/ui/toggle";
import type { TrendDto } from "@overload/shared/progression/history-types";
import { TrendChart } from "./trend-chart";

type View = {
  key: "e1rm" | "weight" | "reps";
  tab: string;
  /** Null: withheld on Free (a locked segment). */
  trend: TrendDto | null;
  unit: "lb" | "reps";
  latestLabel: string;
  seriesName: string;
  single: (value: number) => string;
  footnote: (n: number) => string;
};

/**
 * The trend of one scope (Exercise History design §4.5; Overload 2.0 A4
 * design §6 H5, RD-A4-9): a loaded lift has e1RM · Weight · Reps segments
 * (Reps follows each session's best set); on Free the e1RM and Weight
 * segments carry a lock and Reps is chosen, and a locked segment shows a
 * sentence, never a chart. A bodyweight lift has one Reps view and no
 * segments. Fewer than two points is a sentence, never a chart (R15). Client
 * island: it only renders what the server computed and gated.
 *
 * With `planUnknown` (Overload 2.0 A6, RD-A6-48) the plan was never checked,
 * so a null e1RM or Weight trend does not mean locked: those views are not
 * built at all, no segment reads "part of Pro", and Reps shows alone (with
 * no segmented control).
 */
export function ExerciseTrend({
  e1rm,
  weight,
  reps,
  scopeName,
  noGymScope = false,
  externalLoad,
  planUnknown = false,
}: {
  e1rm: TrendDto | null;
  weight: TrendDto | null;
  reps: TrendDto | null;
  /** The gym, for a machine or cable; null otherwise. */
  scopeName: string | null;
  /** A machine's legacy rows with no gym: the label isn't a place to be "at". */
  noGymScope?: boolean;
  /** A loaded lift; inferred from the points when not given. */
  externalLoad?: boolean;
  /** The page could not check the plan: no e1RM or Weight view (RD-A6-48). */
  planUnknown?: boolean;
}) {
  const loaded = externalLoad ?? (e1rm !== null || weight !== null);
  const at = noGymScope
    ? " with no gym recorded"
    : scopeName
      ? ` at ${scopeName}`
      : "";
  const sessions = (n: number) => `${n} session${n === 1 ? "" : "s"}`;
  const views: View[] = [];
  if (loaded && !planUnknown) {
    views.push({
      key: "e1rm",
      tab: "e1RM",
      trend: e1rm,
      unit: "lb",
      latestLabel: "Current",
      seriesName: "e1RM",
      single: (v) => `e1RM ${v} lb`,
      footnote: (n) => `${sessions(n)}${at} · Epley estimate`,
    });
    views.push({
      key: "weight",
      tab: "Weight",
      trend: weight,
      unit: "lb",
      latestLabel: "Last",
      seriesName: "Heaviest working set",
      single: (v) => `${v} lb`,
      footnote: (n) => `${sessions(n)}${at} · heaviest working set`,
    });
    if (reps) views.push(loadedRepsView(reps, sessions, at));
  } else if (loaded && reps) {
    // Plan unknown: the loaded lift's Reps view alone (its best-set words).
    views.push(loadedRepsView(reps, sessions, at));
  } else if (reps) {
    views.push({
      key: "reps",
      tab: "Reps",
      trend: reps,
      unit: "reps",
      latestLabel: "Last",
      seriesName: "Most reps in a set",
      single: (v) => `${v} reps`,
      footnote: (n) => `${sessions(n)} · most reps in a working set`,
    });
  }
  const open = views.filter((v) => v.trend !== null);
  if (open.length === 0) return null;
  return (
    <TrendSegments
      views={views}
      initial={open[0].key}
      heading={
        <div className="-my-2 flex items-center gap-1">
          <h2
            id="trend-heading"
            className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
          >
            Trend
            {scopeName ? <span> · {scopeName}</span> : null}
          </h2>
          {/* A5 CX3: how the estimate behind the trend is made; a
              bodyweight lift's trend is reps, with no estimate (RD-A5-104).
              Not while the plan is unknown: no estimate is drawn (RD-A6-67). */}
          {loaded && !planUnknown ? (
            <HelpButton context="exercise.trend" />
          ) : null}
        </div>
      }
    />
  );
}

/** A loaded lift's Reps view: the reps of each session's best set. */
function loadedRepsView(
  reps: TrendDto,
  sessions: (n: number) => string,
  at: string,
): View {
  return {
    key: "reps",
    tab: "Reps",
    trend: reps,
    unit: "reps",
    latestLabel: "Last",
    seriesName: "Reps (best set)",
    single: (v) => `${v} reps in the best set`,
    footnote: (n) => `${sessions(n)}${at} · reps of each session's best set`,
  };
}

function TrendSegments({
  views,
  initial,
  heading,
}: {
  views: View[];
  initial: View["key"];
  heading: ReactNode;
}) {
  const [selected, setSelected] = useState<View["key"]>(initial);
  const view = views.find((v) => v.key === selected) ?? views[0];
  return (
    <section aria-labelledby="trend-heading" className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {heading}
        {views.length > 1 ? (
          <SegmentedControl
            label="Trend view"
            value={view.key}
            onChange={(k) => setSelected(k as View["key"])}
            className="w-full sm:w-auto"
            segments={views.map((v) => ({
              key: v.key,
              label: v.tab,
              locked: v.trend === null,
            }))}
          />
        ) : null}
      </div>
      <div
        role={views.length > 1 ? "tabpanel" : undefined}
        aria-label={views.length > 1 ? view.tab : undefined}
        className="layered-card rounded-card p-4"
      >
        {view.trend === null ? (
          // A6 (RD-A6-4): the shared trend lock line, the same on iPhone.
          <LockLine>{LOCK_COPY.trend}</LockLine>
        ) : (
          <TrendView key={view.key} view={{ ...view, trend: view.trend }} />
        )}
      </div>
    </section>
  );
}

function TrendView({ view }: { view: View & { trend: TrendDto } }) {
  const { points, latest } = view.trend;
  // The projected-RIR overlay is e1RM-only and shows only when at least one
  // session had a set that could project (OVE-80). Local presentation state,
  // off by default: the concrete line is what loads.
  const canProject =
    view.key === "e1rm" && points.some((p) => p.projected != null);
  const [showProjected, setShowProjected] = useState(false);
  if (points.length === 0) {
    return (
      <p className="text-sm text-text-secondary">No finished workouts yet.</p>
    );
  }
  if (points.length === 1) {
    return (
      <p className="text-sm text-text-secondary">
        One session so far: {view.single(points[0].value)}. The trend starts at
        two.
      </p>
    );
  }
  const projecting = canProject && showProjected;
  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between gap-3">
        {canProject ? (
          <Toggle
            size="sm"
            variant="outline"
            pressed={showProjected}
            onPressedChange={setShowProjected}
            aria-label="Show projected capacity from the RIR you logged"
            className="text-xs"
          >
            <Sparkles className="size-3.5" />
            Projected (RIR)
          </Toggle>
        ) : (
          <span />
        )}
        {latest !== null ? (
          <div className="text-right">
            <div className="text-[11px] text-text-secondary">
              {view.latestLabel}
            </div>
            <div className="text-lg font-semibold tabular-nums tracking-tight">
              {latest} {view.unit}
            </div>
          </div>
        ) : null}
      </div>
      <TrendChart
        points={points}
        unit={view.unit}
        seriesName={view.seriesName}
        label={`${view.seriesName} per session`}
        showProjected={projecting}
      />
      <p className="text-xs text-text-secondary">
        {view.footnote(points.length)}
        {points.some((p) => p.scheduledDeload) ? " · ▫ deload week" : ""}
      </p>
      {projecting ? (
        <p className="text-xs text-text-secondary">
          The dotted line projects each set to failure from the RIR you logged —
          an estimate of what you might have had, not what you did, and never a
          target. Your e1RM, records, and progression never use it.
        </p>
      ) : null}
    </div>
  );
}
