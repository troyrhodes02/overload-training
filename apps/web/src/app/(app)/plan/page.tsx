import Link from "next/link";
import { Download, Library, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";
import { tourAnchor } from "@/lib/tour/steps";
import { StickyActions } from "@/components/plan/plan-bits";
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
import { PLAN_ROOT_COPY } from "@overload/shared/plan/plan-root";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import { getPlanOverview } from "@/lib/views/plan";
import { getThisWeek } from "@/lib/logging/this-week";
import {
  ActiveBlockCard,
  PlanSessions,
  PlanThisWeek,
} from "@/components/plan/plan-overview";
import { ChangeThisWeek } from "@/components/plan/change-this-week";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { SectionLabel } from "@/components/layered/section-label";
import { Tag } from "@/components/layered/tag";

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
  const archived = m.status === "archived";
  return (
    <Row
      href={`/plan/${m.id}`}
      lead={<IconTile icon={Library} />}
      title={m.name}
      titleClassName={archived ? "text-text-secondary" : undefined}
      subtitle={meta}
      trail={<Tag>{archived ? "Archived" : "Draft"}</Tag>}
    />
  );
}

const TITLE =
  "text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-foreground";

/**
 * Plan (Overload 2.0 A4 design.md §7 P1; `p3p-plan-*`): the active block
 * card, This week, the sessions with their planned set counts, Change this
 * week (a sheet over the shipped week controls, RD-A4-12), Training
 * resources, and the Plan Library with Open a shared workout. The OVE-341
 * order, in two columns from 1024 px.
 */
export default async function PlanHomePage() {
  const account = await requireAccount();
  const [home, canClone] = await Promise.all([
    listMesocyclesForHome(account),
    hasCloneSource(account),
  ]);
  // The week and sessions (OVE-341) only with an active block, and only when
  // the overview names the same block: an activation in another tab between
  // the two reads must never mix two blocks on one card.
  const overview = home.active ? await getPlanOverview(account) : null;
  const block =
    overview?.block && overview.block.summary.id === home.active?.id
      ? overview.block
      : null;
  // Change this week (A4): the shipped week read Today uses, for the same block.
  const thisWeek = block ? await getThisWeek(account) : null;
  const week = thisWeek?.mesocycleId === block?.summary.id ? thisWeek : null;
  const { active, drafts, previous } = home;
  const nothing = !active && drafts.length === 0 && previous.length === 0;

  if (nothing) {
    return (
      <section className="grid gap-6">
        <h1 className={TITLE} {...tourAnchor("page-plan")}>
          Plan
        </h1>
        <EmptyState
          title="No mesocycle yet. Create your first one."
          action={
            <Button asChild variant="outline" className="h-11">
              <Link href="/plan/new">New mesocycle</Link>
            </Button>
          }
        />
        <ImportEntry account={account} />
        {/* Overload 2.0 A2: a new account reaches Exercises and Gyms here. */}
        <TrainingResources />
        <OpenSharedRow />
      </section>
    );
  }

  return (
    <section data-wide-page className="grid gap-6 pb-24 md:pb-0">
      <h1 className={TITLE} {...tourAnchor("page-plan")}>
        Plan
      </h1>

      {/* OVE-341: the active block, This week directly under it, then
          Sessions, Training resources, and the Plan Library near the
          bottom (the same order as the phone). From 1024 px: the block and
          its week on the left, the rest on the right (design.md P1). */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="grid min-w-0 gap-6">
          {active ? (
            <>
              <ActiveBlockCard active={active} block={block} />
              {block ? <PlanThisWeek block={block} /> : null}
            </>
          ) : (
            <p className="text-[15px] text-text-secondary">
              {PLAN_LIBRARY_COPY.nothingActive}
            </p>
          )}
        </div>

        <div className="grid min-w-0 gap-6">
          {block ? (
            <div className="grid gap-3">
              <PlanSessions block={block} />
              {week ? <ChangeThisWeek week={week} /> : null}
            </div>
          ) : null}

          {/* Overload 2.0 A2: Exercises and Gyms live here now. */}
          <TrainingResources />

          {/* Pitch 27C RD-19: the Plan Library (drafts, archived blocks, new
              and cloned blocks, and import); A4: Open a shared workout. */}
          <div className="grid gap-3">
            <div className="grid gap-1">
              <h2 className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
                {PLAN_LIBRARY_COPY.title}
              </h2>
              <p className="text-[13px] text-text-secondary">
                {PLAN_LIBRARY_COPY.intro}
              </p>
            </div>

            {drafts.length > 0 && (
              <div className="grid gap-2">
                <SectionLabel as="h3">{PLAN_LIBRARY_COPY.drafts}</SectionLabel>
                <p className="-mt-1 text-[13px] text-text-secondary">
                  {PLAN_LIBRARY_COPY.draftsHelp}
                </p>
                <GroupedList label={PLAN_LIBRARY_COPY.drafts}>
                  {drafts.map((m) => (
                    <MesocycleRow key={m.id} m={m} meta={draftMeta(m)} />
                  ))}
                </GroupedList>
              </div>
            )}

            {previous.length > 0 && (
              <div className="grid gap-2">
                <SectionLabel as="h3">
                  {PLAN_LIBRARY_COPY.archived}
                </SectionLabel>
                <p className="-mt-1 text-[13px] text-text-secondary">
                  {PLAN_LIBRARY_COPY.archivedHelp}
                </p>
                <GroupedList label={PLAN_LIBRARY_COPY.archived}>
                  {previous.map((m) => (
                    <MesocycleRow
                      key={m.id}
                      m={m}
                      meta={dateRange(m) ?? "Never activated"}
                    />
                  ))}
                </GroupedList>
              </div>
            )}

            <OpenSharedRow />
          </div>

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
          <ImportEntry account={account} />
        </div>
      </div>
    </section>
  );
}

/**
 * Friends & Workout Sharing (Pitch 27): the way in to a pasted link or code,
 * a Plan Library row since A4 (design.md P1; it replaces the text link that
 * sat above the block card).
 */
function OpenSharedRow() {
  return (
    <GroupedList label={PLAN_ROOT_COPY.openShared}>
      <Row
        href="/share"
        lead={<IconTile icon={Download} />}
        title={PLAN_ROOT_COPY.openShared}
        subtitle={PLAN_ROOT_COPY.openSharedSubtitle}
      />
    </GroupedList>
  );
}
