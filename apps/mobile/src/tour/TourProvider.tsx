import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Alert, AppState, useWindowDimensions } from "react-native";
import { router, usePathname, useRootNavigationState } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { TOUR_NATIVE_INTRO } from "@overload/shared/tour/content";
import {
  FIRST_RUN_TOUR,
  tourDefinition,
  type TourId,
} from "@overload/shared/tour/tours";
import { useApi } from "../api/ApiProvider";
import { markTourOffered, recordTourOutcome } from "../api/account";
import { ApiError } from "../api/errors";
import { QUERY_KEYS, useAppConfig, useMe } from "../api/queries";
import {
  measureInWindow,
  TourMeasureContext,
  TourRegistry,
  TourRegistryContext,
  type TourAnchorEntry,
  type TourMeasure,
} from "./anchors";
import {
  insideBand,
  isValidRect,
  sameRect,
  scrollDelta,
  visibleBand,
} from "./geometry";
import {
  INITIAL_TOUR_STATE,
  nextStepIndex,
  stepCounter,
  transition,
  type TourEffect,
  type TourEvent,
  type TourMode,
  type TourOutcome,
  type TourState,
} from "./machine";
import {
  onlyAboveTabRoot,
  overTabs,
  tabAtRoot,
  type NavState,
} from "./navigation";
import { nativeTourSteps } from "./steps";
import { useReduceMotion } from "../ui/useReduceMotion";
import { TourOverlay, type TourOverlayView } from "./TourOverlay";
import { TOUR_TAB_PATHS, type NativeTourStep, type Rect } from "./types";

/**
 * The native tour (Pitch 21k spec §5, §7.2–§7.4). It owns one run at a time:
 * the machine's state, going to each step's tab with the app's own router,
 * waiting a bounded time for the step's anchor, measuring it until it is
 * stable, and the two progress writes. It reads nothing about the account but
 * `me.tour` and the app-config flag, and it calls no endpoint but
 * `/me/tour/outcome` and `/me/tour/offered` (RD-E).
 */

export type TourTiming = {
  /** How often to look for a step's anchor (RD-12). */
  pollMs: number;
  /** How long to look before explaining the step in words (RD-12). */
  timeoutMs: number;
  /** One measurement gets this long to answer. */
  measureMs: number;
  /** Delay between the two measurements that must agree. */
  settleMs: number;
  /** A failed outcome write is retried once after this (network only). */
  retryMs: number;
  /** While a step is shown, its target is measured again this often. */
  trackMs: number;
  /** After the run ends, unmount the Modal by then even if iOS is silent. */
  dismissMs: number;
};

export const TOUR_TIMING: TourTiming = {
  pollMs: 100,
  timeoutMs: 3000,
  measureMs: 300,
  settleMs: 16,
  retryMs: 2000,
  trackMs: 250,
  dismissMs: 700,
};

const STABLE_TRIES = 5;

type MeasureContext = {
  sleep: (ms: number) => Promise<void>;
  cancelled: () => boolean;
  /** Date.now() past which measuring gives up (RD-12). */
  deadline: number;
  measureMs: number;
  settleMs: number;
  /** Bring an off-screen target into view first (locating only). */
  scroll: boolean;
  window: { width: number; height: number };
  insets: { top: number; bottom: number };
};

/**
 * A target's settled frame: measured until two readings one beat apart
 * agree, inside the visible band, and before the deadline. Null when it
 * isn't there, isn't visible, or won't settle in time.
 */
