# Overload 2.0 · B — Profile & Friends (design)

**Version:** 0.1 (draft, 2026-12-10)
**Pitch source:** [pitch.md](pitch.md) (the owner's brief §7 and Phase B).
**Focus:**

- your own profile as the root of You: header, counts, Highlights, Blocks, Workouts, records and achievements, all owner-only;
- one Friends list with requests, sent requests and blocked accounts;
- a friend's profile that shows a name, a bio, the controls and what the two of you shared, and nothing about their training;
- every relationship and privacy state, on the web and iPhone, in light and dark.

**Inputs:**

- the program contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md) (§3 type, §4 targets, §5.1 `Avatar`, `Row`, `Badge`, `EmptyState`, §5.2 `ProfileHeader`, §6 icons, §7 navigation, §8 motion, §9 accessibility, §13 voice);
- the README decisions OD-2, OD-4, OD-5, OD-8, OD-9, OD-11, OD-15, RD-6 and RD-9;
- [../phase-3-architecture.md](../phase-3-architecture.md) §3.1 (the You badge), §3.2 (You, Option A), §3.5 (desktop: Friends is list and profile; Profile is profile and side column), §4 (the feature-location map), §7 (Profile and Friends, the privacy rules in §7.4 and the tiers in §7.3), §9 (Free and Pro), §13 (B1 and B2);
- the boards, all binding except where noted:
  - `p3s-me-*` (iPhone You, Highlights), `p3s-meWorkouts-*` (iPhone You scrolled, Workouts), `p3w-mwYou-*` (phone web You);
  - `p3w-dProfile-*` (desktop profile with the side column);
  - `p3s-friends-*` (iPhone Friends), `p3w-dFriends-*` (desktop Friends, list and profile);
  - `p3s-friend-*` (iPhone friend profile with Between you);
  - `p3s-states-*` frames 1 to 7 (request from a private profile, request sent, you blocked someone, not found, no friends yet, Find people, Profile & privacy as it exists);
  - **not binding:** `p3s-friendOptIn-*` and `p3s-states-*` frame 8 ("Profile highlights (proposed)"): Phase C proposals, not built (RD-B-3); `p3s-youB-*` (the hub alternative, not chosen);
- the shipped code it builds on: `apps/web/src/app/(app)/you/page.tsx` (A2), `app/(app)/people/**`, `lib/social/**`, `lib/data/social-access.ts` (27B, 27C), `lib/progression/logged-exercise-list.ts` (A4), `lib/logging/history-month.ts` (Pitch 26); `apps/mobile/src/app/(tabs)/more/index.tsx` (A2), `social/*Screen.tsx` (27B).

## 1. Vision

You open You and see yourself as a lifter: how many workouts you've finished, your best set on each main lift, the blocks you've run and the workouts you've done this month. It is yours alone, and the screen says so in one line.

You open a friend and see who they are and what the two of you have passed back and forth. You can send them a workout from there. You never see their training, and nothing on the screen suggests you might.

## 2. Design principles

1. **Yours is yours.** Everything under your header comes from your own rows, read on the server for you only. Nothing is stored, and nothing is shown to anyone else. The owner note says so (design-system social rule 2).
2. **A friend is a name, a bio and what you shared.** A friend's profile shows the shipped public fields, the controls their relationship allows, and your own inbox and outbox filtered to them. It shows no counts, no records, no dates of training, no gyms, no plans (social rule 1).
3. **Hidden looks like missing.** Missing, hidden, suspended and blocking accounts all read "We couldn't find that person." No screen reveals a block, a decline, a privacy choice or that an account exists (social rule 4).
4. **Show what the server returned.** No screen infers another account's settings. Where the board's words would need a fact the server doesn't return about someone else, the screen uses the shipped neutral line (RD-B-14).
5. **Quiet facts, not trophies.** Records and achievements are plain rows and tiles: a number, a date, a link. No badges as gamification, no streaks, no confetti, no "N to go".
6. **The boards, as approved.** Structure, order, words and icons follow the references. Deviations are listed in §14 and none touches an OD-2 detail.

## 3. What ships today

