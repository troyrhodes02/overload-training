/**
 * Workout Corrections & Recovery — UI preview (pipeline artifact).
 *
 * The web visual contract for design.md §6: History detail in progress and
 * finished, the Finish confirmation, the Wing-It footer, Change exercise
 * (picker + confirmation), and the Edit workout mode (clean, edited, discard
 * dialog, conflict). Self-contained mock data; no data-layer imports, no
 * network. The state switcher is preview chrome only.
 */
import { useState } from "react";
import { ChevronLeft, PencilLine, Plus, Star } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Screen =
  | "history_in_progress"
  | "history_finished"
  | "finish_confirm"
  | "wing_it_footer"
  | "change_picker"
  | "change_confirm"
  | "edit_clean"
  | "edit_dirty"
  | "edit_discard"
  | "edit_conflict";

const SCREENS: { id: Screen; label: string }[] = [
  { id: "history_in_progress", label: "History · in progress" },
  { id: "history_finished", label: "History · finished" },
  { id: "finish_confirm", label: "Finish confirmation" },
  { id: "wing_it_footer", label: "Wing-It footer" },
  { id: "change_picker", label: "Change exercise · picker" },
  { id: "change_confirm", label: "Change exercise · confirm" },
  { id: "edit_clean", label: "Edit workout" },
  { id: "edit_dirty", label: "Edit workout · edited" },
  { id: "edit_discard", label: "Edit workout · discard" },
  { id: "edit_conflict", label: "Edit workout · conflict" },
];

const SETS = [
  { n: 1, w: 185, r: 8, rir: "2" },
  { n: 2, w: 185, r: 8, rir: "–" },
  { n: 3, w: 185, r: 7, rir: "–" },
];

function BackLink({ label }: { label: string }) {
  return (
    <span className="flex items-center text-sm text-muted-foreground">
      <ChevronLeft className="size-4" /> {label}
    </span>
  );
}

function SetLine({ n, w, r }: { n: number; w: number; r: number }) {
  return (
    <div className="flex items-center justify-between text-sm tabular-nums">
      <span>
        Set {n} &nbsp; {w} lbs × {r}
      </span>
      <span className="text-xs text-muted-foreground underline">edit</span>
    </div>
  );
}

function HistoryDetail({ finished }: { finished: boolean }) {
  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <BackLink label="Wing-It workout" />
          <p className="text-sm text-muted-foreground">
            Sun, Dec 6 · Downtown Gym
          </p>
          {!finished ? (
            <p className="text-sm font-medium">In progress</p>
          ) : null}
        </div>
        {finished ? (
          <Button variant="secondary" className="h-9">
            <PencilLine aria-hidden /> Edit workout
          </Button>
        ) : null}
      </div>
      {!finished ? (
        <Button size="lg" className="h-11 w-full">
          Resume workout
        </Button>
      ) : null}
      {["Incline Dumbbell Press", "Cable Fly"].map((name, i) => (
        <div key={name} className="rounded-lg border border-border bg-card p-4">
          {/* Wing-It: no "(as planned)" — there is no plan. */}
          <p className="text-sm font-medium text-primary">{name}</p>
          <div className="mt-2 space-y-1">
            <SetLine n={1} w={i === 0 ? 60 : 30} r={10} />
          </div>
        </div>
      ))}
      {finished ? (
        <p className="text-center text-xs text-muted-foreground">
          Edit workout corrects exercises and adds sets. Nothing is deleted.
        </p>
      ) : null}
    </section>
  );
}

