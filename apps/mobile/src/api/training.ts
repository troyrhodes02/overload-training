import { useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  EditCardioLogResponseDto,
  LogCardioResponseDto,
} from "@overload/shared/contracts/cardio";
import type { GymsResponseDto } from "@overload/shared/contracts/gyms";
import {
  LOGGED_EXERCISES_PATH,
  type LoggedExerciseListDto,
} from "@overload/shared/contracts/exercise-history";
import type {
  HistoryMonthDto,
  HistoryWeekDto,
} from "@overload/shared/contracts/history";
import type {
  AddExerciseContextDto,
  AddWingItExerciseResponseDto,
  ChangeGymResponseDto,
  CompleteWorkoutResponseDto,
  EditPlannedSetsResponseDto,
  MissedDayResolutionDto,
  SetSkippedResponseDto,
  StartWingItResponseDto,
  StartWorkoutResponseDto,
  CorrectExerciseResponseDto,
  CorrectionContextDto,
  SaveWorkoutEditsResponseDto,
  SwapContextDto,
  SwapExerciseResponseDto,
} from "@overload/shared/contracts/logging";
import type { MuscleGroupValue } from "@overload/shared/exercises/taxonomy";
import type {
  EditCardioLogRequest,
  EditLoggedSetRequest,
  LogCardioRequest,
  LogSetRequest,
  ResolveMissedDayRequest,
  StartWorkoutRequest,
  WorkoutEdit,
} from "@overload/shared/contracts/requests";
import {
  CORE_FIELDS_QUERY,
  type LoggedSetDto,
  type LoggedWorkoutDetailViewDto,
  type TodayDto,
  type WorkoutViewDto,
} from "@overload/shared/contracts/views";
import { useApi } from "./ApiProvider";
import type { ApiError } from "./errors";

/**
 * The Workout Loop's reads and writes (Pitch 21e spec §7, data layer). The
 * server is the only authority: every write is one request whose 200 is the
 * only thing that makes a set, a workout, or a finish real. Writes never
 * auto-retry (the 21d client default); the lifter retries, and each write is
 * safe to repeat at the server (natural keys, RD-3). Nothing is stored on the
 * device; `clearAccountQueries` removes all of it on sign-out.
 */

export const TRAINING_KEYS = {
  today: ["today"] as const,
  gyms: ["gyms"] as const,
  workout: (loggedSessionId: string) => ["workout", loggedSessionId] as const,
  historyWeek: (week: string | null) =>
    ["history-week", week ?? "current"] as const,
  historyWorkout: (loggedSessionId: string) =>
    ["history-workout", loggedSessionId] as const,
  /**
   * Overload 2.0 A4: History → Exercises (`GET /history/exercises`). Built
   * from logged sets, so every training write marks it stale
   * (markDerivedStale's "history" prefix).
   */
  loggedExercises: ["history", "exercises"] as const,
  /**
   * Pitch 26: one month of History. Its own prefix, never "history-week":
   * applyConfirmedCompletion rewrites week answers by shape (spec RD-26).
   */
  historyMonth: (month: string | null) =>
    ["history-month", month ?? "current"] as const,
  /**
   * Pitch 21g (RD-1, RD-2): the same reads WITHOUT `?fields=core`, kept
   * apart from the reads logging uses, for the gated calls only. A slow,
   * failed, or locked call can then never delay or repaint the card.
   */
  workoutInsights: (loggedSessionId: string) =>
    ["workout-insights", loggedSessionId] as const,
  historyInsights: (loggedSessionId: string) =>
    ["history-insights", loggedSessionId] as const,
  /** Today's planned-list calls (Pitch 21g OVE-230): `GET /today`, full. */
  todayInsights: ["today-insights"] as const,
  /** The swap picker's list for one muscle group (null: the planned group). */
  swap: (loggedExerciseId: string, muscle: MuscleGroupValue | null) =>
    ["swap", loggedExerciseId, muscle ?? "planned"] as const,
  /** The Add exercise picker's list for one group, or all (Pitch 25 W2). */
  addCandidates: (
    loggedSessionId: string,
    muscle: MuscleGroupValue | null,
    purpose: "edit" | null = null,
  ) =>
    purpose
      ? (["add-candidates", loggedSessionId, muscle ?? "all", purpose] as const)
      : (["add-candidates", loggedSessionId, muscle ?? "all"] as const),
  /** Change exercise's list for one group (null: the current exercise's). */
  correction: (loggedExerciseId: string, muscle: MuscleGroupValue | null) =>
    ["correction", loggedExerciseId, muscle ?? "current"] as const,
};

const enc = encodeURIComponent;

/**
 * The reads logging and History use ask for the core fields, so the server
 * skips computing calls, summaries, and goals (Checkpoint A round 2, RD-28).
 * The calls are read separately, by the insight reads below (Pitch 21g).
 */
const CORE = `?${CORE_FIELDS_QUERY}`;

/**
 * How long a Today or History answer counts as current (RD-28): a tab switch
 * or the return from a workout within it reads the cache instead of asking
 * again. Every write the app makes marks these reads stale itself
 * (invalidateTraining, markTrainingStale, applyConfirmedCompletion), which
 * overrides this, and pull to refresh always asks. The workout never uses it.
 */
export const OVERVIEW_STALE_MS = 10_000;

export function useToday() {
  const api = useApi();
  return useQuery<TodayDto, ApiError>({
    staleTime: OVERVIEW_STALE_MS,
    queryKey: TRAINING_KEYS.today,
    queryFn: ({ signal }) => api.request<TodayDto>(`/today${CORE}`, { signal }),
  });
}

/**
 * `refetchOnMount: false` is for a screen that only needs the stored values
 * another screen already holds (Edit set): it reads the cache and fetches
 * only when there is nothing cached.
 */
