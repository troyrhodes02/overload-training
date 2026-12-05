import { useQuery } from "@tanstack/react-query";
import type {
  CardSourceDto,
  GoalCardSourceDto,
  SetCardSourceDto,
  WorkoutCardSetsDto,
} from "@overload/shared/contracts/cards";
import { useApi } from "./ApiProvider";
import type { ApiError } from "./errors";

/**
 * Shareable Progress Cards' reads (Pitch 28 spec §11, C1–C3). Read-only and
 * never cached past the composer: each open reads afresh, and every Share
 * re-reads the source (RD-14) so the image shows the latest saved values.
 */

export const CARD_KEYS = {
  goal: (goalId: string) => ["card-goal", goalId] as const,
  set: (loggedSetId: string) => ["card-set", loggedSetId] as const,
  workout: (loggedSessionId: string) =>
    ["card-workout", loggedSessionId] as const,
};

const enc = encodeURIComponent;

export function cardSourcePath(kind: "goal" | "set", id: string): string {
  return kind === "goal" ? `/cards/goals/${enc(id)}` : `/cards/sets/${enc(id)}`;
}

/** C1 `GET /cards/goals/{goalId}`. */
export function useGoalCardSource(goalId: string, enabled = true) {
  const api = useApi();
  return useQuery<GoalCardSourceDto, ApiError>({
    queryKey: CARD_KEYS.goal(goalId),
    queryFn: ({ signal }) =>
      api.request<GoalCardSourceDto>(cardSourcePath("goal", goalId), {
        signal,
      }),
    enabled,
    staleTime: 0,
    gcTime: 0,
    // Freshness is checked at Share (RD-14); no refetch behind an open card.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** C2 `GET /cards/sets/{loggedSetId}`. */
export function useSetCardSource(loggedSetId: string, enabled = true) {
  const api = useApi();
  return useQuery<SetCardSourceDto, ApiError>({
    queryKey: CARD_KEYS.set(loggedSetId),
    queryFn: ({ signal }) =>
      api.request<SetCardSourceDto>(cardSourcePath("set", loggedSetId), {
        signal,
      }),
    enabled,
    staleTime: 0,
    gcTime: 0,
    // Freshness is checked at Share (RD-14); no refetch behind an open card.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** C3 `GET /cards/workouts/{loggedSessionId}`. */
export function useWorkoutCardSets(loggedSessionId: string, enabled = true) {
  const api = useApi();
  return useQuery<WorkoutCardSetsDto, ApiError>({
    queryKey: CARD_KEYS.workout(loggedSessionId),
    queryFn: ({ signal }) =>
      api.request<WorkoutCardSetsDto>(
        `/cards/workouts/${enc(loggedSessionId)}`,
        {
          signal,
        },
      ),
    enabled,
    staleTime: 0,
    gcTime: 0,
    // Freshness is checked at Share (RD-14); no refetch behind an open card.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** The re-read before a share (RD-14): never from cache. */
export function useRefreshCardSource() {
  const api = useApi();
  return (source: CardSourceDto) =>
    api.request<CardSourceDto>(
      source.kind === "goal"
        ? cardSourcePath("goal", source.goalId)
        : cardSourcePath("set", source.loggedSetId),
    );
}
