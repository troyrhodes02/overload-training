/**
 * Overload 2.0 B — Profile & Friends words (spec §7.1; design §6, §8, §10),
 * shared so the web and the iPhone say the same thing. A person is named by
 * the display name they typed, or `@username` (RD-B-21); never a shortened
 * or guessed first name, never a legal name. No sentence here reveals
 * another account's settings (RD-B-14), and none names a price or a purchase
 * (A6, `assertIphoneWords`).
 *
 * Reused as shipped, not repeated here: `SOCIAL_COPY.sharedWithMe` (the
 * inbox's name, RD-B-49), `notFound`, `notAccepting`, `removeFriendTitle` and
 * `removeFriendBody`, `blockTitle` and `blockBody`, `confirmBody`, `sent`,
 * `sendCap`, `sendLimited`, `editProfile`, `sendWorkout`, `accept`, `decline`,
 * `unblock`, `addFriend`, `cancelRequest`, `searchPlaceholder`, and
 * `INVITATION_KIND_LABEL`.
 */

/** "Jordan Lee", or "@jordan_lee" when there is no display name. */
export function personName(p: {
  username: string;
  displayName: string | null;
}): string {
  return p.displayName ?? `@${p.username}`;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export const PROFILE_COPY = {
  // Header (design §6.1, §6.2, §6.11).
  counts: {
    workouts: "Workouts",
    friends: "Friends",
    goalsReached: "Goals reached",
  },
  /** A count's one accessible label: "86 workouts" (design §10). */
  countLabel: (
    key: "workouts" | "friends" | "goalsReached",
    n: number,
  ): string =>
    key === "workouts"
      ? plural(n, "workout", "workouts")
      : key === "friends"
        ? plural(n, "friend", "friends")
        : plural(n, "goal reached", "goals reached"),
  privateProfile: "Private profile",
  /** The lock's accessible label (design §10). */
  privateProfileLabel: "Private profile, hidden from search",
  /** "@sam_lifts · Private profile", or "@sam_lifts" when findable. */
  handleLine: (username: string, hidden: boolean): string =>
    hidden ? `@${username} · Private profile` : `@${username}`,
  noUsernameName: "Your profile",
  chooseUsername: "Choose a username so friends can find you.",
  findFriends: "Find friends",
  privacy: "Privacy",

  // The two rows (design §6.1; RD-B-20, RD-B-49).
  friendRequests: "Friend requests",
  friendsRow: "Friends",
  noRequests: "No requests waiting",
  nothingWaiting: "Nothing waiting",
  /** "Tess Ng and Ben", "Tess Ng, Ben and 1 more" (the first two named). */
  requestNames: (names: string[], total: number): string => {
    const shown = names.slice(0, Math.min(2, total));
    if (shown.length === 0) return "";
    const more = total - shown.length;
    if (more > 0) return `${shown.join(", ")} and ${more} more`;
    return shown.join(" and ");
  },
  /** "Hypertrophy Base from Jordan Lee". */
  sharedNewest: (title: string, name: string): string =>
    `${title} from ${name}`,
  /** A badge's accessible words after the row's title: "2 new". */
  badgeLabel: (n: number): string => `${n} new`,

  // Desktop side column (design §6.2).
  friendRequestsSection: "Friend requests",
  allFriends: "All friends",
  sharedWithMeSection: "Shared with me",
  inbox: "Inbox",
  noRequestsSentence: "No requests waiting.",
  nothingWaitingSentence: "Nothing waiting.",
  open: "Open",

  // Tabs (design §6.1, RD-B-25).
  tabs: {
    highlights: "Highlights",
    blocks: "Blocks",
    workouts: "Workouts",
  },
  tabsLabel: "Profile sections",

  // Highlights (design §6.3).
  allExercises: "All exercises",
  achievements: "Achievements",
  newLabel: "New",
  /** "Show all (9)". */
  showAll: (n: number): string => `Show all (${n})`,
  highlightsEmpty:
    "Your best set on each lift shows here after your first workout.",
  goToToday: "Go to Today",

  // Blocks (design §6.4).
  blocksEmpty: "No blocks yet.",
  buildBlock: "Build a block",
  blockTags: { active: "Active", draft: "Draft", archived: "Archived" },

  // Workouts (design §6.5).
  /** "December · 4 workouts". */
  monthLine: (monthLabel: string, n: number): string =>
    `${monthLabel} · ${plural(n, "workout", "workouts")}`,
  calendar: "Calendar",
  /** "Show November". */
  showMonth: (monthName: string): string => `Show ${monthName}`,
  /** "No workouts finished in December yet." */
  monthEmpty: (monthName: string): string =>
    `No workouts finished in ${monthName} yet.`,
  workoutsEmpty: "Finished workouts show here.",

  // The owner note (design §6.1; RD-B-18), its first clause bold.
  ownerNote: {
    strong: "Only you see Highlights, Blocks and Workouts.",
    rest: "Friends see your name, username and bio.",
  },

  // Errors (design §8; RD-B-32). Retry is the shared action word.
  retry: "Retry",
  profileFailed: "Couldn't load your profile.",
  countsFailed: "Couldn't load your counts.",
  highlightsFailed: "Couldn't load your best sets.",
  blocksFailed: "Couldn't load your blocks.",
  workoutsFailed: "Couldn't load your workouts.",
  personFailed: "Couldn't load this profile.",
  betweenYouFailed: "Couldn't load what you've shared.",

  // Friends (design §6.6) and Find people (§6.7).
  searchFriends: "Search friends",
  /** No local match: "No friends match "ben"." */
  noFriendsMatch: (q: string): string => `No friends match "${q}".`,
  requests: "Requests",
  sentSection: "Sent",
  friendsSection: "Friends",
  blockedAccounts: "Blocked accounts",
  /** A section label with its count: "Requests · 2". */
  withCount: (label: string, n: number): string => `${label} · ${n}`,
  requested: "Requested",
  /** A sent request's row: "@nina_lifts · Requested". */
  sentSubtitle: (username: string): string => `@${username} · Requested`,
  cancel: "Cancel",
  /** The × button's label: "Decline Tess Ng". */
  declineLabel: (name: string): string => `Decline ${name}`,
  results: "Results",
  findHint:
    "Only people who turned on search appear here. Type at least 3 characters.",
  noFriendsTitle: "No friends yet",
  noFriendsBody:
    "Friends can send each other workouts and blocks. Training always stays private.",
  hiddenNotice: "People can't find you by username right now.",
  hiddenLink: "Change in Profile & privacy",
  /** Desktop `/people` with nobody selected (RD-B-38). */
  choosePerson: "Choose someone to see their profile.",

  // A person's profile (design §6.8, §6.9).
  friendsMenu: "Friends",
  requestedMenu: "Requested",
  /** "Jordan Lee's training stays private." and the rest of the line. */
  privacyLine: (name: string): { strong: string; rest: string } => ({
    strong: `${name}'s training stays private.`,
    rest: "Friends see a name, username and bio. Workouts, records, plans and gyms are never shown, even to friends.",
  }),
  /** The incoming-request note (RD-B-14): nothing about their settings. */
  incomingNote: (name: string): string =>
    `${name} wants to be friends. Accepting shares nothing about your training.`,
  blockedNote: (name: string): { strong: string; rest: string } => ({
    strong: "You blocked this account.",
    rest: `${name} can't find you, see your profile or send you anything. ${name} isn't told.`,
  }),
  notFoundHelp: "Check the username and try again.",
  searchAgain: "Search again",

  // Between you (design §6.8; RD-B-13, RD-B-15).
  betweenYou: "Between you",
  nothingBetween: "Nothing shared between you yet.",
  allInShared: "All in Shared",
  /** The incoming row's trailing action's label: "Open Hypertrophy Base". */
  openLabel: (title: string): string => `Open ${title}`,

  // Send a workout picker (design §6.10).
  /** "Send to Jordan Lee". */
  sendToTitle: (name: string): string => `Send to ${name}`,
  thisBlocksWorkouts: "This block's workouts",
  recentWorkouts: "Recent workouts",
  blocksSection: "Blocks",
  nothingToSend: "You have nothing to send yet.",
} as const;
