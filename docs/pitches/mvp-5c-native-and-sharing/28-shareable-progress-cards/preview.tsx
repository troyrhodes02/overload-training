/**
 * Pitch 28 — Shareable Progress Cards: UI preview (design.md §4, §6, §15).
 * Self-contained: inline mock data, no data-layer imports, no network.
 * Excluded from typecheck, lint, format, and build (CLAUDE.md → UI-bearing
 * pitches).
 *
 * The CARD below is drawn with absolutely positioned boxes on a 1080 × 1920
 * stage scaled down by CSS, so every coordinate and size here IS the §4
 * specification in canvas pixels. The application draws the same layout with
 * the shared canvas renderer (both clients); this file is its visual contract.
 *
 * Preview chrome (outside the product frame): screen, card, style, and
 * appearance switchers.
 *
 * Shows:
 *   W1  Goal detail (reached) with "Share achievement"
 *   W2  Logged workout (finished) with "Share a set"
 *   W3  Choose a set
 *   W4  Composer — goal and set, Dark / Light / Photo, every switch
 *   States — loading, render failed, changed since opened, gone, not reached,
 *            not finished, no sets, identity missing, long name, bodyweight
 *   M3  The native composer's layout at iPhone width (design §15 governs)
 */
import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Download,
  ImageIcon,
  Share2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/* ───────────────────────────── mock data (lbs) ───────────────────────────── */

type CardStyle = "dark" | "light" | "photo";

type GoalSource = {
  kind: "goal";
  exerciseName: string;
  targetLabel: string; // "315 lb × 1"
  achievedLabel: string | null; // "320 lb × 1" or null when no set reaches it now
  dateLabel: string; // completion date
};
type SetSource = {
  kind: "set";
  exerciseName: string;
  weightLabel: string | null; // null = bodyweight
  reps: number;
  dateLabel: string;
};
type Source = GoalSource | SetSource;

const IDENTITY = { displayName: "Troy R.", username: "troy" };

const GOAL: GoalSource = {
  kind: "goal",
  exerciseName: "Barbell Bench Press",
  targetLabel: "315 lb × 1",
  achievedLabel: "320 lb × 1",
  dateLabel: "Nov 30, 2026",
};
const SET: SetSource = {
  kind: "set",
  exerciseName: "Incline Dumbbell Press",
  weightLabel: "80",
  reps: 10,
  dateLabel: "Dec 3, 2026",
};
const BODYWEIGHT_SET: SetSource = {
  kind: "set",
  exerciseName: "Pullup",
  weightLabel: null,
  reps: 12,
  dateLabel: "Dec 3, 2026",
};
const LONG_SET: SetSource = {
  kind: "set",
  exerciseName:
    "Single-Arm Half-Kneeling Landmine Press with Pause at the Bottom (Custom)",
  weightLabel: "1,002.5",
  reps: 12,
  dateLabel: "Dec 3, 2026",
};

const WORKOUT = {
  sessionName: "Push Day 1",
  dateLabel: "Wed, Dec 3",
  exercises: [
    {
      name: "Barbell Bench Press",
      sets: [
        { n: 1, label: "225 lb × 5" },
        { n: 2, label: "225 lb × 5" },
        { n: 3, label: "225 lb × 4" },
      ],
    },
    {
      name: "Incline Dumbbell Press",
      sets: [
        { n: 1, label: "80 lb × 10" },
        { n: 2, label: "80 lb × 9" },
      ],
    },
    { name: "Pullup", sets: [{ n: 1, label: "12 reps" }] },
  ],
};

/* ─────────────────────── the card (design §4 contract) ─────────────────────── */

type Selection = {
  date: boolean;
  achieved: boolean; // goal only
  displayName: boolean;
  username: boolean;
  branding: boolean;
};

const DEFAULTS: Selection = {
  date: true,
  achieved: true,
  displayName: false, // identity is OFF by default (approved decision 7)
  username: false,
  branding: true,
};

