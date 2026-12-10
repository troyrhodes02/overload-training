import Link from "next/link";
import { ShareWorkoutButton } from "@/components/sharing/share-workout-button";
import { notFound } from "next/navigation";
import { Button, HIT_AREA_44 } from "@/components/ui/button";
import { CreatedToast } from "@/components/feedback/created-toast";
import {
  ActivateButton,
  DuplicateButton,
  MesocycleMenu,
} from "@/components/plan/lifecycle-controls";
import { ImportedBanner } from "@/components/plan/imported-banner";
import {
  BackLink,
  MesocycleStatusBadge,
  MetaLine,
  ReadinessPanel,
  SectionHeading,
  StickyActions,
} from "@/components/plan/plan-bits";
import {
  AddSessionButton,
  SessionActionsMenu,
} from "@/components/plan/session-controls";
import { UnscheduledList, WeekList } from "@/components/plan/week-list";
import {
  AddCardioButton,
  PlannedCardioLine,
  type CardioDayDto,
} from "@/components/plan/cardio-controls";
import { formatPlanDate, todayIso } from "@overload/shared/plan/calendar";
import {
  activationBlockers,
  PLAN_LIBRARY_COPY,
} from "@overload/shared/plan/library";
import { NamedWeekdays } from "@/components/plan/named-weekdays";
import { weekdaysFromNames } from "@overload/shared/plan/weekday-names";
import {
  getMesocycleWeek,
  occupancyOf,
  type SessionSummaryDto,
} from "@/lib/plan/queries";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Mesocycle · Overload" };

type PageProps = {
  params: Promise<{ mesocycleId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function MesocyclePage({
  params,
  searchParams,
}: PageProps) {
  const account = await requireAccount();
  const [{ mesocycleId }, sp] = await Promise.all([params, searchParams]);
  const m = await getMesocycleWeek(account, mesocycleId);
  if (!m) notFound();

  const archived = m.status === "archived";
  const today = todayIso(account.timeZone);
  const blockerCount = activationBlockers(m.readiness).length;
  const occupancy = occupancyOf(
    m.week.filter((s): s is SessionSummaryDto => s !== null),
  );
  const sessionActions = archived
    ? undefined
    : (s: SessionSummaryDto) => (
        <SessionActionsMenu
          mesocycleId={m.id}
          session={s}
          occupancy={occupancy}
          variant="row"
          active={m.status === "active"}
        />
      );
  const cardioDays: CardioDayDto[] = m.week.map((s, i) => ({
    dayOfWeek: i + 1,
    sessionName: s?.name ?? null,
    cardioId: m.cardio[i]?.id ?? null,
  }));
  // A draft whose sessions are named for weekdays and not yet scheduled (an
  // imported plan): offer those days. Offer only; the lifter accepts.
  const nameById = new Map(m.unscheduled.map((u) => [u.id, u.name]));
  const namedDays =
    m.status === "draft"
      ? weekdaysFromNames(m.unscheduled).map((x) => ({
          ...x,
          name: nameById.get(x.sessionId) ?? "",
        }))
      : [];
  const dates =
    m.startDate && m.endDate
      ? archived
        ? `${formatPlanDate(m.startDate)} – ${formatPlanDate(m.endDate)}`
        : `Starts ${formatPlanDate(m.startDate)} · ends ${formatPlanDate(m.endDate)}`
      : "No start date yet";

  return (
    <section className="space-y-6 pb-28 md:pb-0">
      <CreatedToast show={sp.created === "1"} message="Draft created" />
      <CreatedToast show={sp.saved === "1"} message="Details saved" />
      <CreatedToast
        show={sp.cloned === "1"}
        message="Clone created as a draft"
      />
      {/* Pitch 27C RD-20: a shared block was imported; nothing is active yet. */}
      {sp.added === "1" && m.status === "draft" && (
        <ImportedBanner>
          <ActivateButton
            mesocycleId={m.id}
            name={m.name}
            startDate={m.startDate}
            today={today}
            blockerCount={blockerCount}
            activeOther={m.activeOther}
            label={PLAN_LIBRARY_COPY.activateNow}
            className={`h-9 ${HIT_AREA_44}`}
          />
        </ImportedBanner>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <BackLink href="/plan" label={PLAN_LIBRARY_COPY.title} />
          <MesocycleMenu mesocycleId={m.id} status={m.status} canClone />
        </div>
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-[22px] leading-7 font-semibold tracking-[-0.02em]">
            <span
              className={archived ? "truncate text-text-secondary" : "truncate"}
            >
              {m.name}
            </span>
            <MesocycleStatusBadge status={m.status} />
          </h1>
          <MetaLine>{dates}</MetaLine>
          <MetaLine>
            {m.lengthWeeks} {m.lengthWeeks === 1 ? "week" : "weeks"} · deload
            every {m.deloadEveryWeeks} weeks · {m.splitLabel}
          </MetaLine>
          <p className="text-sm text-text-secondary">
            {PLAN_LIBRARY_COPY.stateNote[m.status]}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          {!archived && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/plan/${m.id}/details`}>Edit details</Link>
            </Button>
          )}
          {/* Pitch 27B (RD-7, RD-33): share the whole block. */}
          <ShareWorkoutButton
            source={{ kind: "block", mesocycleId: m.id }}
            title={m.name}
          />
        </div>
      </div>

      <ReadinessPanel
        mesocycleId={m.id}
        status={m.status}
        issues={m.readiness.issues}
      />

      <NamedWeekdays namedDays={namedDays} />

      <div>
        <SectionHeading>Week</SectionHeading>
        <WeekList
          mesocycleId={m.id}
          week={m.week}
          cardio={m.cardio}
          renderSessionActions={sessionActions}
          renderRestAction={
            archived
              ? undefined
              : (d) => (
                  <AddSessionButton
                    mesocycleId={m.id}
                    dayOfWeek={d.day}
                    active={m.status === "active"}
                  />
                )
          }
          renderCardio={
            archived
              ? undefined
              : (c) => (
                  <PlannedCardioLine
                    key={`${c.id}-${c.type}-${c.durationMin}`}
                    mesocycleId={m.id}
                    cardio={c}
                    days={cardioDays}
                  />
                )
          }
        />
        {!archived && <AddCardioButton mesocycleId={m.id} days={cardioDays} />}
      </div>

      {m.unscheduled.length > 0 && (
        <div>
          <SectionHeading>Not on the schedule</SectionHeading>
          <UnscheduledList
            mesocycleId={m.id}
            sessions={m.unscheduled}
            renderSessionActions={sessionActions}
          />
        </div>
      )}

      {m.status === "draft" && (
        <StickyActions>
          <ActivateButton
            mesocycleId={m.id}
            name={m.name}
            startDate={m.startDate}
            today={today}
            blockerCount={blockerCount}
            activeOther={m.activeOther}
          />
        </StickyActions>
      )}
      {archived && (
        <StickyActions>
          {/* Pitch 27C RD-5: a new draft; this block never changes. */}
          <DuplicateButton
            mesocycleId={m.id}
            sourceName={m.name}
            label={PLAN_LIBRARY_COPY.useAgain}
            className="h-11 w-full"
          />
        </StickyActions>
      )}
    </section>
  );
}
