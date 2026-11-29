# Pitch 27B — Design

Reads with `pitch.md`. The visual system is unchanged: `overload-ui-design` on the web and `overload-mobile-ui` on the iPhone, a quiet, precise instrument. Every native button uses the shared `Button` and its colors from the dark-mode button contrast chore (`primaryText` for text actions, no light-gray fills under blue labels, `headerActions` for header buttons). No new colors, icons from the existing sets only, and no avatars.

## 1. Principles

- **People are a utility, not a destination.** No feed, counts, or activity. People and Shared with me sit in the account area (web sidebar's account group, iPhone More), never as a training tab.
- **Say what crosses.** Every send and every accept states what moves (the exercises, sets, and rep ranges, never your numbers) and that the copy becomes the other person's own.
- **Confirm the person.** Sending always shows the recipient's username and display name before the final tap.
- **Neutral refusals.** "We couldn't find that person." covers a username that doesn't exist, an account that isn't findable, and anyone who blocked you. Nothing says "blocked".
- **One relationship action at a time.** A profile shows exactly the actions its relationship allows.

## 2. Vocabulary

| Term | Meaning |
| --- | --- |
| Profile | Username, display name (optional), bio (optional). |
| Find people | Username search. |
| Friend | A request the other person accepted. Mutual. |
| Send in Overload | Deliver a workout or block to one person's Shared with me. |
| Shared with me | Workouts and blocks sent to me (pending first). |
| Shared by me | What I sent (pending, accepted, declined, withdrawn, no longer available), and my links. |
| Withdraw | The sender cancels a pending send. ("Stop sharing" stays the word for links.) |
| Block | Ends the friendship and requests, withdraws pending sends both ways, hides both people from each other. |

## 3. Web screens

**W1 People (`/people`).** Title "People".
- **My profile:** a card with the username, display name, and an Edit profile link to Settings.
- **Find people:** a search field ("Search by username"; 3 or more characters). Each result row shows the display name (or username), "@username", and a relationship hint ("Friends", "Friend request sent", "Wants to be friends"). A row opens the profile.
- **Requests** (shown only if there are any): incoming rows with Accept and Decline; outgoing rows with Cancel.
- **Friends:** rows opening each profile. Empty state: "No friends yet. Search a username to add one."
- **Blocked:** a link with its count ("Blocked · 2") to `/people/blocked`, which lists rows with Unblock.

**W2 Profile (`/people/[username]`).** The display name (large), "@username", and the bio. Actions by relationship:

| Relationship | Actions |
| --- | --- |
| None | Add friend (primary) |
| Request sent | Cancel request |
| Wants to be friends | Accept (primary), Decline |
| Friends | Remove friend (behind a confirm) |
| Always (under a "More" divider) | Block (destructive, behind a confirm) |
| You blocked them | "You blocked @x." and Unblock |

A user who can't be seen gets the standard not-found page. Your own profile shows "This is how others see you" and Edit profile.

Sending a workout starts from the workout or block itself (spec RD-44).

**W3 Settings → Profile & privacy** (a section in `/settings`, below the name and username):
- Display name and Bio (160 characters, with a counter).
- "People can find me by username" (a switch with a one-line explanation).
- "Who can send me workouts": Anyone, Friends only, Nobody (a radio group). Help line: "Anyone means people who can find you or already know you. Blocked people never can."

**W4 Share dialog (27A S1, updated).** Opened from a session, a finished workout, or a block.
- **Send in Overload** (primary). The dialog switches to a recipient step: friends first, then a username search; picking someone shows a confirmation ("Send Upper A to Sam (@sam_lifts)? They'll get a copy to add to their plan." plus what's included) and Send. Done state: "Sent to @sam_lifts. You'll see it under Shared by me."
- **Copy link**: copies the URL only. A polite live region says "Link copied".
- **Share via…**: `navigator.share` with the three-line text when available; otherwise it copies the full message ("Message copied").
- The code, its expiry, and **Stop sharing** with the line "Stops this link from working. Copies people already added stay theirs."

**W5 Shared with me (`/shared`).** Two tabs: **Shared with me** (a count badge) and **Shared by me**.
- **Shared with me:** pending items first, with the sender (display name, @username), the kind ("Workout", "Workout structure", "Training block"), the title, a summary line ("6 exercises · 18 sets" or "4 workouts · 5 weeks"), and the date. Open → W6. Earlier items (accepted or declined) are below, collapsed. Empty: "Nothing shared with you yet."
- **Shared by me:** sent items with their status chip (Pending, Accepted, Declined, Withdrawn, Not available) and a Withdraw action on pending ones, then "Links" (27A's list).

**W6 Invitation (`/shared/[id]`).** The 27A preview layout: kind, title, from line, explanation, the exercise list, or for a block, each day with its workout and exercises, plus planned cardio. Below it, the action form:
- **Template:** 27A's Add to my plan form (block and day).
- **Structure:** 27A's Record my workout form (date and gym).
- **Block:** "Add block to my plan" with the line "Adds a new draft block. Your current block isn't changed."
- **Always:** a quiet Decline.

After accepting, the page links to the new copy. A non-pending invitation shows its state ("You added this.", "You declined this.", "No longer available.").

**W7 Block share entry.** The Plan page's block header gets a **Share block** button (opens W4 with the block scope). The 27A link page `/share/[code]` shows blocks too (W6's block layout with the link import).

**Navigation (web).** The sidebar's account group gains "People" and "Shared with me", the latter with a count of pending items. The mobile nav sheet shows the same.

## 4. iPhone screens (M-series, native patterns)

All are pushed on the More stack unless noted, with the standard header and back. Lists use `GroupedList`, and actions use `Button`.

- **N1 More.** The "Sharing" group becomes "People & sharing":
  - My profile;
  - Find people;
  - Friends (a count of incoming requests);
  - Shared with me (a count of pending);
  - Shared by me;
  - Open a shared workout (27A);
  - Shared links (27A's Shared workouts, renamed).
- **N2 My profile.** Display name and bio fields, the two privacy choices (a switch for findable; a three-row choice list for who can send), and Save in the header (`headerActions`). The username shows read-only, with "Change it in Profile" (21j).
- **N3 Find people.** A search field at the top (autoFocus, no autocapitalize or autocorrect) and result rows. Empty query: a one-line hint. No results: "No one found with that username."
- **N4 Person.** The profile: name, @username, and bio, then the actions as on W2, as full-width buttons (primary, secondary, and destructive-text). Remove friend and Block confirm with a native alert.
- **N5 Friends.** Requests (Accept and Decline inline, Cancel for outgoing), Friends, and Blocked (Unblock).
- **N6 Send in Overload.** The recipient picker, pushed from the share screen (27A M1): friends, then search, then a confirmation card with Send. On success it pops back to the share screen with a banner "Sent to @x."
- **N7 Shared with me / Shared by me.** One screen with a segmented control (Shared with me / Shared by me), rows as on W5, Withdraw via a swipe-free row action (a button inside the row).
- **N8 Invitation.** Kind, title, the from line, the content (exercises, or days for a block), then the action. Template and structure open 27A's M4a and M4b forms fed by the invitation; block uses a single primary "Add block to my plan". Decline sits below as a text button.
- **N9 Share screen (27A M1, updated).** Three actions stacked:
  - **Send in Overload** (primary);
  - **Copy link** (secondary; announces "Link copied" to VoiceOver and shows it inline for 2 seconds);
  - **Share via…** (secondary, the system sheet).

  Then the code and expiry, and Stop sharing (destructive-text) with its explanation. The same screen serves a block (from Plan → a block → Share in the header).

**Inbox indicator.** The More tab's own list rows show counts. No tab-bar badge in V1.

## 5. States

- **Loading:** skeleton rows. **Error:** 27A's inline error with Try again. **Offline:** the app's existing load-error state.
- **Search:** under 3 characters shows the hint, no request. A rate limit shows "Too many searches. Try again in a minute."
- **Send refused:** the neutral "We couldn't find that person.", or "That person isn't accepting workouts from you." (only for someone you can see), or "You've already sent this to them. It's waiting under Shared by me." (a resend refreshes the pending copy instead).
- **Invitation no longer pending:** "This was withdrawn." / "You already added this." / "No longer available."
- **Block import** with a day the recipient's block uses can't collide: the import is always a new draft.

## 6. Accessibility

- Every row is one VoiceOver element with its whole line read.
- Status chips include their word.
- Confirmations read the recipient's username in full.
- Copy link announces success.
- Touch targets are at least 44 points.
- Dynamic Type wraps names and titles, never truncating the username in confirmations.
- Both appearances use tokens only. Text actions use `primaryText`.

## 7. User guidance

- One release note: "Find friends and share inside Overload". It's internal (not significant), placed above the 27A note.
- No new tour step. People live in the account area, and the tour covers training.

## 8. Plan placement

Free. Nothing is gated, and nothing reads entitlements.
