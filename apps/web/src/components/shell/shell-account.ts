/** The signed-in account as the navigation shows it (the acting account only). */
export type ShellAccount = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  /**
   * Pitch 27B (RD-36): the inbox indicator — pending invitations (Shared with
   * me) and incoming friend requests (Friends). Counts only, never who.
   */
  socialCounts?: { pendingInvitations: number; incomingRequests: number };
};
