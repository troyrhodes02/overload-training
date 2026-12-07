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
 *
 * Refinement R1 (design §16, 2026-12-05) adds, and supersedes W2/W4/M3 where
 * they differ:
 *   R1 Spotlight broadcast — the scoreboard template (design §16.4, RD-51);
 *   R1 Templates — Classic, Spotlight, Panel × Dark, Light, Photo, Video;
 *                  branding always on
 *   R1 W2 — the share icon and menu; a card icon on each set row
 *   R1 W4 — the visual-first web composer (template tiles, background,
 *           detail chips), video ready, making the video, video failed
 *   R1 M — the iPhone workout share sheet, Edit set "Share as card", the
 *          composer carousel, media menu, camera denied, making the video
 *
 * Refinement R3 (design §17, 2026-12-05): framing the photo or video.
 *   R3 M — the Adjust chip beside the media chip; Adjust mode (pinch, drag,
 *          Fill/Fit, Flip, Reset, Done) over the card, templates paused
 *   R3 W4 — the web's Adjust panel: drag, zoom slider, Fill/Fit, Flip, Reset
 *
 * Refinement R4 (design §18, 2026-12-05): fluid gestures, seamless
 * templates, and position.
 *   R4 M — the full-screen composer: live template pages side by side, the
 *          Position grid under Background; Adjust with one continuous
 *          pinch-and-pan gesture
 *   R4 W4 — the web Position radiogroup beside Background
 *   R4 Positions — every template at each of the nine positions
 *
 * Refinement R5 (design §19, 2026-12-06): longer videos, trimming, and
 * Change media.
 *   R5 M — the Media row (Change, Adjust, Trim) and the export line; the
 *          Change sheet; Trim mode (timeline, handles, readout); an older
 *          build without Trim
 *   R5 W4 — Change… and Remove, the export line, and the Trim panel
 */
import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  Check,
  ChevronLeft,
  Crop,
  FlipHorizontal2,
  RotateCcw,
  ChevronRight,
  CircleCheck,
  Download,
  Film,
  ImageIcon,
  ListTree,
  RefreshCw,
  Scissors,
  Share,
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
  weightLabel: "1002.5",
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

/* ═══════════════════ Refinement R1 (design §16, 2026-12-05) ═══════════════════
 * Templates (Classic, Spotlight, Panel) × backgrounds (Dark, Light, Photo,
 * Video); branding always on; icon-led entry points; the visual-first
 * composers; video export progress. The application draws every template
 * with the shared canvas renderer; these boxes are the visual contract.
 */

type Template = "classic" | "spotlight" | "panel";
type Background = "dark" | "light" | "photo" | "video";
const TEMPLATES: { id: Template; name: string }[] = [
  { id: "classic", name: "Classic" },
  { id: "spotlight", name: "Spotlight" },
  { id: "panel", name: "Panel" },
];

/**
 * Spotlight's scoreboard (design §16.4, RD-51): WEIGHT (with "lb") then
 * REPS, or LOAD "Bodyweight" then REPS. The same numbers as the result line.
 */
type Stat = { label: "WEIGHT" | "LOAD" | "REPS"; value: string; unit: string | null; word?: true };
function stats(source: Source): Stat[] {
  if (source.kind === "goal") {
    const [weight, , , reps] = source.targetLabel.split(" "); // "315 lb × 1"
    return [
      { label: "WEIGHT", value: weight, unit: "lb" },
      { label: "REPS", value: reps, unit: null },
    ];
  }
  const repsStat: Stat = { label: "REPS", value: String(source.reps), unit: null };
  return source.weightLabel === null
    ? [{ label: "LOAD", value: "Bodyweight", unit: null, word: true }, repsStat]
    : [{ label: "WEIGHT", value: source.weightLabel, unit: "lb" }, repsStat];
}

/** Spotlight's colors (shared renderer `SPOTLIGHT`): the slab, the accent, the board. */
const SPOT = {
  slab: "#0159fd",
  accent: { dark: "#2f7bff", light: "#0159fd", media: "#2f7bff" },
  board: { dark: "#141416", light: "#ffffff", media: "rgba(10,12,16,0.74)" },
  stripe: { dark: "rgba(47,123,255,0.07)", light: "rgba(1,89,253,0.06)" },
};

const MEDIA_BG =
  "radial-gradient(60% 40% at 35% 30%, #7a8796 0%, transparent 70%), radial-gradient(50% 35% at 70% 55%, #4b5563 0%, transparent 70%), linear-gradient(160deg, #9aa4ad 0%, #3f4650 60%, #22262b 100%)";

function Lockup({ color, size = 1 }: { color: string; size?: number }) {
  return (
    <div className="flex items-center" style={{ gap: 20 * size }}>
      <div
        style={{
          width: 64 * size,
          height: 64 * size,
          background: "#0459fd",
          clipPath:
            "polygon(30% 5%, 82% 5%, 62% 25%, 40% 25%, 25% 42%, 25% 62%, 8% 78%, 3% 72%, 3% 37%)",
        }}
      />
      <span style={{ fontSize: 44 * size, fontWeight: 600, letterSpacing: "-0.02em", color }}>Overload</span>
    </div>
  );
}

/* R3 framing (design §17, RD-57): the renderer's placement rules, inline. */
type Framing = { mode: "fill" | "fit"; zoom: number; x: number; y: number; flip: boolean };
const DEFAULT_FRAMING: Framing = { mode: "fill", zoom: 1, x: 0, y: 0, flip: false };
/** The mock clip: a landscape 16:9 frame, so Fill crops and Fit letterboxes. */
const MOCK_MEDIA = { width: 1920, height: 1080 };
function place(f: Framing) {
  const { width: w, height: h } = MOCK_MEDIA;
  const zoom = Math.min(4, Math.max(1, f.zoom));
  const base = f.mode === "fill" ? Math.max(1080 / w, 1920 / h) : Math.min(1080 / w, 1920 / h);
  const dw = w * base * zoom;
  const dh = h * base * zoom;
  const mx = Math.abs(dw - 1080) / 2;
  const my = Math.abs(dh - 1920) / 2;
  const x = Math.min(mx, Math.max(-mx, f.x));
  const y = Math.min(my, Math.max(-my, f.y));
  return { left: (1080 - dw) / 2 + x, top: (1920 - dh) / 2 + y, width: dw, height: dh };
}

