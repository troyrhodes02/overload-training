/**
 * Pitch 27 — Friends & Workout Sharing: UI preview (the approved visual
 * contract for the WEB surfaces S1–S5 of design.md; the native contract is
 * design.md §15).
 *
 * Self-contained: inline mock data, no data imports, no network. The screen,
 * state, and appearance switches above the frame are preview chrome only.
 */
import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Link2,
  Share2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";

type Kind = "template" | "structure";

type Row = {
  name: string;
  muscle: string;
  custom: boolean;
  sets: number;
  repMin?: number;
  repMax?: number;
  available?: boolean;
};

const TEMPLATE: { title: string; rows: Row[] } = {
  title: "Push Day 1",
  rows: [
    { name: "Barbell Bench Press", muscle: "Chest", custom: false, sets: 3, repMin: 6, repMax: 8 },
    { name: "Incline Dumbbell Press", muscle: "Chest", custom: false, sets: 3, repMin: 8, repMax: 12 },
    { name: "Overhead Press", muscle: "Shoulders", custom: false, sets: 3, repMin: 6, repMax: 10 },
    { name: "Cable Fly (low to high)", muscle: "Chest", custom: true, sets: 2, repMin: 12, repMax: 15 },
    { name: "Triceps Pushdown", muscle: "Triceps", custom: false, sets: 3, repMin: 10, repMax: 10 },
  ],
};

const STRUCTURE: { title: string; rows: Row[] } = {
  title: "Wing-It workout",
  rows: [
    { name: "Hack Squat", muscle: "Quads", custom: false, sets: 4 },
    { name: "Romanian Deadlift", muscle: "Hamstrings", custom: false, sets: 3 },
    { name: "Seated Leg Curl", muscle: "Hamstrings", custom: false, sets: 3 },
    { name: "Standing Calf Raise", muscle: "Calves", custom: false, sets: 5 },
  ],
};

const CODE = "7K3Q-MZ8D-XW2P-4RTB-9HJC";
const URL = "https://www.overloadtraining.app/share/7K3QMZ8DXW2P4RTB9HJC";

const KIND_LABEL: Record<Kind, string> = {
  template: "Template",
  structure: "Structure",
};

function scheme(r: Row, kind: Kind): string {
  if (kind === "structure") return `${r.sets} ${r.sets === 1 ? "set" : "sets"}`;
  const reps = r.repMin === r.repMax ? `${r.repMin}` : `${r.repMin}–${r.repMax}`;
  return `${r.sets} × ${reps}`;
}

/* ---------------------------------------------------------------- S1 ---- */