type ReadOptions = { enabled?: boolean; refetchOnMount?: boolean };

export function useWorkout(loggedSessionId: string, opts: ReadOptions = {}) {
  const api = useApi();
  return useQuery<WorkoutViewDto, ApiError>({
    enabled: opts.enabled ?? true,
    refetchOnMount: opts.refetchOnMount ?? true,
    queryKey: TRAINING_KEYS.workout(loggedSessionId),
    queryFn: ({ signal }) =>
      api.request<WorkoutViewDto>(`/workouts/${enc(loggedSessionId)}${CORE}`, {
        signal,
      }),
    staleTime: 0,
  });
}

/**
 * How every insight read behaves (Pitch 21g RD-5, RD-13): never fresh from
 * the cache. Each mount, each return to the screen, and each return of the
 * app to the foreground asks the server again, so a changed entitlement or a
 * corrected set is never shown from an older answer.
 */
const INSIGHT_READ = {
  staleTime: 0,
  refetchOnMount: "always",
  refetchOnWindowFocus: "always",
} as const;

/**
 * The workout's calls (Pitch 21g): `GET /workouts/{id}` without core fields,
 * whose `progression` is the server's GATED call per card (`locked` and no
 * Pro value on a Free account). Only `progression` is read from it; the
 * workout itself always comes from `useWorkout`.
 */
export function useWorkoutInsights(
  loggedSessionId: string,
  opts: { enabled?: boolean } = {},
) {
  const api = useApi();
  return useQuery<WorkoutViewDto, ApiError>({
    ...INSIGHT_READ,
    enabled: opts.enabled ?? true,
    queryKey: TRAINING_KEYS.workoutInsights(loggedSessionId),
    queryFn: ({ signal }) =>
      api.request<WorkoutViewDto>(`/workouts/${enc(loggedSessionId)}`, {
        signal,
      }),
  });
}

/**
 * A finished workout's next-time calls and the goals it moved (Pitch 21g):
 * `GET /history/{id}` without core fields. Only `summary` and `goals` are
 * read from it; the record itself always comes from `useLoggedWorkout`.
 */
export function useHistoryInsights(loggedSessionId: string) {
  const api = useApi();
  return useQuery<LoggedWorkoutDetailViewDto, ApiError>({
    ...INSIGHT_READ,
    queryKey: TRAINING_KEYS.historyInsights(loggedSessionId),
    queryFn: ({ signal }) =>
      api.request<LoggedWorkoutDetailViewDto>(
        `/history/${enc(loggedSessionId)}`,
        { signal },
      ),
  });
}

/**
 * The state the insight models read (Pitch 21g), and a re-check each time the
 * screen comes back into view after the first (review #6): a screen that
 * stayed mounted under a modal or another tab asks again on return. The
 * first focus is skipped because mounting already fetches.
 */
export function useInsightReadState(
  query: {
    isFetching: boolean;
    isError: boolean;
    isPaused: boolean;
    data: unknown;
    refetch: () => Promise<unknown>;
  },
  queryKey: readonly unknown[],
) {
  const client = useQueryClient();
  const seen = useRef(false);
  const refetch = query.refetch;
  useFocusEffect(
    useCallback(() => {
      if (seen.current) void refetch();
      seen.current = true;
    }, [refetch]),
  );
  return {
    isFetching: query.isFetching,
    isError: query.isError,
    isPaused: query.isPaused,
    hasData: query.data !== undefined,
    isInvalidated: client.getQueryState(queryKey)?.isInvalidated ?? false,
  };
}

/**
 * Re-read `queryKey` the moment a write marks it stale while this screen is
 * in view (Overload 2.0 A6, RD-A6-76). Today's calls and Spotlight are only
 * marked stale by a training write (`invalidateInsights`, `refetchType:
 * "none"`), so a screen in the background never re-reads after each write;
 * but a write made on Today itself (Shift or Skip on the missed-day card, a
 * Move or Skip in the week strip's sheet) leaves Today in view, and without
 * this its Spotlight would wait on a skeleton until the lifter left the tab.
 *
 * Only an explicit invalidation counts (TanStack's `invalidate` action), never
 * a failed fetch, so a failure never loops; logging a set invalidates no
 * insight read, so it causes no re-read here. A read waiting for a connection
 * is left alone: it resumes on its own once the phone is back online. A read
 * already in flight started before the write, so it is restarted.
 */
export function useRefetchWhenInvalidatedWhileFocused(
  queryKey: readonly unknown[],
) {
  const client = useQueryClient();
  const key = JSON.stringify(queryKey);
  useFocusEffect(
    useCallback(
      () =>
        client.getQueryCache().subscribe((event) => {
          if (event.type !== "updated" || event.action.type !== "invalidate") {
            return;
          }
          if (JSON.stringify(event.query.queryKey) !== key) return;
          if (event.query.state.fetchStatus === "paused") return;
          void client.refetchQueries({
            queryKey: JSON.parse(key) as unknown[],
            exact: true,
          });
        }),
      [client, key],
    ),
  );
}

/**
 * Today's planned-list calls (Pitch 21g OVE-230, web parity): `GET /today`
 * without core fields, read AFTER and apart from the core Today read, so
 * Today opens as fast as before and the calls fill in when they arrive. Only
 * `plannedProgression` (gated; `locked` on Free) and the dashboard it belongs
 * to are read from it.
 */
export function useTodayInsights() {
  const api = useApi();
  return useQuery<TodayDto, ApiError>({
    ...INSIGHT_READ,
    queryKey: TRAINING_KEYS.todayInsights,
    queryFn: ({ signal }) => api.request<TodayDto>("/today", { signal }),
  });
}

/** Every insight read (every kind, every workout). */
const INSIGHT_PREFIXES = [
  ["workout-insights"],
  ["history-insights"],
  ["today-insights"],
] as const;

