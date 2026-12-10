# Overload 2.0 · B — Profile & Friends (pitch)

The owner's brief ([../program-brief.md](../program-brief.md) §7, "Social Profile and Friends redesign", and §11 Phase B: "Existing social capabilities plus owner-only training profile data") is the pitch. This page expands it from the brief, the binding decisions in [../README.md](../README.md) (OD-2, OD-4, OD-5, OD-8, OD-9, OD-11, OD-15, RD-6, RD-9) and the approved [phase-3-architecture.md](../phase-3-architecture.md) (§3.2 You, §3.5 desktop, §4 the feature-location map, §7 Profile and Friends, §9 Free and Pro, §13 Phase B1 and B2). Nothing else.

**Folder:** `docs/pitches/overload-2-0/o2-b-profile-friends/`. **Linear:** milestone "Overload 2.0 — B Profile & Friends" (the workspace is at its free-plan issue limit, so there is no issue; commits cite "(O2-B)"). **Client scope:** both (web phone, tablet and desktop; iPhone), plus the mobile API. **Capability:** Free, every part (§5). **Migrations:** none (spec RD-B-1). **Billing:** no change.

## 1. Problem

A2 turned the You tab into a profile-shaped page, but only from the fields 27B already stored: a placeholder avatar, a name, a handle, a bio, two rows and a note. Everything the approved boards put under that header is missing.

- **Your own profile says nothing about your training.** The boards (`p3s-me-*`, `p3s-meWorkouts-*`, `p3w-dProfile-*`) show three counts (Workouts, Friends, Goals reached), then Highlights, Blocks and Workouts. OD-8 adds records and achievements. None of it exists. The lifter's best sets live four taps away in History → Exercises, their blocks in Plan → Plan library, and there is no "how far have I come" view anywhere.
- **Friends is a 27B list page.** `/people` on the web and More → Friends on iPhone predate the Layered system. The web page is still shadcn-default (`text-muted-foreground`, outline buttons), search sits inline above the requests, and the desktop has no list-and-profile layout (`p3w-dFriends-*`).
- **A friend's profile is a name and two buttons.** It shows nothing of what the two of you have already shared, although both inboxes hold it. Sending a workout to that person means leaving the profile, finding the workout and picking them again (27B RD-44).
- **The privacy states are uneven.** The states board (`p3s-states-*`) draws seven relationship states that exist today. Only some are drawn on either client, in older styles, and the "not found" sameness rule is the only one with a test on both.
- **The iPhone You tab has no badge.** Architecture §3.1 moved the web's People and Shared badges into one You badge. The web has it (A2); the iPhone does not.

## 2. Appetite

One slice in seven reviewable pull requests (spec §16):

1. shared words, selectors, contracts and icons (no UI);
2. the owner-only server reads, the one new endpoint and the isolation suite;
3. web You profile;
4. web Friends and friend profile;
5. iPhone You profile and the You badge;
6. iPhone Friends and friend profile;
7. guidance and the final visual review.

If it grows, cut first:

- the iPhone compact header on scroll (the large header simply scrolls away);
- "Show earlier months" in the Workouts grid (the current month and the Calendar link remain);
- block-finished achievements (the workout and goal milestones remain).

Cut none of these:

- the counts, Highlights, Blocks and Workouts on your own profile;
- the friend profile showing only name, username, bio, friend controls and "Between you";
- every relationship state of `p3s-states-*` that exists today, with not-found sameness;
- the adversarial isolation tests (a friend reads none of your counts, records or workouts through any path).

## 3. In scope

