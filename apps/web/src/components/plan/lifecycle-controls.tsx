"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert, EllipsisVertical } from "lucide-react";
import { toast } from "sonner";
import {
  activateMesocycleAction,
  archiveDraftMesocycleAction,
  duplicateMesocycleAction,
} from "@/app/(app)/plan/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  activatedMessage,
  activationBody,
  defaultStartDate,
  PLAN_LIBRARY_COPY,
  usedAgainMessage,
} from "@overload/shared/plan/library";

/**
 * Activate: the one gate from draft to live (spec D1–D3, D48; Pitch 27C
 * RD-2, RD-7, RD-8). The confirmation names the block it will archive, uses
 * the Plan Library's words, and carries the start date, so a draft whose only
 * open item is its start date (an imported block) can be activated here. The
 * server re-checks everything under a lock and refuses inline — nothing
 * changes, the start date included — if the plan stopped being ready or the
 * active block changed.
 */
export function ActivateButton({
  mesocycleId,
  name,
  startDate,
  today,
  blockerCount,
  activeOther,
  label = PLAN_LIBRARY_COPY.activate,
  variant = "default",
  className = "h-11 w-full",
}: {
  mesocycleId: string;
  name: string;
  startDate: string | null;
  /** The account's today (its time zone): the default start date. */
  today: string;
  /** Readiness issues other than a missing start date (RD-8). */
  blockerCount: number;
  activeOther: { id: string; name: string } | null;
  label?: string;
  variant?: "default" | "outline";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  // RD-3: the draft's own date unless it has passed, else today.
  const [start, setStart] = useState(() => defaultStartDate(today, startDate));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (blockerCount > 0) {
    return (
      <div className="space-y-1">
        <Button className={className} variant={variant} disabled>
          {label}
        </Button>
        <p className="text-center text-xs text-muted-foreground tabular-nums">
          Fix {blockerCount} {blockerCount === 1 ? "item" : "items"} first.
        </p>
      </div>
    );
  }

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await activateMesocycleAction({
        mesocycleId,
        expectedActiveId: activeOther?.id ?? null,
        startDate: start,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setOpen(false);
      toast.success(activatedMessage(name, activeOther?.name ?? null), {
        duration: 5000,
      });
    });
  }

  const body = activationBody({
    next: name,
    current: activeOther?.name ?? null,
    startDate: start || null,
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <Button
        className={className}
        variant={variant}
        onClick={() => {
          // Review NB6: re-read the draft's date on every open, so a date
          // saved in the details form since this page loaded is the default.
          setStart(defaultStartDate(today, startDate));
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle>{PLAN_LIBRARY_COPY.confirmTitle}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              {body.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor={`activate-start-${mesocycleId}`}>
            {PLAN_LIBRARY_COPY.starts}
          </Label>
          <Input
            id={`activate-start-${mesocycleId}`}
            type="date"
            value={start}
            required
            onChange={(e) => setStart(e.target.value)}
          />
        </div>
        {error && (
          <Alert variant="destructive" role="alert">
            <CircleAlert aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {activeOther ? PLAN_LIBRARY_COPY.keep : "Cancel"}
          </AlertDialogCancel>
          <Button onClick={confirm} disabled={isPending || !start}>
            {isPending
              ? "Activating…"
              : activeOther
                ? PLAN_LIBRARY_COPY.activateNew
                : PLAN_LIBRARY_COPY.activate}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Pitch 27C RD-4 / RD-5: Duplicate, or Use again for an archived block. A new
 * draft with no start date; opens it.
 */
export function DuplicateButton({
  mesocycleId,
  sourceName,
  label,
  variant = "outline",
  className,
}: {
  mesocycleId: string;
  sourceName: string;
  label: string;
  variant?: "default" | "outline";
  className?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  function run() {
    startTransition(async () => {
      const result = await duplicateMesocycleAction(mesocycleId);
      if (!result.ok) {
        toast.error(result.error.message, { duration: Infinity });
        return;
      }
      toast.success(
        label === PLAN_LIBRARY_COPY.useAgain
          ? usedAgainMessage(sourceName)
          : PLAN_LIBRARY_COPY.duplicated,
        { duration: 5000 },
      );
      router.push(`/plan/${result.data.id}`);
    });
  }
  return (
    <Button
      variant={variant}
      className={className}
      onClick={run}
      disabled={isPending}
    >
      {isPending ? "Saving…" : label}
    </Button>
  );
}

/**
 * The mesocycle header menu. Drafts: Archive draft (never a delete). Active
 * and archived blocks: Clone forward, when clone-forward is available.
 */
export function MesocycleMenu({
  mesocycleId,
  status,
  canClone,
}: {
  mesocycleId: string;
  status: "draft" | "active" | "archived";
  canClone: boolean;
}) {
  const router = useRouter();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Pitch 27C RD-4: every block can be duplicated into a new draft.
  function duplicate() {
    startTransition(async () => {
      const result = await duplicateMesocycleAction(mesocycleId);
      if (!result.ok) {
        toast.error(result.error.message, { duration: Infinity });
        return;
      }
      toast.success(PLAN_LIBRARY_COPY.duplicated, { duration: 5000 });
      router.push(`/plan/${result.data.id}`);
    });
  }

  function archive() {
    startTransition(async () => {
      const result = await archiveDraftMesocycleAction(mesocycleId);
      if (!result.ok) {
        toast.error(result.error.message, { duration: Infinity });
        return;
      }
      setArchiveOpen(false);
      toast(PLAN_LIBRARY_COPY.archivedDraft, { duration: 5000 });
      router.push("/plan");
    });
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Mesocycle actions">
            <EllipsisVertical className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled={isPending} onSelect={duplicate}>
            {PLAN_LIBRARY_COPY.duplicate}
          </DropdownMenuItem>
          {status === "draft" ? (
            <DropdownMenuItem onSelect={() => setArchiveOpen(true)}>
              {PLAN_LIBRARY_COPY.archiveDraft}
            </DropdownMenuItem>
          ) : canClone ? (
            <DropdownMenuItem asChild>
              <Link href={`/plan/clone/${mesocycleId}`}>Clone forward</Link>
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle>
              {PLAN_LIBRARY_COPY.archiveDraftTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {PLAN_LIBRARY_COPY.archiveDraftBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <Button onClick={archive} disabled={isPending}>
              {isPending ? "Archiving…" : PLAN_LIBRARY_COPY.archiveDraft}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