/**
 * Mark every insight read stale (Pitch 21g RD-5): a shown one reads again at
 * once, a hidden one when it is next shown. For writes that can change a
 * call: a gym change, a swap, Not done or its undo, and any set or planned-set
 * correction. Logging a set doesn't call this: today's call is judged on
 * finished workouts only.
 */
export function invalidateInsights(
  client: QueryClient,
  opts: { exceptFinished?: string } = {},
): Promise<void> {
  // A workout that was just finished has no "today" calls left to show: its
  // runner is closing, and its next-time calls are the summary's read.
  const finishedKey = opts.exceptFinished
    ? JSON.stringify(TRAINING_KEYS.workoutInsights(opts.exceptFinished))
    : null;
  return Promise.all(
    INSIGHT_PREFIXES.map((queryKey) =>
      client.invalidateQueries({
        queryKey: [...queryKey],
        predicate: (q) => JSON.stringify(q.queryKey) !== finishedKey,
        // Today's calls are only marked stale: Today (a tab, so mounted
        // behind every other screen) reads them again when it is next shown
        // (useInsightReadState), never in the background after each write.
        // A write made on Today while it is in view re-reads them at once
        // (useRefetchWhenInvalidatedWhileFocused, A6 RD-A6-76).
        ...(queryKey[0] === "today-insights"
          ? { refetchType: "none" as const }
          : {}),
      }),
    ),
  ).then(() => undefined);
}

export function useHistoryWeek(week: string | null) {
  const api = useApi();
  return useQuery<HistoryWeekDto, ApiError>({
    staleTime: OVERVIEW_STALE_MS,
    queryKey: TRAINING_KEYS.historyWeek(week),
    queryFn: ({ signal }) =>
      api.request<HistoryWeekDto>(
        week ? `/history?week=${enc(week)}` : "/history",
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}

/** Overload 2.0 A4: every lift the account has logged (`GET /history/exercises`). */
export function useLoggedExercises(opts: { enabled?: boolean } = {}) {
  const api = useApi();
  return useQuery<LoggedExerciseListDto, ApiError>({
    enabled: opts.enabled ?? true,
    staleTime: OVERVIEW_STALE_MS,
    queryKey: TRAINING_KEYS.loggedExercises,
    queryFn: ({ signal }) =>
      api.request<LoggedExerciseListDto>(LOGGED_EXERCISES_PATH, { signal }),
  });
}

/** Pitch 26: one month of History (`GET /history/calendar?month=`). */
export function useHistoryMonth(month: string | null) {
  const api = useApi();
  return useQuery<HistoryMonthDto, ApiError>({
    staleTime: OVERVIEW_STALE_MS,
    queryKey: TRAINING_KEYS.historyMonth(month),
    queryFn: ({ signal }) =>
      api.request<HistoryMonthDto>(
        month ? `/history/calendar?month=${enc(month)}` : "/history/calendar",
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useLoggedWorkout(
  loggedSessionId: string,
  opts: ReadOptions = {},
) {
  const api = useApi();
  return useQuery<LoggedWorkoutDetailViewDto, ApiError>({
    enabled: opts.enabled ?? true,
    refetchOnMount: opts.refetchOnMount ?? true,
    queryKey: TRAINING_KEYS.historyWorkout(loggedSessionId),
    queryFn: ({ signal }) =>
      api.request<LoggedWorkoutDetailViewDto>(
        `/history/${enc(loggedSessionId)}${CORE}`,
        { signal },
      ),
  });
}

/** The account's active gyms, fetched when Start needs to choose one. */
export function useFetchGyms() {
  const api = useApi();
  const client = useQueryClient();
  return () =>
    client.fetchQuery<GymsResponseDto, ApiError>({
      queryKey: TRAINING_KEYS.gyms,
      queryFn: ({ signal }) =>
        api.request<GymsResponseDto>("/gyms", { signal }),
      staleTime: 30_000,
    });
}

/**
 * After a set: the workout already holds the server's confirmed set, so the
 * other reads are only marked stale, not refetched (review #6); Today and
 * History refetch when they are next shown (useRefetchWhenFocused).
 */
export function markTrainingStale(
  client: QueryClient,
  loggedSessionId: string,
): Promise<void> {
  const stale = { refetchType: "none" as const };
  return Promise.all([
    client.invalidateQueries({ queryKey: TRAINING_KEYS.today, ...stale }),
    client.invalidateQueries({ queryKey: ["history-week"], ...stale }),
    client.invalidateQueries({ queryKey: ["history-month"], ...stale }),
    client.invalidateQueries({ queryKey: ["history-workout"], ...stale }),
    client.invalidateQueries({
      queryKey: TRAINING_KEYS.workout(loggedSessionId),
      ...stale,
    }),
    // The plan week's day states (Pitch 21h): re-read when Plan is next shown.
    client.invalidateQueries({ queryKey: ["plan"], ...stale }),
    markDerivedStale(client),
  ]).then(() => undefined);
}

/**
 * The reads built from logged sets beyond the workout itself (Pitch 21i
 * RD-13; OVE-241): goals and their percents, the goal form, every exercise
 * history, and this week's schedule. A training write marks them stale
 * without refetching, so each re-reads when its screen is next shown and
 * never shows a number from before the write. Keys are literal here (not
 * imported from ./goals) to keep the modules free of an import cycle.
 */
export function markDerivedStale(client: QueryClient): Promise<void> {
  const stale = { refetchType: "none" as const };
  return Promise.all(
    [
      "goals",
      "goals-history",
      "goal",
      "goal-form",
      "exercise-history",
      "this-week",
      // Overload 2.0 A4: History → Exercises (["history", "exercises"]).
      "history",
    ].map((key) => client.invalidateQueries({ queryKey: [key], ...stale })),
  ).then(() => undefined);
}

/** Refetch a screen's query when the screen comes back into view and is stale. */
export function useRefetchWhenFocused(queryKey: readonly unknown[]) {
  const client = useQueryClient();
  const key = JSON.stringify(queryKey);
  useFocusEffect(
    useCallback(() => {
      void client.refetchQueries({ queryKey: JSON.parse(key), stale: true });
    }, [client, key]),
  );
}

/** Every training read that a write can change. */
export function invalidateTraining(
  client: QueryClient,
  loggedSessionId?: string,
  opts: { exceptFinished?: string } = {},
): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: TRAINING_KEYS.today }),
    client.invalidateQueries({ queryKey: ["history-week"] }),
    client.invalidateQueries({ queryKey: ["history-month"] }),
    client.invalidateQueries({ queryKey: ["history-workout"] }),
    // The plan week (Pitch 21h): stale only; Plan re-reads when shown.
    client.invalidateQueries({ queryKey: ["plan"], refetchType: "none" }),
    loggedSessionId
      ? client.invalidateQueries({
          queryKey: TRAINING_KEYS.workout(loggedSessionId),
        })
      : Promise.resolve(),
    invalidateInsights(client, opts),
    markDerivedStale(client),
  ]).then(() => undefined);
}

export function useStartWorkout() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<StartWorkoutResponseDto, ApiError, StartWorkoutRequest>({
    mutationFn: (body) =>
      api.request<StartWorkoutResponseDto>("/workouts", {
        method: "POST",
        body,
      }),
    onSuccess: (data) => {
      void invalidateTraining(client, data.loggedSessionId);
    },
  });
}

export type ResolveMissedDayVariables = {
  mesocycleId: string;
  missedOn: string;
  outcome: ResolveMissedDayRequest["outcome"];
};

/**
 * Shift or skip a missed day (Pitch 21e Checkpoint A, RD-23): one request to
 * the web's own resolver, safe to repeat (the same outcome returns the stored
 * answer). Today and History refetch from the server afterwards; nothing about
 * the schedule is worked out here.
 */
export function useResolveMissedDay() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    MissedDayResolutionDto,
    ApiError,
    ResolveMissedDayVariables
  >({
    mutationFn: ({ mesocycleId, missedOn, outcome }) =>
      api.request<MissedDayResolutionDto>(
        `/mesocycles/${enc(mesocycleId)}/missed-days/${enc(missedOn)}`,
        { method: "PUT", body: { outcome } },
      ),
    onSettled: () => {
      void invalidateTraining(client);
      // The week strip sits on Today with the prompt (OVE-241 review 5a):
      // re-read it now, or it keeps the old "answer the missed workout"
      // block and the pre-shift days until the next visit.
      void client.invalidateQueries({ queryKey: ["this-week"] });
    },
  });
}