/** §4 palette — shipped token values, used directly because the card is an image. */
const STYLE = {
  dark: {
    bg: "#0b0b0c",
    glow: "linear-gradient(180deg, rgba(20,20,22,0) 40%, #141416 100%)",
    text: "#f2f2f3",
    muted: "#a1a1a8",
    eyebrow: "#2f7bff",
    rule: "#26262a",
  },
  light: {
    bg: "#f7f7f8",
    glow: "linear-gradient(180deg, rgba(255,255,255,0) 40%, #ffffff 100%)",
    text: "#0e0e10",
    muted: "#5f5f68",
    eyebrow: "#0159fd",
    rule: "#e4e4e8",
  },
  photo: {
    bg: "#1c1c1f",
    // 30% overall, deepening to 78% over the bottom 55%
    glow: "linear-gradient(180deg, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0.30) 45%, rgba(0,0,0,0.78) 100%)",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.78)",
    eyebrow: "rgba(255,255,255,0.88)",
    rule: "rgba(255,255,255,0.24)",
  },
} as const;

/** What the card shows, in drawing order — also the accessible summary. */
function cardLines(source: Source, sel: Selection) {
  const eyebrow = source.kind === "goal" ? "GOAL REACHED" : "LOGGED SET";
  const result =
    source.kind === "goal"
      ? source.targetLabel
      : source.weightLabel === null
        ? `${source.reps} reps`
        : `${source.weightLabel} lb × ${source.reps}`;
  const second =
    source.kind === "goal"
      ? sel.achieved && source.achievedLabel
        ? `Reached with ${source.achievedLabel}`
        : null
      : source.weightLabel === null
        ? "Bodyweight"
        : null;
  const meta = [
    sel.date
      ? source.kind === "goal"
        ? `Reached ${source.dateLabel}`
        : source.dateLabel
      : null,
    sel.displayName ? IDENTITY.displayName : null,
    sel.username ? `@${IDENTITY.username}` : null,
  ].filter(Boolean) as string[];
  return {
    eyebrow,
    name: source.exerciseName,
    result,
    second,
    meta: meta.join(" · "),
    branding: sel.branding,
  };
}

function cardSummary(source: Source, sel: Selection): string {
  const l = cardLines(source, sel);
  return [
    "Progress card",
    l.eyebrow === "GOAL REACHED" ? "Goal reached" : "Logged set",
    l.name,
    l.result,
    l.second,
    l.meta,
    l.branding ? "Overload" : null,
  ]
    .filter(Boolean)
    .join(". ");
}

/** §4 shrink rules, approximated for the preview (the renderer measures). */
function nameSize(name: string) {
  return name.length > 60 ? 56 : name.length > 40 ? 64 : 72;
}
function resultSize(result: string) {
  return result.length > 12 ? 112 : result.length > 10 ? 136 : 168;
}

