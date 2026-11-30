import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ActivateBlockResponseDto,
  ArchiveBlockResponseDto,
  DuplicateBlockResponseDto,
  PlanLibraryBlockDto,
  PlanLibraryDto,
} from "@overload/shared/contracts/plan";
import { useApi } from "./ApiProvider";
import type { ApiError } from "./errors";

/**
 * Pitch 27C — the Plan Library (spec §4, §6). Reads every retained block and
 * one block's structure; the three lifecycle writes carry an Idempotency-Key,
 * so a retry after a timeout answers with the first result. A write changes
 * which block drives Today, the Plan tab, and History's current week, so every
 * cached read is refreshed after one.
 */
export const LIBRARY_KEYS = {
  all: ["plan-library"] as const,
  list: ["plan-library", "list"] as const,
  block: (id: string) => ["plan-library", "block", id] as const,
};

const enc = encodeURIComponent;

export function usePlanLibrary() {
  const api = useApi();
  return useQuery<PlanLibraryDto, ApiError>({
    queryKey: LIBRARY_KEYS.list,
    queryFn: ({ signal }) =>
      api.request<PlanLibraryDto>("/mesocycles", { signal }),
  });
}

export function useLibraryBlock(id: string) {
  const api = useApi();
  return useQuery<PlanLibraryBlockDto, ApiError>({
    queryKey: LIBRARY_KEYS.block(id),
    queryFn: ({ signal }) =>
      api.request<PlanLibraryBlockDto>(`/mesocycles/${enc(id)}`, { signal }),
  });
}

/** After any lifecycle write: the active block may have changed everywhere. */
function useRefreshAll() {
  const client = useQueryClient();
  return () => void client.invalidateQueries();
}

export function useActivateBlock() {
  const api = useApi();
  const refresh = useRefreshAll();
  return useMutation<
    ActivateBlockResponseDto,
    ApiError,
    {
      id: string;
      key: string;
      expectedActiveId: string | null;
      startDate: string | null;
    }
  >({
    mutationFn: ({ id, key, expectedActiveId, startDate }) =>
      api.request<ActivateBlockResponseDto>(`/mesocycles/${enc(id)}/activate`, {
        method: "POST",
        body: { expectedActiveId, startDate },
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: refresh,
    // A refusal (the active block changed, or the plan stopped being ready)
    // re-reads so the next attempt shows the current state.
    onError: refresh,
  });
}

export function useDuplicateBlock() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    DuplicateBlockResponseDto,
    ApiError,
    { id: string; key: string }
  >({
    mutationFn: ({ id, key }) =>
      api.request<DuplicateBlockResponseDto>(
        `/mesocycles/${enc(id)}/duplicate`,
        { method: "POST", body: {}, headers: { "Idempotency-Key": key } },
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: LIBRARY_KEYS.all });
      void client.invalidateQueries({ queryKey: ["plan"] });
    },
  });
}

export function useArchiveBlock() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    ArchiveBlockResponseDto,
    ApiError,
    { id: string; key: string }
  >({
    mutationFn: ({ id, key }) =>
      api.request<ArchiveBlockResponseDto>(`/mesocycles/${enc(id)}/archive`, {
        method: "POST",
        body: {},
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: LIBRARY_KEYS.all });
      void client.invalidateQueries({ queryKey: ["plan"] });
    },
  });
}