export type LogSetVariables = {
  loggedSessionId: string;
  loggedExerciseId: string;
  setNumber: number;
  body: LogSetRequest;
};

/**
 * Merge a confirmed set into the cached workout (RD-9): the row becomes saved
 * with the SERVER's values. Only a 200 reaches here, so the cache never shows
 * a set the server didn't store. A refetch follows to pick up anything else
 * the write changed.
 */
export function mergeConfirmedSet(
  view: WorkoutViewDto | undefined,
  set: LoggedSetDto,
): WorkoutViewDto | undefined {
  if (!view) return view;
  return {
    ...view,
    workout: {
      ...view.workout,
      gymLocked: true,
      exercises: view.workout.exercises.map((e) =>
        e.loggedExerciseId !== set.loggedExerciseId
          ? e
          : {
              ...e,
              ...confirmedCard(e, set, view.workout.status === "in_progress"),
            },
      ),
    },
  };
}

function upsertSet(
  sets: WorkoutViewDto["workout"]["exercises"][number]["sets"],
  plannedSets: number,
  set: LoggedSetDto,
  openEnded = false,
) {
  const row = {
    setNumber: set.setNumber,
    loggedSetId: set.id,
    weightLbs: set.weightLbs,
    reps: set.reps,
    rir: set.rir,
    saved: true,
    // An open-ended (Wing-It) exercise has no plan, so no set is extra.
    extra: !openEnded && set.setNumber > plannedSets,
  };
  const exists = sets.some((s) => s.setNumber === set.setNumber);
  const next = exists
    ? sets.map((s) => (s.setNumber === set.setNumber ? row : s))
    : [...sets, row];
  // Open-ended: the next set gets its open row right away, as the server's
  // next read will show it (Pitch 25).
  if (openEnded && !next.some((s) => !s.saved)) {
    next.push({
      setNumber: Math.max(...next.map((s) => s.setNumber)) + 1,
      loggedSetId: null,
      weightLbs: null,
      reps: null,
      rir: null,
      saved: false,
      extra: false,
    });
  }
  return next.sort((a, b) => a.setNumber - b.setNumber);
}

/**
 * One card with a set the server confirmed. A planned card keeps its plan.
 * An open-ended (Wing-It) card is rebuilt as the server builds it: its rows
 * are the saved sets plus the next open one, and `plannedSets` counts the
 * rows (spec §8) — so the next set is ready at once, with no re-read. Its
 * count used to stay at the old value, which left the new row outside the
 * active-set rule: Set 2 never opened on the iPhone (Pitch 25 acceptance).
 */
function confirmedCard(
  e: WorkoutViewDto["workout"]["exercises"][number],
  set: LoggedSetDto,
  inProgress: boolean,
): Pick<
  WorkoutViewDto["workout"]["exercises"][number],
  "sets" | "plannedSets"