function ProgressCard({
  source,
  sel,
  style,
  width,
}: {
  source: Source;
  sel: Selection;
  style: CardStyle;
  width: number;
}) {
  const l = cardLines(source, sel);
  const c = STYLE[style];
  const scale = width / 1080;
  return (
    <div
      role="img"
      aria-label={cardSummary(source, sel)}
      className="relative overflow-hidden rounded-xl border border-border"
      style={{ width, height: width * (16 / 9) }}
    >
      <div
        aria-hidden
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: 1080,
          height: 1920,
          transform: `scale(${scale})`,
          background: c.bg,
          fontFamily: "Inter, ui-sans-serif, system-ui",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {style === "photo" ? (
          // A mock photo: soft shapes standing in for the lifter's picture.
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(60% 40% at 35% 30%, #7a8796 0%, transparent 70%), radial-gradient(50% 35% at 70% 55%, #4b5563 0%, transparent 70%), linear-gradient(160deg, #9aa4ad 0%, #3f4650 60%, #22262b 100%)",
            }}
          />
        ) : null}
        <div className="absolute inset-0" style={{ background: c.glow }} />

        {l.branding ? (
          <div
            className="absolute flex items-center"
            style={{ left: 96, top: 240, gap: 20 }}
          >
            {/* The shipped mark (overload-mark.png / splash-icon.png), unchanged. */}
            <div
              style={{
                width: 64,
                height: 64,
                background: "#0459fd",
                clipPath:
                  "polygon(30% 5%, 82% 5%, 62% 25%, 40% 25%, 25% 42%, 25% 62%, 8% 78%, 3% 72%, 3% 37%)",
              }}
            />
            <span
              style={{
                fontSize: 44,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: style === "light" ? "#0e0e10" : "#ffffff",
              }}
            >
              Overload
            </span>
          </div>
        ) : null}

        <div
          className="absolute flex flex-col"
          style={{ left: 96, right: 96, bottom: 1920 - 1640 }}
        >
          <span
            style={{
              fontSize: 36,
              fontWeight: 600,
              letterSpacing: "0.12em",
              color: c.eyebrow,
            }}
          >
            {l.eyebrow}
          </span>
          <span
            style={{
              marginTop: 20,
              fontSize: nameSize(l.name),
              lineHeight: 1.12,
              fontWeight: 600,
              color: c.text,
              display: "-webkit-box",
              WebkitLineClamp: 3,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {l.name}
          </span>
          <span
            style={{
              marginTop: 40,
              fontSize: resultSize(l.result),
              lineHeight: 1,
              fontWeight: 600,
              letterSpacing: "-0.03em",
              color: c.text,
              whiteSpace: "nowrap",
            }}
          >
            {l.result}
          </span>
          {l.second ? (
            <span
              style={{
                marginTop: 28,
                fontSize: 44,
                fontWeight: 500,
                color: c.muted,
              }}
            >
              {l.second}
            </span>
          ) : null}
          {l.meta ? (
            <>
              <div
                style={{ marginTop: 48, height: 2, background: c.rule }}
              />
              <span
                style={{
                  marginTop: 32,
                  fontSize: 36,
                  color: c.muted,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {l.meta}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────── W1 / W2 entry ─────────────────────────────── */

function GoalDetailReached() {
  return (
    <section className="space-y-6">
      <a className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft aria-hidden className="size-4" /> Goal history
      </a>
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">Barbell Bench Press</h1>
        <p className="flex items-center gap-1.5 text-sm tabular-nums text-muted-foreground">
          <CircleCheck aria-hidden className="size-4" /> Reached Nov 30, 2026
        </p>
      </div>
      <p className="text-2xl font-semibold tabular-nums tracking-tight">
        315 lb × 1
      </p>
      <p className="text-sm text-muted-foreground">Set Oct 12, 2026</p>
      {/* NEW (W1): reached goals only; never on active or manually archived goals. */}
      <Button variant="outline" className="h-11">
        <Share2 aria-hidden className="size-4" /> Share achievement
      </Button>
      <div className="border-t border-border pt-3">
        <a className="text-sm text-primary">Exercise history ›</a>
      </div>
      <div className="border-t border-border pt-3 md:border-0">
        <Button className="h-11 w-full md:w-auto">Set a new goal</Button>
      </div>
    </section>
  );
}

function LoggedWorkoutFinished() {
  return (
    <section className="space-y-5">
      <a className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft aria-hidden className="size-4" /> History
      </a>
      <div>
        <h1 className="text-lg font-semibold">{WORKOUT.sessionName}</h1>
        <p className="text-sm text-muted-foreground">
          Wednesday, December 3 · Downtown Gym
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="h-11">
          <Share2 aria-hidden className="size-4" /> Share workout
        </Button>
        {/* NEW (W2): finished workouts with ≥1 saved set only. */}
        <Button variant="outline" className="h-11">
          <ImageIcon aria-hidden className="size-4" /> Share a set
        </Button>
      </div>
      {WORKOUT.exercises.map((e) => (
        <div key={e.name} className="space-y-2">
          <h2 className="text-sm font-semibold">{e.name}</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card text-sm tabular-nums">
            {e.sets.map((s) => (
              <li key={s.n} className="flex min-h-11 items-center justify-between px-4">
                <span className="text-muted-foreground">Set {s.n}</span>
                <span>{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/* ───────────────────────────── W3 Choose a set ───────────────────────────── */

function ChooseSet({ empty = false, notFinished = false }) {
  return (
    <section className="space-y-5">
      <a className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft aria-hidden className="size-4" /> {WORKOUT.sessionName}
      </a>
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">Choose a set</h1>
        <p className="text-sm text-muted-foreground">
          Pick the set for your card. Only that set is shown.
        </p>
      </div>
      {notFinished ? (
        <p className="text-sm text-muted-foreground">
          Finish this workout to make a card from its sets.
        </p>
      ) : empty ? (
        <p className="text-sm text-muted-foreground">
          This workout has no saved sets.
        </p>
      ) : (
        WORKOUT.exercises.map((e) => (
          <div key={e.name} className="space-y-2">
            <h2 className="text-sm font-semibold">{e.name}</h2>
            <ul className="divide-y divide-border rounded-lg border border-border bg-card text-sm tabular-nums">
              {e.sets.map((s) => (
                <li key={s.n}>
                  <a className="flex min-h-11 items-center gap-3 px-4 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="flex-1 text-muted-foreground">Set {s.n}</span>
                    <span>{s.label}</span>
                    <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

/* ───────────────────────────── W4 Composer ───────────────────────────── */

type ComposerState =
  | "ready"
  | "loading"
  | "preparing"
  | "render-failed"
  | "changed"
  | "photo-failed";

function SwitchRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-4">
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function Composer({
  source,
  state,
  identityMissing,
  canWebShare,
}: {
  source: Source;
  state: ComposerState;
  identityMissing: boolean;
  canWebShare: boolean;
}) {
  const [style, setStyle] = useState<CardStyle>("dark");
  const [sel, setSel] = useState<Selection>(DEFAULTS);
  const set = (k: keyof Selection) => (v: boolean) =>
    setSel((s) => ({ ...s, [k]: v }));
  const busy = state === "preparing" || state === "loading";
  const hasAchieved = source.kind === "goal" && source.achievedLabel !== null;

  return (
    <section className="space-y-5 pb-24 md:pb-0">
      <a className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft aria-hidden className="size-4" />
        {source.kind === "goal" ? "Goal" : "Choose a set"}
      </a>
      <h1 className="text-lg font-semibold">Progress card</h1>

      <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_1fr] md:items-start">
        {/* Preview — the rendered card itself (sticky at md+). */}
        <div className="mx-auto md:sticky md:top-6">
          {state === "loading" ? (
            <Skeleton className="aspect-[9/16] w-[min(60vh*9/16,280px)] rounded-xl md:w-[320px]" />
          ) : (
            <>
              <div className="md:hidden">
                <ProgressCard source={source} sel={sel} style={style} width={240} />
              </div>
              <div className="hidden md:block">
                <ProgressCard source={source} sel={sel} style={style} width={320} />
              </div>
            </>
          )}
        </div>

        <div className="space-y-5">
          {state === "changed" ? (
            <Alert>
              <AlertDescription>
                {source.kind === "goal"
                  ? "This goal changed since you opened it."
                  : "This set changed since you opened it."}{" "}
                The card now shows the saved values. Check it, then share again.
              </AlertDescription>
            </Alert>
          ) : null}
          {state === "render-failed" ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-3">
                Couldn&apos;t make the image. Try again.
                <Button size="sm" variant="outline">Try again</Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <p className="text-sm font-medium">Style</p>
            <ToggleGroup
              type="single"
              value={style}
              onValueChange={(v) => v && setStyle(v as CardStyle)}
              variant="outline"
              className="w-full"
              disabled={busy}
            >
              <ToggleGroupItem value="dark" className="h-11 flex-1">Dark</ToggleGroupItem>
              <ToggleGroupItem value="light" className="h-11 flex-1">Light</ToggleGroupItem>
              <ToggleGroupItem value="photo" className="h-11 flex-1">Photo</ToggleGroupItem>
            </ToggleGroup>
            {style === "photo" ? (
              <Button variant="link" className="h-auto px-0">Change photo</Button>
            ) : null}
            {state === "photo-failed" ? (
              <p className="text-sm text-destructive">
                Couldn&apos;t use that photo. Try another, or pick Dark or Light.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Show on card</p>
            <div className="divide-y divide-border rounded-lg border border-border bg-card">
              <SwitchRow id="date" label="Date" checked={sel.date} onChange={set("date")} />
              {hasAchieved ? (
                <SwitchRow
                  id="achieved"
                  label="The set that reached it"
                  checked={sel.achieved}
                  onChange={set("achieved")}
                />
              ) : null}
              {identityMissing ? (
                <p className="px-4 py-3 text-sm text-muted-foreground">
                  Add a display name or username in your profile to put it on a card.
                </p>
              ) : (
                <>
                  <SwitchRow id="dn" label="Display name" checked={sel.displayName} onChange={set("displayName")} />
                  <SwitchRow id="un" label="Username" checked={sel.username} onChange={set("username")} />
                </>
              )}
              <SwitchRow id="brand" label="Overload branding" checked={sel.branding} onChange={set("branding")} />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Only what&apos;s on the card is in the image. Once shared, it can&apos;t be taken back.
          </p>

          {/* Actions: fixed thumb bar on phones, inline at md+. */}
          <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
            <Button className="h-11 flex-1 md:flex-none" disabled={busy}>
              <Download aria-hidden className="size-4" />
              {state === "preparing" ? "Preparing the image…" : "Download image"}
            </Button>
            {canWebShare ? (
              <Button variant="outline" className="h-11" disabled={busy}>
                <Share2 aria-hidden className="size-4" /> Share…
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function Gone({ text }: { text: string }) {
  return (
    <section className="space-y-4">
      <a className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft aria-hidden className="size-4" /> Back
      </a>
      <h1 className="text-lg font-semibold">Progress card</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
    </section>
  );
}

/* ─────────────── M3: native composer at iPhone width (design §15) ─────────────── */

function NativeComposer({ source }: { source: Source }) {
  const [style, setStyle] = useState<CardStyle>("dark");
  const sel = DEFAULTS;
  return (
    <div className="mx-auto w-[390px] overflow-hidden rounded-[2rem] border border-border bg-background">
      <div className="flex h-11 items-center justify-between border-b border-border px-4 text-sm">
        <span className="text-primary">Cancel</span>
        <span className="font-semibold">Progress card</span>
        <span className="w-12" />
      </div>
      <div className="space-y-5 p-4">
        <div className="flex justify-center">
          <ProgressCard source={source} sel={sel} style={style} width={230} />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Style</p>
          <div className="flex rounded-lg bg-secondary p-0.5">
            {(["dark", "light", "photo"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStyle(s)}
                className={`h-11 flex-1 rounded-md text-sm capitalize ${style === s ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Show on card</p>
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {[
              ["Date", true],
              ...(source.kind === "goal" ? [["The set that reached it", true] as const] : []),
              ["Display name", false],
              ["Username", false],
              ["Overload branding", true],
            ].map(([label, on]) => (
              <div key={String(label)} className="flex min-h-11 items-center justify-between px-4 text-sm">
                {label}
                <Switch checked={Boolean(on)} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Only what&apos;s on the card is in the image. Once shared, it can&apos;t be taken back.
          </p>
        </div>
      </div>
      <div className="border-t border-border p-4 pb-8">
        <Button className="h-12 w-full">Share</Button>
      </div>
    </div>
  );
}

/* ───────────────────────────── preview chrome ───────────────────────────── */

const SCREENS = [
  "W1 Goal (reached)",
  "W2 Workout (finished)",
  "W3 Choose a set",
  "W3 No sets",
  "W3 Not finished",
  "W4 Goal card",
  "W4 Set card",
  "W4 Bodyweight set",
  "W4 Long name",
  "W4 Identity missing",
  "W4 Loading",
  "W4 Preparing",
  "W4 Render failed",
  "W4 Changed since opened",
  "W4 Photo failed",
  "Gone",
  "Not reached",
  "Card gallery (all styles)",
  "M3 Native composer",
] as const;

export default function ProgressCardsPreview() {
  const [screen, setScreen] = useState<(typeof SCREENS)[number]>("W4 Goal card");
  const [dark, setDark] = useState(true);
  const [webShare, setWebShare] = useState(true);

  const body = useMemo(() => {
    switch (screen) {
      case "W1 Goal (reached)":
        return <GoalDetailReached />;
      case "W2 Workout (finished)":
        return <LoggedWorkoutFinished />;
      case "W3 Choose a set":
        return <ChooseSet />;
      case "W3 No sets":
        return <ChooseSet empty />;
      case "W3 Not finished":
        return <ChooseSet notFinished />;
      case "W4 Goal card":
        return <Composer source={GOAL} state="ready" identityMissing={false} canWebShare={webShare} />;
      case "W4 Set card":
        return <Composer source={SET} state="ready" identityMissing={false} canWebShare={webShare} />;
      case "W4 Bodyweight set":
        return <Composer source={BODYWEIGHT_SET} state="ready" identityMissing={false} canWebShare={webShare} />;
      case "W4 Long name":
        return <Composer source={LONG_SET} state="ready" identityMissing={false} canWebShare={webShare} />;
      case "W4 Identity missing":
        return <Composer source={SET} state="ready" identityMissing canWebShare={webShare} />;
      case "W4 Loading":
        return <Composer source={GOAL} state="loading" identityMissing={false} canWebShare={webShare} />;
      case "W4 Preparing":
        return <Composer source={GOAL} state="preparing" identityMissing={false} canWebShare={webShare} />;
      case "W4 Render failed":
        return <Composer source={GOAL} state="render-failed" identityMissing={false} canWebShare={webShare} />;
      case "W4 Changed since opened":
        return <Composer source={SET} state="changed" identityMissing={false} canWebShare={webShare} />;
      case "W4 Photo failed":
        return <Composer source={SET} state="photo-failed" identityMissing={false} canWebShare={webShare} />;
      case "Gone":
        return <Gone text="This result isn't available anymore." />;
      case "Not reached":
        return <Gone text="This goal isn't reached yet. A card is available once it is." />;
      case "Card gallery (all styles)":
        return (
          <div className="flex flex-wrap gap-4">
            {(["dark", "light", "photo"] as const).map((s) => (
              <div key={s} className="space-y-2">
                <ProgressCard source={GOAL} sel={{ ...DEFAULTS, username: true }} style={s} width={220} />
                <ProgressCard source={SET} sel={DEFAULTS} style={s} width={220} />
                <ProgressCard source={BODYWEIGHT_SET} sel={{ ...DEFAULTS, date: false, branding: false }} style={s} width={220} />
              </div>
            ))}
          </div>
        );
      case "M3 Native composer":
        return <NativeComposer source={GOAL} />;
    }
  }, [screen, webShare]);

  return (
    <div className={dark ? "dark" : ""}>
      <div className="min-h-screen bg-background text-foreground">
        {/* Preview chrome — not product UI. */}
        <div className="flex flex-wrap items-center gap-2 border-b border-dashed border-border p-3 text-xs">
          <select
            value={screen}
            onChange={(e) => setScreen(e.target.value as (typeof SCREENS)[number])}
            className="rounded border border-border bg-background px-2 py-1"
          >
            {SCREENS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> Dark appearance
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={webShare} onChange={(e) => setWebShare(e.target.checked)} /> Browser can share files
          </label>
        </div>
        <main className="mx-auto max-w-4xl p-4 md:p-8">{body}</main>
      </div>
    </div>
  );
}
