import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { icons as lucide, type LucideIcon } from "lucide-react";
import { icons, type IconConcept } from "@overload/shared/design/icons";
import { typeScale, type TypeRoleName } from "@overload/shared/design/tokens";
import { OverloadLockup } from "@/components/brand/overload-lockup";
import { PlaceholderAvatar, CountBadge } from "@/components/layered/avatar";
import { LayeredCard, Panel } from "@/components/layered/card";
import { GlassSurface } from "@/components/layered/glass-bar";
import { Ring } from "@/components/layered/ring";
import { SectionLabel } from "@/components/layered/section-label";
import { Tag } from "@/components/layered/tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoalCard } from "@/components/goals/goal-card";
import type { ActiveGoalDto } from "@overload/shared/contracts/goals";
import { helpArticle, helpIndexFor } from "@overload/shared/help/catalog";
import { searchHelp } from "@overload/shared/help/search";
import { ArticleView } from "@/components/help/article-view";
import { BestMatchCard, SuggestionChips } from "@/components/help/help-search";
import { StillStuck, TopicGrid } from "@/components/help/help-panes";
import { BillingQuestions } from "@/components/settings/billing-questions";
import { UpgradeNoteView } from "@/components/billing/upgrade-note";
import { LockLine } from "@/components/layered/lock-line";
import { PlanCheckFailed } from "@/components/billing/plan-check-failed";
import { FeatureLists } from "@/components/billing/feature-lists";
import { proFeatures } from "@overload/shared/billing/features";
import { LOCK_COPY } from "@overload/shared/entitlements/copy";
import { MAIN_ID, SkipLink } from "@/components/shell/skip-link";
import { ProfileGallery } from "./profile-gallery";

/**
 * The Layered component gallery (Overload 2.0 A1, RD-8): every shared web
 * primitive in both appearances, for review and for the Playwright screenshot
 * baselines (apps/web/e2e/visual). Static mock content, no account data, no
 * network. It does not exist on Production: a Production build prerenders
 * not-found.
 */
export const metadata: Metadata = {
  title: "Design system · Overload",
  robots: { index: false, follow: false },
};

const SWATCHES = [
  ["canvas", "bg-canvas"],
  ["surface", "bg-surface"],
  ["surfaceRaised", "bg-surface-raised"],
  ["surfaceInset", "bg-surface-inset"],
  ["surfaceStrong", "bg-surface-strong"],
  ["accent (primary)", "bg-primary"],
  ["accentSoft", "bg-accent-soft"],
  ["progressFill", "bg-progress-fill"],
  ["deloadFill", "bg-deload-fill"],
  ["deloadSegment", "bg-deload-segment"],
  ["destructive", "bg-destructive"],
  ["glassSolid", "bg-glass-solid"],
] as const;

const TYPE_SAMPLES: Record<TypeRoleName, string> = {
  display: "185",
  title1: "Upper B",
  title2: "Barbell Bench Press",
  greeting: "Good evening, Sam.",
  headline: "Log set 2",
  body: "Last time: 185 × 8, 185 × 8, 180 × 8",
  bodyStrong: "Leverage Chest Press",
  callout: "You hit 8 reps on every set twice in a row.",
  caption: "3 sets · 6–8 reps",
  label: "Strength Block 2",
  tab: "History",
};

const GALLERY_GOAL_BASE = {
  exerciseArchived: false,
  gymId: null,
  gymName: null,
  gymArchived: false,
  createdAtIso: "2026-11-02T15:00:00.000Z",
  createdLabel: "Nov 2, 2026",
};

