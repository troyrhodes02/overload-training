import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";
import { tourAnchor } from "@/lib/tour/steps";
import {
  MesocycleStatusBadge,
  SectionHeading,
  StickyActions,
} from "@/components/plan/plan-bits";
import { formatPlanRange } from "@overload/shared/plan/calendar";
import {
  hasCloneSource,
  listMesocyclesForHome,
  type MesocycleSummaryDto,
} from "@/lib/plan/queries";
import { requireAccount } from "@/lib/data/account";
import { ImportEntry } from "@/components/plan/import-entry";
import { TrainingResources } from "@/components/plan/training-resources";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";
import { formatPlanDate } from "@overload/shared/plan/calendar";

export const metadata = { title: "Plan · Overload" };

function dateRange(m: MesocycleSummaryDto): string | null {
  return m.startDate && m.endDate
    ? formatPlanRange(m.startDate, m.endDate)
    : null;
}

function draftMeta(m: MesocycleSummaryDto): string {
  // Pitch 27C RD-8 (review NB3): the start date is chosen while activating,
  // so it isn't an item to finish.
  const n = Math.max(0, m.issueCount - (m.startDate ? 0 : 1));
  const state =
    n === 0
      ? "Ready to activate"
      : `${n} ${n === 1 ? "item" : "items"} to finish`;
  return m.startDate
    ? `${state} · starts ${formatPlanDate(m.startDate)}`
    : state;
}

function MesocycleRow({ m, meta }: { m: MesocycleSummaryDto; meta: string }) {
  return (
    <li>
      <Link
        href={`/plan/${m.id}`}
        className="flex min-h-14 items-center gap-3 px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <div className="min-w-0 flex-1">
          <p
            className={
              m.status === "archived"
                ? "flex items-center gap-2 text-sm font-medium text-muted-foreground"
                : "flex items-center gap-2 text-sm font-medium"
            }
          >
            <span className="truncate">{m.name}</span>
            <MesocycleStatusBadge status={m.status} />
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">{meta}</p>
        </div>
        <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
      </Link>
    </li>
  );
}

export default async function PlanHomePage() {
  const account = await requireAccount();
  const [home, canClone] = await Promise.all([
    listMesocyclesForHome(account),
    hasCloneSource(account),
  ]);
  const { active, drafts, previous } = home;
  const nothing = !active && drafts.length === 0 && previous.length === 0;

  if (nothing) {
    return (
      <section className="space-y-6">
        <h1 className="text-lg font-semibold" {...tourAnchor("page-plan")}>
          Plan
        </h1>
        <OpenSharedLink />
        <EmptyState
          title="No mesocycle yet. Create your first one."
          action={
            <Button asChild variant="outline">
              <Link href="/plan/new">New mesocycle</Link>
            </Button>
          }
        />
        <div className="pt-4">
          <ImportEntry account={account} />
        </div>
        {/* Overload 2.0 A2: a new account reaches Exercises and Gyms here. */}
        <TrainingResources />
      </section>
    );
  }

  return (
    <section className="space-y-6 pb-24 md:pb-0">
      <h1 className="text-lg font-semibold" {...tourAnchor("page-plan")}>
        Plan
      </h1>
      <OpenSharedLink />

      {/* Pitch 27C RD-19: this page is the Plan Library. */}
      <div className="space-y-1">
        <h2 className="text-base font-semibold">{PLAN_LIBRARY_COPY.title}</h2>
        <p className="text-sm text-muted-foreground">
          {PLAN_LIBRARY_COPY.intro}
        </p>
      </div>

      <SectionHeading level={3}>{PLAN_LIBRARY_COPY.active}</SectionHeading>
      {active ? (
        <Link
          href={`/plan/${active.id}`}
          className="block rounded-lg border border-border bg-card p-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-2 text-base font-medium">
                <span className="truncate">{active.name}</span>
                <MesocycleStatusBadge status="active" />
              </p>
              {dateRange(active) && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {dateRange(active)}
                </p>
              )}
              <p className="text-sm text-muted-foreground tabular-nums">
                {active.lengthWeeks}{" "}
                {active.lengthWeeks === 1 ? "week" : "weeks"} · deload every{" "}
                {active.deloadEveryWeeks} weeks
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {active.splitLabel} · {active.sessionCount}{" "}
                {active.sessionCount === 1 ? "session" : "sessions"}
              </p>
              {active.issueCount > 0 && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  {active.issueCount}{" "}
                  {active.issueCount === 1 ? "item needs" : "items need"}{" "}
                  attention
                </p>
              )}
            </div>
            <ChevronRight
              aria-hidden
              className="mt-1 size-4 text-muted-foreground"
            />
          </div>
        </Link>
      ) : (
        <p className="text-sm text-muted-foreground">
          {PLAN_LIBRARY_COPY.nothingActive}
        </p>
      )}

      {drafts.length > 0 && (
        <div>
          <SectionHeading level={3}>{PLAN_LIBRARY_COPY.drafts}</SectionHeading>
          <p className="-mt-1 mb-2 text-xs text-muted-foreground">
            {PLAN_LIBRARY_COPY.draftsHelp}
          </p>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {drafts.map((m) => (
              <MesocycleRow key={m.id} m={m} meta={draftMeta(m)} />
            ))}
          </ul>
        </div>
      )}

      {previous.length > 0 && (
        <div>
          <SectionHeading level={3}>
            {PLAN_LIBRARY_COPY.archived}
          </SectionHeading>
          <p className="-mt-1 mb-2 text-xs text-muted-foreground">
            {PLAN_LIBRARY_COPY.archivedHelp}
          </p>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {previous.map((m) => (
              <MesocycleRow
                key={m.id}
                m={m}
                meta={dateRange(m) ?? "Never activated"}
              />
            ))}
          </ul>
        </div>
      )}

      <StickyActions>
        <div className="flex gap-3">
          <Button asChild className="h-11 flex-1">
            <Link href="/plan/new">
              <Plus aria-hidden />
              New mesocycle
            </Link>
          </Button>
          {canClone && (
            <Button asChild variant="outline" className="h-11 flex-1">
              <Link href="/plan/clone">Clone previous</Link>
            </Button>
          )}
        </div>
      </StickyActions>

      {/* Its own section, below the plan and its actions: importing is a
          separate path from building or cloning a mesocycle. */}
      <div className="pt-6 md:pt-10">
        <ImportEntry account={account} />
      </div>

      {/* Overload 2.0 A2: Exercises and Gyms live here now. */}
      <div className="pt-6">
        <TrainingResources />
      </div>
    </section>
  );
}

/** Friends & Workout Sharing (Pitch 27): the way in to a pasted link or code. */
function OpenSharedLink() {
  return (
    <p className="-mt-4 text-sm">
      <Link
        href="/share"
        className="text-primary underline-offset-4 hover:underline"
      >
        Open a shared workout
      </Link>
    </p>
  );
}
