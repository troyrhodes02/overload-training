import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AddSharedBlockResponseDto,
  FriendsResponseDto,
  InvitationPreviewDto,
  InvitationResponseDto,
  InvitationsResponseDto,
  MySocialDto,
  PeopleSearchResponseDto,
  PersonResponseDto,
  ProfileDto,
  SendInvitationResponseDto,
  SocialCountsDto,
} from "@overload/shared/contracts/social";
import type {
  AddSharedToPlanResponseDto,
  RecordSharedWorkoutResponseDto,
} from "@overload/shared/contracts/sharing";
import type { IncomingSharePolicyValue } from "@overload/shared/enums";
import { PEOPLE_QUERY_MIN } from "@overload/shared/social/limits";
import { useApi } from "./ApiProvider";
import type { ApiError } from "./errors";
import { RESOURCE_KEYS } from "./resources";
import { TRAINING_KEYS } from "./training";

/**
 * Profiles, Friends & In-App Sharing (Pitch 27B spec §6). People are named by
 * username only; the app never sees or sends an account id. Every write
 * refreshes everything under ["social"] (counts, lists, profiles).
 */
export const SOCIAL_KEYS = {
  all: ["social"] as const,
  me: ["social", "me"] as const,
  search: (q: string) => ["social", "search", q] as const,
  person: (u: string) => ["social", "person", u] as const,
  friends: ["social", "friends"] as const,
  counts: ["social", "counts"] as const,
  invitations: ["social", "invitations"] as const,
  invitation: (id: string) => ["social", "invitation", id] as const,
};

const enc = encodeURIComponent;

function useInvalidateSocial() {
  const client = useQueryClient();
  return () => void client.invalidateQueries({ queryKey: SOCIAL_KEYS.all });
}

export function useMySocial() {
  const api = useApi();
  return useQuery<MySocialDto, ApiError>({
    queryKey: SOCIAL_KEYS.me,
    queryFn: ({ signal }) => api.request<MySocialDto>("/me/social", { signal }),
  });
}

export function useUpdateMySocial() {
  const api = useApi();
  const done = useInvalidateSocial();
  return useMutation<
    MySocialDto,
    ApiError,
    {
      displayName?: string | null;
      bio?: string | null;
      discoverable?: boolean;
      incomingShares?: IncomingSharePolicyValue;
    }
  >({
    mutationFn: (body) =>
      api.request<MySocialDto>("/me/social", { method: "PATCH", body }),
    onSuccess: done,
  });
}

/** Username search; runs only from 3 characters (RD-21). */
export function usePeopleSearch(q: string) {
  const api = useApi();
  return useQuery<PeopleSearchResponseDto, ApiError>({
    queryKey: SOCIAL_KEYS.search(q),
    enabled: q.length >= PEOPLE_QUERY_MIN,
    queryFn: ({ signal }) =>
      api.request<PeopleSearchResponseDto>(`/people?q=${enc(q)}`, { signal }),
  });
}

export function useProfile(username: string) {
  const api = useApi();
  return useQuery<ProfileDto, ApiError>({
    queryKey: SOCIAL_KEYS.person(username),
    enabled: username !== "",
    queryFn: ({ signal }) =>
      api.request<ProfileDto>(`/people/${enc(username)}`, { signal }),
  });
}

export function useFriends() {
  const api = useApi();
  return useQuery<FriendsResponseDto, ApiError>({
    queryKey: SOCIAL_KEYS.friends,
    queryFn: ({ signal }) =>
      api.request<FriendsResponseDto>("/friends", { signal }),
  });
}

export type RelationshipOp =
  "request" | "accept" | "decline" | "end" | "block" | "unblock";

/** Every friend and block write, by operation (spec §6). */
export function useRelationship() {
  const api = useApi();
  const done = useInvalidateSocial();
  return useMutation<
    PersonResponseDto,
    ApiError,
    { op: RelationshipOp; username: string }
  >({
    mutationFn: ({ op, username }) => {
      const u = enc(username);
      switch (op) {
        case "request":
          return api.request("/friends", {
            method: "POST",
            body: { username },
          });
        case "accept":
          return api.request(`/friends/${u}/accept`, { method: "POST" });
        case "decline":
          return api.request(`/friends/${u}/decline`, { method: "POST" });
        case "end":
          return api.request(`/friends/${u}`, { method: "DELETE" });
        case "block":
          return api.request("/blocks", { method: "POST", body: { username } });
        case "unblock":
          return api.request(`/blocks/${u}`, { method: "DELETE" });
      }
    },
    onSuccess: done,
  });
}

export function useSocialCounts() {
  const api = useApi();
  return useQuery<SocialCountsDto, ApiError>({
    queryKey: SOCIAL_KEYS.counts,
    queryFn: ({ signal }) =>
      api.request<SocialCountsDto>("/social/counts", { signal }),
  });
}

export function useInvitations() {
  const api = useApi();
  return useQuery<InvitationsResponseDto, ApiError>({
    queryKey: SOCIAL_KEYS.invitations,
    queryFn: ({ signal }) =>
      api.request<InvitationsResponseDto>("/invitations", { signal }),
  });
}

/** The recipient's preview of one invitation (writes nothing). */
export function useInvitation(id: string) {
  const api = useApi();
  return useQuery<InvitationPreviewDto, ApiError>({
    queryKey: SOCIAL_KEYS.invitation(id),
    enabled: id !== "",
    queryFn: ({ signal }) =>
      api.request<InvitationPreviewDto>(`/invitations/${enc(id)}`, { signal }),
  });
}

/** Send in Overload (RD-1). */
export function useSendInvitation() {
  const api = useApi();
  const done = useInvalidateSocial();
  return useMutation<
    SendInvitationResponseDto,
    ApiError,
    { username: string; kind: string; sourceId: string }
  >({
    mutationFn: (body) =>
      api.request<SendInvitationResponseDto>("/invitations", {
        method: "POST",
        body,
      }),
    onSuccess: done,
  });
}

export function useDeclineInvitation() {
  const api = useApi();
  const done = useInvalidateSocial();
  return useMutation<InvitationResponseDto, ApiError, { id: string }>({
    mutationFn: ({ id }) =>
      api.request(`/invitations/${enc(id)}/decline`, { method: "POST" }),
    onSuccess: done,
  });
}

export function useWithdrawInvitation() {
  const api = useApi();
  const done = useInvalidateSocial();
  return useMutation<InvitationResponseDto, ApiError, { id: string }>({
    mutationFn: ({ id }) =>
      api.request(`/invitations/${enc(id)}`, { method: "DELETE" }),
    onSuccess: done,
  });
}

/**
 * Accept: one save intent is one Idempotency-Key, so a retry answers with the
 * first copy (RD-30). The plan, the library, and Today may all change.
 */
export function useAcceptInvitation() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation<
    | AddSharedToPlanResponseDto
    | RecordSharedWorkoutResponseDto
    | AddSharedBlockResponseDto,
    ApiError,
    { id: string; key: string; body: Record<string, unknown> }
  >({
    mutationFn: ({ id, key, body }) =>
      api.request(`/invitations/${enc(id)}/accept`, {
        method: "POST",
        body,
        headers: { "Idempotency-Key": key },
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: SOCIAL_KEYS.all });
      void client.invalidateQueries({ queryKey: ["plan"] });
      void client.invalidateQueries({ queryKey: RESOURCE_KEYS.exercisesAll });
      void client.invalidateQueries({ queryKey: TRAINING_KEYS.today });
    },
  });
}