/** Static GoalCards: measured, and a machine goal before any performance. */
const GALLERY_GOALS: ActiveGoalDto[] = [
  {
    ...GALLERY_GOAL_BASE,
    goalId: "gallery-bench",
    exerciseId: "gallery-bench",
    exerciseName: "Barbell Bench Press",
    targetWeightLbs: 225,
    targetReps: 5,
    targetLabel: "225 lb × 5",
    percent: 86,
    targetE1rm: 263,
    best: {
      e1rm: 228,
      weightLbs: 180,
      reps: 8,
      dateIso: "2026-12-03",
      dateLabel: "Dec 3",
    },
  },
  {
    ...GALLERY_GOAL_BASE,
    goalId: "gallery-chest",
    exerciseId: "gallery-chest",
    exerciseName: "Leverage Chest Press",
    gymId: "gallery-gym",
    gymName: "Northside Strength",
    targetWeightLbs: 180,
    targetReps: 10,
    targetLabel: "180 lb × 10",
    percent: null,
    targetE1rm: 240,
    best: null,
  },
];

function toPascal(kebab: string): string {
  return kebab
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
}

function MapIcon({ concept }: { concept: IconConcept }) {
  const Icon = (lucide as Record<string, LucideIcon>)[
    toPascal(icons[concept].lucide)
  ];
  return Icon ? (
    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
  ) : null;
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <SectionLabel>{title}</SectionLabel>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  // Static: decided when the page is built (Vercel sets VERCEL_ENV at build
  // time). Fails closed: shown only on a Preview build or off Vercel, so a
  // Production build — or a Vercel build missing its system variables —
  // prerenders not-found (A1 review).
  if (!galleryAllowed()) notFound();
  return (
    <>
      <SkipLink />
      <main
        id={MAIN_ID}
        className="mx-auto max-w-[1200px] space-y-8 px-4 py-6 outline-none sm:px-6 lg:px-8"
      >
        <header className="flex items-center justify-between gap-4">
          <OverloadLockup />
          <h1 className="text-[13px] text-text-secondary">
            Layered design system · gallery
          </h1>
        </header>

        <Section title="Surfaces and status">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {SWATCHES.map(([name, cls]) => (
              <div key={name} className="space-y-1.5">
                <div
                  className={`h-12 rounded-control ring-1 ring-edge ${cls}`}
                />
                <p className="text-[12px] text-text-secondary">{name}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Type">
          <LayeredCard className="space-y-2">
            {(Object.keys(typeScale) as TypeRoleName[]).map((role) => {
              const r = typeScale[role];
              return (
                <div
                  key={role}
                  className="flex items-baseline justify-between gap-4 border-b border-edge pb-2 last:border-0 last:pb-0"
                >
                  <span
                    className="min-w-0 truncate tabular-nums"
                    style={{
                      fontSize: r.size,
                      lineHeight: `${r.lineHeight}px`,
                      fontWeight: r.weight,
                      letterSpacing: `${r.tracking}em`,
                      textTransform: "uppercase" in r ? "uppercase" : undefined,
                    }}
                  >
                    {TYPE_SAMPLES[role]}
                  </span>
                  <span className="shrink-0 text-[12px] text-text-secondary">
                    {role} · {r.size}/{r.lineHeight} · {r.weight}
                  </span>
                </div>
              );
            })}
          </LayeredCard>
        </Section>

        <div className="grid gap-8 lg:grid-cols-2">
          <Section title="Buttons">
            <LayeredCard className="space-y-3">
              <Button size="xl" className="w-full">
                <MapIcon concept="start" />
                Start workout
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button>Save</Button>
                <Button variant="secondary">Edit profile</Button>
                <Button variant="quiet">
                  <MapIcon concept="swapDay" />
                  Swap day
                </Button>
                <Button variant="link">Exercise history</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive">Delete account</Button>
                <Button disabled>Disabled</Button>
                <Button size="sm" variant="secondary">
                  Small
                </Button>
              </div>
              <Input
                placeholder="Search exercises"
                aria-label="Search exercises"
              />
            </LayeredCard>
          </Section>

          <Section title="Tags, avatars, badges">
            <LayeredCard className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Tag tone="progress" icon={<MapIcon concept="progress" />}>
                  Progress
                </Tag>
                <Tag tone="deload" icon={<MapIcon concept="deload" />}>
                  Deload
                </Tag>
                <Tag tone="deload" icon={<MapIcon concept="holdFlat" />}>
                  Hold — trend flat
                </Tag>
                <Tag tone="record" icon={<MapIcon concept="newBestSet" />}>
                  New best set
                </Tag>
                <Tag tone="accent">Pro</Tag>
                <Tag tone="attention">Missed</Tag>
                <Tag>Proposed</Tag>
              </div>
              <div className="flex items-center gap-3">
                <PlaceholderAvatar size={88} />
                <PlaceholderAvatar size={40} />
                <PlaceholderAvatar size={36} />
                <CountBadge count={3} label="3 new requests" />
              </div>
            </LayeredCard>
          </Section>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          <Section title="Cards and panels">
            <LayeredCard hero className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-1.5 text-[13px] text-text-secondary">
                    <MapIcon concept="gym" />
                    Northside Strength
                  </p>
                  <p className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em]">
                    Upper B
                  </p>
                  <p className="text-[13px] text-text-secondary">
                    4 exercises · about 55 min
                  </p>
                </div>
                <Ring
                  value={0}
                  label="0 of 12"
                  ariaLabel="0 of 12 sets logged"
                  size={66}
                />
              </div>
              <Panel current className="space-y-2">
                <p className="text-xs font-semibold tracking-[0.06em] text-accent-text uppercase">
                  Set 2 · now
                </p>
                <div className="flex items-baseline gap-6">
                  <span className="text-[48px] leading-[56px] font-medium tracking-[-0.04em] tabular-nums">
                    185
                    <span className="ml-1 text-[13px] text-text-secondary">
                      lb
                    </span>
                  </span>
                  <span className="text-[48px] leading-[56px] font-medium tracking-[-0.04em] tabular-nums">
                    8
                    <span className="ml-1 text-[13px] text-text-secondary">
                      reps
                    </span>
                  </span>
                </div>
              </Panel>
              <Panel className="text-[14px] text-text-secondary">
                Last time: 185 × 8, 185 × 8, 180 × 8
              </Panel>
            </LayeredCard>
          </Section>

          <Section title="Rings">
            <LayeredCard className="flex flex-wrap items-center gap-5">
              <Ring
                value={1 / 3}
                label="1 of 3"
                ariaLabel="1 of 3 sets logged"
              />
              {([56, 66, 80, 104] as const).map((size) => (
                <Ring
                  key={size}
                  value={0.86}
                  label="86%"
                  ariaLabel="86 percent of goal"
                  size={size}
                />
              ))}
            </LayeredCard>
          </Section>
        </div>

        <Section title="Goal cards (A4 RD-A4-14)">
          <div className="grid gap-3 lg:grid-cols-2">
            {GALLERY_GOALS.map((g) => (
              <GoalCard key={g.goalId} goal={g} />
            ))}
          </div>
        </Section>

        <HelpGallery />

        <FreeAndProGallery />

        <AccessibilityGallery />

        <ProfileGallery />

        <Section title="Glass (floating chrome only)">
          <div className="rounded-card bg-linear-to-br from-primary/40 via-canvas to-progress-fill p-6">
            <GlassSurface className="mx-auto flex h-16 max-w-sm items-center justify-around px-3">
              {(["today", "history", "plan", "goals", "you"] as const).map(
                (c, i) => (
                  <span
                    key={c}
                    className={
                      i === 0
                        ? "grid size-11 place-items-center rounded-full bg-accent-soft text-accent-text"
                        : "grid size-11 place-items-center text-text-secondary"
                    }
                  >
                    <MapIcon concept={c} />
                  </span>
                ),
              )}
            </GlassSurface>
          </div>
        </Section>

        <Section title="Icon map (Lucide ↔ SF Symbols)">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {(Object.keys(icons) as IconConcept[]).map((c) => (
              <div
                key={c}
                className="flex items-center gap-3 rounded-control bg-surface-raised px-3 py-2"
              >
                <MapIcon concept={c} />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{c}</p>
                  <p className="truncate text-[12px] text-text-secondary">
                    {icons[c].lucide} · {icons[c].sf}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Section>
      </main>
    </>
  );
}

/**
 * The Help & Learning Center's primitives (Overload 2.0 A5, spec §10.2):
 * suggested questions, the topic grid, a best match with its highlights, an
 * article with the personal facts a signed-in reader sees, Still stuck? and
 * the Plan & Billing Questions. Static: the catalogue and mock facts only.
 */
function HelpGallery() {
  const best = searchHelp(
    "change exercise after logging",
    helpIndexFor("web"),
  ).best;
  const article = helpArticle("why-deload", "web");
  return (
    <Section title="Help & guides (A5)">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-5">
          <SuggestionChips />
          <TopicGrid base="/help" />
          {best ? (
            <BestMatchCard
              article={best.article}
              highlights={best.highlights}
              base="/help"
              surface="app"
            />
          ) : null}
          <StillStuck supportAddress="help@overloadtraining.app" />
          <BillingQuestions />
        </div>
        {article ? (
          <LayeredCard className="px-7 py-6">
            <ArticleView
              article={article}
              surface="app"
              base="/you/help"
              headingLevel={2}
              blockFact={{ everyWeeks: 6, blockName: "Strength Block 2" }}
              exercise={{
                exerciseId: "00000000-0000-4000-8000-000000000001",
                exerciseName: "Overhead Press",
              }}
            />
          </LayeredCard>
        ) : null}
      </div>
    </Section>
  );
}

/**
 * Overload 2.0 A6 (spec §15 "Visual", design §13): the Pro note (sparkles,
 * dismissible), the lock line plain and boxed (a lock, never dismissible),
 * the plan-check line (no icon, no plan word) and Plan & Billing's two list
 * cards, drawn as `p3e-entStates-*`, `p3x-spotlight-*` and `p3e-dBilling-*`
 * draw them. The lists show the import line, as the staging board does.
 */
function FreeAndProGallery() {
  return (
    <Section title="Free and Pro (A6)">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-3">
          <UpgradeNoteView surface="exerciseCard" />
          <UpgradeNoteView surface="historyExercises" />
          <LockLine boxed>{LOCK_COPY.spotlight}</LockLine>
          <LockLine explore>{LOCK_COPY.planImport}</LockLine>
          <LockLine>{LOCK_COPY.trend}</LockLine>
          <PlanCheckFailed />
          <PlanCheckFailed compact />
        </div>
        <FeatureLists
          proLines={proFeatures({ client: "web", planImport: true })}
        />
      </div>
    </Section>
  );
}

/**
 * Overload 2.0 A6 (spec §10.1, §15 "Visual"; design §10): the skip link as it
 * shows when it takes keyboard focus, and the one focus outline (2 px ring
 * color at a 2 px offset) on a button, a small button, a field and a text
 * link. Drawn statically, because a screenshot never holds keyboard focus.
 * The live skip link is the page's first tab stop.
 */
function AccessibilityGallery() {
  const focused = "outline-2 outline-offset-2 outline-ring";
  return (
    <Section title="Keyboard focus (A6)">
      <LayeredCard className="space-y-4">
        <span className="inline-flex h-11 items-center rounded-full bg-surface-raised px-4 text-[15px] font-medium text-foreground shadow-float outline-2 outline-offset-2 outline-ring">
          Skip to content
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <Button tabIndex={-1} className={focused}>
            Save
          </Button>
          <Button
            tabIndex={-1}
            size="sm"
            variant="secondary"
            className={focused}
          >
            Small
          </Button>
          <span
            className={`rounded-sm font-semibold text-accent-text ${focused}`}
          >
            Exercise history
          </span>
        </div>
        <Input
          tabIndex={-1}
          readOnly
          defaultValue="185"
          aria-label="A focused field (sample)"
          className={focused}
        />
      </LayeredCard>
    </Section>
  );
}

/** Preview builds and non-Vercel builds (local, tests) only. */
function galleryAllowed(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.VERCEL_ENV) return env.VERCEL_ENV === "preview";
  return !env.VERCEL;
}