> {
  const openEnded = e.openEnded === true;
  // Only an open workout has a next row (the server's rule); a corrected set
  // of a finished one gets none.
  const sets = upsertSet(e.sets, e.plannedSets, set, openEnded && inProgress);
  return { sets, plannedSets: openEnded ? sets.length : e.plannedSets };
}

export function useLogSet() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<LoggedSetDto, ApiError, LogSetVariables>({
    mutationFn: ({ loggedExerciseId, setNumber, body }) =>
      api.request<LoggedSetDto>(
        `/logged-exercises/${enc(loggedExerciseId)}/sets/${setNumber}`,
        { method: "PUT", body },
      ),
    onSuccess: (set, { loggedSessionId }) => {
      client.setQueryData<WorkoutViewDto>(
        TRAINING_KEYS.workout(loggedSessionId),
        (view) => mergeConfirmedSet(view, set),
      );
      void markTrainingStale(client, loggedSessionId);
    },
  });
}

/**
 * Record a finish the server has CONFIRMED (its 200) in every cached read
 * that shows the workout, before any screen moves on (Checkpoint A round 2,
 * owner finding 1). Nothing here is optimistic: it runs only after the
 * server's answer, and it changes only the workout's status, which that
 * answer states. A full refetch of each read follows.
 *
 * Why it is needed: a refetch alone loses the race. The workout screen is
 * replaced by the summary as soon as the finish returns, and TanStack cancels
 * a fetch whose last observer unmounts and restores the cached copy, which
 * still said "in progress". Today and History can also be holding an answer
 * read before the finish. Each in-flight read is cancelled first, so an older
 * answer can't land after this and bring "in progress" back.
 */
export async function applyConfirmedCompletion(
  client: QueryClient,
  loggedSessionId: string,
): Promise<void> {
  const workoutKey = TRAINING_KEYS.workout(loggedSessionId);
  await Promise.all([
    client.cancelQueries({ queryKey: workoutKey }),
    client.cancelQueries({ queryKey: TRAINING_KEYS.today }),
    client.cancelQueries({ queryKey: ["history-week"] }),
    client.cancelQueries({ queryKey: ["history-month"] }),
    // The runner's calls are "today" calls; the finished workout's are read
    // by the summary (Pitch 21g).
    client.cancelQueries({
      queryKey: TRAINING_KEYS.workoutInsights(loggedSessionId),
    }),
  ]);
  client.setQueryData<WorkoutViewDto>(workoutKey, (view) =>
    view && view.workout.status !== "complete"
      ? { ...view, workout: { ...view.workout, status: "complete" } }
      : view,
  );
  client.setQueryData<TodayDto>(TRAINING_KEYS.today, (today) =>
    today ? markTodayComplete(today, loggedSessionId) : today,
  );
  client.setQueriesData<HistoryWeekDto>(
    { queryKey: ["history-week"] },
    (week) => (week ? markWeekComplete(week, loggedSessionId) : week),
  );
  // The plan week's "Done" (Pitch 21h): stale only, re-read when Plan is shown.
  void client.invalidateQueries({ queryKey: ["plan"], refetchType: "none" });
  // A month (Pitch 26) is never rewritten by shape (RD-26): it is marked
  // stale, and History re-reads it when shown.
  void client.invalidateQueries({
    queryKey: ["history-month"],
    refetchType: "none",
  });
}

function completeDay<
  D extends { kind: string; loggedSessionId: string | null },
>(day: D, loggedSessionId: string): D {
  return day.kind === "in_progress" && day.loggedSessionId === loggedSessionId
    ? { ...day, kind: "complete" }
    : day;
}

/** Today with the confirmed finish: the shown day, or the day below a missed one. */
export function markTodayComplete(
  today: TodayDto,
  loggedSessionId: string,
): TodayDto {
  return markDashboardComplete(
    withoutFinishedOpenWorkout(today, loggedSessionId),
    loggedSessionId,
  );
}

/**
 * OVE-318: a finished workout is no longer open anywhere on Today. The open
 * Wing-It workout moves to "finished today" and an unfinished row goes, so a
 * cached Today (offline, or before its refetch lands) never offers Resume for
 * a workout that is already finished.
 */
function withoutFinishedOpenWorkout(
  today: TodayDto,
  loggedSessionId: string,
): TodayDto {
  let next = today;
  const open = today.wingIt?.open;
  if (today.wingIt && open?.loggedSessionId === loggedSessionId) {
    next = {
      ...next,
      wingIt: {
        ...today.wingIt,
        open: null,
        finishedToday: [...today.wingIt.finishedToday, open],
      },
    };
  }
  if (
    today.unfinishedWorkouts?.some((w) => w.loggedSessionId === loggedSessionId)
  ) {
    next = {
      ...next,
      unfinishedWorkouts: today.unfinishedWorkouts.filter(
        (w) => w.loggedSessionId !== loggedSessionId,
      ),
    };
  }
  return next;
}

function markDashboardComplete(
  today: TodayDto,
  loggedSessionId: string,
): TodayDto {
  const d = today.dashboard;
  if (d.kind === "missed_day") {
    return d.below
      ? {
          ...today,
          dashboard: { ...d, below: completeDay(d.below, loggedSessionId) },
        }
      : today;
  }
  if (d.kind === "in_progress") {
    return { ...today, dashboard: completeDay(d, loggedSessionId) };
  }
  return today;
}

/** A History week with the confirmed finish on the workout's own row. */
export function markWeekComplete(
  week: HistoryWeekDto,
  loggedSessionId: string,
): HistoryWeekDto {
  const v = week.view;
  if (v.kind === "active") {
    return {
      ...week,
      view: {
        ...v,
        days: v.days.map((d) =>
          d.loggedSessionId === loggedSessionId && d.state === "in_progress"
            ? { ...d, state: "complete" as const }
            : d,
        ),
      },
    };
  }
  return {
    ...week,
    view: {
      ...v,
      days: v.days.map((day) => ({
        ...day,
        workouts: day.workouts.map((w) =>
          w.loggedSessionId === loggedSessionId && w.state === "in_progress"
            ? { ...w, state: "complete" as const }
            : w,
        ),
      })),
    },
  };
}

