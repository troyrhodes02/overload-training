import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ArchiveExerciseButton } from "@/components/exercises/archive-exercise-button";
import { ExerciseThumb } from "@/components/exercises/exercise-thumb";
import { FavoriteButton } from "@/components/exercises/favorite-button";
import { ExerciseGoals } from "@/components/exercises/history/exercise-goals";
import { ExerciseRecords } from "@/components/exercises/history/exercise-records";
import { ExerciseTrend } from "@/components/exercises/history/exercise-trend";
import { SessionHistoryList } from "@/components/exercises/history/session-history-list";
import { CreatedToast } from "@/components/feedback/created-toast";
import { GymSelector } from "@/components/progression/gym-selector";
import { HelpButton } from "@/components/help/help-button";
import { ProgressTag } from "@/components/progression/progress-tag";
import { Recommendation } from "@/components/progression/recommendation";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { PlanCheckFailed } from "@/components/billing/plan-check-failed";
import { Tag } from "@/components/layered/tag";
import type { ExerciseDetailDto } from "@/lib/exercises/queries";
import { newGoalFormHref, type ExerciseGoalsDto } from "@/lib/goals/queries";
import type {
  ExerciseHistoryDto,
  HistoryNextDto,
} from "@/lib/progression/history-queries";
import { formatRepTarget } from "@overload/shared/plan/rep-target";

type Params = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

/**
 * The exercise page (Exercise History & PR Intelligence design §7; Overload
 * 2.0 A4 design §6 H5, RD-A4-11): what to do next, the records, the trend,
 * every session with the call it led to, the goals on the lift, and About.
 * One component for both of its URLs — `/history/exercises/[id]` (History →
 * Exercises) and `/exercises/[id]` (the library) — which differ only in their
 * back link and their own path. Everything is computed on the read from the
 * logged sets and gated on the server; nothing here writes (the only actions
 * are the existing favourite and archive-custom-exercise controls). A machine
 * or cable shows one gym's book at a time (`?gym=`); `?sessions=all` lists
 * every session.
 */
