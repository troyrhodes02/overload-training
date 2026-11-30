import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AddSharedToPlanResponseDto,
  RecordSharedWorkoutResponseDto,
  RevokeShareResponseDto,
  SharePreviewDto,
  ShareResponseDto,
  SharesResponseDto,
} from "@overload/shared/contracts/sharing";
import type {
  AddSharedBlockResponseDto,
  InvitationPreviewDto,
} from "@overload/shared/contracts/social";
import { useApi } from "./ApiProvider";
import type { ApiError } from "./errors";
import { RESOURCE_KEYS } from "./resources";
import { TRAINING_KEYS } from "./training";

/**
 * Friends & Workout Sharing (Pitch 27 spec §8): the share endpoints. The app
 * never builds a link itself — the server composes it — and never reads
 * another account's data: a code yields the preview the server built.
 */
export const SHARE_KEYS = {
  mine: ["shares"] as const,
  preview: (code: string) => ["shared", code] as const,
};

const enc = encodeURIComponent;

export type ShareSourceBody =
  | { kind: "template"; sessionId: string }
  | { kind: "structure"; loggedSessionId: string }
  | { kind: "block"; mesocycleId: string };

/**
 * Pitch 27B: what an import screen acts on — a 27A link's code, or a direct
 * invitation addressed to this account.
 */
export type ShareTarget = { code: string } | { invitationId: string };

/** The live preview body for a link or an invitation (27A's shape). */
export function useTargetPreview(target: ShareTarget) {
  const api = useApi();
  const isCode = "code" in target;
  const id = isCode ? target.code : target.invitationId;
  return useQuery<SharePreviewDto, ApiError>({
    queryKey: isCode
      ? SHARE_KEYS.preview(id)
      : (["social", "invitation", id, "preview"] as const),
    enabled: id !== "",
    queryFn: async ({ signal }) =>
      isCode
        ? api.request<SharePreviewDto>(`/shared/${enc(id)}`, { signal })
        : (
            await api.request<InvitationPreviewDto>(`/invitations/${enc(id)}`, {
              signal,
            })
          ).preview,
  });
}

/** Pitch 27B: Add block to my plan from a link, keyed (RD-33). */
export function useAddSharedBlock() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    AddSharedBlockResponseDto,
    ApiError,
    { code: string; key: string; body: { version: string } }
  >({
    mutationFn: ({ code, key, body }) =>
      api.request<AddSharedBlockResponseDto>(`/shared/${enc(code)}/block`, {
        method: "POST",
        body,
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["plan"] });
      void client.invalidateQueries({ queryKey: RESOURCE_KEYS.exercisesAll });
    },
  });
}

/** E1: the live link for a workout (a repeat returns the same one). */
export function useShareWorkout() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<ShareResponseDto, ApiError, ShareSourceBody>({
    mutationFn: (body) =>
      api.request<ShareResponseDto>("/shares", { method: "POST", body }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: SHARE_KEYS.mine });
    },
  });
}

/** E2: the account's live links. */
export function useShares() {
  const api = useApi();
  return useQuery<SharesResponseDto, ApiError>({
    queryKey: SHARE_KEYS.mine,
    queryFn: ({ signal }) =>
      api.request<SharesResponseDto>("/shares", { signal }),
  });
}

/** E3: stop sharing (idempotent). */
export function useRevokeShare() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<RevokeShareResponseDto, ApiError, { shareId: string }>({
    mutationFn: ({ shareId }) =>
      api.request<RevokeShareResponseDto>(`/shares/${enc(shareId)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: SHARE_KEYS.mine });
    },
  });
}

/** E4: a share someone sent. Reads only; writes nothing on the server. */
export function useSharePreview(code: string) {
  const api = useApi();
  return useQuery<SharePreviewDto, ApiError>({
    queryKey: SHARE_KEYS.preview(code),
    queryFn: ({ signal }) =>
      api.request<SharePreviewDto>(`/shared/${enc(code)}`, { signal }),
    enabled: code !== "",
    retry: false,
  });
}

/** E5 with the intent's key: Add to my plan (a retry answers with the first copy). */
export function useAddSharedToPlan() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    AddSharedToPlanResponseDto,
    ApiError,
    {
      code: string;
      key: string;
      body: {
        version: string;
        mesocycleId: string | null;
        dayOfWeek: number | null;
      };
    }
  >({
    mutationFn: ({ code, key, body }) =>
      api.request<AddSharedToPlanResponseDto>(`/shared/${enc(code)}/plan`, {
        method: "POST",
        body,
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: () => {
      // The new session (and any custom exercise it brought) is in the plan
      // and the library now.
      void client.invalidateQueries({ queryKey: ["plan"] });
      void client.invalidateQueries({ queryKey: RESOURCE_KEYS.exercisesAll });
      void client.invalidateQueries({ queryKey: TRAINING_KEYS.today });
    },
  });
}

/** E6: Record my workout — a prepared workout with empty rows. */
export function useRecordSharedWorkout() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    RecordSharedWorkoutResponseDto,
    ApiError,
    { code: string; body: { version: string; date: string; gymId: string } }
  >({
    mutationFn: ({ code, body }) =>
      api.request<RecordSharedWorkoutResponseDto>(
        `/shared/${enc(code)}/workout`,
        { method: "POST", body },
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: TRAINING_KEYS.today });
    },
  });
}