export function useCompleteWorkout() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<CompleteWorkoutResponseDto, ApiError, string>({
    mutationFn: (loggedSessionId) =>
      api.request<CompleteWorkoutResponseDto>(
        `/workouts/${enc(loggedSessionId)}/complete`,
        { method: "POST" },
      ),
    // Awaited: mutateAsync resolves (and the screen moves on) only once every
    // cached read says finished. The refetches then run in the background.
    onSuccess: async (_data, loggedSessionId) => {
      await applyConfirmedCompletion(client, loggedSessionId);
      // The workout itself isn't refetched: its screen is closing, and the
      // next open reads it again (staleTime 0). Nor are its "today" calls.
      void invalidateTraining(client, undefined, {
        exceptFinished: loggedSessionId,
      });
    },
  });
}

/**
 * After a write that changes what the workout's cards say (its gym, an
 * exercise swapped or marked not done): Today and History are marked stale,
 * and the workout is read again from the server and WAITED for, so the screen
 * shows the server's answer, never a guess (Pitch 21f spec §7).
 */
export async function refreshWorkout(
  client: QueryClient,
  loggedSessionId: string,
): Promise<void> {
  const stale = { refetchType: "none" as const };
  void client.invalidateQueries({ queryKey: TRAINING_KEYS.today, ...stale });
  void client.invalidateQueries({ queryKey: ["history-week"], ...stale });
  void client.invalidateQueries({ queryKey: ["history-month"], ...stale });
  void client.invalidateQueries({ queryKey: ["history-workout"], ...stale });
  // What the cards say may have changed too (Pitch 21g RD-5).
  void invalidateInsights(client);
  await client.invalidateQueries({
    queryKey: TRAINING_KEYS.workout(loggedSessionId),
  });
}

export type ChangeGymVariables = { loggedSessionId: string; gymId: string };

/**
 * Change where the workout is logged (Pitch 21f E8). The server allows it
 * only while the workout has no set; setting the same gym again is harmless.
 */
export function useChangeGym() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<ChangeGymResponseDto, ApiError, ChangeGymVariables>({
    mutationFn: ({ loggedSessionId, gymId }) =>
      api.request<ChangeGymResponseDto>(
        `/workouts/${enc(loggedSessionId)}/gym`,
        { method: "PUT", body: { gymId } },
      ),
    onSuccess: (_data, { loggedSessionId }) =>
      refreshWorkout(client, loggedSessionId),
  });
}