export function ExerciseHistoryPage({
  exercise,
  history,
  goals,
  sp,
  basePath,
  back,
  archiveBackHref,
  planUnknown = false,
  planCheckLine = false,
}: {
  exercise: ExerciseDetailDto;
  history: ExerciseHistoryDto;
  goals: ExerciseGoalsDto;
  sp: Params;
  /** The page's own path, for its view-all links. */
  basePath: string;
  /** The back link; none in a desktop detail pane. */
  back: { href: string; label: string } | null;
  /** Where archiving a custom exercise returns. */
  archiveBackHref: string;
  /**
   * Overload 2.0 A6 (spec §8.3; RD-A6-48): the page could not check the
   * plan. The server already withheld every Pro field (and `locked` is
   * null); the Pro tiles and segments are then not drawn at all, so nothing
   * reads "Part of Pro" or locked.
   */
  planUnknown?: boolean;
  /**
   * With `planUnknown`: show the plan-check line in the note's place. Off in
   * History → Exercises' detail pane, whose list already shows it (one line
   * per page, RD-A6-39).
   */
  planCheckLine?: boolean;
}) {
  const selected = history.selectedScope;
  const scopeName = history.gymVariable && selected ? selected.label : null;
  const noGymScope = history.gymVariable && selected?.key === "none";

  // Links that keep the page's other params (gym, back-link context).
  const hrefWith = (sessions: "all" | null) => {
    const q = new URLSearchParams();
    for (const key of ["gym", "from"] as const) {
      const v = first(sp[key]);
      if (v) q.set(key, v);
    }
    if (sessions) q.set("sessions", sessions);
    const s = q.toString();
    return `${basePath}${s ? `?${s}` : ""}`;
  };

  // "Set a goal" opens the existing form; a machine pre-selects the gym the
  // page shows when that gym is still active (R19).
  const newGoalHref = goals.newGoalEligible
    ? newGoalFormHref(
        exercise.id,
        history.gymVariable && selected && selected.key !== "none"
          ? { id: selected.key, archived: selected.archived }
          : null,
      )
    : null;

  // "Next time": the call, the not-enough-history line, or the per-gym note.
  // On Free the call is withheld server-side, leaving nothing to say here;
  // the section then gives way to the one upgrade invitation below.
  const callOf = (
    next: HistoryNextDto | null,
    repRange: { min: number; max: number } | null,
    /** The recurring workout's line, when there are several (its "?" names it). */
    lineLabel: string | null = null,
  ) =>
    next?.kind === "no_gym" ? (
      <p className="text-sm text-text-secondary">
        Calls for machines are made per gym.
      </p>
    ) : next?.kind === "call" && next.insufficientNote ? (
      <p className="text-sm text-text-secondary">{next.insufficientNote}</p>
    ) : next?.kind === "call" && (next.tag || next.recommendation) ? (
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {next.tag ? <ProgressTag state={next.tag} /> : null}
          <Recommendation recommendation={next.recommendation} />
        </div>
        {/* A5 CX1: only with the call the server returned (none on Free).
            The page's call carries no RIR qualifier, so the sheet uses the
            general Hold and Progress words (RD-A5-96, RD-A5-109). With
            several workouts each "?" names its line (RD-A5-112). */}
        {next.recommendation ? (
          <HelpButton
            context="exercise.call"
            className="-mt-1 -mr-2"
            labelSuffix={lineLabel}
            call={{
              recommendation: next.recommendation,
              tag: next.tag,
              rirEffect: "unknown",
              repTarget: repRange
                ? formatRepTarget(repRange.min, repRange.max)
                : null,
              when: "next",
              externalLoad: history.externalLoad,
            }}
          />
        ) : null}
      </div>
    ) : null;
  // Two or more recurring workouts (Prescription-Aware Intelligence, design
  // Screen 4): one labeled line each, never one exercise-wide call.
  const workoutLines = history.nextByWorkout
    .map((w) => ({
      w,
      body: callOf(
        w.next,
        w.repRange,
        `${w.sessionName}, ${formatRepTarget(w.repRange.min, w.repRange.max)} reps`,
      ),
    }))
    .filter((x) => x.body !== null);
  const nextTime =
    history.nextByWorkout.length > 1 ? (
      workoutLines.length > 0 ? (
        <div className="space-y-3">
          {workoutLines.map(({ w, body }, i) => (
            // Two workouts may share a name; the list order is stable.
            <div key={i} className="space-y-1">
              <p className="text-sm font-medium tabular-nums">
                {w.sessionName} ·{" "}
                {formatRepTarget(w.repRange.min, w.repRange.max)} reps
              </p>
              {body}
            </div>
          ))}
        </div>
      ) : null
    ) : (
      callOf(
        history.next,
        history.nextByWorkout.length === 1
          ? history.nextByWorkout[0].repRange
          : null,
      )
    );

  return (
    <section className="grid gap-6 pb-8">
      <CreatedToast show={sp.created === "1"} message="Exercise added" />
      {back ? (
        <Link
          href={back.href}
          className="inline-flex min-h-11 items-center gap-1 self-start text-[15px] font-medium text-accent-text hover:underline"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
      ) : null}

      <div className="flex items-start gap-3">
        <ExerciseThumb
          name={exercise.name}
          imageUrl={exercise.imageUrl}
          size="sm"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.01em] break-words">
            {exercise.name}
          </h1>
          <p className="text-sm text-text-secondary">
            {exercise.primaryMuscleLabel} · {exercise.equipmentLabel}
          </p>
          {exercise.isCustom || exercise.isArchived ? (
            <div className="flex gap-2">
              {exercise.isCustom && <Tag tone="neutral">Custom</Tag>}
              {exercise.isArchived && <Tag tone="neutral">Archived</Tag>}
            </div>
          ) : null}
        </div>
        {/* A5 CX3: what this page shows and where it comes from. */}
        <HelpButton context="exercise.header" className="-mt-1" />
        {!exercise.isArchived && (
          <FavoriteButton
            // Remount when the server value changes (e.g. starred on another screen).
            key={`${exercise.id}:${exercise.isFavorite}`}
            exerciseId={exercise.id}
            name={exercise.name}
            isFavorite={exercise.isFavorite}
          />
        )}
      </div>

      {history.gymVariable && selected ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-text-secondary">History at</span>
            {history.scopes.length > 1 ? (
              <GymSelector
                options={history.scopes.map((s) => ({
                  value: s.key,
                  label: s.label,
                }))}
                value={selected.key}
              />
            ) : (
              <span className="font-medium">{selected.label}</span>
            )}
          </div>
          <p className="text-xs text-text-secondary">
            Machines differ between gyms, so each gym keeps its own records.
          </p>
        </div>
      ) : null}

      {/*
        One column at every width, in the lifter's order (spec R30): the
        app shell keeps every page in one centered column, so on desktop the
        chart gains height, not a second column.
      */}
      <div className="flex flex-col gap-8">
        {!history.hasHistory ? (
          <div className="layered-card rounded-card px-4 py-6 text-center text-[15px] text-text-secondary">
            No sets logged yet. Log it in a workout and its sessions, records,
            and trend show up here.
          </div>
        ) : nextTime ? (
          <section aria-labelledby="next-heading" className="space-y-2">
            <h2 id="next-heading" className="text-base font-medium">
              Next time
            </h2>
            {nextTime}
          </section>
        ) : null}
        {/*
          One invitation for every insight withheld on this page, standing
          where the call would be (Entitlement Audit). Set by the server only
          when something was withheld, so no history means no invitation.
        */}
        {planUnknown && planCheckLine ? (
          <PlanCheckFailed />
        ) : history.locked ? (
          <UpgradeNote
            surface="exercise-page"
            variant="block"
            title="Strength insights are part of Pro"
            message="See estimated strength trends, personal-record insights, and smarter progression recommendations based on your training history."
          />
        ) : null}
        {history.records ? (
          <ExerciseRecords
            records={history.records}
            scopeName={scopeName}
            planUnknown={planUnknown}
          />
        ) : null}
        {history.hasHistory ? (
          <>
            <ExerciseTrend
              e1rm={history.trend.e1rm}
              weight={history.trend.weight}
              reps={history.trend.reps}
              scopeName={scopeName}
              noGymScope={noGymScope}
              externalLoad={history.externalLoad}
              planUnknown={planUnknown}
            />
            <SessionHistoryList
              rows={history.sessions.rows}
              total={history.sessions.total}
              showingAll={history.sessions.showingAll}
              externalLoad={history.externalLoad}
              noGymScope={noGymScope}
              viewAllHref={hrefWith("all")}
              recentOnlyHref={hrefWith(null)}
              scopeName={scopeName}
            />
          </>
        ) : null}
        <ExerciseGoals goals={goals} newGoalHref={newGoalHref} />
        <section aria-labelledby="about-heading" className="space-y-3">
          <h2 id="about-heading" className="text-base font-medium">
            About
          </h2>
          <ExerciseThumb
            name={exercise.name}
            imageUrl={exercise.imageUrl}
            size="lg"
          />
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-text-secondary">Primary</dt>
            <dd>{exercise.primaryMuscleLabel}</dd>
            {exercise.secondaryMuscleLabels.length > 0 && (
              <>
                <dt className="text-text-secondary">Also trains</dt>
                <dd>{exercise.secondaryMuscleLabels.join(", ")}</dd>
              </>
            )}
            <dt className="text-text-secondary">Equipment</dt>
            <dd>{exercise.equipmentLabel}</dd>
          </dl>
          {/* Library exercises are shared and read-only: only the account's
              own custom exercises can be archived (Multi-User Foundation). */}
          {exercise.canArchive && !exercise.isArchived && (
            <ArchiveExerciseButton
              exerciseId={exercise.id}
              name={exercise.name}
              backHref={archiveBackHref}
            />
          )}
        </section>
      </div>
    </section>
  );
}