function ConfirmFrame(props: {
  title: string;
  body: string;
  cancel: string;
  confirm: string;
  destructive?: boolean;
}) {
  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription className="whitespace-pre-line">
            {props.body}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel autoFocus>{props.cancel}</AlertDialogCancel>
          <AlertDialogAction
            className={
              props.destructive
                ? "bg-destructive text-white hover:bg-destructive/90"
                : undefined
            }
          >
            {props.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RunnerCard({ changeable }: { changeable: boolean }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <BackLink label="Upper A" />
        <span className="tabular-nums text-muted-foreground">1 / 4</span>
      </div>
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <p className="font-medium">Barbell Bench Press</p>
        <p className="text-sm text-muted-foreground">
          Downtown Gym · 3 × 6–8
        </p>
        {SETS.map((s) => (
          <div
            key={s.n}
            className="flex justify-between text-sm tabular-nums"
          >
            <span>Set {s.n}</span>
            <span>
              {s.w} lbs × {s.r}
            </span>
          </div>
        ))}
        {changeable ? (
          <Button variant="secondary" className="h-11 w-full">
            Change exercise
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function WingItFooter() {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border bg-card p-4 text-sm">
        <p className="font-medium">Cable Fly</p>
        <p className="text-muted-foreground">1 set logged</p>
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" className="h-11 flex-1">
          Previous
        </Button>
        <Button variant="secondary" className="h-11 flex-1">
          <Plus aria-hidden /> Add exercise
        </Button>
      </div>
      <Button size="lg" className="h-11 w-full">
        Finish workout
      </Button>
    </div>
  );
}

function ChangePicker() {
  const rows = [
    { name: "Incline Dumbbell Press", fav: true },
    { name: "Chest Press Machine", fav: false },
    { name: "Cable Fly", fav: false },
  ];
  return (
    <section className="space-y-4">
      <BackLink label="Upper A" />
      <div>
        <p className="font-medium">Change exercise</p>
        <p className="text-sm text-muted-foreground">
          Instead of Barbell Bench Press · 3 logged sets move with it
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Muscle group</p>
          <div className="flex h-11 items-center rounded-md border border-input px-3 text-sm">
            Chest
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Search</p>
          <Input className="h-11" placeholder="Search exercises" />
        </div>
      </div>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((r) => (
          <li
            key={r.name}
            className="flex min-h-14 items-center gap-2 px-4 text-sm"
          >
            <span className="w-4 text-muted-foreground">
              {r.fav ? <Star className="size-3.5" aria-label="Favorite" /> : null}
            </span>
            {r.name}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EditWorkout({
  dirty,
  conflict,
}: {
  dirty: boolean;
  conflict: boolean;
}) {
  return (
    <section className="space-y-4 pb-24">
      <BackLink label="Back to workout" />
      <div className="rounded-lg bg-muted p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <PencilLine aria-hidden className="size-4" /> Editing Upper A · Thu,
          Dec 4 · Downtown Gym
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Nothing changes until you save.
        </p>
      </div>
      {conflict ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            This workout changed somewhere else. Nothing was saved. Reload to
            see the latest, then make your changes again.{" "}
            <span className="font-medium underline">Reload</span>
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium">
              {dirty ? "Incline Dumbbell Press" : "Barbell Bench Press"}
            </p>
            {dirty ? (
              <p className="text-xs text-muted-foreground">
                Changed from Barbell Bench Press · 3 logged sets move with it
              </p>
            ) : null}
          </div>
          <Button variant="secondary" size="sm" className="h-9">
            Change exercise
          </Button>
        </div>
        {SETS.map((s) => (
          <div key={s.n} className="flex items-center gap-2 tabular-nums">
            <span className="w-12 text-sm text-muted-foreground">
              Set {s.n}
            </span>
            <Input
              aria-label={`Set ${s.n} weight in pounds`}
              className="h-11 w-20 text-base"
              // A correction moves the sets as logged; only set 3's value
              // was corrected in this draft.
              defaultValue={dirty && s.n === 3 ? "180" : String(s.w)}
            />
            <span className="text-sm text-muted-foreground">×</span>
            <Input
              aria-label={`Set ${s.n} reps`}
              className="h-11 w-16 text-base"
              defaultValue={String(s.r)}
            />
            <span className="text-xs text-muted-foreground">RIR {s.rir}</span>
            {dirty && s.n === 3 ? (
              <Badge variant="secondary" className="ml-auto">
                edited
              </Badge>
            ) : null}
          </div>
        ))}
        <Button variant="ghost" className="h-11 w-full justify-start">
          <Plus aria-hidden /> Add set
        </Button>
      </div>
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium">
            Seated Cable Row{" "}
            <span className="font-normal text-muted-foreground">
              · not done
            </span>
          </p>
          <Button variant="secondary" size="sm" className="h-9">
            Change exercise
          </Button>
        </div>
        {dirty ? (
          <>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="w-12 text-sm text-muted-foreground">Set 1</span>
              <Input className="h-11 w-20 text-base" defaultValue="140" />
              <span className="text-sm text-muted-foreground">×</span>
              <Input className="h-11 w-16 text-base" defaultValue="10" />
              <Badge variant="secondary" className="ml-auto">
                new
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Logging sets here marks it as done.
            </p>
          </>
        ) : null}
        <Button variant="ghost" className="h-11 w-full justify-start">
          <Plus aria-hidden /> Add set
        </Button>
      </div>
      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background p-3">
        <div className="mx-auto flex max-w-2xl gap-2">
          <Button variant="secondary" className="h-11 flex-1">
            Cancel
          </Button>
          <Button className="h-11 flex-1" disabled={!dirty}>
            Save changes
          </Button>
        </div>
      </div>
    </section>
  );
}

export default function WorkoutCorrectionsPreview() {
  const [screen, setScreen] = useState<Screen>("history_in_progress");
  const [dark, setDark] = useState(false);
  return (
    <div className={dark ? "dark" : ""}>
      {/* Preview chrome only. */}
      <div className="flex flex-wrap gap-1 border-b p-2 text-xs">
        {SCREENS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setScreen(s.id)}
            className={`rounded px-2 py-1 ${screen === s.id ? "bg-black text-white" : "border"}`}
          >
            {s.label}
          </button>
        ))}
        <button
          type="button"
          className="rounded border px-2 py-1"
          onClick={() => setDark(!dark)}
        >
          {dark ? "Light" : "Dark"}
        </button>
      </div>
      <main className="mx-auto min-h-screen max-w-md bg-background p-4 text-foreground">
        {screen === "history_in_progress" ? <HistoryDetail finished={false} /> : null}
        {screen === "history_finished" ? <HistoryDetail finished /> : null}
        {screen === "finish_confirm" ? (
          <>
            <WingItFooter />
            <ConfirmFrame
              title="Finish workout?"
              body="You can still correct it later from History."
              cancel="Keep logging"
              confirm="Finish workout"
            />
          </>
        ) : null}
        {screen === "wing_it_footer" ? <WingItFooter /> : null}
        {screen === "change_picker" ? <ChangePicker /> : null}
        {screen === "change_confirm" ? (
          <>
            <RunnerCard changeable />
            <ConfirmFrame
              title="Change Barbell Bench Press to Incline Dumbbell Press?"
              body="Your 3 logged sets move to Incline Dumbbell Press. Weights, reps, RIR, and times stay exactly as logged."
              cancel="Cancel"
              confirm="Change exercise"
            />
          </>
        ) : null}
        {screen === "edit_clean" ? <EditWorkout dirty={false} conflict={false} /> : null}
        {screen === "edit_dirty" ? <EditWorkout dirty conflict={false} /> : null}
        {screen === "edit_discard" ? (
          <>
            <EditWorkout dirty conflict={false} />
            <ConfirmFrame
              title="Discard your changes?"
              body="Nothing you changed here will be saved."
              cancel="Keep editing"
              confirm="Discard changes"
              destructive
            />
          </>
        ) : null}
        {screen === "edit_conflict" ? <EditWorkout dirty conflict /> : null}
      </main>
    </div>
  );
}