/** The swap picker's candidates for one muscle group (Pitch 21f E9). */
export function useSwapCandidates(
  loggedExerciseId: string,
  muscle: MuscleGroupValue | null,
) {
  const api = useApi();
  return useQuery<SwapContextDto, ApiError>({
    queryKey: TRAINING_KEYS.swap(loggedExerciseId, muscle),
    queryFn: ({ signal }) =>
      api.request<SwapContextDto>(
        `/logged-exercises/${enc(loggedExerciseId)}/swap-candidates${
          muscle ? `?muscle=${enc(muscle)}` : ""
        }`,
        { signal },
      ),
    staleTime: 60_000,
    // The last group's list stays (dimmed) while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export type SwapExerciseVariables = {
  loggedSessionId: string;
  loggedExerciseId: string;
  newExerciseId: string;
};

/**
 * Swap what is performed in this occurrence (Pitch 21f E10). The plan is
 * never written. The workout is read again before the picker closes, so the
 * card shows the substitute with its own history.
 */
export function useSwapExercise() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<SwapExerciseResponseDto, ApiError, SwapExerciseVariables>({
    mutationFn: ({ loggedExerciseId, newExerciseId }) =>
      api.request<SwapExerciseResponseDto>(
        `/logged-exercises/${enc(loggedExerciseId)}/exercise`,
        { method: "PUT", body: { newExerciseId } },
      ),
    onSuccess: async (_data, { loggedSessionId, loggedExerciseId }) => {
      // Stale, not removed: the picker is still on screen observing this
      // list, and removing it would make it fetch again as it closes. The
      // next open reads a fresh list (review finding 6).
      void client.invalidateQueries({
        queryKey: ["swap", loggedExerciseId],
        refetchType: "none",
      });
      await refreshWorkout(client, loggedSessionId);
    },
  });
}

/** Change exercise's list (OVE-319): `GET /logged-exercises/{id}/correction-candidates`. */
export function useCorrectionCandidates(
  loggedExerciseId: string,
  muscle: MuscleGroupValue | null,
  opts: { enabled?: boolean } = {},
) {
  const api = useApi();
  return useQuery<CorrectionContextDto, ApiError>({
    enabled: opts.enabled ?? true,
    queryKey: TRAINING_KEYS.correction(loggedExerciseId, muscle),
    queryFn: ({ signal }) =>
      api.request<CorrectionContextDto>(
        `/logged-exercises/${enc(loggedExerciseId)}/correction-candidates${
          muscle ? `?muscle=${enc(muscle)}` : ""
        }`,
        { signal },
      ),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

export type CorrectExerciseVariables = {
  loggedSessionId: string;
  loggedExerciseId: string;
  exerciseId: string;
};

/**
 * Change exercise in a workout in progress (OVE-319), after the lifter
 * confirmed it: the logged sets move to the right exercise unchanged. The
 * workout is read again before the picker closes; every derived read (goals,
 * exercise history, calls) is marked stale, since the sets now count for
 * another exercise.
 */
export function useCorrectExercise() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    CorrectExerciseResponseDto,
    ApiError,
    CorrectExerciseVariables
  >({
    mutationFn: ({ loggedExerciseId, exerciseId }) =>
      api.request<CorrectExerciseResponseDto>(
        `/logged-exercises/${enc(loggedExerciseId)}/correction`,
        { method: "PUT", body: { exerciseId } },
      ),
    onSuccess: async (_data, { loggedSessionId, loggedExerciseId }) => {
      void client.invalidateQueries({
        queryKey: ["correction", loggedExerciseId],
        refetchType: "none",
      });
      void markDerivedStale(client);
      await refreshWorkout(client, loggedSessionId);
    },
  });
}

export type SaveWorkoutEditsVariables = {
  loggedSessionId: string;
  edits: WorkoutEdit[];
  /** One per save intent (useIntentKey): a retry carries the same key. */
  key: string;
};

/**
 * Edit workout's Save changes (OVE-320): `POST /workouts/{id}/edits` with an
 * Idempotency-Key. The server applies the whole draft as one change or none.
 * On success the logged workout, History, and every derived read (goals,
 * exercise history) are read again; the response carries no detail (RD-20).
 */
export function useSaveWorkoutEdits() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    SaveWorkoutEditsResponseDto,
    ApiError,
    SaveWorkoutEditsVariables
  >({
    mutationFn: ({ loggedSessionId, edits, key }) =>
      api.request<SaveWorkoutEditsResponseDto>(
        `/workouts/${enc(loggedSessionId)}/edits`,
        {
          method: "POST",
          body: { edits },
          headers: { "Idempotency-Key": key },
        },
      ),
    onSuccess: async (_data, { loggedSessionId }) => {
      void markDerivedStale(client);
      void client.invalidateQueries({ queryKey: ["history-week"] });
      void client.invalidateQueries({ queryKey: ["history-month"] });
      void client.invalidateQueries({
        queryKey: TRAINING_KEYS.historyInsights(loggedSessionId),
      });
      void client.invalidateQueries({ queryKey: ["correction"] });
      await client.invalidateQueries({
        queryKey: TRAINING_KEYS.historyWorkout(loggedSessionId),
      });
    },
  });
}

export type SetSkippedVariables = {
  loggedSessionId: string;
  loggedExerciseId: string;
  skipped: boolean;
};

/** The cached workout with one card's confirmed not-done state. */
export function mergeConfirmedSkip(
  view: WorkoutViewDto | undefined,
  answer: SetSkippedResponseDto,
): WorkoutViewDto | undefined {
  if (!view) return view;
  return {
    ...view,
    workout: {
      ...view.workout,
      exercises: view.workout.exercises.map((e) =>
        e.loggedExerciseId === answer.loggedExerciseId
          ? { ...e, skipped: answer.skipped }
          : e,
      ),
    },
  };
}

/**
 * Mark an exercise not done, or undo that (Pitch 21f E11). The card changes
 * only on the server's answer, with the state that answer states.
 */
export function useSetSkipped() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<SetSkippedResponseDto, ApiError, SetSkippedVariables>({
    mutationFn: ({ loggedExerciseId, skipped }) =>
      api.request<SetSkippedResponseDto>(
        `/logged-exercises/${enc(loggedExerciseId)}/skipped`,
        { method: "PUT", body: { skipped } },
      ),
    onSuccess: async (answer, { loggedSessionId }) => {
      const key = TRAINING_KEYS.workout(loggedSessionId);
      // An older read still on its way must not land after this and bring
      // the previous state back (as applyConfirmedCompletion does).
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<WorkoutViewDto>(key, (view) =>
        mergeConfirmedSkip(view, answer),
      );
      void markTrainingStale(client, loggedSessionId);
      void invalidateInsights(client);
    },
  });
}

/** A logged workout's record with one set's corrected values (the server's). */
export function mergeCorrectedSet(
  view: LoggedWorkoutDetailViewDto | undefined,
  set: LoggedSetDto,
): LoggedWorkoutDetailViewDto | undefined {
  if (!view) return view;
  return {
    ...view,
    detail: {
      ...view.detail,
      exercises: view.detail.exercises.map((e) =>
        e.loggedExerciseId !== set.loggedExerciseId
          ? e
          : {
              ...e,
              sets: e.sets.map((s) =>
                s.loggedSetId === set.id
                  ? {
                      ...s,
                      weightLbs: set.weightLbs,
                      reps: set.reps,
                      rir: set.rir,
                    }
                  : s,
              ),
            },
      ),
    },
  };
}

export type EditSetVariables = {
  loggedSessionId: string;
  loggedSetId: string;
  body: EditLoggedSetRequest;
};

/**
 * Correct one saved set (Pitch 21f E12): values only, through the server's
 * one set-writing path. The server's answer replaces the row in the workout
 * and in its History record; everything else is marked stale, so progression
 * and trends are read again from the corrected history. Sending the same
 * correction twice stores the same values.
 */
export function useEditSet() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<LoggedSetDto, ApiError, EditSetVariables>({
    mutationFn: ({ loggedSetId, body }) =>
      api.request<LoggedSetDto>(`/sets/${enc(loggedSetId)}`, {
        method: "PATCH",
        body,
      }),
    onSuccess: async (set, { loggedSessionId }) => {
      const workoutKey = TRAINING_KEYS.workout(loggedSessionId);
      const recordKey = TRAINING_KEYS.historyWorkout(loggedSessionId);
      // A read that started before the correction would answer with the old
      // values and overwrite it: cancel it first (review finding 3).
      await Promise.all([
        client.cancelQueries({ queryKey: workoutKey }),
        client.cancelQueries({ queryKey: recordKey }),
      ]);
      client.setQueryData<WorkoutViewDto>(workoutKey, (view) =>
        mergeConfirmedSet(view, set),
      );
      client.setQueryData<LoggedWorkoutDetailViewDto>(recordKey, (view) =>
        mergeCorrectedSet(view, set),
      );
      void markTrainingStale(client, loggedSessionId);
      // A corrected set or RIR can change any call (Pitch 21g RD-5).
      void invalidateInsights(client);
    },
  });
}

