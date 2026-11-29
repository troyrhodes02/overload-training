/**
 * Pitch 27C — web UI preview (design.md §2). Self-contained: inline mock
 * data, no data-layer imports, no network. Excluded from typecheck, lint,
 * format, and build (CLAUDE.md → UI-bearing pitches).
 *
 * Shows: W1 the Plan page with its Plan Library groups, W3 the activation
 * dialog (with an active block, and with nothing active), and W4 the import
 * success banner. Uses the app's shadcn/ui primitives by name.
 */
import { useState } from "react";
import { ChevronRight, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const ACTIVE = { id: "a", name: "Strength Block 2", meta: "Oct 27 – Nov 30 · 5 weeks" };
const DRAFTS = [
  { id: "d1", name: "Upper/Lower — 4 Days", meta: "Ready to activate" },
  { id: "d2", name: "Summer Hypertrophy", meta: "2 items to finish" },
];
const ARCHIVED = [
  { id: "x1", name: "Strength Block 1", meta: "Sep 22 – Oct 26" },
];

function Group({ title, help, rows, muted }: {
  title: string; help?: string; rows: { id: string; name: string; meta: string }[]; muted?: boolean;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      {help && <p className="text-xs text-muted-foreground">{help}</p>}
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((r) => (
          <li key={r.id} className="flex min-h-14 items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className={muted ? "text-sm font-medium text-muted-foreground" : "text-sm font-medium"}>{r.name}</p>
              <p className="text-xs text-muted-foreground tabular-nums">{r.meta}</p>
            </div>
            <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlanLibraryPreview() {
  return (
    <section className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-lg font-semibold">Plan</h1>
      <p className="-mt-4 text-sm text-primary">Open a shared workout</p>
      <div className="space-y-1">
        <h2 className="text-base font-semibold">Plan Library</h2>
        <p className="text-sm text-muted-foreground">
          Every block you&apos;ve kept. Only the active block drives your schedule. Activating another always asks first.
        </p>
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Active</h3>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="flex items-center gap-2 font-medium">{ACTIVE.name} <Badge>Active</Badge></p>
          <p className="text-sm text-muted-foreground">{ACTIVE.meta}</p>
        </div>
      </div>
      <Group title="Drafts" help="Saved, not started. Yours, copies, and blocks from friends." rows={DRAFTS} />
      <Group title="Archived" help="Earlier and retired blocks. Open one to see what it held, or use it again as a new draft." rows={ARCHIVED} muted />
    </section>
  );
}

export function ActivateDialogPreview({ withActive = true }: { withActive?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle>Activate this training block?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            {withActive ? (
              <div className="space-y-2">
                <p>You&apos;re currently training with <strong>Strength Block 2</strong>.</p>
                <p>Activating <strong>Upper/Lower — 4 Days</strong> will move your current block to Archived.</p>
                <p>Your completed workouts and training history will remain intact.</p>
              </div>
            ) : (
              <p><strong>Upper/Lower — 4 Days</strong> becomes your current plan, starting Mon, Dec 1.</p>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="starts">Starts</Label>
          <Input id="starts" type="date" defaultValue="2026-12-01" />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep current plan</AlertDialogCancel>
          <Button>Activate new block</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ImportSuccessPreview() {
  return (
    <div role="status" className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-4">
      <p className="flex items-center gap-2 font-semibold"><CircleCheck aria-hidden className="size-4 text-progress" /> Added to your Plan Library</p>
      <p className="mt-1 text-sm text-muted-foreground">
        The imported block was saved as a draft. Your current training plan hasn&apos;t changed.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" size="sm">View in Plan Library</Button>
        <Button size="sm">Activate now</Button>
      </div>
    </div>
  );
}
