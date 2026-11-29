/**
 * Pitch 27B — Profiles, Friends & In-App Sharing (spec §3, §6). Built by
 * apps/web/src/lib/social/. Wire conventions: ./wire.ts. No response carries a
 * user id, email, first or last name, or any source id (spec §10).
 */
import type { IncomingSharePolicyValue, WorkoutShareKindValue } from "../enums";
import type { InvitationStatusValue, RelationshipValue } from "../social/copy";
import type {
  AddSharedToPlanResponseDto,
  RecordSharedWorkoutResponseDto,
  SharePreviewDto,
} from "./sharing";

export type PersonDto = {
  username: string;
  displayName: string | null;
  relationship: RelationshipValue;
};

/** `GET /people/{username}`. */
export type ProfileDto = PersonDto & {
  bio: string | null;
  /** The viewer may send this person a workout now. */
  canSend: boolean;
};

/** `GET|PATCH /me/social`. */
export type MySocialDto = {
  username: string | null;
  displayName: string | null;
  bio: string | null;
  discoverable: boolean;
  incomingShares: IncomingSharePolicyValue;
};

/** `GET /people?q=`. */
export type PeopleSearchResponseDto = { results: PersonDto[] };

/** `GET /friends`. */
export type FriendsResponseDto = {
  friends: PersonDto[];
  incoming: PersonDto[];
  outgoing: PersonDto[];
  blocked: PersonDto[];
};

/** Friend and block writes. */
export type PersonResponseDto = { person: PersonDto };

/** `GET /social/counts`: the inbox indicator. */
export type SocialCountsDto = {
  pendingInvitations: number;
  incomingRequests: number;
};

export type InvitationSummaryDto = {
  id: string;
  kind: WorkoutShareKindValue;
  title: string;
  /** "6 exercises · 18 sets" / "4 workouts · 5 weeks". */
  summary: string;
  status: InvitationStatusValue;
  /** The other person: the sender (incoming) or the recipient (outgoing). */
  person: PersonDto;
  createdAt: string;
  respondedAt: string | null;
};

/** `GET /invitations`. */
export type InvitationsResponseDto = {
  incoming: InvitationSummaryDto[];
  outgoing: InvitationSummaryDto[];
};

/** `POST /invitations`. */
export type SendInvitationResponseDto = {
  invitation: InvitationSummaryDto;
  /** A pending copy of the same source to the same person was refreshed. */
  refreshed: boolean;
};

/** `POST /invitations/{id}/decline`, `DELETE /invitations/{id}`. */
export type InvitationResponseDto = { invitation: InvitationSummaryDto };

/** `GET /invitations/{id}`: the recipient's preview. Writes nothing. */
export type InvitationPreviewDto = {
  invitationId: string;
  status: InvitationStatusValue;
  from: PersonDto;
  /** The 27A preview body (status "live" while the invitation is pending). */
  preview: SharePreviewDto;
};

/** Accepting answers with the kind's import result. */
export type AcceptInvitationResponseDto =
  | AddSharedToPlanResponseDto
  | RecordSharedWorkoutResponseDto
  | AddSharedBlockResponseDto;

/** `POST /shared/{code}/block` and accepting a block invitation. */
export type AddSharedBlockResponseDto = { mesocycleId: string; name: string };