async function measureStable(
  entry: TourAnchorEntry,
  ctx: MeasureContext,
): Promise<Rect | null> {
  const band = visibleBand(ctx.window, ctx.insets);
  const timed = () =>
    Promise.race([
      entry.measure().catch(() => null),
      ctx.sleep(ctx.measureMs).then(() => null),
    ]);
  const usable = (r: Rect | null): r is Rect =>
    !!r && isValidRect(r, ctx.window) && insideBand(r, band);
  let a = await timed();
  if (ctx.cancelled() || !a || !isValidRect(a, ctx.window)) return null;
  if (!insideBand(a, band)) {
    // Off screen: let its own scroll view bring it in (RD-14).
    if (!ctx.scroll || !entry.scroller) return null;
    entry.scroller.scrollBy(scrollDelta(a, band));
    await ctx.sleep(ctx.settleMs);
    a = await timed();
    if (ctx.cancelled() || !usable(a)) return null;
  }
  for (let i = 0; i < STABLE_TRIES; i++) {
    if (Date.now() > ctx.deadline) return null;
    await ctx.sleep(ctx.settleMs);
    if (ctx.cancelled()) return null;
    const b = await timed();
    if (ctx.cancelled() || !usable(b)) return null;
    if (sameRect(a, b)) return b;
    a = b;
  }
  return null;
}

type TourContextValue = {
  /**
   * Start a run of one tour (Overload 2.0 A5, spec §12.2): the automatic run
   * is always the first-run tour, a manual one the named tour (the first-run
   * tour when none is named). False (and an explanation for a manual start)
   * if refused.
   */
  start: (
    mode?: TourMode,
    tourId?: TourId,
    opts?: { from?: TourStartPlace },
  ) => boolean;
  /** A run is on screen (its intro included). */
  active: boolean;
  /**
   * The run is past its intro: Start tour was chosen and a step is being
   * found or shown (Overload 2.0 A5, RD-A5-136). Not now on the intro ends a
   * run that never began.
   */
  begun: boolean;
  /**
   * The Overload 2.0 invitation was answered in this app session (a run
   * from its Take the tour began, or Not now or ✕): Today's card stays
   * closed until the app restarts, even when Today is drawn anew before
   * `me` says it is spent (A5 RD-A5-136).
   */
  invitationAnswered: boolean;
  /** Marks the invitation answered for this app session. */
  answerInvitation: () => void;
};

/**
 * Where a manual tour may start (Overload 2.0 A5): You's root or Help
 * (`"more"`, the default), or Today's root (`"today"`, the Overload 2.0
 * invitation's Take the tour, spec §5.3). A run ends back where it started.
 */
export type TourStartPlace = "more" | "today";

const TourContext = createContext<TourContextValue>({
  start: () => false,
  active: false,
  begun: false,
  invitationAnswered: false,
  answerInvitation: () => {},
});

export function useTour(): TourContextValue {
  return useContext(TourContext);
}

/**
 * Help & guides (`more/help*`), where every tour is replayed from (Overload
 * 2.0 A5, RD-A5-16): its Guided tours and an article's Take the tour.
 */
const HELP_PATH = `${TOUR_TAB_PATHS.more}/help`;
/**
 * The You stack's screens a tour started from Help may pop on its way back to
 * You's root: Help's own (home, a topic, an article) and Settings, which
 * opens Help at Guided tours (RD-A5-19). All read-only.
 */
const leavableForTour = (screen: string) =>
  screen === "settings" || screen.startsWith("help");

// An automatic run is attempted at most once per launch (spec §10).
let autoAttemptedThisLaunch = false;
/** Tests only: forget that this launch already tried an automatic run. */
export function resetTourAutoStartForTests() {
  autoAttemptedThisLaunch = false;
}