export type EditPlannedSetsVariables = {
  loggedSessionId: string;
  loggedExerciseId: string;
  plannedSets: number;
};

/**
 * Lower this workout's planned-set count for one exercise (Pitch 21f E13).
 * The server only ever lowers it, on this occurrence, and removes no set. The
 * workout and its History record are read again before the caller goes on.
 */
export function useEditPlannedSets() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    EditPlannedSetsResponseDto,
    ApiError,
    EditPlannedSetsVariables
  >({
    mutationFn: ({ loggedExerciseId, plannedSets }) =>
      api.request<EditPlannedSetsResponseDto>(
        `/logged-exercises/${enc(loggedExerciseId)}/planned-sets`,
        { method: "PATCH", body: { plannedSets } },
      ),
    onSuccess: async (_data, { loggedSessionId }) => {
      await Promise.all([
        refreshWorkout(client, loggedSessionId),
        client.invalidateQueries({
          queryKey: TRAINING_KEYS.historyWorkout(loggedSessionId),
        }),
      ]);
    },
  });
}

/**
 * Cardio shows on Today and in History only: both are read again, and the
 * save waits for the screens that are open (review finding 4). The form
 * closes onto a list that already shows the new record, so reopening it at
 * once starts from what was just saved, never from the values before.
 */
function invalidateCardioReads(client: QueryClient): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: TRAINING_KEYS.today }),
    client.invalidateQueries({ queryKey: ["history-week"] }),
    client.invalidateQueries({ queryKey: ["history-month"] }),
  ]).then(() => undefined);
}

export type LogCardioVariables = {
  mesocycleId: string;
  scheduledFor: string;
  body: LogCardioRequest;
};

/**
 * Record the cardio done for one planned day (Pitch 21f E14). Keyed by the
 * day at the server: a repeat returns the stored record untouched, with
 * `alreadyLogged` true, so a retry can never record it twice.
 */
export function useLogCardio() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<LogCardioResponseDto, ApiError, LogCardioVariables>({
    mutationFn: ({ mesocycleId, scheduledFor, body }) =>
      api.request<LogCardioResponseDto>(
        `/mesocycles/${enc(mesocycleId)}/cardio-logs/${enc(scheduledFor)}`,
        { method: "PUT", body },
      ),
    onSuccess: () => invalidateCardioReads(client),
  });
}

export type EditCardioVariables = {
  cardioLogId: string;
  body: EditCardioLogRequest;
};

/** Correct a cardio record's activity and minutes (Pitch 21f E15). */
export function useEditCardio() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<EditCardioLogResponseDto, ApiError, EditCardioVariables>({
    mutationFn: ({ cardioLogId, body }) =>
      api.request<EditCardioLogResponseDto>(
        `/cardio-logs/${enc(cardioLogId)}`,
        { method: "PATCH", body },
      ),
    onSuccess: () => invalidateCardioReads(client),
  });
}

/**
 * Start a Wing-It workout at a gym, or resume the open one (Pitch 25 W1).
 * Safe to repeat: an account has at most one open Wing-It workout, so a
 * second tap, or the web at the same time, answers with the same one.
 */
export function useStartWingIt() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<StartWingItResponseDto, ApiError, { gymId: string }>({
    mutationFn: (body) =>
      api.request<StartWingItResponseDto>("/wing-it-workouts", {
        method: "POST",
        body,
      }),
    onSuccess: (data) => {
      void invalidateTraining(client, data.loggedSessionId);
    },
  });
}

/** The Add exercise picker's list (Pitch 25 W2); null lists every group. */
export function useAddExerciseCandidates(
  loggedSessionId: string,
  muscle: MuscleGroupValue | null,
  /** "edit" (OVE-320): Edit workout's Add exercise, on a finished workout. */
  opts: { purpose?: "edit"; enabled?: boolean } = {},
) {
  const api = useApi();
  const purpose = opts.purpose ?? null;
  const params = [
    muscle ? `muscle=${enc(muscle)}` : null,
    purpose ? `purpose=${purpose}` : null,
  ].filter(Boolean);
  return useQuery<AddExerciseContextDto, ApiError>({
    enabled: opts.enabled ?? true,
    queryKey: TRAINING_KEYS.addCandidates(loggedSessionId, muscle, purpose),
    queryFn: ({ signal }) =>
      api.request<AddExerciseContextDto>(
        `/workouts/${enc(loggedSessionId)}/exercise-candidates${
          params.length > 0 ? `?${params.join("&")}` : ""
        }`,
        { signal },
      ),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

export type AddWingItExerciseVariables = {
  loggedSessionId: string;
  exerciseId: string;
};

/**
 * Add an exercise to a Wing-It workout (Pitch 25 W3). A natural-key PUT: one
 * card per exercise, so a retry or a second tap answers with the same card.
 * The workout is read again before the picker closes.
 */
export function useAddWingItExercise() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    AddWingItExerciseResponseDto,
    ApiError,
    AddWingItExerciseVariables
  >({
    mutationFn: ({ loggedSessionId, exerciseId }) =>
      api.request<AddWingItExerciseResponseDto>(
        `/workouts/${enc(loggedSessionId)}/exercises/${enc(exerciseId)}`,
        { method: "PUT" },
      ),
    onSuccess: async (_data, { loggedSessionId }) => {
      void client.invalidateQueries({
        queryKey: ["add-candidates", loggedSessionId],
        refetchType: "none",
      });
      await refreshWorkout(client, loggedSessionId);
    },
  });
}
