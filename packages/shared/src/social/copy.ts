/**
 * Pitch 27B words (design.md §2, §5), shared so the web and the iPhone say
 * exactly the same thing. Neutral refusals never reveal a block, a hidden
 * account, or whether a username exists (RD-29).
 */
import type { IncomingSharePolicyValue, WorkoutShareKindValue } from "../enums";
import { PEOPLE_QUERY_MIN } from "./limits";

export type RelationshipValue =
  "self" | "none" | "friends" | "outgoing" | "incoming" | "blocked";

export type InvitationStatusValue =
  "pending" | "accepted" | "declined" | "withdrawn" | "unavailable";

export const SOCIAL_COPY = {
  people: "People",
  myProfile: "My profile",
  editProfile: "Edit profile",
  findPeople: "Find people",
  searchPlaceholder: "Search by username",
  searchHint: `Type ${PEOPLE_QUERY_MIN} or more characters of a username.`,
  noResults: "No one found with that username.",
  searchLimited: "Too many searches. Try again in a minute.",
  friends: "Friends",
  requests: "Requests",
  noFriends: "No friends yet. Search a username to add one.",
  blocked: "Blocked",
  noBlocked: "You haven't blocked anyone.",
  addFriend: "Add friend",
  cancelRequest: "Cancel request",
  accept: "Accept",
  acceptRequest: "Accept request",
  decline: "Decline",
  removeFriend: "Remove friend",
  removeFriendTitle: (u: string) => `Remove @${u} as a friend?`,
  removeFriendBody:
    "You can still share by username if their settings allow it.",
  block: (u: string) => `Block @${u}`,
  blockTitle: (u: string) => `Block @${u}?`,
  blockBody:
    "This ends your friendship and any requests, withdraws workouts waiting between you, and hides you from each other.",
  blockedNotice: (u: string) => `You blocked @${u}.`,
  unblock: "Unblock",
  sendWorkout: "Send a workout",
  yourProfile: "This is how others see you.",
  notFound: "We couldn't find that person.",
  notAccepting: "That person isn't accepting workouts from you.",
  displayName: "Display name",
  bio: "Bio",
  discoverable: "People can find me by username",
  discoverableHelp:
    "Off: only friends and people you've sent requests to can open your profile.",
  incomingShares: "Who can send me workouts",
  incomingHelp:
    "Anyone means people who can find you or already know you. Blocked people never can.",
  usernameReadOnly: "Change your username in Profile.",
  needUsername: "Choose a username in Profile so people can find you.",
  saved: "Saved.",
  // Direct sharing.
  sharedWithMe: "Shared with me",
  sharedByMe: "Shared by me",
  nothingShared: "Nothing shared with you yet.",
  nothingSent: "You haven't sent anything yet.",
  pickRecipient: "Send to",
  sendTo: (title: string) => `Send ${title}`,
  confirmBody: (who: string, title: string) =>
    `${who} gets ${title} under Shared with me and decides whether to add it.`,
  send: "Send",
  sent: (u: string) => `Sent to @${u}.`,
  sentHelp: "You'll see it under Shared by me until they answer.",
  refreshed: (u: string) =>
    `Updated the copy waiting for @${u}. It's still under Shared by me.`,
  withdraw: "Withdraw",
  withdrawTitle: "Withdraw this?",
  withdrawBody: "They won't be able to add it. Nothing else changes.",
  declineTitle: "Decline this?",
  fromLine: (who: string) => `From ${who}`,
  toLine: (who: string) => `To ${who}`,
  invitationAdded: "You added this.",
  invitationDeclined: "You declined this.",
  invitationWithdrawn: "This was withdrawn.",
  invitationUnavailable: "This isn't available anymore.",
  sendCap:
    "You have 50 workouts waiting for answers. Withdraw one to send another.",
  requestCap:
    "You have 50 friend requests waiting. Cancel one to send another.",
  sendLimited: "You've sent a lot recently. Try again later.",
  // Pitch 27C RD-12, RD-15: private by default, said plainly.
  profileAndPrivacy: "Profile & privacy",
  hiddenNotice:
    "You're hidden from search, so friends can't find you by username. Turn on People can find me by username in Profile & privacy.",
  turnOnDiscovery: "Open Profile & privacy",
} as const;

/** Pitch 27C: "Hidden from search · Friends can send you workouts". */
export function privacyLine(
  discoverable: boolean,
  incomingShares: IncomingSharePolicyValue,
): string {
  const found = discoverable ? "Findable by username" : "Hidden from search";
  const send =
    incomingShares === "anyone"
      ? "Anyone can send you workouts"
      : incomingShares === "friends"
        ? "Friends can send you workouts"
        : "Nobody can send you workouts";
  return `${found} · ${send}`;
}

export const INCOMING_SHARE_LABEL: Record<IncomingSharePolicyValue, string> = {
  anyone: "Anyone",
  friends: "Friends only",
  nobody: "Nobody",
};

export const INVITATION_KIND_LABEL: Record<WorkoutShareKindValue, string> = {
  template: "Workout",
  structure: "Workout structure",
  block: "Training block",
};

export const INVITATION_STATUS_LABEL: Record<InvitationStatusValue, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn",
  unavailable: "Not available",
};

/** A result or list row's hint under the name. */
export function relationshipHint(r: RelationshipValue): string | null {
  switch (r) {
    case "friends":
      return "Friends";
    case "outgoing":
      return "Friend request sent";
    case "incoming":
      return "Wants to be friends";
    case "blocked":
      return "Blocked";
    case "self":
      return "You";
    default:
      return null;
  }
}

/** "Sam (@sam_lifts)" or "@sam_lifts". */
export function personLabel(p: {
  username: string;
  displayName: string | null;
}): string {
  return p.displayName ? `${p.displayName} (@${p.username})` : `@${p.username}`;
}
