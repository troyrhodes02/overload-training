"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  FIRST_RUN_TOUR,
  tourDefinition,
  type TourId,
} from "@overload/shared/tour/tours";
import { tourSteps, type TourStep } from "@/lib/tour/steps";
import {
  TOUR_DESKTOP_QUERY,
  TOUR_TARGET_TIMEOUT_MS,
  counter,
  indexAfterLayoutChange,
  nextIndex,
  startIndex,
  stepsForLayout,
  type TourLayout,
} from "@/lib/tour/engine";
import { isAvailable, waitForTarget, type Shown } from "@/lib/tour/dom";
import {
  markTourOfferedAction,
  recordTourOutcomeAction,
} from "@/app/(app)/tour-actions";
import { TourContext, type TourApi } from "./tour-context";
import { TourOverlay } from "./tour-overlay";

/**
 * The tour mechanism (Onboarding Tour spec §6–§7; Overload 2.0 A5 spec
 * §12.2). `start(tourId)` walks that tour's steps (from the registry,
 * `tourSteps` by default) and knows nothing about any particular step: for
 * each one it navigates to the step's route with the app's own router, waits
 * for the first available target (a note step needs only its route), and
 * shows the card; a step whose target never appears is skipped in the
 * direction of travel.
 *
 * It opens the first-run tour by itself once per mount when the server says
 * the account is due (`autoStart`), and spends that offer the moment its card
 * opens (R8). Done records "completed" and returns to where the run started;
 * Skip tour, Escape, and a navigation the tour didn't make record "skipped"
 * and stay put (R7, R17, R18). Replays (Help's tour cards, an article's Take
 * the tour) record their outcome too, the latest outcome of any tour
 * (RD-A5-50), and never re-arm the automatic offer.
 */

type Source = "auto" | "replay";

type Run = {
  source: Source;
  /** The running tour's title, for the card's counter line. */
  tourTitle: string;
  /** Every step of the running tour, at any layout. */
  all: readonly TourStep[];
  layout: TourLayout;
  steps: TourStep[];
  index: number;
  skipped: ReadonlySet<string>;
  origin: string;
  /** null while the step's screen/target is loading. */
  target: Shown | null;
  /** The element focus returns to when the run closes (a replay button). */
  returnFocus: HTMLElement | null;
  /** Whether any step has been shown in this run. */
  shown: boolean;
};

export { useOptionalTour, useTour } from "./tour-context";

/**
 * Saves the outcome in the background; only a failure is ever shown (R22).
 * Resolves true once the server has it, false if it didn't; never rejects.
 */
function recordOutcome(outcome: "completed" | "skipped"): Promise<boolean> {
  return recordTourOutcomeAction(outcome)
    .then((res) => {
      if (!res.ok) throw new Error(res.error.code);
      return true;
    })
    .catch(() => {
      toast.error(
        "Couldn't save your tour progress. It may open again next time.",
        { duration: Infinity },
      );
      return false;
    });
}

/** Where the browser is, query string included (R18: Done returns here). */
function currentUrl(): string {
  return window.location.pathname + window.location.search;
}

/**
 * Spends the automatic offer in the background. A failed save is ignored by
 * design (R22): the tour is already open, and its outcome save at Done or
 * Skip still ends auto-start; at worst the tour opens once more.
 */
function spendOffer() {
  markTourOfferedAction().then(
    () => undefined,
    () => undefined, // transport failure: same as { ok: false }
  );
}

/** The attributes a control can be found again by (`tourAnchor`, `tourStarter`). */
const REFIND = ["data-tour-start", "data-tour"] as const;

/**
 * Back to the control that started a replay, else nowhere in particular.
 * When Done navigated back to the starting screen, that control was rendered
 * anew: it is found again by its own tour attribute (whatever it is), and
 * only a copy the lifter can see counts (Help renders its Guided tours twice,
 * one hidden at each width, RD-A5-123). `done` runs once focus has landed or
 * the search has given up.
 */