export function TourProvider({
  children,
  measure = measureInWindow,
  stepsFor = nativeTourSteps,
  timing = TOUR_TIMING,
}: {
  children: ReactNode;
  measure?: TourMeasure;
  /** A tour's steps (tests may override); the shared tours by default. */
  stepsFor?: (tourId: TourId) => readonly NativeTourStep[];
  timing?: TourTiming;
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const config = useAppConfig();
  const me = useMe(true);
  const registry = useMemo(() => new TourRegistry(), []);

  const [state, setState] = useState<TourState>(INITIAL_TOUR_STATE);
  const stateRef = useRef(state);
  // The running tour: chosen at START, kept until the next START.
  const [tour, setTour] = useState<TourId>(FIRST_RUN_TOUR);
  const steps = useMemo(() => stepsFor(tour), [stepsFor, tour]);
  // The steps `dispatch` counts: set at START, then kept in step.
  const stepsRef = useRef(steps);
  useLayoutEffect(() => {
    stepsRef.current = steps;
  });

  const pathname = usePathname();
  const navState = useRootNavigationState() as NavState | undefined;
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The latest values, for the async work below (read, never rendered).
  const live = useRef({ pathname, navState, window, insets });
  useLayoutEffect(() => {
    live.current = { pathname, navState, window, insets };
  });

  const retryTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  // False once the provider is gone (sign-out): a late failure must never
  // schedule a retry that would run as whoever signs in next.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const timers = retryTimers.current;
    return () => {
      alive.current = false;
      timers.forEach(clearTimeout);
    };
  }, []);
  // Read before any run, so even the first presentation honors it (RD-M).
  const reduceMotion = useReduceMotion();
  // A tour started from Help shows its intro over Help, and goes back to
  // You's root only once the lifter chooses Start tour, so Not now leaves
  // them where they were (RD-A5-127). Set at START, spent at Start tour.
  const leaveHelpOnBegin = useRef(false);
  // Start tour was chosen from Help: BEGIN once You's root is on screen.
  const beginAtYou = useRef(false);
  // The tab a finished or skipped run returns to: You's root, or Today's
  // for a run the invitation started there (A5 PR 6). Set at START.
  const returnTab = useRef<TourStartPlace>("more");

  const writeOutcome = useCallback(
    (outcome: TourOutcome) => {
      const send = async (attempt: number): Promise<void> => {
        try {
          await recordTourOutcome(api, outcome);
          void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me });
        } catch (error) {
          // Fire-and-forget (RD-11): one retry when the phone was offline,
          // nothing for any other answer, and never a visible error.
          if (
            alive.current &&
            attempt === 0 &&
            error instanceof ApiError &&
            error.code === "network"
          ) {
            const t = setTimeout(() => {
              retryTimers.current.delete(t);
              if (alive.current) void send(1);
            }, timing.retryMs);
            retryTimers.current.add(t);
          }
        }
      };
      void send(0);
    },
    [api, queryClient, timing.retryMs],
  );

  const runEffects = useCallback(
    (effects: readonly TourEffect[]) => {
      for (const effect of effects) {
        if (effect.kind === "record") writeOutcome(effect.outcome);
        else if (effect.kind === "offered") {
          // Not followed by a refetch of `me`: its cached `tour.autoStart`
          // stays true until `me` next loads. Harmless while
          // MOBILE_TOUR_AUTO_START is off (no automatic run starts). When 21l
          // turns it on, an automatic run that ends with no outcome (the app
          // backgrounded) leaves that stale true holding the Overload 2.0
          // invitation back (`nativeTourDueOrActive`); 21l must invalidate
          // QUERY_KEYS.me once this write resolves (A5 RD-A5-137).
          markTourOffered(api).catch(() => {});
        } else if (effect.kind === "return") {
          const { pathname: now, navState: nav } = live.current;
          // Back where the tour started (You, or Today for the invitation's
          // run), without ever popping that tab's stack.
          const tab = returnTab.current;
          if (now !== TOUR_TAB_PATHS[tab] && tabAtRoot(nav, tab)) {
            router.navigate(TOUR_TAB_PATHS[tab]);
          }
        }
      }
    },
    [api, writeOutcome],
  );

  const dispatch = useCallback(
    (event: TourEvent) => {
      const t = transition(stateRef.current, event, stepsRef.current.length);
      if (t.state === stateRef.current) return;
      stateRef.current = t.state;
      setState(t.state);
      runEffects(t.effects);
    },
    [runEffects],
  );

  const start = useCallback(
    (
      mode: TourMode = "manual",
      tourId?: TourId,
      opts?: { from?: TourStartPlace },
    ) => {
      if (stateRef.current.phase !== "idle") return false;
      const { pathname: now, navState: nav } = live.current;
      // A manual run starts on You (or Help), or on Today when the Overload
      // 2.0 invitation starts it there (A5 PR 6); the automatic run on Today.
      const fromToday = mode === "manual" && opts?.from === "today";
      const home =
        mode === "manual" && !fromToday
          ? TOUR_TAB_PATHS.more
          : TOUR_TAB_PATHS.today;
      // Overload 2.0 A5 (RD-A5-16): tours replay from Help & guides, pushed
      // on You. Starting there goes back to You's root before the first
      // step (at Start tour, RD-A5-127), so the tour still runs from the tab
      // roots and ends where a manual tour ends.
      const fromHelp =
        mode === "manual" &&
        !fromToday &&
        (now === HELP_PATH || now.startsWith(`${HELP_PATH}/`)) &&
        onlyAboveTabRoot(nav, "more", leavableForTour);
      // Never under a workout or a form (RD-6). The words hold wherever the
      // lifter is, Help & guides included (RD-A5-126).
      if (overTabs(nav) || (now !== home && !fromHelp)) {
        if (mode === "manual") {
          Alert.alert(
            "Finish what you're doing first",
            "Then close the screens above You, and start the tour from Help & guides in You.",
          );
        }
        return false;
      }
      leaveHelpOnBegin.current = fromHelp;
      beginAtYou.current = false;
      returnTab.current = fromToday ? "today" : "more";
      // The automatic run is always the first-run tour (RD-A5-18).
      const next =
        mode === "auto" ? FIRST_RUN_TOUR : (tourId ?? FIRST_RUN_TOUR);
      stepsRef.current = stepsFor(next);
      setTour(next);
      dispatch({ type: "START", mode });
      return true;
    },
    [dispatch, stepsFor],
  );

  // Locate the current step: go to its tab, then wait (bounded) for its
  // anchor and measure it. Everything is tied to this locate's token, so a
  // later step, a skip, or an unmount drops whatever is still in flight.
  const locatingToken = state.phase === "locating" ? state.token : null;
  const locatingIndex = state.phase === "locating" ? state.index : -1;
  useEffect(() => {
    if (locatingToken === null) return;
    const token = locatingToken;
    const step = steps[locatingIndex];
    let cancelled = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const t = setTimeout(() => {
          timers.delete(t);
          resolve();
        }, ms);
        timers.add(t);
      });
    // A real deadline, whatever each measurement costs (RD-12).
    const deadline = Date.now() + timing.timeoutMs;
    const ctx = (): MeasureContext => ({
      sleep,
      cancelled: () => cancelled,
      deadline,
      measureMs: timing.measureMs,
      settleMs: timing.settleMs,
      scroll: true,
      window: live.current.window,
      insets: live.current.insets,
    });
    // Where the step is shown. When the tour switched tabs itself, it is
    // that tab's root, even if the pathname hasn't re-rendered yet, so the
    // tour's own move is never mistaken for a foreign one.
    let expected = live.current.pathname;

    // An optional step (the Calls step, RD-A5-124) is skipped when its
    // control isn't there; any other step is explained in words.
    const missing = () => {
      if (cancelled) return;
      if (step?.optional) dispatch({ type: "ABSENT", token });
      else dispatch({ type: "MISSING", token, path: expected });
    };

    void (async () => {
      if (!step) return missing();
      const home = TOUR_TAB_PATHS[step.tab];
      if (live.current.pathname !== home) {
        // Entering a tab whose stack the lifter left open would pop it,
        // so explain the step in words instead (RD-5).
        if (!tabAtRoot(live.current.navState, step.tab)) return missing();
        router.navigate(home);
        expected = home;
      }
      if (step.kind === "note" || step.targets.length === 0) {
        // Let the tab switch land, so the note is shown on its screen.
        await sleep(timing.settleMs);
        return missing();
      }
      while (!cancelled && Date.now() <= deadline) {
        for (const target of step.targets) {
          const entry = registry.get(target.anchor);
          if (!entry) continue;
          const rect = await measureStable(entry, ctx());
          if (cancelled) return;
          if (rect) {
            dispatch({ type: "FOUND", token, rect, target, path: expected });
            return;
          }
        }
        if (cancelled) return;
        await sleep(timing.pollMs);
      }
      missing();
    })();

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [locatingToken, locatingIndex, steps, registry, dispatch, timing]);

  // While a highlighted step is shown, keep measuring its target: a pull-to-
  // refresh, a list arriving, or a week strip loading moves the content, and
  // the ring must follow it (or give way to words if the target is gone).
  const shownToken =
    state.phase === "showing" && state.rect ? state.token : null;
  const shownAnchor =
    state.phase === "showing" ? (state.target?.anchor ?? null) : null;
  useEffect(() => {
    if (shownToken === null || shownAnchor === null) return;
    const token = shownToken;
    let cancelled = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const t = setTimeout(() => {
          timers.delete(t);
          resolve();
        }, ms);
        timers.add(t);
      });
    void (async () => {
      let misses = 0;
      while (!cancelled) {
        await sleep(timing.trackMs);
        if (cancelled) return;
        const entry = registry.get(shownAnchor);
        const rect = entry
          ? await measureStable(entry, {
              sleep,
              cancelled: () => cancelled,
              deadline: Date.now() + timing.trackMs * 4,
              measureMs: timing.measureMs,
              settleMs: timing.settleMs,
              scroll: false,
              window: live.current.window,
              insets: live.current.insets,
            })
          : null;
        if (cancelled) return;
        const now = stateRef.current;
        if (now.phase !== "showing" || now.token !== token) return;
        if (!rect) {
          // Twice in a row, so one slow reading never drops the ring.
          misses += 1;
          if (misses >= 2) {
            dispatch({ type: "MOVED", token, rect: null });
            return;
          }
          continue;
        }
        misses = 0;
        if (!now.rect || !sameRect(rect, now.rect)) {
          dispatch({ type: "MOVED", token, rect });
        }
      }
    })();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [shownToken, shownAnchor, registry, dispatch, timing]);

  // Start tour from Help (RD-A5-127): the first step is looked for once the
  // tour's own move back to You's root has landed.
  useEffect(() => {
    if (!beginAtYou.current || pathname !== TOUR_TAB_PATHS.more) return;
    beginAtYou.current = false;
    dispatch({ type: "BEGIN" });
  }, [pathname, dispatch]);
  // A run that ended (Not now, backgrounding) forgets its way back from Help.
  useEffect(() => {
    if (state.phase !== "idle") return;
    leaveHelpOnBegin.current = false;
    beginAtYou.current = false;
  }, [state.phase]);

  // A navigation the tour didn't make ends the run (Onboarding Tour R7).
  useEffect(() => {
    const s = stateRef.current;
    if (s.phase === "showing" && pathname !== s.expectedPath) {
      dispatch({ type: "INTERRUPT", reason: "foreign_navigation" });
    }
  }, [pathname, dispatch]);

  // Leaving the app ends the run, with nothing recorded (RD-10). Only
  // "background": "inactive" is Control Center or a notification glance.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "background") {
        dispatch({ type: "INTERRUPT", reason: "background" });
      }
    });
    return () => sub.remove();
  }, [dispatch]);

  // The automatic first-login tour (RD-15): only when the server allows it
  // (app-config.tourAutoStart, off until 21l) AND the account is due, on
  // Today with nothing over the tabs, once per launch.
  const allowed = config.data?.tourAutoStart === true;
  // The server never sends What's New while the tour is due (21j RD-7);
  // checked anyway, so two sheets can never present at once.
  const due =
    me.data?.tour.autoStart === true && (me.data?.whatsNew ?? null) === null;
  useEffect(() => {
    if (autoAttemptedThisLaunch || !allowed || !due) return;
    if (pathname !== TOUR_TAB_PATHS.today || overTabs(navState)) return;
    if (stateRef.current.phase !== "idle") return;
    autoAttemptedThisLaunch = true;
    start("auto");
  }, [allowed, due, pathname, navState, start]);

  const view = overlayView(state, steps, tourDefinition(tour).title);
  // The Modal stays mounted while it closes: told to dismiss (no content),
  // then unmounted when iOS reports it gone, or after dismissMs at most.
  const [mounted, setMounted] = useState(false);
  if (view && !mounted) setMounted(true);
  const closing = mounted && !view;
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(() => setMounted(false), timing.dismissMs);
    return () => clearTimeout(t);
  }, [closing, timing.dismissMs]);
  const dismissed = useCallback(() => setMounted(false), []);
  // Held here, above the tabs, so it outlives a Today screen drawn anew.
  const [invitationAnswered, setInvitationAnswered] = useState(false);
  const answerInvitation = useCallback(() => setInvitationAnswered(true), []);
  const context = useMemo(
    () => ({
      start,
      active: state.phase !== "idle",
      begun: state.phase === "locating" || state.phase === "showing",
      invitationAnswered,
      answerInvitation,
    }),
    [start, state.phase, invitationAnswered, answerInvitation],
  );
  const actions = useMemo(
    () => ({
      onStart: () => {
        if (stateRef.current.phase !== "intro") return;
        if (leaveHelpOnBegin.current) {
          leaveHelpOnBegin.current = false;
          beginAtYou.current = true;
          router.dismissTo(TOUR_TAB_PATHS.more);
          return;
        }
        if (!beginAtYou.current) dispatch({ type: "BEGIN" });
      },
      onDismiss: () => dispatch({ type: "CANCEL" }),
      onNext: () => dispatch({ type: "NEXT" }),
      onBack: () => dispatch({ type: "BACK" }),
      onSkip: () => dispatch({ type: "SKIP" }),
    }),
    [dispatch],
  );

  return (
    <TourRegistryContext.Provider value={registry}>
      <TourMeasureContext.Provider value={measure}>
        <TourContext.Provider value={context}>
          {children}
          {view || mounted ? (
            <TourOverlay
              view={view}
              actions={actions}
              reduceMotion={reduceMotion}
              onDismissed={dismissed}
            />
          ) : null}
        </TourContext.Provider>
      </TourMeasureContext.Provider>
    </TourRegistryContext.Provider>
  );
}

/** What the overlay shows for a state (null: nothing is mounted). */
export function overlayView(
  state: TourState,
  steps: readonly NativeTourStep[],
  tourTitle?: string,
): TourOverlayView | null {
  switch (state.phase) {
    case "idle":
      return null;
    case "intro":
      return { kind: "intro", ...TOUR_NATIVE_INTRO };
    case "locating":
      return { kind: "locating" };
    case "showing": {
      const step = steps[state.index];
      if (!step) return null;
      const { position, total } = stepCounter(
        state.index,
        steps.length,
        state.skipped,
      );
      const variant = state.rect
        ? "highlight"
        : step.kind === "note"
          ? "note"
          : "fallback";
      return {
        kind: "step",
        variant,
        stepId: step.id,
        title: step.title,
        body: state.rect
          ? (state.target?.body ?? step.body)
          : (step.fallbackBody ?? step.body),
        position,
        total,
        tourTitle: tourTitle ?? null,
        rect: state.rect,
        targetLabel: state.rect ? (state.target?.label ?? null) : null,
        where:
          variant === "fallback" && step.where
            ? `Find this in ${step.where}.`
            : null,
        last:
          nextStepIndex(state.index, 1, state.skipped, steps.length) >=
          steps.length,
      };
    }
  }
}