function TemplateCard({
  source,
  sel,
  template,
  background,
  width,
  framing,
}: {
  source: Source;
  sel: Selection;
  template: Template;
  background: Background;
  width: number;
  /** R3: how the photo or video sits; absent = Fill, centered. */
  framing?: Framing;
}) {
  const l = cardLines(source, { ...sel, branding: true });
  const media = background === "photo" || background === "video";
  const c = STYLE[media ? "photo" : background];
  const scale = width / 1080;
  const shadow = media ? "0 0 12px rgba(0,0,0,0.4)" : undefined;
  const brandColor = background === "light" ? "#0e0e10" : media ? "#ffffff" : "#f2f2f3";
  const scrim =
    !media
      ? c.glow
      : template === "classic"
        ? "linear-gradient(180deg, rgba(0,0,0,0.59) 0px, rgba(0,0,0,0.59) 330px, rgba(0,0,0,0.08) 460px, rgba(0,0,0,0.08) 55%, rgba(0,0,0,0.61) 66%, rgba(0,0,0,0.72) 100%)"
        : template === "spotlight"
          ? "linear-gradient(180deg, rgba(0,0,0,0.59) 0px, rgba(0,0,0,0.59) 330px, rgba(0,0,0,0.08) 460px, rgba(0,0,0,0.08) 57%, rgba(0,0,0,0.36) 65%, rgba(0,0,0,0.69) 82%, rgba(0,0,0,0.72) 100%)"
          : "rgba(0,0,0,0.06)";
  // Compact overlays (design §16.4.2, RD-55): R1's type × about 0.72.
  const k = 0.72;
  const tone = media ? "media" : background === "light" ? "light" : "dark";
  return (
    <div
      role="img"
      aria-label={cardSummary(source, { ...sel, branding: true })}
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
          textShadow: shadow,
        }}
      >
        {media && framing ? (
          <>
            {/* Fit's backdrop where the media doesn't reach (CARD_FIT_BACKDROP). */}
            <div className="absolute inset-0" style={{ background: "#0b0b0c" }} />
            <div
              className="absolute"
              style={{
                ...place(framing),
                background: MEDIA_BG,
                transform: framing.flip ? "scaleX(-1)" : undefined,
              }}
            >
              {/* A landmark, so the flip is visible in the mock. */}
              <div className="absolute rounded-full bg-amber-300/80" style={{ left: "18%", top: "22%", width: 160, height: 160 }} />
            </div>
          </>
        ) : media ? (
          <div className="absolute inset-0" style={{ background: MEDIA_BG }} />
        ) : null}
        {background === "video" ? (
          <div className="absolute right-10 top-10 rounded-full bg-black/60 px-6 py-2 text-[36px] text-white">▶ 0:24</div>
        ) : null}
        <div className="absolute inset-0" style={{ background: scrim }} />

        {template === "classic" ? (
          <>
            <div className="absolute" style={{ left: 96, top: 240 }}>
              <Lockup color={brandColor} size={0.8} />
            </div>
            <div className="absolute flex flex-col" style={{ left: 96, right: 96, bottom: 280 }}>
              <span style={{ fontSize: 26, fontWeight: 600, letterSpacing: "0.12em", color: c.eyebrow }}>{l.eyebrow}</span>
              <span style={{ marginTop: 14, fontSize: Math.round(nameSize(l.name) * k), lineHeight: 1.1, fontWeight: 600, color: c.text }}>{l.name}</span>
              <span style={{ marginTop: 22, fontSize: Math.round(resultSize(l.result) * k), lineHeight: 1, fontWeight: 600, color: c.text, whiteSpace: "nowrap" }}>{l.result}</span>
              {l.second ? <span style={{ marginTop: 14, fontSize: 32, fontWeight: 500, color: c.muted }}>{l.second}</span> : null}
              {l.meta ? (
                <>
                  <div style={{ marginTop: 28, height: 2, background: c.rule }} />
                  <span style={{ marginTop: 22, fontSize: 28, color: c.muted }}>{l.meta}</span>
                </>
              ) : null}
            </div>
          </>
        ) : null}

        {template === "spotlight" ? (
          <SpotlightBroadcast l={l} stats={stats(source)} tone={tone} c={c} brandColor={brandColor} />
        ) : null}

        {template === "panel" ? (
          <div
            className="absolute flex flex-col"
            style={{
              left: 72,
              right: 72,
              bottom: 280,
              padding: 40,
              borderRadius: 36,
              background: media ? "rgba(0,0,0,0.62)" : background === "light" ? "#ffffff" : "#141416",
              border: background === "light" ? "2px solid #e4e4e8" : "none",
              textShadow: "none",
            }}
          >
            <span style={{ fontSize: 24, fontWeight: 600, letterSpacing: "0.12em", color: c.eyebrow }}>{l.eyebrow}</span>
            <span style={{ marginTop: 10, fontSize: Math.min(42, Math.round(nameSize(l.name) * k)), lineHeight: 1.12, fontWeight: 600, color: c.text }}>{l.name}</span>
            <span style={{ marginTop: 18, fontSize: Math.min(96, Math.round(resultSize(l.result) * k)), lineHeight: 1, fontWeight: 600, color: c.text, whiteSpace: "nowrap" }}>{l.result}</span>
            {l.second ? <span style={{ marginTop: 10, fontSize: 28, fontWeight: 500, color: c.muted }}>{l.second}</span> : null}
            <div style={{ marginTop: 26, height: 2, background: c.rule }} />
            <div className="flex items-center justify-between" style={{ marginTop: 18, gap: 24 }}>
              <span style={{ fontSize: 24, color: c.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.meta ?? ""}</span>
              <Lockup color={brandColor} size={0.55} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Spotlight (R1 revision, design §16.4, RD-51): a sports-broadcast
 * scoreboard. Header: the lockup left, a TRAINING HIGHLIGHT tag right, an
 * accent rule. The middle stays open for the photo or video. At the bottom:
 * a blue title slab (eyebrow, the name in capitals, an angled end) on a
 * scoreboard with WEIGHT and REPS side by side and a divider, the second
 * line under a hairline. Footer: the date or meta left, three accent bars
 * right. On Dark and Light, three faint diagonal bands fill the middle.
 */
function SpotlightBroadcast({
  l,
  stats: st,
  tone,
  c,
  brandColor,
}: {
  l: { eyebrow: string; name: string; second: string | null; meta: string | null };
  stats: Stat[];
  tone: "dark" | "light" | "media";
  c: { text: string; muted: string; rule: string };
  brandColor: string;
}) {
  const accent = SPOT.accent[tone];
  const longest = Math.max(...st.filter((s) => !s.word).map((s) => s.value.length + (s.unit ? 1.2 : 0)));
  const figure = longest > 6 ? 68 : longest > 4.5 ? 100 : 128;
  const strip = l.second && !st.some((s) => s.value === l.second) ? l.second : null;
  const name = l.name.toUpperCase();
  const nameSize = name.length > 40 ? 32 : name.length > 22 ? 38 : 44;
  return (
    <>
      {tone !== "media" ? (
        <svg className="absolute inset-0" width={1080} height={1920} aria-hidden>
          {[[520, 150], [720, 90], [860, 44]].map(([x, w]) => (
            <polygon key={x} points={`${x + 260},420 ${x + 260 + w},420 ${x + w - 200},1100 ${x - 200},1100`} fill={SPOT.stripe[tone]} />
          ))}
        </svg>
      ) : null}

      {/* Header */}
      <div className="absolute flex items-center justify-between" style={{ left: 96, right: 96, top: 240, height: 42 }}>
        <Lockup color={brandColor} size={0.66} />
        <span style={{ background: SPOT.slab, color: "#ffffff", fontSize: 22, fontWeight: 600, letterSpacing: "0.12em", padding: "6px 14px", textShadow: "none" }}>
          TRAINING HIGHLIGHT
        </span>
      </div>
      <div className="absolute flex items-center" style={{ left: 96, right: 96, top: 308, gap: 10 }}>
        <div style={{ width: 96, height: 5, background: accent }} />
        <div style={{ flex: 1, height: 2, background: c.rule }} />
      </div>

      {/* Title slab + scoreboard, anchored above the footer */}
      <div className="absolute flex flex-col" style={{ left: 96, width: 640, bottom: 1920 - 1578, textShadow: "none" }}>
        <div
          className="self-start"
          style={{
            background: SPOT.slab,
            padding: "18px 54px 16px 22px",
            minWidth: 360,
            maxWidth: 888,
            clipPath: "polygon(0 0, 100% 0, calc(100% - 32px) 100%, 0 100%)",
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: "0.12em", color: "rgba(255,255,255,0.9)" }}>{l.eyebrow}</div>
          <div style={{ marginTop: 6, fontSize: nameSize, lineHeight: 1.08, fontWeight: 600, color: "#ffffff" }}>{name}</div>
        </div>
        <div
          style={{
            background: SPOT.board[tone],
            border: tone === "light" ? "2px solid #e4e4e8" : "none",
            borderLeft: `5px solid ${accent}`,
            padding: "32px 32px 32px 27px",
          }}
        >
          <div className="flex items-stretch" style={{ gap: 48 }}>
            {st.map((s, i) => (
              <Fragment key={s.label}>
                {i > 0 ? <div style={{ width: 2, marginLeft: -25, marginRight: -25, background: c.rule }} /> : null}
                <div className="flex flex-col" style={{ flex: i === 0 ? "0 0 58%" : "1 1 auto", minWidth: 0 }}>
                  <span style={{ fontSize: 22, fontWeight: 600, letterSpacing: "0.12em", color: c.muted }}>{s.label}</span>
                  <span className="flex items-baseline" style={{ marginTop: 10, gap: 10, whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: s.word ? 48 : figure, lineHeight: s.word ? 1.6 : 0.95, fontWeight: 600, letterSpacing: s.word ? 0 : "-0.03em", color: c.text }}>{s.value}</span>
                    {s.unit ? <span style={{ fontSize: Math.max(22, Math.round(figure * 0.34)), fontWeight: 500, color: c.muted }}>{s.unit}</span> : null}
                  </span>
                </div>
              </Fragment>
            ))}
          </div>
          {strip ? (
            <>
              <div style={{ marginTop: 24, height: 2, background: c.rule }} />
              <div style={{ marginTop: 18, fontSize: 28, fontWeight: 500, color: c.muted }}>{strip}</div>
            </>
          ) : null}
        </div>
      </div>

      {/* Footer: meta left, three accent bars right */}
      <div className="absolute flex items-center justify-between" style={{ left: 96, right: 96, top: 1606, height: 34 }}>
        <span style={{ fontSize: 28, color: c.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.meta ?? ""}</span>
        <span className="flex" style={{ gap: 8 }}>
          {[1, 0.6, 0.3].map((o) => (
            <span key={o} style={{ width: 12, height: 28, background: accent, opacity: o, transform: "skewX(-18deg)" }} />
          ))}
        </span>
      </div>
    </>
  );
}

/* ── R1 Spotlight broadcast (design §16.4): the approved composition ── */

const LEG_PRESS: SetSource = { kind: "set", exerciseName: "Leg Press", weightLabel: "310", reps: 11, dateLabel: "Dec 3, 2026" };

function SpotlightScreen() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Leg Press 310 lb × 11 · every background</p>
        <div className="flex flex-wrap gap-4">
          {(["dark", "light", "photo", "video"] as const).map((bg) => (
            <TemplateCard key={bg} source={LEG_PRESS} sel={DEFAULTS} template="spotlight" background={bg} width={240} />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Goal · bodyweight · long name with identity · 4-digit weight on video</p>
        <div className="flex flex-wrap gap-4">
          <TemplateCard source={GOAL} sel={{ ...DEFAULTS, username: true }} template="spotlight" background="photo" width={240} />
          <TemplateCard source={BODYWEIGHT_SET} sel={DEFAULTS} template="spotlight" background="light" width={240} />
          <TemplateCard source={LONG_SET} sel={{ ...DEFAULTS, displayName: true, username: true }} template="spotlight" background="dark" width={240} />
          <TemplateCard source={{ ...LEG_PRESS, exerciseName: "Hack Squat", weightLabel: "9999.99", reps: 100 }} sel={DEFAULTS} template="spotlight" background="video" width={240} />
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">The three templates on the same photo: different compositions</p>
        <div className="flex flex-wrap gap-4">
          {TEMPLATES.map((t) => (
            <div key={t.id} className="space-y-1">
              <TemplateCard source={LEG_PRESS} sel={DEFAULTS} template={t.id} background="photo" width={200} />
              <p className="text-center text-xs text-muted-foreground">{t.name}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TemplateGallery() {
  return (
    <div className="space-y-6">
      {(["dark", "light", "photo", "video"] as const).map((bg) => (
        <div key={bg} className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{bg}</p>
          <div className="flex flex-wrap gap-4">
            {TEMPLATES.map((t) => (
              <div key={t.id} className="space-y-1">
                <TemplateCard source={GOAL} sel={{ ...DEFAULTS, username: true }} template={t.id} background={bg} width={180} />
                <TemplateCard source={BODYWEIGHT_SET} sel={DEFAULTS} template={t.id} background={bg} width={180} />
                <p className="text-center text-xs text-muted-foreground">{t.name}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── R1 web entry points (design §16.2) ── */

function R1WebWorkout({ menuOpen }: { menuOpen: boolean }) {
  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between">
        <div>
          <p className="flex items-center text-sm text-muted-foreground"><ChevronLeft className="size-4" /> Push Day 1</p>
          <p className="text-sm text-muted-foreground">Monday, November 30 · Downtown Gym</p>
        </div>
        <div className="relative">
          <Button variant="ghost" size="icon" aria-label="Share"><Share className="size-5" /></Button>
          {menuOpen ? (
            <div role="menu" className="absolute right-0 z-10 mt-1 w-60 rounded-md border border-border bg-popover p-1 text-sm shadow-md">
              <div role="menuitem" className="flex items-center gap-2 rounded px-2 py-2 hover:bg-accent"><ListTree className="size-4" /> Share workout structure</div>
              <div role="menuitem" className="flex items-center gap-2 rounded px-2 py-2 hover:bg-accent"><ImageIcon className="size-4" /> Share a set as a card</div>
            </div>
          ) : null}
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-4">
        <p className="text-sm font-medium"><span className="text-primary">Barbell Bench Press</span> <span className="font-normal text-muted-foreground">(as planned)</span></p>
        <div className="mt-2 space-y-1 text-sm tabular-nums">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex items-center justify-between">
              <span>Set {n} &nbsp; 225 lbs × 5</span>
              <span className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="size-8" aria-label={`Make a card of set ${n}`}><ImageIcon className="size-4" /></Button>
                <Button variant="ghost" size="sm">Edit</Button>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── R1 web composer (design §16.3) ── */

function R1WebComposer({ source, state }: { source: Source; state: "ready" | "video" | "making" | "video-failed" }) {
  const [template, setTemplate] = useState<Template>("classic");
  const [bg, setBg] = useState<Background>(state === "ready" ? "dark" : "video");
  const [sel, setSel] = useState<Selection>(DEFAULTS);
  const video = bg === "video";
  const chips: [keyof Selection, string][] = [
    ["date", "Date"],
    ...(source.kind === "goal" ? ([["achieved", "Reached with"]] as [keyof Selection, string][]) : []),
    ["displayName", "Display name"],
    ["username", "Username"],
  ];
  return (
    <section className="space-y-4">
      <p className="flex items-center text-sm text-muted-foreground"><ChevronLeft className="size-4" /> Back</p>
      <h1 className="text-xl font-semibold">Progress card</h1>
      <div className="grid gap-6 md:grid-cols-[300px_1fr]">
        <TemplateCard source={source} sel={sel} template={template} background={bg} width={300} />
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Template</p>
            <div role="radiogroup" aria-label="Template" className="flex snap-x gap-3 overflow-x-auto pb-1">
              {TEMPLATES.map((t) => (
                <button key={t.id} role="radio" aria-checked={template === t.id} onClick={() => setTemplate(t.id)}
                  className={`snap-start space-y-1 rounded-lg p-1 ${template === t.id ? "ring-2 ring-primary" : "ring-1 ring-border"}`}>
                  <TemplateCard source={source} sel={sel} template={t.id} background={bg} width={64} />
                  <span className="block text-center text-xs">{t.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Background</p>
            <div className="flex flex-wrap gap-2">
              <ToggleGroup type="single" variant="outline" value={bg === "dark" || bg === "light" ? bg : ""} onValueChange={(v) => v && setBg(v as Background)}>
                <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
                <ToggleGroupItem value="light">Light</ToggleGroupItem>
              </ToggleGroup>
              <Button variant={video || bg === "photo" ? "secondary" : "outline"} size="sm" onClick={() => setBg("video")}>
                <Film className="size-4" /> {video ? "Video · 0:24" : "Photo or video…"}
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Details</p>
            <div className="flex flex-wrap gap-2">
              {chips.map(([k, label]) => (
                <Button key={k} size="sm" variant={sel[k] ? "secondary" : "outline"} aria-pressed={sel[k]} onClick={() => setSel({ ...sel, [k]: !sel[k] })}>
                  {sel[k] ? <Check className="size-4" /> : null} {label}
                </Button>
              ))}
            </div>
          </div>
          {state === "making" ? (
            <div className="space-y-2" role="status">
              <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full w-[68%] bg-primary" /></div>
              <div className="flex items-center justify-between text-sm">
                <span>Making your video… 68%. Keep this tab open.</span>
                <Button variant="ghost" size="sm">Cancel</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button><Share className="size-4" /> Share…</Button>
              <Button variant="outline"><Download className="size-4" /> {video ? "Download video" : "Download image"}</Button>
            </div>
          )}
          {state === "video-failed" ? (
            <Alert variant="destructive"><AlertDescription className="flex items-center justify-between gap-3">Couldn&apos;t make the video. Try again, or use a photo. <Button size="sm" variant="outline">Try again</Button></AlertDescription></Alert>
          ) : null}
          <p className="text-xs text-muted-foreground">Only what&apos;s on the card is in the image. Once shared, it can&apos;t be taken back.</p>
        </div>
      </div>
    </section>
  );
}

/* ── R1 native (design §16.2, §16.3) at iPhone width ── */

function Phone({ title, left, right, children, footer }: { title: string; left?: string; right?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto w-[390px] overflow-hidden rounded-[2rem] border border-border bg-background">
      <div className="flex h-11 items-center justify-between border-b border-border px-4 text-sm">
        <span className="w-16 text-primary">{left ?? ""}</span>
        <span className="font-semibold">{title}</span>
        <span className="flex w-16 justify-end text-primary">{right}</span>
      </div>
      <div className="space-y-4 p-4">{children}</div>
      {footer ? <div className="border-t border-border p-4 pb-8">{footer}</div> : null}
    </div>
  );
}

function R1NativeWorkout({ sheet }: { sheet: boolean }) {
  return (
    <div className="relative">
      <Phone title="Push Day 1" left="‹ History" right={<Share className="size-5" aria-label="Share" />}>
        <p className="text-sm text-muted-foreground">Monday, November 30 · Downtown Gym</p>
        <div className="divide-y divide-border rounded-xl border border-border bg-card text-sm">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex h-11 items-center justify-between px-4"><span>Set {n}</span><span className="text-muted-foreground">225 lb × 5 ›</span></div>
          ))}
        </div>
      </Phone>
      {sheet ? (
        <div className="absolute inset-x-0 bottom-0 mx-auto w-[390px] space-y-2 bg-black/30 p-2 pt-40">
          <div className="divide-y divide-border rounded-2xl bg-card text-center text-primary">
            <div className="py-3">Share workout structure</div>
            <div className="py-3">Share a set as a card</div>
          </div>
          <div className="rounded-2xl bg-card py-3 text-center font-semibold text-primary">Cancel</div>
        </div>
      ) : null}
    </div>
  );
}

function R1NativeEditSet() {
  return (
    <Phone title="Edit set 2" left="Cancel" right={<span className="text-muted-foreground">Save</span>}>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-border p-3 text-2xl font-semibold tabular-nums">225<span className="text-sm text-muted-foreground"> lb</span></div>
        <div className="rounded-lg border border-border p-3 text-2xl font-semibold tabular-nums">5<span className="text-sm text-muted-foreground"> reps</span></div>
      </div>
      <div className="flex h-11 items-center justify-between rounded-xl border border-border bg-card px-4 text-sm">
        <span className="flex items-center gap-2 text-primary"><Share className="size-4" /> Share as card</span><ChevronRight className="size-4 text-muted-foreground" />
      </div>
    </Phone>
  );
}

function R1NativeComposer({ source, state }: { source: Source; state: "ready" | "video" | "making" | "media-menu" | "camera-denied" }) {
  const [index, setIndex] = useState(0);
  const video = state === "video" || state === "making";
  const bg: Background = video ? "video" : "dark";
  return (
    <div className="relative">
      <Phone
        title="Progress card"
        left="Cancel"
        footer={
          state === "making" ? (
            <div className="space-y-2" role="status">
              <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full w-[68%] bg-primary" /></div>
              <div className="flex items-center justify-between text-sm"><span>Making your video… 68%</span><span className="text-primary">Cancel</span></div>
            </div>
          ) : (
            <Button className="h-12 w-full"><Share className="size-4" /> {video ? "Share video" : "Share"}</Button>
          )
        }
      >
        <div className="flex items-center justify-center gap-2">
          <button aria-label="Previous template" onClick={() => setIndex((index + 2) % 3)} className="text-muted-foreground"><ChevronLeft className="size-5" /></button>
          <TemplateCard source={source} sel={DEFAULTS} template={TEMPLATES[index].id} background={bg} width={250} />
          <button aria-label="Next template" onClick={() => setIndex((index + 1) % 3)} className="text-muted-foreground"><ChevronRight className="size-5" /></button>
        </div>
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          {TEMPLATES.map((t, i) => (<span key={t.id} className={`size-2 rounded-full ${i === index ? "bg-foreground" : "bg-border"}`} />))}
          <span className="ml-2 font-medium text-foreground">{TEMPLATES[index].name}</span>
        </div>
        {state === "camera-denied" ? (
          <Alert><AlertDescription className="text-xs">Overload can&apos;t use the camera. You can allow it in Settings, or choose from your library. <span className="text-primary">Open Settings</span></AlertDescription></Alert>
        ) : null}
        <div className="flex gap-2 text-sm">
          {["Dark", "Light"].map((b) => (
            <span key={b} className={`flex h-11 items-center rounded-full border px-4 ${!video && b === "Dark" ? "border-primary bg-primary/10 font-medium" : "border-border"}`}>{b}</span>
          ))}
          <span className={`flex h-11 items-center gap-2 rounded-full border px-4 ${video ? "border-primary bg-primary/10 font-medium" : "border-border"}`}>
            <Film className="size-4" /> {video ? "Video · 0:24" : "Photo or video"}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {[["Date", true], ...(source.kind === "goal" ? [["Reached with", true] as const] : []), ["Display name", false], ["Username", false]].map(([label, on]) => (
            <span key={String(label)} className={`flex h-11 items-center gap-1 rounded-full border px-4 ${on ? "border-primary bg-primary/10" : "border-border text-muted-foreground"}`}>
              {on ? <Check className="size-4" /> : null}{label}
            </span>
          ))}
        </div>
      </Phone>
      {state === "media-menu" ? (
        <div className="absolute inset-x-0 bottom-0 mx-auto w-[390px] space-y-2 bg-black/30 p-2 pt-60">
          <div className="divide-y divide-border rounded-2xl bg-card text-center text-primary">
            <div className="py-3">Take Photo or Video</div>
            <div className="py-3">Choose from Library</div>
            <div className="py-3 text-destructive">Remove Photo or Video</div>
          </div>
          <div className="rounded-2xl bg-card py-3 text-center font-semibold text-primary">Cancel</div>
        </div>
      ) : null}
    </div>
  );
}

/* ─────────────────────── R3: framing the photo or video ─────────────────────── */

type AdjustState = "entry" | "adjust" | "fit" | "flipped";

const ADJUSTED: Record<Exclude<AdjustState, "entry">, Framing> = {
  adjust: { mode: "fill", zoom: 1.6, x: -220, y: 120, flip: false },
  fit: { mode: "fit", zoom: 1, x: 0, y: 0, flip: false },
  flipped: { mode: "fill", zoom: 1.6, x: -220, y: 120, flip: true },
};

/** iPhone (design §17.2): the Adjust chip, then Adjust mode over the card. */
function R3NativeAdjust({ state }: { state: AdjustState }) {
  const framing = state === "entry" ? DEFAULT_FRAMING : ADJUSTED[state];
  const adjusting = state !== "entry";
  return (
    <Phone
      title="Progress card"
      left="Cancel"
      footer={
        adjusting ? (
          <div className="grid grid-cols-3 gap-2 text-sm" role="toolbar" aria-label="Adjust the photo or video">
            <div className="col-span-3 flex h-11 rounded-full bg-secondary p-1" role="radiogroup" aria-label="Fill or Fit">
              {(["fill", "fit"] as const).map((m) => (
                <span key={m} role="radio" aria-checked={framing.mode === m} className={`flex flex-1 items-center justify-center rounded-full ${framing.mode === m ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}>
                  {m === "fill" ? "Fill" : "Fit"}
                </span>
              ))}
            </div>
            <span role="switch" aria-checked={framing.flip} className={`flex h-11 items-center justify-center gap-2 rounded-full ${framing.flip ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
              <FlipHorizontal2 className="size-4" /> Flip
            </span>
            <span className="flex h-11 items-center justify-center gap-2 rounded-full bg-secondary">
              <RotateCcw className="size-4" /> Reset
            </span>
            <span className="flex h-11 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground">Done</span>
          </div>
        ) : (
          <Button className="h-12 w-full"><Share className="size-4" /> Share video</Button>
        )
      }
    >
      <div className={`mx-auto w-fit rounded-xl ${adjusting ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
        <TemplateCard source={SET} sel={DEFAULTS} template="spotlight" background="video" width={adjusting ? 270 : 250} framing={framing} />
      </div>
      {adjusting ? (
        <p className="text-center text-xs text-muted-foreground">
          Pinch to zoom. Drag to move. {framing.mode === "fill" ? "Fill" : "Fit"}, {Math.round(framing.zoom * 100)} %{framing.flip ? ", flipped" : ""}
        </p>
      ) : (
        <>
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            {TEMPLATES.map((t, i) => (<span key={t.id} className={`size-2 rounded-full ${i === 1 ? "bg-foreground" : "bg-border"}`} />))}
            <span className="ml-2 font-medium text-foreground">Spotlight</span>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            {["Dark", "Light"].map((b) => (
              <span key={b} className="flex h-11 items-center rounded-full border border-border px-4">{b}</span>
            ))}
            <span className="flex h-11 items-center gap-2 rounded-full border border-primary bg-primary/10 px-4 font-medium">
              <Film className="size-4" /> Video · 0:24
            </span>
            <span className="flex h-11 items-center gap-2 rounded-full border border-border px-4">
              <Crop className="size-4" /> Adjust
            </span>
          </div>
        </>
      )}
    </Phone>
  );
}

/** Web (design §17.3): the Adjust panel beside the preview. */
function R3WebAdjust() {
  const [framing, setFraming] = useState<Framing>(ADJUSTED.adjust);
  return (
    <div className="grid gap-6 md:grid-cols-[300px_1fr]">
      <div className="cursor-grab rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-background" title="Drag to move">
        <TemplateCard source={SET} sel={DEFAULTS} template="classic" background="photo" width={300} framing={framing} />
      </div>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">Adjust photo</h2>
          <Button size="sm">Done</Button>
        </div>
        <p className="text-sm text-muted-foreground">Drag the preview to move it. Pinch, or scroll with Ctrl or ⌘, to zoom.</p>
        <div className="space-y-2">
          <Label htmlFor="zoom">Zoom</Label>
          <input
            id="zoom"
            type="range"
            min={100}
            max={400}
            value={Math.round(framing.zoom * 100)}
            onChange={(e) => setFraming({ ...framing, zoom: Number(e.target.value) / 100 })}
            className="w-full accent-primary"
            aria-valuetext={`${Math.round(framing.zoom * 100)} %`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup type="single" value={framing.mode} onValueChange={(v) => v && setFraming({ ...DEFAULT_FRAMING, mode: v as Framing["mode"], flip: framing.flip })} variant="outline">
            <ToggleGroupItem value="fill">Fill</ToggleGroupItem>
            <ToggleGroupItem value="fit">Fit</ToggleGroupItem>
          </ToggleGroup>
          <Button variant="outline" aria-pressed={framing.flip} onClick={() => setFraming({ ...framing, flip: !framing.flip })}>
            <FlipHorizontal2 className="size-4" /> Flip
          </Button>
          <Button variant="ghost" onClick={() => setFraming(DEFAULT_FRAMING)}>
            <RotateCcw className="size-4" /> Reset
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────── R4: fluid gestures, seamless templates, position ─────────────── */

type Row = "top" | "middle" | "bottom";
type Col = "left" | "center" | "right";
type Position = `${Row}-${Col}`;
const ROWS: Row[] = ["top", "middle", "bottom"];
const COLS: Col[] = ["left", "center", "right"];
const POSITIONS = ROWS.flatMap((r) => COLS.map((c) => `${r}-${c}` as Position));
const DEFAULT_POSITION: Record<Template, Position> = {
  classic: "bottom-left",
  spotlight: "bottom-left",
  panel: "bottom-center",
};
const positionName = (p: Position) => {
  const [r, c] = p.split("-");
  return `${r[0].toUpperCase()}${r.slice(1)} ${c}`;
};

/** The 3 × 3 Position control (design §18.4, RD-71). */
function PositionGrid({ value, onChange, size = 44 }: { value: Position; onChange: (p: Position) => void; size?: number }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span id="r4-position-label" className="font-medium">Position</span>
        <span className="text-muted-foreground">{positionName(value)}</span>
      </div>
      <div role="radiogroup" aria-labelledby="r4-position-label" className="grid w-fit grid-cols-3 gap-1.5">
        {POSITIONS.map((p) => {
          const [r, c] = p.split("-") as [Row, Col];
          const on = p === value;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={positionName(p)}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(p)}
              style={{ width: size, height: size }}
              className={`flex rounded-md border p-1.5 ${on ? "border-primary bg-primary" : "border-border bg-secondary"} ${r === "top" ? "items-start" : r === "middle" ? "items-center" : "items-end"} ${c === "left" ? "justify-start" : c === "center" ? "justify-center" : "justify-end"}`}
            >
              <span className={`h-1.5 w-4 rounded-full ${on ? "bg-primary-foreground" : "bg-muted-foreground/50"}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * A schematic card: the media, the template's fixed frame (lockup; Spotlight's
 * header and footer), and the information block where the position puts it
 * (RD-69). The real pixels come from the shared renderer.
 */
function PlacedCard({ template, position, width }: { template: Template; position: Position; width: number }) {
  const [r, c] = position.split("-") as [Row, Col];
  const k = width / 1080;
  const safe = { left: 96, right: 984, top: 240, bottom: 1640 };
  const region =
    template === "classic" ? { top: 347, bottom: 1640, left: 96, right: 984 }
    : template === "spotlight" ? { top: 353, bottom: 1578, left: 96, right: 984 }
    : { top: 240, bottom: 1640, left: 72, right: 1008 };
  const block =
    template === "classic" ? { w: 888, h: 330 }
    : template === "spotlight" ? { w: 640, h: 420 }
    : { w: c === "center" ? 936 : 620, h: 430 };
  const left = c === "left" ? region.left : c === "right" ? region.right - block.w : (region.left + region.right - block.w) / 2;
  const top = r === "top" ? region.top : r === "bottom" ? region.bottom - block.h : (region.top + region.bottom - block.h) / 2;
  const align = c === "left" ? "items-start text-left" : c === "right" ? "items-end text-right" : "items-center text-center";
  return (
    <div className="relative overflow-hidden rounded-xl border border-border" style={{ width, height: width * (16 / 9), background: "linear-gradient(160deg,#5b6b7d,#2a2f36 55%,#14171b)" }}>
      <div aria-hidden className="absolute flex items-center gap-1 text-white" style={{ left: safe.left * k, top: safe.top * k, fontSize: 44 * 0.8 * k * (template === "panel" ? 0 : 1) }}>
        {template !== "panel" ? <><span className="inline-block rounded-sm bg-white" style={{ width: 51 * k, height: 51 * k }} /> Overload</> : null}
      </div>
      {template === "spotlight" ? (
        <>
          <span className="absolute bg-[#0159fd] text-white" style={{ right: (1080 - safe.right) * k, top: (safe.top + 3) * k, fontSize: 22 * k, padding: `${8 * k}px ${14 * k}px` }}>TRAINING HIGHLIGHT</span>
          <span className="absolute bg-white/25" style={{ left: safe.left * k, right: (1080 - safe.right) * k, top: 308 * k, height: 3 * k }} />
          <span className="absolute text-white/80" style={{ left: safe.left * k, top: 1608 * k, fontSize: 28 * k }}>Dec 1, 2026</span>
        </>
      ) : null}
      <div className={`absolute flex flex-col ${align} ${template === "panel" ? "rounded-2xl bg-black/60" : template === "spotlight" ? "" : ""}`} style={{ left: left * k, top: top * k, width: block.w * k, height: block.h * k, padding: template === "panel" ? 40 * k : 0 }}>
        {template === "spotlight" ? (
          <>
            <span className="bg-[#0159fd] px-1 text-white" style={{ fontSize: 40 * k }}>HACK SQUAT</span>
            <span className="mt-0 flex-1 self-stretch bg-[rgba(10,12,16,0.74)] text-left text-white" style={{ fontSize: 90 * k, padding: 32 * k }}>315 lb · 5</span>
          </>
        ) : (
          <>
            <span className="text-white/90" style={{ fontSize: 26 * k, letterSpacing: 3 * k }}>LOGGED SET</span>
            <span className="font-semibold text-white" style={{ fontSize: 52 * k }}>Hack Squat</span>
            <span className="font-semibold text-white" style={{ fontSize: 110 * k }}>315 lb × 5</span>
            <span className="text-white/75" style={{ fontSize: 28 * k }}>Dec 1, 2026</span>
            {template === "panel" ? <span className="mt-auto flex items-center gap-1 self-end text-white" style={{ fontSize: 24 * k }}><span className="inline-block rounded-sm bg-white" style={{ width: 35 * k, height: 35 * k }} /> Overload</span> : null}
          </>
        )}
      </div>
    </div>
  );
}

/** iPhone (design §18.1–§18.4): full-screen composer, live pages, Position. */
function R4NativeComposer({ adjusting }: { adjusting: boolean }) {
  const [position, setPosition] = useState<Position | null>(null);
  const shown = position ?? DEFAULT_POSITION.spotlight;
  return (
    <Phone
      title="Progress card"
      left="Cancel"
      footer={
        adjusting ? (
          <div className="grid grid-cols-3 gap-2 text-sm" role="toolbar" aria-label="Adjust the photo or video">
            <div className="col-span-3 flex h-11 rounded-full bg-secondary p-1" role="radiogroup" aria-label="Fill or Fit">
              <span role="radio" aria-checked className="flex flex-1 items-center justify-center rounded-full bg-background font-medium shadow-sm">Fill</span>
              <span role="radio" aria-checked={false} className="flex flex-1 items-center justify-center rounded-full text-muted-foreground">Fit</span>
            </div>
            <span className="flex h-11 items-center justify-center gap-2 rounded-full bg-secondary"><FlipHorizontal2 className="size-4" /> Flip</span>
            <span className="flex h-11 items-center justify-center gap-2 rounded-full bg-secondary"><RotateCcw className="size-4" /> Reset</span>
            <span className="flex h-11 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground">Done</span>
          </div>
        ) : (
          <Button className="h-12 w-full"><Share className="size-4" /> Share video</Button>
        )
      }
    >
      <p className="text-center text-[11px] text-muted-foreground">Full-screen modal: no sheet to drag. Pages are live cards; the video plays on each.</p>
      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-10" aria-label="Template, Spotlight, 2 of 3">
        {(["classic", "spotlight", "panel"] as const).map((t) => (
          <div key={t} className={`shrink-0 snap-center rounded-xl ${adjusting && t === "spotlight" ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""} ${adjusting && t !== "spotlight" ? "opacity-0" : ""}`}>
            <PlacedCard template={t} position={position ?? DEFAULT_POSITION[t]} width={210} />
          </div>
        ))}
      </div>
      {adjusting ? (
        <p className="text-center text-xs text-muted-foreground">Pinch to zoom. Drag to move. Fill, 160 %</p>
      ) : (
        <>
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            {TEMPLATES.map((t, i) => (<span key={t.id} className={`size-2 rounded-full ${i === 1 ? "bg-foreground" : "bg-border"}`} />))}
            <span className="ml-2 font-medium text-foreground">Spotlight</span>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            {["Dark", "Light"].map((b) => (<span key={b} className="flex h-11 items-center rounded-full border border-border px-4">{b}</span>))}
            <span className="flex h-11 items-center gap-2 rounded-full border border-primary bg-primary/10 px-4 font-medium"><Film className="size-4" /> Video · 0:24</span>
            <span className="flex h-11 items-center gap-2 rounded-full border border-border px-4"><Crop className="size-4" /> Adjust</span>
          </div>
          <PositionGrid value={shown} onChange={setPosition} />
        </>
      )}
    </Phone>
  );
}

/** Web (design §18.4): Position beside Background. */
function R4WebPosition() {
  const [position, setPosition] = useState<Position>("top-right");
  const [template, setTemplate] = useState<Template>("panel");
  return (
    <div className="grid gap-6 md:grid-cols-[300px_1fr]">
      <PlacedCard template={template} position={position} width={300} />
      <div className="space-y-4">
        <div className="flex gap-2" role="radiogroup" aria-label="Template">
          {(["classic", "spotlight", "panel"] as const).map((t) => (
            <Button key={t} variant={t === template ? "default" : "outline"} role="radio" aria-checked={t === template} onClick={() => setTemplate(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </Button>
          ))}
        </div>
        <PositionGrid value={position} onChange={setPosition} />
        <p className="text-sm text-muted-foreground">The download and the video use this position.</p>
      </div>
    </div>
  );
}

/** Every template at each of the nine positions (RD-69). */
function R4Positions() {
  return (
    <div className="space-y-6">
      {(["classic", "spotlight", "panel"] as const).map((t) => (
        <div key={t} className="space-y-2">
          <h2 className="text-sm font-medium">{t[0].toUpperCase() + t.slice(1)} (default {positionName(DEFAULT_POSITION[t]).toLowerCase()})</h2>
          <div className="flex flex-wrap gap-2">
            {POSITIONS.map((p) => (
              <figure key={p} className="space-y-1">
                <PlacedCard template={t} position={p} width={96} />
                <figcaption className="text-center text-[10px] text-muted-foreground">{positionName(p)}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────────── preview chrome ───────────────────────────── */


/* ───────────── R5: longer videos, trimming, Change media (design §19) ───────────── */

const R5_SOURCE = 72; // a 1:12 clip
const R5_MAX = 60;
const R5_MIN = 1;
type Clip = { start: number; end: number };

/** m:ss.s, tenths, tabular (design §19.6). */
function clipTime(t: number) {
  const tenths = Math.max(0, Math.floor(t * 10 + 1e-6));
  const m = Math.floor(tenths / 600);
  const s = (tenths % 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}
function clipShort(t: number) {
  const whole = Math.floor(t);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
/** The export line (design §19.1). */
function exportLine(clip: Clip, source: number, trimmed: boolean) {
  if (clip.start <= 0 && clip.end >= source) return `Exports the whole clip · ${clipShort(source)}`;
  const base = `Exports ${clipTime(clip.start)}–${clipTime(clip.end)} of ${clipShort(source)}`;
  return trimmed ? base : `${base} · Up to 60 s`;
}
/** Handle rules (design §19.3): ≤ 60 s carries the other end, ≥ 1 s stops. */
function moveEdge(clip: Clip, edge: "start" | "end", t: number, source: number): Clip {
  const q = (v: number) => Math.round(v * 10) / 10;
  if (edge === "start") {
    const start = Math.min(Math.max(0, q(t)), clip.end - R5_MIN);
    return { start, end: Math.min(clip.end, start + R5_MAX) };
  }
  const end = Math.max(Math.min(source, q(t)), clip.start + R5_MIN);
  return { start: Math.max(clip.start, end - R5_MAX), end };
}

/** The timeline: frames, dimmed outside the range, two handles (44-pt touch). */
function TrimTimeline({ clip, onChange, source = R5_SOURCE }: { clip: Clip; onChange: (c: Clip) => void; source?: number }) {
  const pct = (t: number) => `${(t / source) * 100}%`;
  const step = (edge: "start" | "end", by: number) => onChange(moveEdge(clip, edge, clip[edge] + by, source));
  const handle = (edge: "start" | "end") => (
    <button
      type="button"
      role="slider"
      aria-label={edge === "start" ? "Start of clip" : "End of clip"}
      aria-valuemin={0}
      aria-valuemax={source}
      aria-valuenow={clip[edge]}
      aria-valuetext={clipTime(clip[edge])}
      onKeyDown={(e) => {
        const by = e.key === "ArrowRight" ? 0.5 : e.key === "ArrowLeft" ? -0.5 : e.key === "PageUp" ? 5 : e.key === "PageDown" ? -5 : 0;
        if (by) { e.preventDefault(); step(edge, by); }
      }}
      className="absolute top-0 flex h-full w-11 -translate-x-1/2 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ left: pct(clip[edge]) }}
    >
      <span className="h-10 w-2 rounded-full bg-primary" />
    </button>
  );
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs tabular-nums" aria-live="polite">
        <span><span className="text-muted-foreground">Start </span>{clipTime(clip.start)}</span>
        <span><span className="text-muted-foreground">Length </span>{clipTime(clip.end - clip.start)}</span>
        <span><span className="text-muted-foreground">End </span>{clipTime(clip.end)}</span>
      </div>
      <div className="relative h-12 select-none">
        <div className="absolute inset-0 flex overflow-hidden rounded-md">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-full flex-1 border-r border-black/20 last:border-r-0" style={{ background: `linear-gradient(160deg, hsl(${210 + i * 6} 25% ${22 + (i % 3) * 6}%), hsl(${200 + i * 5} 30% ${12 + (i % 2) * 5}%))` }} />
          ))}
        </div>
        <div className="absolute inset-y-0 left-0 rounded-l-md bg-black/55" style={{ width: pct(clip.start) }} />
        <div className="absolute inset-y-0 right-0 rounded-r-md bg-black/55" style={{ width: `calc(100% - ${pct(clip.end)})` }} />
        <div className="absolute inset-y-0 rounded-md border-2 border-primary" style={{ left: pct(clip.start), width: `calc(${pct(clip.end)} - ${pct(clip.start)})` }} />
        {handle("start")}
        {handle("end")}
      </div>
      <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
        <span>0:00</span><span>Up to 60 s</span><span>{clipShort(source)}</span>
      </div>
    </div>
  );
}

function R5MediaChip({ icon, label, selected = false }: { icon: ReactNode; label: string; selected?: boolean }) {
  return (
    <span className={`flex h-11 items-center gap-2 rounded-full border px-4 ${selected ? "border-primary bg-primary/10 font-medium" : "border-border"}`}>
      {icon} {label}
    </span>
  );
}

/** iPhone composer (design §19.1–§19.5). */
function R5NativeComposer({ state }: { state: "whole" | "long" | "sheet" | "trim" | "older" }) {
  const [clip, setClip] = useState<Clip>({ start: 12.4, end: 52.4 });
  const source = state === "whole" ? 47 : R5_SOURCE;
  const shownClip = state === "whole" ? { start: 0, end: 47 } : state === "trim" ? clip : { start: 0, end: 60 };
  const trimming = state === "trim";
  const canTrim = state !== "older";
  return (
    <Phone
      title="Progress card"
      left="Cancel"
      footer={
        trimming ? (
          <div className="grid grid-cols-3 gap-2 text-sm" role="toolbar" aria-label="Trim the video">
            <span className="flex h-11 items-center justify-center rounded-full bg-secondary">Cancel</span>
            <span className="flex h-11 items-center justify-center gap-2 rounded-full bg-secondary"><RotateCcw className="size-4" /> Reset</span>
            <span className="flex h-11 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground">Done</span>
          </div>
        ) : (
          <Button className="h-12 w-full"><Share className="size-4" /> Share video</Button>
        )
      }
    >
      <div className="mx-auto w-[210px]"><PlacedCard template="spotlight" position={DEFAULT_POSITION.spotlight} width={210} /></div>
      {trimming ? (
        <TrimTimeline clip={clip} onChange={setClip} />
      ) : (
        <>
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Background</p>
            <div className="flex flex-wrap gap-2 text-sm">
              <R5MediaChip icon={null} label="Dark" />
              <R5MediaChip icon={null} label="Light" />
              <R5MediaChip icon={<Film className="size-4" />} label={`Video · ${clipShort(shownClip.end - shownClip.start)}`} selected />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Photo or video</p>
            <div className="flex flex-wrap gap-2 text-sm">
              <R5MediaChip icon={<RefreshCw className="size-4" />} label="Change" />
              <R5MediaChip icon={<Crop className="size-4" />} label="Adjust" />
              {canTrim ? <R5MediaChip icon={<Scissors className="size-4" />} label="Trim" /> : null}
            </div>
            <p className="text-sm tabular-nums text-muted-foreground">{exportLine(shownClip, source, false)}</p>
          </div>
          {state === "older" ? (
            <p className="text-[11px] text-muted-foreground">Preview chrome: build 1.0.0 (4) or the current Overload Dev build — no Trim; the first 60 s export.</p>
          ) : null}
          {state === "sheet" ? (
            <div className="space-y-2 rounded-2xl bg-secondary p-2 text-center text-sm">
              <div className="divide-y divide-border rounded-xl bg-background">
                <p className="py-3 text-primary">Take Photo or Video</p>
                <p className="py-3 text-primary">Choose from Library</p>
                <p className="py-3 text-destructive">Remove Photo or Video</p>
              </div>
              <p className="rounded-xl bg-background py-3 font-medium text-primary">Cancel</p>
            </div>
          ) : null}
        </>
      )}
    </Phone>
  );
}

/** Web (design §19.2, §19.4): Change… and Remove, the export line, the Trim panel. */
function R5WebComposer({ trimming }: { trimming: boolean }) {
  const [clip, setClip] = useState<Clip>({ start: 0, end: 60 });
  const [open, setOpen] = useState(trimming);
  const trimmed = clip.start > 0 || clip.end < 60;
  return (
    <div className="grid gap-6 md:grid-cols-[300px_1fr]">
      <PlacedCard template="classic" position={DEFAULT_POSITION.classic} width={300} />
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">Background</p>
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup type="single" value="media" variant="outline">
              <ToggleGroupItem value="dark" className="h-11 px-3">Dark</ToggleGroupItem>
              <ToggleGroupItem value="light" className="h-11 px-3">Light</ToggleGroupItem>
              <ToggleGroupItem value="media" className="h-11 px-3"><Film className="size-4" /> Video · {clipShort(clip.end - clip.start)}</ToggleGroupItem>
            </ToggleGroup>
            <Button variant="outline" className="h-11"><RefreshCw className="size-4" /> Change…</Button>
            <Button variant="outline" className="h-11">Remove</Button>
            <Button variant="outline" className="h-11"><Crop className="size-4" /> Adjust</Button>
            <Button variant="outline" className="h-11" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Scissors className="size-4" /> Trim</Button>
          </div>
          <p className="text-sm tabular-nums text-muted-foreground">{exportLine(clip, R5_SOURCE, trimmed)}</p>
        </div>
        {open ? (
          <div className="space-y-4 rounded-lg border border-border p-4" role="group" aria-label="Trim the video">
            <TrimTimeline clip={clip} onChange={setClip} />
            <div className="flex gap-2">
              <Button variant="ghost" className="h-11" onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="outline" className="h-11" onClick={() => setClip({ start: 0, end: 60 })}><RotateCcw className="size-4" /> Reset</Button>
              <Button className="ml-auto h-11" onClick={() => setOpen(false)}>Done</Button>
            </div>
            <p className="text-xs text-muted-foreground">← → move half a second. Page Up and Page Down move 5 seconds.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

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
  "R1 Spotlight broadcast",
  "R1 Templates (all backgrounds)",
  "R1 W2 Workout share icon",
  "R1 W2 Workout share menu",
  "R1 W4 Composer",
  "R1 W4 Video",
  "R1 W4 Making the video",
  "R1 W4 Video failed",
  "R1 M Workout share sheet",
  "R1 M Edit set: Share as card",
  "R1 M Composer",
  "R1 M Composer: media menu",
  "R1 M Composer: camera denied",
  "R1 M Composer: video",
  "R1 M Making the video",
  "R3 M Composer: Adjust chip",
  "R3 M Adjust: Fill, zoomed and moved",
  "R3 M Adjust: Fit",
  "R3 M Adjust: Flipped",
  "R3 W4 Adjust panel",
  "R4 M Composer: live pages and Position",
  "R4 M Adjust: one continuous gesture",
  "R4 W4 Position",
  "R4 Positions: every template",
  "R5 M Video: the whole clip (0:47)",
  "R5 M Video: longer than 60 s",
  "R5 M Change sheet",
  "R5 M Trim",
  "R5 M Older build (no Trim)",
  "R5 W4 Change, Remove, export line",
  "R5 W4 Trim panel",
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
      case "R1 Spotlight broadcast":
        return <SpotlightScreen />;
      case "R1 Templates (all backgrounds)":
        return <TemplateGallery />;
      case "R1 W2 Workout share icon":
        return <R1WebWorkout menuOpen={false} />;
      case "R1 W2 Workout share menu":
        return <R1WebWorkout menuOpen />;
      case "R1 W4 Composer":
        return <R1WebComposer source={GOAL} state="ready" />;
      case "R1 W4 Video":
        return <R1WebComposer source={SET} state="video" />;
      case "R1 W4 Making the video":
        return <R1WebComposer source={SET} state="making" />;
      case "R1 W4 Video failed":
        return <R1WebComposer source={SET} state="video-failed" />;
      case "R1 M Workout share sheet":
        return <R1NativeWorkout sheet />;
      case "R1 M Edit set: Share as card":
        return <R1NativeEditSet />;
      case "R1 M Composer":
        return <R1NativeComposer source={GOAL} state="ready" />;
      case "R1 M Composer: media menu":
        return <R1NativeComposer source={SET} state="media-menu" />;
      case "R1 M Composer: camera denied":
        return <R1NativeComposer source={SET} state="camera-denied" />;
      case "R1 M Composer: video":
        return <R1NativeComposer source={SET} state="video" />;
      case "R1 M Making the video":
        return <R1NativeComposer source={SET} state="making" />;
      case "R3 M Composer: Adjust chip":
        return <R3NativeAdjust state="entry" />;
      case "R3 M Adjust: Fill, zoomed and moved":
        return <R3NativeAdjust state="adjust" />;
      case "R3 M Adjust: Fit":
        return <R3NativeAdjust state="fit" />;
      case "R3 M Adjust: Flipped":
        return <R3NativeAdjust state="flipped" />;
      case "R3 W4 Adjust panel":
        return <R3WebAdjust />;
      case "R4 M Composer: live pages and Position":
        return <R4NativeComposer adjusting={false} />;
      case "R4 M Adjust: one continuous gesture":
        return <R4NativeComposer adjusting />;
      case "R4 W4 Position":
        return <R4WebPosition />;
      case "R4 Positions: every template":
        return <R4Positions />;
      case "R5 M Video: the whole clip (0:47)":
        return <R5NativeComposer state="whole" />;
      case "R5 M Video: longer than 60 s":
        return <R5NativeComposer state="long" />;
      case "R5 M Change sheet":
        return <R5NativeComposer state="sheet" />;
      case "R5 M Trim":
        return <R5NativeComposer state="trim" />;
      case "R5 M Older build (no Trim)":
        return <R5NativeComposer state="older" />;
      case "R5 W4 Change, Remove, export line":
        return <R5WebComposer trimming={false} />;
      case "R5 W4 Trim panel":
        return <R5WebComposer trimming />;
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