function restoreFocus(el: HTMLElement | null, done: () => void) {
  (document.activeElement as HTMLElement | null)?.blur?.();
  if (!el) return done();
  if (el.isConnected && isAvailable(el)) {
    el.focus();
    return done();
  }
  const attr = REFIND.find((a) => el.getAttribute(a));
  const value = attr ? el.getAttribute(attr) : null;
  if (!attr || !value) return done();
  const deadline = Date.now() + 3000;
  const retry = () => {
    const again = [...document.querySelectorAll<HTMLElement>(`[${attr}]`)].find(
      (c) => c.getAttribute(attr) === value && isAvailable(c),
    );
    if (again) {
      again.focus();
      done();
    } else if (Date.now() < deadline) setTimeout(retry, 50);
    else done();
  };
  retry();
}

function currentLayout(): TourLayout {
  return window.matchMedia(TOUR_DESKTOP_QUERY).matches ? "desktop" : "phone";
}

export function TourProvider({
  autoStart,
  stepsFor = tourSteps,
  children,
}: {
  autoStart: boolean;
  /** A tour's steps (the registry by default; tests pass their own). */
  stepsFor?: (tourId: TourId) => readonly TourStep[];
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [run, setRun] = useState<Run | null>(null);
  const runRef = useRef<Run | null>(null);
  const autoStarted = useRef(false);
  const offerSpent = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  // Set while a finished replay hands focus back (RD-A5-123).
  const returningRef = useRef(false);
  const returningFocus = useCallback(() => returningRef.current, []);
  // The Overload 2.0 invitation was answered in this app session (A5
  // RD-A5-135): held here, above every page, so a Today rendered again
  // before the server has the answer never draws the card a second time.
  const [invitationAnswered, setInvitationAnswered] = useState(false);
  const answerInvitation = useCallback(() => setInvitationAnswered(true), []);

  const commit = useCallback((next: Run | null) => {
    runRef.current = next;
    setRun(next);
  }, []);

  const close = useCallback(() => {
    abortRef.current?.abort();
    const ending = runRef.current;
    commit(null);
    return ending;
  }, [commit]);

  const finish = useCallback(
    (outcome: "completed" | "skipped") => {
      const ending = close();
      if (!ending) return;
      const navigates =
        outcome === "completed" && currentUrl() !== ending.origin;
      // Done's navigation starts at once, so the screen it lands on may be
      // rendered before the outcome is saved (Today would still find the
      // Overload 2.0 invitation due). Once it is saved, that screen is
      // rendered again from the server (A5 RD-A5-135).
      void recordOutcome(outcome).then((saved) => {
        if (saved && navigates) router.refresh();
      });
      // Before Done's navigation, so the screen it lands on already knows
      // the tour is bringing focus back (Help's Guided tours heading).
      if (ending.returnFocus) returningRef.current = true;
      if (navigates) router.push(ending.origin);
      // After the dialog (and its focus trap) has unmounted.
      setTimeout(
        () =>
          restoreFocus(ending.returnFocus, () => {
            returningRef.current = false;
          }),
        0,
      );
    },
    [close, router],
  );

  /**
   * Shows step `index` of `base`, skipping steps whose target never appears
   * in the direction of travel (AC-3). Past the end, the run finishes as
   * completed — unless nothing was ever shown, which closes it silently.
   */
  const go = useCallback(
    async (base: Run, index: number, dir: 1 | -1) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      let skipped = base.skipped;
      for (;;) {
        if (index < 0) {
          // Backing past the start: show the first step that is still there.
          index = nextIndex(base.steps, skipped, -1, 1);
          dir = 1;
        }
        if (index >= base.steps.length) {
          if (base.shown) finish("completed");
          else close();
          return;
        }
        const step = base.steps[index];
        const loading: Run = { ...base, skipped, index, target: null };
        commit(loading);
        const from = window.location.pathname;
        if (from !== step.route) router.push(step.route);
        const found = await waitForTarget(step, {
          timeoutMs: TOUR_TARGET_TIMEOUT_MS,
          signal: controller.signal,
        });
        if (controller.signal.aborted || runRef.current !== loading) return;
        if (found) {
          commit({ ...loading, target: found, shown: true });
          return;
        }
        // The browser ended up somewhere the tour didn't send it (e.g. Back
        // cancelled the pending navigation): end the run, never push on (R17).
        const at = window.location.pathname;
        if (at !== step.route && at !== from) {
          finish("skipped");
          return;
        }
        skipped = new Set(skipped).add(step.id);
        index = nextIndex(base.steps, skipped, index, dir);
      }
    },
    [close, commit, finish, router],
  );

  const start = useCallback(
    (tourId: TourId, opts?: { from?: string; source?: Source }) => {
      if (runRef.current) return;
      const all = stepsFor(tourId);
      const layout = currentLayout();
      const offered = stepsForLayout(all, layout);
      if (offered.length === 0) return;
      const active = document.activeElement;
      const base: Run = {
        source: opts?.source ?? "replay",
        tourTitle: tourDefinition(tourId).title,
        all,
        layout,
        steps: offered,
        index: 0,
        skipped: new Set(),
        origin: currentUrl(),
        target: null,
        shown: false,
        returnFocus:
          opts?.source === "auto" || !(active instanceof HTMLElement)
            ? null
            : active,
      };
      if (base.source === "auto" && !offerSpent.current) {
        // The card opens now (loading the first step), so the automatic
        // offer is spent now (R8): even a run where no target ever appears
        // can't come back on the next load.
        offerSpent.current = true;
        spendOffer();
      }
      void go(base, startIndex(offered, opts?.from), 1);
    },
    [go, stepsFor],
  );

  // The automatic first-run tour, "Your first workout" (RD-A5-18): once per
  // mount, only when the server says due.
  useEffect(() => {
    if (!autoStart || autoStarted.current) return;
    autoStarted.current = true;
    start(FIRST_RUN_TOUR, { source: "auto" });
  }, [autoStart, start]);

  // A navigation the tour did not make (browser Back/Forward) ends it (R17).
  // Only a real change counts: on mount an automatic run may start on any
  // screen and navigate to its first step's route itself.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (pathname === lastPath.current) return;
    lastPath.current = pathname;
    const current = runRef.current;
    if (!current) return;
    if (pathname !== current.steps[current.index].route) finish("skipped");
  }, [pathname, finish]);

  // Crossing md mid-run re-picks the target, or moves past a step the new
  // layout does not offer (R11).
  useEffect(() => {
    const mql = window.matchMedia(TOUR_DESKTOP_QUERY);
    const onChange = () => {
      const current = runRef.current;
      if (!current) return;
      const layout = currentLayout();
      if (layout === current.layout) return;
      const nextSteps = stepsForLayout(current.all, layout);
      const index = indexAfterLayoutChange(
        current.all,
        nextSteps,
        current.steps[current.index].id,
      );
      void go({ ...current, layout, steps: nextSteps }, index, 1);
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [go]);

  const api = useMemo<TourApi>(
    () => ({
      start: (tourId, opts) => start(tourId ?? FIRST_RUN_TOUR, opts),
      active: run !== null,
      returningFocus,
      invitationAnswered,
      answerInvitation,
    }),
    [start, run, returningFocus, invitationAnswered, answerInvitation],
  );

  const view = run
    ? {
        step: run.steps[run.index],
        tourTitle: run.tourTitle,
        target: run.target,
        isPhone: run.layout === "phone",
        ...counter(run.steps, run.skipped, run.index),
        isFirst: nextIndex(run.steps, run.skipped, run.index, -1) < 0,
        isLast:
          nextIndex(run.steps, run.skipped, run.index, 1) >= run.steps.length,
      }
    : null;

  return (
    <TourContext.Provider value={api}>
      {children}
      {view ? (
        <TourOverlay
          {...view}
          onNext={() => {
            const r = runRef.current;
            if (!r || !r.target) return;
            const i = nextIndex(r.steps, r.skipped, r.index, 1);
            if (i >= r.steps.length) finish("completed");
            else void go(r, i, 1);
          }}
          onBack={() => {
            const r = runRef.current;
            if (!r || !r.target) return;
            void go(r, nextIndex(r.steps, r.skipped, r.index, -1), -1);
          }}
          onSkip={() => finish("skipped")}
        />
      ) : null}
    </TourContext.Provider>
  );
}