function ShareDialog({ kind }: { kind: Kind }) {
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const [stage, setStage] = useState<"live" | "confirm" | "stopped">("live");
  const w = kind === "template" ? TEMPLATE : STRUCTURE;
  const copy = (what: "link" | "code") => {
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  };
  return (
    <div className="mx-auto w-full max-w-lg rounded-xl border bg-popover p-5 shadow-lg">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-base font-semibold">Share this workout</h2>
        <button aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-accent">
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Badge variant="secondary">{KIND_LABEL[kind]}</Badge>
        <span className="font-medium">{w.title}</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {w.rows.length} exercises ·{" "}
        {kind === "template" ? "sets and rep ranges" : "set counts only"}
      </p>

      {stage === "stopped" ? (
        <p role="status" className="mt-5 rounded-md border bg-muted/40 p-3 text-sm">
          This link no longer works. Anyone who already added it keeps their copy.
        </p>
      ) : (
        <>
          <div className="mt-5 space-y-1.5">
            <Label htmlFor="share-link">Link</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input id="share-link" readOnly value={URL} className="font-mono text-xs" />
              <Button variant="secondary" onClick={() => copy("link")} className="shrink-0">
                {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />}
                <span aria-live="polite">{copied === "link" ? "Copied" : "Copy link"}</span>
              </Button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-sm text-muted-foreground">Code </span>
              <span
                className="font-mono text-sm font-medium tracking-wide tabular-nums"
                aria-label={`Code ${CODE.split("-").map((g) => g.split("").join(" ")).join(", ")}`}
              >
                {CODE}
              </span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => copy("code")}>
              {copied === "code" ? <Check className="size-4" /> : <Copy className="size-4" />}
              <span aria-live="polite">{copied === "code" ? "Copied" : "Copy code"}</span>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            {kind === "structure" ? "Your weights, reps, and RIR aren't shared. " : ""}
            Anyone you send this to can preview the workout and{" "}
            {kind === "template" ? "add their own copy" : "log their own numbers"}. They can&apos;t
            see your plan, history, or numbers. The link works for 30 days.
          </p>
        </>
      )}

      {stage === "confirm" ? (
        <div role="alertdialog" aria-label="Stop sharing" className="mt-4 rounded-md border p-3">
          <p className="text-sm">Stop sharing this link? People who already added it keep their copy.</p>
          <div className="mt-3 flex gap-2">
            <Button variant="destructive" size="sm" onClick={() => setStage("stopped")}>
              Stop sharing
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setStage("live")}>
              Keep
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-5 flex items-center justify-between">
        {stage === "live" ? (
          <Button variant="ghost" className="text-destructive" onClick={() => setStage("confirm")}>
            Stop sharing
          </Button>
        ) : (
          <span />
        )}
        <Button>Done</Button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- S2 ---- */

type S2State =
  | "ready"
  | "own"
  | "loading"
  | "invalid"
  | "unavailable"
  | "conflict"
  | "changed"
  | "no_gym"
  | "exercise_unavailable";

function ExerciseList({ rows, kind }: { rows: Row[]; kind: Kind }) {
  return (
    <ol className="divide-y rounded-xl border bg-card">
      {rows.map((r, i) => (
        <li key={r.name} className="flex items-start gap-3 px-4 py-3">
          <span className="w-5 pt-0.5 text-right text-sm text-muted-foreground tabular-nums">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium leading-snug">{r.name}</p>
            <p className="text-sm text-muted-foreground">
              {r.muscle}
              {r.custom ? " · Custom" : ""}
              {r.available === false ? " · Not available" : ""}
            </p>
          </div>
          <span className="pt-0.5 text-sm font-medium tabular-nums">{scheme(r, kind)}</span>
        </li>
      ))}
    </ol>
  );
}

function AddToPlanForm({ disabled }: { disabled?: boolean }) {
  return (
    <section aria-labelledby="add-heading" className="rounded-xl border bg-card p-4">
      <h2 id="add-heading" className="font-semibold">Add to my plan</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Adds an independent copy to a block you choose. Nothing in your plan is replaced.
        Custom exercises are added to your library.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="block">Block</Label>
          <NativeSelect id="block" defaultValue="b">
            <option value="b">Hypertrophy Block 3 (active)</option>
            <option value="s">Strength Block (draft)</option>
            <option value="new">A new draft block</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="day">Day</Label>
          <NativeSelect id="day" defaultValue="none">
            <option value="none">Not on the schedule</option>
            <option disabled>Monday — Push Day 1</option>
            <option value="2">Tuesday</option>
            <option disabled>Wednesday — Pull Day 1</option>
            <option value="4">Thursday</option>
            <option disabled>Friday — Leg Day</option>
            <option value="6">Saturday</option>
            <option value="7">Sunday</option>
          </NativeSelect>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button disabled={disabled} className="w-full sm:w-auto">Add to my plan</Button>
      </div>
      {disabled ? (
        <p className="mt-2 text-sm text-muted-foreground">
          One exercise in this workout isn&apos;t available anymore, so it can&apos;t be added.
        </p>
      ) : null}
    </section>
  );
}

function RecordForm({ state }: { state: S2State }) {
  const noGym = state === "no_gym";
  return (
    <section aria-labelledby="record-heading" className="rounded-xl border bg-card p-4">
      <h2 id="record-heading" className="font-semibold">Record my workout</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Logs a new workout in your account with these exercises. Every weight, rep, and RIR
        starts empty — you enter your own.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="date">Date</Label>
          <Input id="date" type="date" defaultValue="2026-11-28" min="2026-11-14" max="2026-11-28" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gym">Gym</Label>
          {noGym ? (
            <p className="pt-2 text-sm">
              No gyms yet.{" "}
              <a href="#" className="font-medium text-primary underline-offset-4 hover:underline">
                Add a gym first
              </a>
            </p>
          ) : (
            <NativeSelect id="gym" defaultValue="d">
              <option value="d">Downtown Gym</option>
              <option value="h">Home Garage</option>
            </NativeSelect>
          )}
        </div>
      </div>
      {state === "conflict" ? (
        <div role="alert" className="mt-4 flex gap-2 rounded-md border p-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div>
            <p>Finish Pull Day 1 first. It&apos;s still in progress with sets saved.</p>
            <Button variant="link" className="h-auto p-0">Resume Pull Day 1</Button>
          </div>
        </div>
      ) : null}
      <div className="mt-4 flex justify-end">
        <Button disabled={noGym} className="w-full sm:w-auto">Record my workout</Button>
      </div>
    </section>
  );
}

function SharePage({ kind, state }: { kind: Kind; state: S2State }) {
  if (state === "loading") {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }
  if (state === "invalid" || state === "unavailable") {
    return (
      <div className="rounded-xl border bg-card p-6 text-center">
        <Link2 className="mx-auto size-5 text-muted-foreground" />
        <p className="mt-3 font-medium">
          {state === "invalid"
            ? "This link isn't valid. Check the link or code."
            : "This shared workout is no longer available."}
        </p>
        <Button variant="outline" className="mt-4">Open a shared workout</Button>
      </div>
    );
  }
  const w = kind === "template" ? TEMPLATE : STRUCTURE;
  const rows =
    state === "exercise_unavailable"
      ? w.rows.map((r, i) => (i === 3 ? { ...r, available: false } : r))
      : w.rows;
  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Shared workout
        </p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{w.title}</h1>
          <Badge variant="secondary">{KIND_LABEL[kind]}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {kind === "template"
            ? "Someone shared this workout template."
            : "Someone shared the structure of a workout they did. Their numbers aren't included."}
        </p>
        {state === "own" ? (
          <p className="mt-1 text-sm text-muted-foreground">You shared this workout.</p>
        ) : null}
      </header>
      {state === "changed" ? (
        <div role="alert" className="flex gap-2 rounded-md border p-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          This shared workout was updated. Review it and try again.
        </div>
      ) : null}
      <ExerciseList rows={rows} kind={kind} />
      {kind === "template" ? (
        <AddToPlanForm disabled={state === "exercise_unavailable"} />
      ) : (
        <RecordForm state={state} />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- S3 ---- */

function OpenShared({ error }: { error: boolean }) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h1 className="font-semibold">Open a shared workout</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Paste the link or code someone sent you.
      </p>
      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => e.preventDefault()}>
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="code" className="sr-only">Link or code</Label>
          <Input
            id="code"
            placeholder="Link or code"
            aria-invalid={error}
            aria-describedby={error ? "code-error" : undefined}
            defaultValue={error ? "7K3Q-MZ8D" : ""}
          />
          {error ? (
            <p id="code-error" role="alert" className="text-sm text-destructive">
              Enter a share link or a 20-character code.
            </p>
          ) : null}
        </div>
        <Button type="submit" className="sm:self-start">Open</Button>
      </form>
    </section>
  );
}

/* ---------------------------------------------------------------- S4 ---- */

function SharedWorkouts({ empty }: { empty: boolean }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const live = [
    { id: "a", title: "Push Day 1", kind: "template" as Kind, expires: "Dec 28" },
    { id: "b", title: "Wing-It workout", kind: "structure" as Kind, expires: "Dec 27" },
  ];
  return (
    <section aria-labelledby="shares-heading" className="rounded-xl border bg-card">
      <div className="border-b p-4">
        <h2 id="shares-heading" className="font-semibold">Shared workouts</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Links you&apos;ve shared. Anyone with a link can add their own copy until it expires or
          you stop sharing.
        </p>
      </div>
      {empty ? (
        <p className="p-4 text-sm text-muted-foreground">You haven&apos;t shared any workouts.</p>
      ) : (
        <ul className="divide-y">
          {live.map((s) => (
            <li key={s.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{s.title}</span>
                    <Badge variant="secondary">{KIND_LABEL[s.kind]}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">Expires {s.expires}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm">
                    <Copy className="size-4" /> Copy link
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => setConfirm(s.id)}
                  >
                    Stop sharing
                  </Button>
                </div>
              </div>
              {confirm === s.id ? (
                <div role="alertdialog" aria-label="Stop sharing" className="mt-3 rounded-md border p-3 text-sm">
                  Stop sharing this link? People who already added it keep their copy.
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="destructive">Stop sharing</Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Keep</Button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- S5 ---- */

function PreparedCard() {
  const rows = [1, 2, 3, 4];
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Logging for Tue, Nov 25 · Downtown Gym
        </p>
        <h1 className="text-xl font-semibold tracking-tight">Wing-It workout</h1>
      </div>
      <article className="rounded-xl border bg-card p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Hack Squat</h2>
          <span className="text-sm text-muted-foreground">Logged as you go</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">No earlier sets of this exercise.</p>
        <ol className="mt-4 space-y-2">
          {rows.map((n) => (
            <li
              key={n}
              className={
                "grid grid-cols-[3.5rem_1fr_1fr] items-center gap-2 rounded-lg px-2 py-2 " +
                (n === 1 ? "bg-muted/50" : "")
              }
            >
              <span className="text-sm text-muted-foreground tabular-nums">Set {n}</span>
              {n === 1 ? (
                <>
                  <Input inputMode="decimal" aria-label="Set 1 weight in pounds" placeholder="lbs" className="h-12 text-lg tabular-nums" />
                  <Input inputMode="numeric" aria-label="Set 1 reps" placeholder="reps" className="h-12 text-lg tabular-nums" />
                </>
              ) : (
                <>
                  <span className="text-lg text-muted-foreground/60">—</span>
                  <span className="text-lg text-muted-foreground/60">—</span>
                </>
              )}
            </li>
          ))}
        </ol>
        <Button className="mt-4 h-12 w-full">Log set</Button>
      </article>
    </div>
  );
}

/* ------------------------------------------------------------- chrome ---- */

const SCREENS = [
  ["s1-template", "S1 Share (template)"],
  ["s1-structure", "S1 Share (structure)"],
  ["s2-template", "S2 Preview: template"],
  ["s2-structure", "S2 Preview: structure"],
  ["s3", "S3 Open a shared workout"],
  ["s4", "S4 Shared workouts"],
  ["s5", "S5 Prepared workout"],
] as const;

const S2_STATES: S2State[] = [
  "ready",
  "own",
  "loading",
  "invalid",
  "unavailable",
  "conflict",
  "changed",
  "no_gym",
  "exercise_unavailable",
];

export default function Pitch27Preview() {
  const [screen, setScreen] = useState<(typeof SCREENS)[number][0]>("s2-structure");
  const [s2, setS2] = useState<S2State>("ready");
  const [dark, setDark] = useState(false);
  const [alt, setAlt] = useState(false);
  return (
    <div className={dark ? "dark" : ""}>
      <div className="flex flex-wrap gap-2 border-b bg-muted p-3 text-xs">
        {SCREENS.map(([id, label]) => (
          <button key={id} onClick={() => setScreen(id)} className={screen === id ? "font-semibold underline" : ""}>
            {label}
          </button>
        ))}
        <span className="mx-2">|</span>
        {screen.startsWith("s2")
          ? S2_STATES.map((s) => (
              <button key={s} onClick={() => setS2(s)} className={s2 === s ? "font-semibold underline" : ""}>
                {s}
              </button>
            ))
          : null}
        {screen === "s3" || screen === "s4" ? (
          <button onClick={() => setAlt((v) => !v)}>{screen === "s3" ? "toggle error" : "toggle empty"}</button>
        ) : null}
        <button className="ml-auto" onClick={() => setDark((v) => !v)}>{dark ? "Light" : "Dark"}</button>
      </div>
      <main className="min-h-screen bg-background px-4 py-6 text-foreground">
        <div className="mx-auto max-w-2xl">
          {screen === "s1-template" ? <ShareDialog kind="template" /> : null}
          {screen === "s1-structure" ? <ShareDialog kind="structure" /> : null}
          {screen === "s2-template" ? <SharePage kind="template" state={s2} /> : null}
          {screen === "s2-structure" ? <SharePage kind="structure" state={s2} /> : null}
          {screen === "s3" ? <OpenShared error={alt} /> : null}
          {screen === "s4" ? <SharedWorkouts empty={alt} /> : null}
          {screen === "s5" ? <PreparedCard /> : null}
          {screen.startsWith("s1") ? (
            <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Share2 className="size-3" /> Opened from the session header (template) or a finished
              workout&apos;s detail (structure).
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