| Area | Today | B |
|---|---|---|
| You header (both) | "You" title with "?" and gear; a centred card: avatar 88, name, handle and lock, bio, privacy line, Edit profile, Find friends | The `@username` header with a lock (§6.1); the left-aligned `ProfileHeader` with three counts (`p3s-me-*`); the privacy line moves out (it stays on Settings → Profile & privacy's row) |
| You rows | "Friends and requests" and "Shared with me" with counts (web badge, iPhone "N new") | "Friend requests" (names, badge) and "Shared with me" (newest title and sender, badge) in one grouped card (§6.2) |
| You below the rows | The owner note | Highlights · Blocks · Workouts tabs, then the owner note |
| Desktop You | The phone layout, centred at 672 px | Profile and side column (`p3w-dProfile-*`) |
| Friends (web `/people`) | 27B page: my-profile card, hidden notice, inline username search, Requests, Friends, "Blocked · N" link; shadcn defaults | Layered list (`p3s-friends-*`); Find people at `/people/find`; desktop list and profile (`p3w-dFriends-*`) |
| Friends (iPhone) | 27B N5: requests, friends, blocked, in grouped lists | The same list in the board's order and style, with a local search field and the add button |
| Friend profile (both) | Name, handle, bio, relationship buttons | The centred profile (`p3s-friend-*`): Friends ▾, Send a workout, Between you, the privacy line |
| iPhone tab badge | None | You badge: incoming requests + pending invitations |

## 4. Visual language

| Element | Token use |
|---|---|
| Profile canvas | `canvas`; cards `surface` with the dark top gradient (`Card`) |
| Own avatar (88, desktop 112) | `surfaceRaised` circle, person glyph in `textSecondary`, a 1.5 px `accentEdge` ring as drawn on `p3s-me-*` and `p3w-dProfile-*`; no shadow (RD-B-19) |
| Friend avatar (88; rows 40) | `surfaceRaised`, 1 px `edgeStrong` ring (contract §5.1) |
| Counts | number `title2` 22/28 600 tabular in `text`; label `caption` in `textSecondary` |
| Name | `title2` (iPhone), `title1` (desktop) |
| Handle line | `callout` in `textSecondary`: "@sam_lifts · Private profile"; lock glyph 12 px |
| Tabs | `bodyStrong` 15; selected `text` with a 2 px `accent` underline; unselected `textSecondary`; a hairline `edge` under the strip |
| Highlight tile | `Card`, radius 20; lift `caption` in `textSecondary`; value `title1` 30 tabular ("180 × 8"); meta `caption` ("Best set · Dec 3"); "New" in `accentText` semibold |
| Workout tile | `Card` radius 16; date `caption`; session `headline`; dot row (filled `accent`, empty `surfaceInset`); "9 sets" `caption` |
| Status tags (Blocks) | `Tag` neutral: Active, Draft, Archived |
| Between you rows | `Row` with 36 px icon tile; "Open" a secondary `sm` pill in `accentSoft` with `accentText` for a pending incoming item |
| Notes (owner, privacy, relationship) | `Note`: `surfaceRaised`, 1 px `edge`, leading icon in `textSecondary`, `callout`; the first clause bold |
| Primary actions | `Button` primary: solid `accent`, no shadow, no glow (OD-15) |

Icons come from the map (§13 lists the additions). Both themes are token-only.

## 5. Information architecture

```
You (tab root; iPhone route `more`, web `/you`)
├── header: @username [lock]           (?) Help   (gear) Settings
├── ProfileHeader: avatar · Workouts · Friends · Goals reached
│   name · handle line · bio · [Edit profile] [Find friends] ([Privacy] desktop)
├── rows: Friend requests (badge) · Shared with me (badge)
├── tabs: Highlights | Blocks | Workouts
│   ├── Highlights: best-set tiles (≤ 4) · "All exercises" · Achievements
│   ├── Blocks: active · drafts · archived
│   └── Workouts: month header · grid · Show earlier month · Calendar
└── owner note

Friends (iPhone `more/friends`, web `/people`)
├── search friends (local) · (+) Find people
├── Requests · Sent · Friends
└── Blocked accounts · N

Friend profile (iPhone `more/person/[username]`, web `/people/[username]`)
├── header: back · @username · (···)
├── avatar · name · handle · relationship · bio
├── [relationship control] [Send a workout]
├── Between you (≤ 10) · All in Shared
└── privacy line
```

Desktop: You → Profile · Friends · Shared in the sidebar (A2). Profile is profile and side column; Friends is list and profile.

## 6. Screens

### 6.1 Y1 Your profile — iPhone and phone web (`p3s-me-*`, `p3w-mwYou-*`)

**Purpose:** your training at a glance, your social inbox, and the way to Settings and Help.

**Layout, top to bottom:**

1. **Header row.** `@sam_lifts` in `headline` with a lock (12 px, `textSecondary`) when hidden from search; on the right the "?" (Help) and the gear (Settings), 44 pt round header buttons (shipped). With no username: "You", and no lock.
2. **ProfileHeader.**
   - Row: the avatar (88) on the left; three counts evenly across the remaining width: **86** Workouts · **6** Friends · **4** Goals reached.
   - Name (`title2`): the display name, or `@username` when there is none (A2-5), or "Your profile" with no username.
   - Handle line: "@sam_lifts · Private profile" when hidden from search, "@sam_lifts" otherwise; omitted when the name already is the handle and the profile is findable. With no username: "Choose a username so friends can find you." with a link to Account details.
   - Bio (`callout`), when set.
   - Two equal secondary buttons: Edit profile (square-pen) → Profile & privacy; Find friends (user-plus) → Find people.
3. **Rows card** (one grouped card, two rows ≥ 60):
   - **Friend requests** (user-plus tile): subtitle names the first two requesters by display name or `@username` ("Tess Ng and Ben", "Tess Ng, Ben and 1 more"); a `Badge` with the count. With none: title "Friends", subtitle "No requests waiting", no badge. Either way it opens Friends.
   - **Shared with me** (inbox tile; the shipped name, RD-B-49): subtitle "{title} from {name}" for the newest pending invitation; a `Badge` with the pending count. With none: subtitle "Nothing waiting". Opens Shared.
4. **Tabs:** Highlights (star, the `highlights` icon, RD-B-44) · Blocks (layers) · Workouts (calendar-check). Highlights is selected on open.
5. **Tab content** (§6.3 to §6.5).
6. **Owner note** (eye-off): "**Only you see Highlights, Blocks and Workouts.** Friends see your name, username and bio."

**Counts are links.** Workouts selects the Workouts tab and scrolls to it. Friends opens Friends. Goals reached opens the reached goals (Goals history).

**Scrolled (`p3s-meWorkouts-*`, iPhone only):** once the ProfileHeader scrolls under the top, a compact bar fades in: a 28 px avatar and the name, centred, and the gear on the right, on the glass material (`glassSolid` under Reduce Transparency; it appears without the fade under Reduce Motion). The "?" is back at the top. Phone web keeps the plain header (no compact bar).

**Pull to refresh** (iPhone) refetches every read on the screen.

### 6.2 Y2 Your profile — desktop and tablet (`p3w-dProfile-*`)

- **≥ 1024 px:** content to 1,200 px in two columns, main (≈ 750) and side (360).
  - **Main, top:** avatar 112 (`accentEdge` ring); beside it the name in `title1` with `@sam_lifts` in `callout` `textSecondary` and the lock; the counts inline in one line ("**86** workouts **6** friends **4** goals reached", each a link); the bio; three secondary pills: Edit profile, Find friends, Privacy (shield-check → Profile & privacy).
  - **Main, below:** the tabs, full width, each a third.
  - **Side column:** a card "FRIEND REQUESTS" with "All friends" (`accentText`) and up to three request rows with Accept (accent-soft pill) and × (Decline); with none, "No requests waiting." A card "SHARED WITH ME" with "Inbox" and up to two pending invitation rows with Open; with none, "Nothing waiting." The owner note.
- **768–1023 px (rail):** one column at 720: the desktop header, then the two side cards side by side, then the tabs, then the note.
- **< 768 px:** Y1.

### 6.3 Highlights tab

**Best sets** (the records, `RD-B-6`, `RD-B-7`):

- Up to four tiles: two columns on phone, four across on desktop, one column at accessibility text sizes.
- Each tile: the lift name (one line, truncated with the full name in the label), the best set "180 × 8" (bodyweight "BW × 15"; a machine's at its last gym), and the meta: "Best set · Dec 3". A lift whose latest finished performance set a new best set reads "**New** · Best set · Dec 4". A machine tile adds "at Northside Strength" on a second meta line (your own gym on your own profile, which only you see, RD-B-46).
- The tile opens the lift's exercise page in History (where Pro records and trends live behind their shipped gates).
- Under the tiles, a text link "All exercises ›" → History → Exercises.
- **Which lifts:** non-archived lifts with a best set; first those with a new best set, then barbell-and-dumbbell (loaded) lifts, then machines, then bodyweight; within each, the most recently trained first; then by name (RD-B-7).

**Achievements** (section label "ACHIEVEMENTS", RD-B-8):

- A grouped list, newest first, at most five rows, then "Show all (N)" which expands in place.
- Each row: a 36 px tile with the medal icon, a title and a date line:

  | Kind | Title | Date line | Opens |
  |---|---|---|---|
  | First workout | "First workout" | "Aug 24, 2026" | the workout in History |
  | Workout milestone (10, 25, 50, 100, 250, 500, 1,000) | "100 workouts" | "Reached Nov 20" | — (no chevron) |
  | Goal reached | "Barbell Bench Press 225 × 5" (a machine goal adds "at {gym}", RD-B-46) | "Goal reached Nov 2" (the stored completion date; it never moves) | Goals history |
  | Block finished (the block is over, meaning archived or past its last day, and you trained in its final week) | "Finished Strength Block 1" | "Nov 15" (your last workout in its final week) | the block |

- Dates show the year when it is not this year ("Aug 24, 2025").
- No art, no progress toward the next milestone, no streak.

**Empty:** no lift has a best set yet → "Your best set on each lift shows here after your first workout." with "Go to Today". No achievements → the section is omitted.

### 6.4 Blocks tab

- One grouped card. Order: the active block, drafts (newest first), archived (newest first).
- Row: layers tile, name (`bodyStrong`), meta (`caption`), a neutral `Tag` (Active, Draft, Archived), chevron.
  - Active: "Week 4 of 6 · Upper/lower · 4 sessions" ("1 session"; the block's session count, not scheduled days, RD-B-48).
  - Draft: "4 weeks · not started".
  - Archived: "Oct 5 – Nov 15 · 6 weeks · 22 workouts" (finished workouts in that block; "1 workout").
- A row opens the block (web `/plan/[mesocycleId]`; iPhone the plan library block screen, pushed in the You stack).
- **Empty:** "No blocks yet." with "Build a block" → Plan.

### 6.5 Workouts tab (`p3s-meWorkouts-*`)

- Header row: "December · 4 workouts" (`callout` `textSecondary`) and a "Calendar" text button (calendar icon) → History's calendar at that month.
- A grid of finished workouts in the month, newest first: three columns on phone, five on desktop, two at accessibility sizes.
- Tile: "Fri · Dec 4" (`caption`), the session name in `headline` ("Wing-It" for a Wing-It workout's shipped name), a dot row of working sets logged against planned, then the label (RD-B-47):
  - at or below the plan: one dot per planned set (at most 12), filled for each working set; label "9 sets";
  - above the plan (an exercise added during the workout, A3b): one dot per working set (at most 12), all filled; label "14 sets, 12 planned";
  - Wing-It (no plan): one filled dot per set (at most 12); label "9 sets".
- A tile opens the logged workout (web `/history/[id]`; iPhone pushed in the You stack).
- Under the grid, "Show November" loads the previous month below, as long as there is one (the calendar's `prevMonth`).
- **This month has no finished workout yet** but earlier months do: "No workouts finished in December yet." then the previous month's grid is loaded at once.
- **Never logged:** "Finished workouts show here." with "Go to Today".

### 6.6 F1 Friends (`p3s-friends-*`, `p3w-dFriends-*`)

- **Header:** back, "Friends", and the add button (user-plus) → Find people. Desktop: title "Friends" with a "Find people" pill on the right.
- **Search friends** field: filters your requests, sent and friends by display name and username as you type (on the device; no request). No match: "No friends match "{q}"."
- **REQUESTS · 2:** rows (avatar 40, name, `@username`) with Accept (accent-soft pill) and × (Decline, labelled "Decline {name}").
- **SENT:** rows with "@nina_lifts · Requested" and a Cancel pill.
- **FRIENDS · 6:** rows with chevron → profile.
- **Blocked accounts · 1** row (ban tile) at the end → Blocked accounts (shipped screen).
- **Hidden from search** and no friends: the empty state of §6.9.
- **Desktop:** list (400) and profile (the rest). The selected row has an `accentEdge` outline and `surfaceRaised` fill. `/people` with nobody selected shows, in the right pane, "Choose someone to see their profile." (RD-B-38). Selecting navigates to `/people/[username]`, which renders the same two panes.

### 6.7 F2 Find people (`p3s-states-*` frame 6)

The shipped search moved to its own screen: a search field ("Search by username"), "RESULTS", rows with the relationship ("Friends" tag, or an Add pill), and the shipped hint "Only people who turned on search appear here. Type at least 3 characters." Web `/people/find` (desktop: in the right pane of Friends). Unchanged rules: prefix search, 3+ characters, 10 results, discoverable accounts only, never anyone blocked either way.

### 6.8 P1 A friend's profile (`p3s-friend-*`, `p3w-dFriends-*` right pane)

**Purpose:** who this person is and what you've exchanged; send them something.

**Layout (centred):**

1. Header: back, `@jordan_lee`, and "···" (Block, or Unblock).
2. Avatar 88 (desktop 96, `edgeStrong` ring).
3. Name in `title2` (display name, or `@username` when none).
4. "@jordan_lee · Friends" (the relationship hint), `callout` `textSecondary`.
5. Bio, centred.
6. Controls, two equal buttons:
   - left, secondary: the relationship control (§6.9);
   - right: **Send a workout** (send icon) → the send picker (§6.10). Primary for a friend; secondary for an outgoing request or no relationship (as `p3s-states-*` frame 2 draws it). Always enabled where shown: the screen never reads `canSend` and never hints at the person's sharing choice. If they don't accept workouts from you, the send itself is refused with the shipped "That person isn't accepting workouts from you." after you confirm it (RD-B-42). Hidden for an incoming request, a blocked account and not found.
7. **BETWEEN YOU** (section label) — a grouped card of up to ten rows, newest first, from your own inbox and outbox filtered to this person, pending and accepted only (RD-B-13):

   | Row | Icon | Title | Subtitle | Trailing |
   |---|---|---|---|---|
   | Their pending invitation | the kind's icon | the title | "Training block from Jordan Lee · waiting for you" | Open (→ the invitation) |
   | Their accepted invitation | the kind's icon | the title | "Workout from Jordan Lee · added Nov 30" | chevron (→ the invitation) |
   | Your pending send | send | the title | "You sent the workout structure · Dec 4 · waiting" | — |
   | Your accepted send | send | the title | "You sent the training block · Nov 21 · added" | — |

   Kind words are the shipped invitation labels ("Workout", "Workout structure", "Training block", RD-B-49). Kind icons: block = layers, template (a planned workout) = copy, structure (a finished workout's structure) = calendar-check. Between you reads your inbox as Shared loads it (the newest 50 each way); anything older is in Shared (RD-B-45). Dates are the invitation's own dates (sent, or added), never training dates. A link "All in Shared ›" closes the section. **None:** "Nothing shared between you yet." (one line, no action).
8. The privacy line (lock): "**Jordan Lee's training stays private.** Friends see a name, username and bio. Workouts, records, plans and gyms are never shown, even to friends." The name is the display name as written, or `@username` (RD-B-21).

### 6.9 Relationship states (`p3s-states-*` frames 1 to 4)

| State | Relationship control | Send a workout | Note | Between you |
|---|---|---|---|---|
| Friends | "Friends ▾": Remove friend (confirm, shipped words), Block | Primary, enabled | Privacy line | Shown |
| Their request (incoming) | Accept (primary) and Decline (secondary) replace both buttons | — (after Accept) | "{Name} wants to be friends. Accepting shares nothing about your training." (RD-B-14) | Shown |
| Your request (outgoing) | "Requested ▾" (clock): Cancel request, Block | Secondary, enabled (frame 2) | Privacy line (no preference note, RD-B-14) | Shown |
| None (found by search, or related by an invitation) | "Add friend" (user-plus) | Secondary, enabled | Privacy line | Shown |
| You blocked them | "Unblock" (full width) | Hidden | "**You blocked this account.** {Name} can't find you, see your profile or send you anything. {Name} isn't told." (ban icon) | Hidden |
| Not found (missing, hidden, suspended, blocking) | — | — | Centred: user-x tile, "We couldn't find that person.", "Check the username and try again.", "Search again" → Find people | Hidden |
| Yourself | Your own profile opens instead (`/you`, the You root) | — | — | — |

In every state, a send the server refuses shows the shipped refusal after Send is confirmed (on iPhone in the confirmation sheet's banner, on the web inline on the send page); nothing before that says whether the person accepts workouts from you (RD-B-42).

Block and Remove friend ask first, with the shipped titles and bodies. Blocking from "···" is available in every state except blocked and not found.

### 6.10 S1 Send a workout picker

- Opened from Send a workout. iPhone: a form sheet; web: the page `/people/[username]/send` (on desktop it renders in the Friends right pane, in place of the profile, with Cancel back to it).
- Title "Send to {name}". Three sections, each a grouped list:
  - **THIS BLOCK'S WORKOUTS:** the active block's sessions ("Upper A · 6 exercises"), sent as a workout (template);
  - **RECENT WORKOUTS:** finished workouts of this and last month, newest first, at most ten ("Upper A · Fri, Dec 4"), sent as the structure;
  - **BLOCKS:** your active, draft and archived blocks, sent as a block.
- The picker never reads `canSend`; it lists your sources for anyone you can open and haven't blocked. Choosing one shows the shipped confirmation: "{Name} gets {title} under Shared with me and decides whether to add it." with Send. Success: "Sent to @{username}." and the profile's Between you gains the row. The shipped refusal lines apply after Send (not accepting, cap, rate limit, not found), and the picker stays open so you can cancel (RD-B-42).
- A section with nothing in it is omitted. All three empty: "You have nothing to send yet."

### 6.11 Your profile with no username, or a new account

- No username: the name line reads "Your profile"; the handle line is the "Choose a username…" link; Find friends still opens Find people (which explains a username is needed to send requests, shipped).
- New account: counts 0 · 0 · 0; Highlights empty state; no achievements; Blocks "No blocks yet."; Workouts "Finished workouts show here."

## 7. Navigation flows

- You → count "Workouts" → Workouts tab (same screen). → "Friends" → F1. → "Goals reached" → Goals history.
- You → Friend requests row → F1 (Requests at the top). You → Shared with me row → Shared (shipped).
- You → Find friends → F2. You → Edit profile → Profile & privacy (shipped).
- You → a highlight tile → the exercise page in History. → a block → the block. → a workout tile → the logged workout. → Calendar → History, Calendar, at that month.
- F1 → a friend → P1. F1 → (+) → F2 → a result → P1.
- P1 → Send a workout → S1 → Send → back to P1. P1 → Between you row → the invitation (incoming) . P1 → All in Shared → Shared.
- A Shared invitation's sender name (shipped) → P1.
- iPhone: everything from You is pushed in the You (`more`) stack, so Back returns to the profile.

## 8. Interaction

**Loading.** Skeletons in the final shape: the header (avatar circle, three count blocks, two text lines, two buttons), the rows card, the tab strip, four tiles or six grid tiles. Each section loads on its own; nothing jumps when the counts arrive (the count blocks hold their width).

**Errors** (contract §5.1: plain words, Retry, never shown as empty):

| Read | Shown |
|---|---|
| The account's own profile fields | The whole page's error state, "Couldn't load your profile." Retry |
| Counts and achievements (`profile-summary`) | The header without the counts row, and under it "Couldn't load your counts." Retry. The Achievements section shows nothing |
| Highlights (in the profile summary, RD-B-43) | In the tab: "Couldn't load your best sets." Retry (it retries the summary). A failed plan check never affects it: the summary resolves no plan |
| Blocks (plan library) | In the tab: "Couldn't load your blocks." Retry |
| Workouts (a calendar month) | In the tab: "Couldn't load your workouts." Retry |
| Friends or invitations (the rows) | The row keeps its title, no subtitle and no badge |
| A friend profile | Not found → §6.9; any other failure → "Couldn't load this profile." Retry |
| Between you (invitations) | "Couldn't load what you've shared." Retry, inside the section |

**Writes** (Accept, Decline, Cancel, Remove, Block, Unblock, Send): the button shows its pending state; success refreshes the profile, the list and the badge; failure shows the shipped message in a banner (iPhone, announced) or inline (web). A light haptic on success, a warning haptic on failure (iPhone, shipped).

**Destructive actions:** Remove friend and Block confirm with the shipped words. Decline asks nothing (shipped).

**Keyboard (web):** the tabs are a `tablist` with roving focus (← and → move and choose, Home and End jump; one tab stop), the choice kept in `?tab=` (spec RD-B-69); the Friends search is a labelled field; every row and pill is reachable; the send page's Cancel returns to the profile with focus on Send a workout.

## 9. Responsive behaviour

| Width | You | Friends | Friend profile |
|---|---|---|---|
| < 768 | Y1 | One list | Full page, centred |
| 768–1023 (rail) | One column at 720, side cards in a row | One list at 720 | Full page at 720 |
| ≥ 1024 (sidebar) | Profile and side column | List (400) and profile pane | In the Friends right pane |

Highlights: 2 → 4 columns. Workouts: 3 → 5 columns. At accessibility text sizes (iPhone) or 200 % zoom (web), tiles go to one column (Highlights) or two (Workouts), and the counts wrap under the avatar.

## 10. Accessibility

- **Header:** the handle is the page heading on iPhone (`header` trait); on the web the `h1` is the name (visually the `title2` line), and the handle row is not a heading.
- **Counts:** each is one element, "86 workouts", a link or button. The lock reads "Private profile, hidden from search".
- **Tabs:** a `tablist` with `tab` items and their selected state on both clients; on the web every panel stays mounted (hidden when not chosen), so each tab's `aria-controls` names its panel (spec RD-B-69, RD-B-80).
- **Highlight tile:** one element: "Barbell Bench Press, best set 180 pounds for 8 reps, Dec 3, new best set". Bodyweight reads "bodyweight for 15 reps".
- **Workout tile:** "Friday, Dec 4, Lower A, 9 of 12 planned sets"; above the plan "Thursday, Dec 3, Upper A, 14 sets, 12 planned"; Wing-It "9 sets". The dot row is hidden from assistive technology.
- **Achievement row:** "100 workouts, reached Nov 20".
- **Badges:** "2 new" after the row's title.
- **Between you row:** title, subtitle, and the trailing action ("Open Hypertrophy Base").
- **Notes:** a `note` region (web), with the icon hidden; one announcement on iPhone only for a write's result, never for a standing note.
- **Targets:** every pill, × and row ≥ 44 (web hit areas, iPhone points); × buttons are labelled "Decline {name}".
- **Dynamic Type:** everything reflows; nothing truncates a count or a date; names truncate to one line with the full name in the label.
- **Reduce Motion:** no tab slide, no compact-bar fade; changes are instant. **Reduce Transparency:** the compact bar is solid. **Increase Contrast:** A6's derived palette applies; the selected tab's underline and the selected Friends row outline use `accent`.

## 11. Privacy and data sensitivity

- Your profile's data is read only for you, on the server, from your own rows; the API serves it only to your bearer token.
- A friend's profile response is unchanged (`username`, `displayName`, `relationship`, `bio`, `canSend`). No count, record, date or gym of theirs is fetched or shown, and `canSend` is never rendered, so no screen shows their sharing choice before a send (RD-B-42).
- Gyms appear only on your own profile (a machine tile, a machine goal), to you alone (RD-B-46).
- Between you is your own inbox and outbox (already shown under Shared), filtered by the username on your device or your server render. It is never shown on a not-found profile.
- First and last names never appear on a social surface (the own-profile name is the display name).
- The relationship notes never reveal the other person's discoverability or sharing choice (RD-B-14).
- No new user-uploaded file, no photo.

## 12. Both themes

Every screen in §6 is specified in light and dark through tokens only, and the preview draws each binding board in both. The own avatar's `accentEdge` ring, the "New" label in `accentText`, the selected tab underline in `accent` and the dot row in `accent`/`surfaceInset` are the only accent uses on the profile besides primary buttons.

## 13. Component inventory

| Component | Web | iPhone | New or changed |
|---|---|---|---|
| `ProfileHeader` | `components/profile/profile-header.tsx` | `profile/ProfileHeader.tsx` | New (contract §5.2), with `compact` (desktop inline counts) |
| `ProfileCounts` | inside the header | inside the header | New |
| `ProfileTabs` | `components/profile/profile-tabs.tsx` (tablist, `?tab=`) | `profile/ProfileTabs.tsx` (tablist) | New |
| `HighlightTile` | `components/profile/highlight-tile.tsx` | `profile/HighlightTile.tsx` | New |
| `AchievementRow` | `components/profile/achievements.tsx` | `profile/Achievements.tsx` | New |
| `WorkoutTile`, `WorkoutGrid` | `components/profile/workout-grid.tsx` | `profile/WorkoutGrid.tsx` | New |
| `BlockRow` | `components/profile/blocks-list.tsx` | `profile/BlocksList.tsx` | New (on `Row`) |
| `InboxRows` | `components/profile/inbox-rows.tsx` | `profile/InboxRows.tsx` | New |
| `OwnerNote`, `PrivacyNote`, `RelationshipNote` | `components/profile/notes.tsx` | `profile/Notes.tsx` | New (on `Note`) |
| `PersonRow` | `components/social/person-row.tsx` | `social/PersonRow.tsx` | Restyled (avatar 40, Layered row) |
| `RelationshipControl` | `components/social/relationship-actions.tsx` | `social/RelationshipControl.tsx` | Restyled; menu form ("Friends ▾", "Requested ▾") |
| `BetweenYou` | `components/social/between-you.tsx` | `social/BetweenYou.tsx` | New |
| `SendPicker` | `components/social/send-picker.tsx` + `/people/[username]/send` | `social/SendPickerScreen.tsx` | New |
| `CompactProfileBar` | — | `profile/CompactProfileBar.tsx` | New (iPhone only) |
| `Avatar` | `components/layered/avatar.tsx` | `ui/Avatar.tsx` | Gains `ring="accent"` and sizes 28 and 96 |

**Icon map additions** (`packages/shared/src/design/icons.ts`; Lucide canonical names, JavaScript only):

| Concept | Lucide | SF Symbol |
|---|---|---|
| `highlights` (Highlights tab; `trophy` stays `newBestSet`'s alone) | `star` | `star` |
| `workouts` (Workouts tab, structure kind) | `calendar-check` | `calendar.badge.checkmark` |
| `achievement` | `medal` | `medal` |
| `ownerOnly` (the owner note) | `eye-off` | `eye.slash` |
| `sharedTemplate` (template kind) | `copy` | `doc.on.doc` |
| `requested` | `clock` | `clock` |
| `blockedPerson` | `ban` | `nosign` |
| `personNotFound` | `user-x` | `person.crop.circle.badge.xmark` |
| `calendar` | `calendar` | `calendar` |
| `menuOpen` (the ▾ of a relationship menu) | `chevron-down` | `chevron.down` |

The gallery (`/dev/design-system`) gains `ProfileHeader`, `ProfileTabs`, `HighlightTile`, `WorkoutTile`, an `AchievementRow`, a `BetweenYou` row and the three notes, in both themes.

## 14. Visual acceptance and deviations from the boards

| Board | What B matches |
|---|---|
| `p3s-me-*` | Header with handle and lock, ProfileHeader with three counts, Edit profile and Find friends, the two rows with badges, the tabs with icons, the four best-set tiles with "New" |
| `p3s-meWorkouts-*` | The compact scrolled bar, the Workouts tab: month line with Calendar, three-column grid with dot rows |
| `p3w-mwYou-*` | Phone web You, the same as `p3s-me-*` above the five-tab bar |
| `p3w-dProfile-*` | Desktop: avatar 112, inline counts, three pills, tabs, four tiles in a row, BLOCKS list with tags, the side column's two cards and the owner note |
| `p3s-friends-*` | Friends: search, REQUESTS with Accept and ×, SENT with Cancel, FRIENDS rows |
| `p3w-dFriends-*` | Desktop list and profile, Find people pill, the selected row outline |
| `p3s-friend-*` | Friend profile: Friends ▾, Send a workout, BETWEEN YOU, the privacy line |
| `p3s-states-*` 1–7 | Every drawn state, with the word changes below |

**Deviations (recorded):**

1. **No glow on Send a workout** (`p3s-friend-*`, `p3w-dFriends-*` draw a blurred blue shadow). Solid fill, no shadow (OD-15).
2. **Request from a private profile** (frame 1): "Tess isn't in search. You can see this profile because Tess sent you a request." becomes "Tess wants to be friends. Accepting shares nothing about your training." The board's sentence would need a new field about another account's discoverability (RD-B-14).
3. **Request sent** (frame 2): the note "Nina accepts workouts from friends only." is dropped; the state shows the privacy line, and Send a workout stays enabled and secondary as the frame draws it. If Nina refuses workouts from you, the shipped "That person isn't accepting workouts from you." appears only after a send is confirmed. The board's sentence, or a disabled button, would reveal Nina's setting (RD-B-14, RD-B-42).
4. **Between you, your sends** (`p3s-friend-*`): "not opened" becomes "waiting", because Overload records no reads; your sends have no chevron, because the outbox has no detail screen (RD-B-15).
5. **Achievements** are not drawn on any board. OD-8 requires them; they sit under the tiles in Highlights as quiet rows (RD-B-8, RD-B-24).
6. **A machine's best set** adds the gym on its tile (owner-only), because a machine's best is per gym (A4). Design-system social rule 5 (no gym locations on social surfaces) governs what others see, not your own profile (RD-B-46).
7. **The handle line** drops the privacy line ("Hidden from search · Friends can send you workouts") that A2 put on the card; the board has none (RD-B-17).
8. **Names as written.** The boards shorten "Jordan Lee" to "Jordan" in "Block from Jordan" and "Jordan's training stays private." Overload has only the display name the person typed (or the username), so it uses that whole: "Block from Jordan Lee". It never guesses a first name (RD-B-21).

None changes an OD-2 detail.

## 15. Out of scope

- anything Phase C owns (visibility switches, friend stats, public profiles, `p3s-friendOptIn-*`, `p3s-states-*` frame 8);
- profile photos;
- feeds, following, comments, messaging, leaderboards, activity, "friends since";
- Pro records on the profile;
- changing Profile & privacy, Account details, Shared, or the share-link screens.

## 16. Plan placement and client scope

| Part | Capability | Client |
|---|---|---|
| Profile header, counts, rows | Free | Both |
| Highlights (best sets), achievements | Free | Both |
| Blocks, Workouts | Free | Both |
| Friends, Find people, friend profile, Between you, Send a workout | Free | Both |
| You badge | Free | iPhone (the web has it since A2) |

## 17. User guidance

- **Help** (`overload-help-content`):
  - new article `your-profile` ("What your profile shows"), topic Friends and sharing: the counts, Highlights, Blocks, Workouts, achievements, and that only you see them; deep link to You;
  - `what-friends-can-see`: adds "Your own profile shows your counts, best sets, blocks and workouts to you alone. Friends never see them.";
  - `add-friends`: steps follow the new rows ("Open **You** and tap **Friend requests**, or **Find friends**.");
  - `share-a-workout`: adds "You can also send from a friend's profile: tap **Send a workout**.";
  - `block-someone`: the step names the "···" menu on a profile;
  - `find-your-way-around`: You's description gains "your profile".
- **Tour** (`overload-onboarding`): no new step. The `you-profile` step's body becomes "Your profile, friends and everything shared with you live here. Only you see your highlights, blocks and workouts." Its anchor moves with the header (web `you-title`, iPhone `more-header`); `you-friends`/`more-friends` and `you-shared`/`more-shared` stay on the two rows.

  **Tour steps changed**

  | Step | Before | After |
  |---|---|---|
  | `you-profile` | "Your profile, your friends and everything shared with you live here." | "Your profile, friends and everything shared with you live here. Only you see your highlights, blocks and workouts." |

- **Release note** (not significant): "Your profile, and friends in one place" — "You now opens on your profile: your workouts, friends and goals reached, your best sets, blocks and workouts, all seen only by you. Friends shows requests and friends together, and a friend's profile shows what you've shared with each other. Friends still never see your training."

## 18. Mobile design

| Web | iPhone |
|---|---|
| Header row in the page | In-screen header (tab root), 44 pt "?" and gear capsules |
| Tabs as a `tablist`, URL state (`?tab=`) | `ProfileTabs` in component state; the selected tab survives a push and pop |
| Desktop side column | The rows card under the header |
| `/people/find` | `more/people` (shipped route) |
| `/people/[username]/send` (desktop: in the right pane) | `more/send-to/[username]` form sheet |
| No compact bar | `CompactProfileBar` on scroll |
| Badge on the sidebar and tab bar (A2) | `NativeTabs.Trigger.Badge` on You |
| Pull to refresh: — | Pull to refresh on You, Friends and the friend profile |

Haptics: light on a successful write, warning on a failure (shipped). Every iPhone change is JavaScript (SF Symbols are system glyphs; `NativeTabs.Trigger.Badge` is in the installed `expo-router`), so it ships by staging OTA with no new development build.