1. **Your profile (owner-only, both clients).**
   - The profile header of `p3s-me-*` and `p3w-dProfile-*`: placeholder avatar, three counts (Workouts, Friends, Goals reached), display name, `@username` with a lock and "Private profile" when hidden from search, bio, Edit profile and Find friends (and Privacy on desktop).
   - The Friend requests and Shared with you rows (desktop: the right column's request and inbox cards).
   - Three tabs: **Highlights** (best sets per lift, then achievements), **Blocks** (active, drafts, archived) and **Workouts** (a grid of finished workouts by month).
   - **Records:** a lift's best set, the Free record History → Exercises already shows. **Achievements:** quiet milestones computed on read (first workout, workout counts, each goal reached, each block trained to its final week).
   - The standing note: "Only you see Highlights, Blocks and Workouts. Friends see your name, username and bio."
2. **Friends (both clients).** One list: search your friends, Requests (Accept, Decline), Sent (Cancel), Friends, Blocked accounts, and Find people behind the add button (`p3s-friends-*`). Desktop is list and profile (`p3w-dFriends-*`).
3. **A friend's profile (both clients).** Name (display name and username, never first or last name), relationship, bio, the friend controls (Friends ▾ with Remove friend and Block; Accept and Decline; Requested ▾ with Cancel; Unblock; Add friend), **Send a workout**, **Between you** (the invitations the two of you exchanged, from your own inbox and outbox) and the privacy line (`p3s-friend-*`).
4. **Every relationship state that exists today** (`p3s-states-*`, frames 1 to 7): a request from a private profile, request sent, you blocked someone, not found, no friends yet, Find people, Profile & privacy.
5. **The iPhone You badge** (incoming requests plus pending invitations, the counts the server already returns).
6. **One new owner-only read** (`GET /me/profile-summary`) and two optional fields on an existing one (`GET /history/calendar`). Everything else reuses shipped endpoints. Old app builds are unaffected.
7. **Tests:** the owner-only reads, the API additions, and an adversarial sweep proving that a friend, a requester and a stranger read none of the owner's counts, records, achievements, blocks or workouts through any endpoint.
8. **User guidance:** help articles, one tour sentence and a release note (spec §15, design §17).

## 4. Out of scope, and who owns it

| Not here | Owner |
|---|---|
| Granular visibility (Only me / Friends / Public), any switch that shows a friend your stats, highlights, block name or workout count, the friend count visible to others, public profiles | **C** (OD-9, README RD-9). `p3s-friendOptIn-*` and the eighth frame of `p3s-states-*` ("Profile highlights (proposed)") are not built |
| Any new field about another account in any response | **C**, with its privacy spec and security review |
| Profile photos | **Not approved** (OD-9). Placeholder avatars only |
| A feed, following, likes, comments, messaging, leaderboards, activity streams, "friends since" | **Never** (CLAUDE.md product boundaries; architecture §7.3) |
| Streaks, badges as gamification, confetti, "N to go" nudges | **Never** (`overload-ui-design` Avoid list) |
| Pro records (best e1RM, rep records, trends) on the profile | Stay on the exercise page under their shipped gates; the profile links there |
| A migration, a stored count, a stored achievement or a stored best set | **Never** (second invariant: derived values are computed on read) |
| Changing Profile & privacy, Account details, the Shared inbox or share links | Shipped (27B, 27C, A2, A4). B links to them |
| The landing page | **D** |

## 5. Capability gating

| Feature | Gate |
|---|---|
| Profile header, counts, Highlights (best sets), achievements, Blocks, Workouts grid | Free (the lifter's own logged data; architecture §9: "Best set" is Free) |
| Friends, friend profiles, Between you, Send a workout, the You badge | Free (architecture §9: "sharing, friends: Free") |
| Best e1RM, rep records, trends | Unchanged: `e1rm_trends` and `exercise_history_intelligence`, on the exercise page only |

The profile reads no Pro value, so it makes no plan check and has no locked or plan-unknown state (A6's rules hold trivially).

## 6. No-gos

- No account reads another account's training data, counts, records, achievements, blocks, workouts, goals or gyms, by any path. A friend profile response is byte-for-byte the shipped `ProfileDto`.
- No new field about another account in any response, including their discoverability or their "who can send me workouts" choice.
- No legal names on social surfaces; no gym on another person's anything.
- No stored derived value, no migration, no new table.
- No Pro value on the profile; no price, purchase link or purchase word on iPhone.
- No glow (OD-15), no literal colours, no unmapped icon, no photo.
- No Production, no `main`, no Production OTA, no TestFlight.
