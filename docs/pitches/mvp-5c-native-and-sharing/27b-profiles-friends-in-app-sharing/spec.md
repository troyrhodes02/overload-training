# Pitch 27B — Profiles, Friends & In-App Sharing — Technical Spec

Inputs: `pitch.md`, `design.md`, and `preview.tsx` in this folder; Pitch 27A's `spec.md` (27A RD-1..RD-30 stay binding except where an RD below says it supersedes one); `CLAUDE.md`; and the PRD, Architecture Doc, and Pitch Roadmap as amended for 27B. Web paths are relative to `apps/web/`.

## 1. Relationship to 27A and the button chore

| Piece | Owner | 27B |
| --- | --- | --- |
| Snapshot schema, parser, version hash | 27A (`@overload/shared/sharing/snapshot`, `lib/sharing/preview.ts`) | Reused; adds the `block` shape |
| Snapshot builders | 27A (`lib/sharing/snapshots.ts`) | Reused; adds `blockSnapshot` |
| Importers (template, structure) | 27A (`imports.ts`, `importSharedSession`, `prepareSharedWorkout`, `resolveSharedExercises`) | Reused as snapshot-in functions; adds `importSharedBlock` |
| Links, codes, expiry, revoke | 27A (`workout_shares`, `shares.ts`) | Reused; adds `kind = block` and `source_mesocycle_id` |
| Cross-account read of a share | 27A (`src/lib/data/workout-share-access.ts`) | Unchanged |
| Native buttons, header actions, text colors | Button chore (`Button`, `buttonAppearance`, `headerActions`, `primaryText`) | Every new native screen uses them |
| Profiles, search, friends, blocks, invitations | **New in 27B** | `src/lib/data/social-access.ts` (sanctioned) and `src/lib/social/*` |

## 2. Data model — migration `9v_profiles_friends_invitations` (additive)

```sql
CREATE TYPE "IncomingSharePolicy" AS ENUM ('anyone', 'friends', 'nobody');
CREATE TYPE "FriendshipStatus" AS ENUM ('pending', 'accepted');
CREATE TYPE "ShareInvitationStatus" AS ENUM ('pending', 'accepted', 'declined', 'withdrawn');
ALTER TYPE "WorkoutShareKind" ADD VALUE 'block';
ALTER TYPE "auth_throttle_action" ADD VALUE 'people_search';
ALTER TYPE "auth_throttle_action" ADD VALUE 'social_send';

ALTER TABLE "profiles"
  ADD COLUMN "display_name" text CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 40),
  ADD COLUMN "bio" text CHECK (bio IS NULL OR char_length(bio) BETWEEN 1 AND 160),
  ADD COLUMN "discoverable" boolean NOT NULL DEFAULT true,
  ADD COLUMN "incoming_shares" "IncomingSharePolicy" NOT NULL DEFAULT 'anyone';

ALTER TABLE "workout_shares" ADD COLUMN "source_mesocycle_id" uuid
  REFERENCES "mesocycles"("id") ON DELETE SET NULL;
-- the kind/source CHECK is recreated as text comparisons (an enum value added
-- in this transaction can't be referenced as a literal), one source per kind
CREATE UNIQUE INDEX "workout_shares_one_live_per_mesocycle" ON "workout_shares"("source_mesocycle_id")
  WHERE "revoked_at" IS NULL AND "source_mesocycle_id" IS NOT NULL;
-- + same-owner trigger workout_shares.source_mesocycle_id → mesocycles.user_id

CREATE TABLE "friendships" (            -- un-owned: one row per pair
  "id" uuid PRIMARY KEY, "user_low" uuid NOT NULL REFERENCES profiles RESTRICT,
  "user_high" uuid NOT NULL REFERENCES profiles RESTRICT, "requested_by" uuid NOT NULL,
  "status" "FriendshipStatus" NOT NULL DEFAULT 'pending',
  "created_at", "accepted_at" timestamptz NULL, "updated_at",
  CHECK (user_low < user_high), CHECK (requested_by IN (user_low, user_high)),
  UNIQUE (user_low, user_high));
CREATE INDEX ON friendships(user_high);

CREATE TABLE "user_blocks" (            -- owned by the blocker
  "id" uuid PRIMARY KEY, "user_id" uuid NOT NULL REFERENCES profiles RESTRICT,
  "blocked_user_id" uuid NOT NULL REFERENCES profiles RESTRICT, "created_at",
  CHECK (user_id <> blocked_user_id), UNIQUE (user_id, blocked_user_id));
CREATE INDEX ON user_blocks(blocked_user_id);

CREATE TABLE "share_invitations" (      -- owned by the sender
  "id" uuid PRIMARY KEY, "user_id" uuid NOT NULL REFERENCES profiles RESTRICT,
  "recipient_id" uuid NOT NULL REFERENCES profiles RESTRICT,
  "kind" "WorkoutShareKind" NOT NULL, "title" text NOT NULL CHECK (char_length BETWEEN 1 AND 80),
  "snapshot" jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  "source_id" uuid NULL,                -- the sender's own source row, never shown to the recipient
  "status" "ShareInvitationStatus" NOT NULL DEFAULT 'pending',
  "created_at", "responded_at" timestamptz NULL, "updated_at",
  CHECK (user_id <> recipient_id));
CREATE UNIQUE INDEX "share_invitations_one_pending" ON share_invitations(user_id, recipient_id, kind, source_id)
  WHERE status = 'pending' AND source_id IS NOT NULL;
CREATE INDEX ON share_invitations(recipient_id, status, created_at DESC);
CREATE INDEX ON share_invitations(user_id, created_at DESC);
```

- Row-level security is enabled on all three new tables, with no policies.
- The `user_id`-immutable trigger is on `user_blocks` and `share_invitations`.
- Prisma models are `Friendship`, `UserBlock`, and `ShareInvitation`, plus enums and the new `Profile` fields.
- `friendships` is un-owned. Like `AuthThrottle`, the scope layer refuses it, and it is reached only through the sanctioned module.
- `share_invitations.recipient_id` and `user_blocks.blocked_user_id` are the only columns in the schema that name another account. They are written and read only by the sanctioned module.

## 3. Shared package (`packages/shared`)

- **`enums.ts`:** `WORKOUT_SHARE_KINDS` gains `block`. New `INCOMING_SHARE_POLICIES`, `FRIENDSHIP_STATUSES`, and `SHARE_INVITATION_STATUSES`, each with a parity entry.
- **`sharing/snapshot.ts`:** adds `BlockSnapshot = { v: 1, kind: "block", title, lengthWeeks, deloadEveryWeeks, splitType, sessions: [{ name, dayOfWeek: 0..6 | null, exercises: SnapshotExercise[] }], cardio: [{ dayOfWeek, type, durationMin }] }`. The parser stays strict, and `canonicalSnapshot` handles it.
- **`sharing/limits.ts`:** adds `SHARE_BLOCK_MAX_SESSIONS = 14`, `SHARE_BLOCK_MAX_ENTRIES = 200`, and `SHARE_BLOCK_MAX_CARDIO = 21`.
- **`social/limits.ts`:**
  - `PEOPLE_QUERY_MIN = 3`, `PEOPLE_RESULTS_MAX = 10`;
  - `DISPLAY_NAME_MAX = 40`, `BIO_MAX = 160`;
  - `FRIEND_REQUESTS_PENDING_MAX = 50`, `INVITATIONS_PENDING_MAX = 50`.
- **`social/validate.ts`:** `parseSocialProfileInput` trims, turns empty into null, refuses control characters, and checks the lengths. It also checks `normalizeUsernameQuery`, which lowercases and keeps only `[a-z0-9_]` (the username alphabet).
- **`social/copy.ts`:** `SOCIAL_COPY` holds every message in design §5, plus `relationshipHint`, `invitationStatusLabel`, `kindLabel`, and `invitationSummaryLine`.
- **`sharing/copy.ts`:** `shareSheetMessage(url, code, kind)` gives `"Here's a workout from Overload:\n\n<url>\n\nCode: <code>"` ("a training block" for blocks). `SHARE_COPY.stopSharingHelp` explains Stop sharing.
- **`contracts/social.ts`:**

```ts
type Relationship = "self" | "none" | "friends" | "outgoing" | "incoming" | "blocked";
PersonDto = { username: string; displayName: string | null; relationship: Relationship };
ProfileDto = PersonDto & { bio: string | null; canSend: boolean };
MySocialDto = { username: string | null; displayName: string | null; bio: string | null;
  discoverable: boolean; incomingShares: "anyone" | "friends" | "nobody" };
PeopleSearchResponseDto = { results: PersonDto[] };
FriendsResponseDto = { friends: PersonDto[]; incoming: PersonDto[]; outgoing: PersonDto[]; blocked: PersonDto[] };
InvitationSummaryDto = { id: string; kind: WorkoutShareKindValue; title: string; summary: string;
  status: "pending" | "accepted" | "declined" | "withdrawn" | "unavailable";
  person: PersonDto; createdAt: string; respondedAt: string | null };
InvitationsResponseDto = { incoming: InvitationSummaryDto[]; outgoing: InvitationSummaryDto[] };
SocialCountsDto = { pendingInvitations: number; incomingRequests: number };
InvitationPreviewDto = SharePreviewDto-shaped body (27A) + { invitationId; from: PersonDto; status } and,
  for a block, block: { lengthWeeks; deloadEveryWeeks; sessions: [{ name; dayOfWeek; exercises: SharedExerciseDto[] }]; cardio };
AddSharedBlockResponseDto = { mesocycleId: string };
SendInvitationResponseDto = { invitation: InvitationSummaryDto; refreshed: boolean };
```

- **`contracts/sharing.ts`:** `SharePreviewDto` (live) gains optional `block` (additive). `ShareDto.kind` includes `block`.

## 4. The sanctioned module — `src/lib/data/social-access.ts`

This is the only code that reads or writes `friendships`, reads another account's `profiles` row, or touches `share_invitations` / `user_blocks` for the other side.
- Every function takes the acting `Account` and an optional scoped transaction (`AccountDb`), and runs raw SQL on it, as 27A's `workout-share-access.ts` does.
- Internal user ids never leave this module, except as an opaque `PersonRef` (`{ userId, username, displayName }`) to `src/lib/social/*`. Those modules never serialize it.
- **Visibility (`resolvePerson`):** a target is *visible* to the viewer when all of the following hold:
  - it exists;
  - it has a username;
  - it is active, not suspended;
  - it is not the viewer;
  - it hasn't blocked the viewer;
  - and either it is discoverable, or the two have a friendship row (pending or accepted), or the viewer blocked it.
  An invisible target is "not found".
- **`searchPeople(account, q)`:**
  - only discoverable, active accounts with a username;
  - matches `username LIKE q || '%'`, with `q` already restricted to the alphabet (no wildcards);
  - excludes self and blocks in either direction;
  - ordered exact match first, then by length, then alphabetically;
  - `LIMIT 10`.
- **Friendship ops** run under `SELECT … FOR UPDATE` of the pair row (or `INSERT … ON CONFLICT DO NOTHING` then lock):
  - `request(a → b)`:
    - b has a pending request to a: accept it;
    - already friends: no-op;
    - no row: insert pending (cap 50 outgoing).
  - `accept`: only the non-requester, pending → accepted.
  - `decline`: only the non-requester; deletes the row.
  - `cancel`: only the requester; deletes the pending row.
  - `remove`: either side; deletes the accepted row.
- **`block(a, b)`:** one transaction:
  - insert `user_blocks` (idempotent);
  - delete the pair's friendship row;
  - set pending invitations in both directions to `withdrawn`.
  `unblock` deletes the row.
- **Invitations:**
  - `createInvitation` inserts, or refreshes the pending duplicate (new snapshot, title, `updated_at`), with the cap.
  - `listInvitations` covers incoming, without blocked senders, and outgoing.
  - `lockInvitationForRecipient(id)` does `FOR UPDATE`, requires `recipient_id = acting`, and returns null otherwise.
  - `setInvitationStatus` transitions pending to accepted, declined, or withdrawn.
  - `withdrawInvitation` is sender only, and pending only.
- **`countsFor(account)`** returns pending invitations (eligible senders only) and incoming friend requests.
- **`deleteSocialRowsFor(account, tx)`:**
  - deletes friendships where either side is the account;
  - deletes blocks where either side is the account;
  - deletes invitations where the account is the recipient.
  The scoped deletion step removes the account's own sent invitations and blocks.

## 5. Services (`src/lib/social/*`, `src/lib/sharing/*`)

**Eligibility to send (`canSend`), checked at send, preview, and accept.** The recipient must be visible to the sender (§4), with no block in either direction, and its `incoming_shares` must allow the sender:
- `anyone`: allowed (visibility already requires discoverable or related);
- `friends`: requires an accepted friendship;
- `nobody`: never.

Failures are reported as:
- invisible: `not_found` "We couldn't find that person.";
- visible but the policy refuses: `forbidden_action` "That person isn't accepting workouts from you.".

At preview and accept, an ineligible invitation is reported `not_found` "This isn't available anymore." and the inbox hides it.

**Profiles (`lib/social/profiles.ts`):**
- `getMySocial` and `updateMySocial` go through the scoped client's own `profile`, with a username shown read-only. Username changes stay in the existing Settings/Profile path.
- `getProfile(account, username)` returns a `ProfileDto` built from the sanctioned resolver.

**Search** throttles `people_search` (30 a minute per account; a 429 `rate_limited`) before querying. A query under 3 characters returns `{ results: [] }` without querying.

**Friends:** `sendFriendRequest`, `acceptFriendRequest`, `declineFriendRequest`, `cancelFriendRequest`, `removeFriend`, `listFriends`, `blockPerson`, and `unblockPerson`.
- Sends (requests) throttle `social_send` (30 an hour per account).

**Invitations (`lib/social/invitations.ts`):**
- **`sendInvitation(account, { username, kind, sourceId })`:**
  1. Parse the source (27A `parseShareSource`, plus `block`).
  2. Throttle `social_send`.
  3. Run one transaction: build the snapshot with the 27A builders or `blockSnapshot`, check `canSend` and the cap, then insert or refresh.
- **`listInvitations`** and **`getInvitationPreview`** (recipient only). The preview reuses 27A's `getSharePreview` options (blocks, gyms, today, earliest date) and the version hash.
- **`acceptInvitation(account, id, input)`:** one transaction.
  1. Lock the invitation (recipient only).
  2. Require pending, else `conflict` "You already added this." / "This was withdrawn." / "You declined this.".
  3. Check `canSend(sender → acting)`.
  4. Parse the snapshot and check its version.
  5. Run the kind's importer: template → `importSharedSession`; structure → `prepareSharedWorkout`; block → `importSharedBlock`.
  6. Set accepted.

  A unique-violation retry runs the whole transaction again. Responses are 27A's import DTOs, or `AddSharedBlockResponseDto`.
- **`declineInvitation`** (recipient, pending only) and **`withdrawInvitation`** (sender, pending only). Both are idempotent for their own terminal state.

**Block snapshot (`lib/sharing/snapshots.ts` → `blockSnapshot(db, mesocycleId)`):**
- Covers the sender's mesocycle (any status): sessions ordered by day (null last), then position; each session's exercises in order with sets and rep range, as the 27A exercise ref; and planned cardio.
- Refused when it has no session with an exercise, or exceeds the limits.
- Never reads logged rows, baselines, gyms, or dates (`startDate` is omitted).

**Block import (`lib/plan/sessions.ts` → `importSharedBlock(account, { snapshot }, tx)`):**
1. Resolve the distinct exercise refs once (dedupe by `shareRefKey`, then `resolveSharedExercises`).
2. `createMesocycle` (a draft; name, length, deload cadence, and split type from the snapshot; no start date).
3. Create each session (day validated, duplicate days refused), with `plannedExerciseCopies`.
4. Add each planned cardio row through the existing validated path.

It never activates the draft and never touches another block. Imported rows reference only the account's own rows and library exercises.

**Links for blocks:**
- `shareWorkout` accepts `{ kind: "block", mesocycleId }`, with one live share per block.
- `getSharePreview` renders a block.
- `addSharedBlock(account, { code, version })` imports by link (`POST /v1/shared/{code}/block`, and the web action).

## 6. Mobile API (additive within v1)

Every route goes through `mobileRoute` (bearer, suspension, version gate, the account rate limit), plus the throttles above.

| Method | Path | Body or query | Answer |
| --- | --- | --- | --- |
| GET | `/v1/me/social` | — | `MySocialDto` |
| PATCH | `/v1/me/social` | `{ displayName?, bio?, discoverable?, incomingShares? }` | `MySocialDto` |
| GET | `/v1/people` | `?q=` | `PeopleSearchResponseDto` |
| GET | `/v1/people/{username}` | — | `ProfileDto` / 404 |
| GET | `/v1/friends` | — | `FriendsResponseDto` |
| POST | `/v1/friends` | `{ username }` (a request; accepts a reverse request) | `{ person: PersonDto }` |
| POST | `/v1/friends/{username}/accept` | — | `{ person }` |
| POST | `/v1/friends/{username}/decline` | — | `{ person }` |
| DELETE | `/v1/friends/{username}` | — (cancels an outgoing request, or removes a friend) | `{ person }` |
| POST | `/v1/blocks` | `{ username }` | `{ person }` |
| DELETE | `/v1/blocks/{username}` | — | `{ person }` |
| GET | `/v1/social/counts` | — | `SocialCountsDto` |
| POST | `/v1/invitations` | `{ username, kind, sourceId }` | `SendInvitationResponseDto` (201, or 200 when refreshed) |
| GET | `/v1/invitations` | — | `InvitationsResponseDto` |
| GET | `/v1/invitations/{id}` | — | `InvitationPreviewDto` / 404 |
| POST | `/v1/invitations/{id}/accept` | 27A plan or record input, or `{ version }` for a block; `Idempotency-Key` | the kind's import response |
| POST | `/v1/invitations/{id}/decline` | — | `{ invitation }` |
| DELETE | `/v1/invitations/{id}` | — (withdraw) | `{ invitation }` |
| POST | `/v1/shared/{code}/block` | `{ version }`; `Idempotency-Key` | `AddSharedBlockResponseDto` |

- `POST /v1/shares` accepts `{ kind: "block", mesocycleId }`.
- Usernames in paths go through `normalizeUsernameQuery`, which must equal the full input.
- Invitation ids must be UUIDs, and a malformed one is a 404.
- Responses never include user ids, emails, first or last names, or source ids.
- No existing response changes shape (TestFlight 1.0.0 (2) uses none of these routes).

## 7. Web

- **Nav (`components/shell/nav-items.ts`):** the account group gains "People" (`/people`, `Users`) and "Shared with me" (`/shared`, `Inbox`), with a count from `countsFor`.
- **Pages:**
  - `(app)/people/page.tsx` (W1), `people/[username]/page.tsx` (W2), and `people/blocked/page.tsx`;
  - `(app)/shared/page.tsx` (W5, tabs) and `shared/[id]/page.tsx` (W6);
  - Settings gets the "Profile & privacy" section (W3);
  - 27A's `/share/[code]` renders blocks.
- **Server actions:**
  - `(app)/people/actions.ts`: search (returns DTOs to the client island), friend and block actions;
  - `(app)/shared/actions.ts`: send, accept, decline, withdraw;
  - `(app)/settings/actions.ts`: `updateSocialAction`.

  Accept reuses `withIdempotency` with the mobile scope (27A RD pattern) and a per-form key.
- **Components (`components/social/*`):**
  - `person-row`, `people-search` (a client island with a debounced server action), `relationship-actions`, `privacy-form` (adds shadcn `switch.tsx` on the existing `radix-ui` dependency);
  - `send-in-overload` (the recipient step inside the share dialog), `invitation-list`, `block-preview`, `accept-block-form`.
- **27A's `ShareWorkoutButton`:** becomes the three-action dialog (W4).
  - Copy link uses `navigator.clipboard.writeText(url)` with a polite live region.
  - Share via… uses `navigator.share({ text })` when present, else copies the message.
- **Plan page:** block header → Share block.

## 8. iPhone

- **API hooks:** `src/api/social.ts` (TanStack Query; keys under `["social", …]`, invalidated on every write).
- **Screens:** `src/social/*`:
  - `MyProfileScreen` (N2), `FindPeopleScreen` (N3), `PersonScreen` (N4), `FriendsScreen` (N5);
  - `SendInOverloadScreen` (N6), `InvitationsScreen` (N7), `InvitationScreen` (N8);
  - `AddSharedBlock` (inside N8 and 27A's `SharedWorkoutScreen` for block links).
- **Routes:** `(tabs)/more/{profile-social,people,person/[username],friends,shared-with-me}.tsx`, `share-send.tsx` (a modal sibling of `share-workout`), and `invitation/[id]/{index,plan,workout}.tsx`.
- **More:** the "People & sharing" group, with counts from `/v1/social/counts`.
- **27A `ShareWorkoutScreen`:** the three actions. `src/sharing/clipboard.ts` wraps react-native's core `Clipboard.setString` (RD-34). `AccessibilityInfo.announceForAccessibility("Link copied")` announces the copy.
- **Plan:** a block's screen gets Share in the header via `headerActions`.
- **Every button** is the shared `Button`. Text actions use `variant="text"` (`primaryText`), destructive ones `destructive-text`, and no screen sets a button color.
- The runtime fingerprint must not change: no new native module, no `package.json` script edit, no `tokens.ts` edit.

## 9. Account deletion and export

- **Deletion:** `ACCOUNT_DELETION_ORDER` gains `ShareInvitation` and `UserBlock` (the account's own, first). `deleteAccount` calls `deleteSocialRowsFor` inside the same transaction, before the scoped steps.
- **Export:** adds `social` (`displayName`, `bio`, `discoverable`, `incomingShares`), `friends` (usernames and since-dates), `blocked` (usernames), and `invitations` (sent and received: kind, title, status, dates, the other username). Snapshots are omitted.

## 10. Security notes

- Identity is always the session or bearer account; usernames select a *target*, never the actor.
- Enumeration is bounded:
  - 3-character prefix minimum and 10 results;
  - 30 searches a minute;
  - one neutral not-found for missing, hidden, suspended, and blocking accounts;
  - no ids in responses.
- Spam is limited by `social_send` at 30 an hour, the 50-pending caps, blocks, and the recipient's policy.
- Races:
  - one pair row (`UNIQUE(user_low, user_high)`) with `FOR UPDATE`;
  - the one-pending invitation index;
  - accept and withdraw serialize on the invitation row lock;
  - imports are atomic with the status change.
- Logs carry no usernames, titles, or bodies, only error classes.

## 11. Tests

- **Unit:** the shared parsers and validators (block snapshot, social input, username query); copy (the share message); web guards (raw SQL only in `src/lib/data`, social tables only in the sanctioned module); the registries (account scope, export, deletion order, owned tables, mobile endpoints).
- **Integration** (`tests/integration/social.int.test.ts`, `invitations.int.test.ts`, `block-sharing.int.test.ts`, `isolation/social.int.test.ts`, `mobile-social.int.test.ts`): the 26 required cases in the run prompt §16, including:
  - visibility, search, the friendship lifecycle, simultaneous requests, and block side effects;
  - the policy matrix;
  - recipient-only preview and accept;
  - withdraw against accept, double accept, and an accepted copy surviving withdraw and link revoke;
  - block import as a draft, distinct custom exercises, the active block unchanged, independent edits;
  - 27A links still working;
  - empty performance fields;
  - account deletion of both sides;
  - export.
- **Native:** screen tests for N2–N9 (queries mocked); Copy link calls the clipboard with the URL only; the share message; button-contrast guard tests still green.

## 12. Acceptance criteria

The pitch §9 definition of done, plus the run prompt §16 cases 1–26.

## 13. Out of scope

Everything in pitch §5.

## Resolved Decisions

The owner pre-resolved RD-1 to RD-20 in the run prompt of 2026-11-28 (authority: the owner).

| RD | Decision |
| --- | --- |
| RD-1 | In-app sharing (**Send in Overload**) is primary; links remain. |
| RD-2 | Friends are optional; sending to a non-friend follows the recipient's settings. |
| RD-3 | Profiles show username, optional display name, optional bio, and the relationship actions only. |
| RD-4 | The existing `Profile.username` is the identity; no new identity model. |
| RD-5 | Lightweight friends: request, accept, decline, cancel, remove. Friendship grants no data access. |
| RD-6 | Privacy: discoverability, an incoming-share preference (anyone, friends, nobody), blocking. Blocks stop requests and sends. |
| RD-7 | Three scopes: template, completed-workout structure, whole block. |
| RD-8 | Imports are independent and owned by the recipient. |
| RD-9 | A block imports as a new draft and never activates or overwrites. |
| RD-10 | Custom exercises are resolved or created under the recipient. |
| RD-11 | No performance copying; structure shares start empty. |
| RD-12 | Receiving changes nothing; importing needs explicit acceptance. |
| RD-13 | A sender can withdraw a pending invitation; accepted copies are unaffected. |
| RD-14 | Link revocation stops future imports only. |
| RD-15 | Resharing an imported copy is ordinary sharing; no authorship claims. |
| RD-16 | Free. |
| RD-17 | Web and native parity. |
| RD-18 | No feed, comments, likes, messaging, follower counts, or leaderboards. |
| RD-19 | New native buttons use the button chore's components and colors. |
| RD-20 | Staging only. |

Decided in this run:

| RD | Decision | Rationale (authority) |
| --- | --- | --- |
| RD-21 | `discoverable` defaults to **true**; search is a 3-character username prefix, 10 results, 30 a minute. | Finding friends is the feature. Signup already reveals whether a username exists, so a discoverable username adds no new existence signal, and people can opt out (judgment; RD-6). |
| RD-22 | `incoming_shares` defaults to **anyone**, where "anyone" still means someone who can see you. | RD-2 makes friendship optional; blocks, caps, and throttles bound spam (judgment). |
| RD-23 | Social data lives in an un-owned `friendships` table (one row per pair), an owned `user_blocks`, and a sender-owned `share_invitations`, all reached through one sanctioned module, `src/lib/data/social-access.ts`. | Mirrors 27A's single cross-account reader. One pair row makes simultaneous requests deterministic (CLAUDE.md first invariant; 27A RD pattern). |
| RD-24 | The username is the only public handle; user ids never leave the server. Relationships are keyed by user id, so they survive a username change; turning off discoverability keeps existing friends and pending requests. | No private ids in responses (prompt §8). |
| RD-25 | An invitation carries its own frozen snapshot rather than pointing at a `WorkoutShare`. Sending the same source to the same person again refreshes the pending copy. | Keeps Withdraw and Stop sharing independent (RD-13 and RD-14), and keeps a link refresh from changing what someone is about to accept (27A RD-18 pattern). |
| RD-26 | A request to someone who already sent you one accepts it. Concurrent requests resolve on the pair row's unique key and lock. | Deterministic (prompt §9). |
| RD-27 | Declining or cancelling a request deletes it; nothing records a decline. | A minimal social footprint; blocks handle abuse (judgment). |
| RD-28 | Caps: 50 pending outgoing requests and 50 pending outgoing invitations. Block snapshots: at most 14 sessions, 200 exercise entries, 21 cardio rows. | Bounds spam and payload size (judgment; 27A RD-19 style). |
| RD-29 | Neutral refusals: missing, hidden, suspended, and blocking accounts all answer "We couldn't find that person." Only a visible person's policy refusal is named. | Anti-enumeration (prompt §8, §15). |
| RD-30 | Accepting is idempotent twice over: the status changes under `FOR UPDATE` in the import's transaction (a second accept is a `conflict`), and an `Idempotency-Key` replays the stored answer for a client retry. | 27A pattern (CLAUDE.md mobile API rules). |
| RD-31 | Privacy is re-checked when an invitation is acted on: a later block or a stricter `incoming_shares` hides pending invitations and refuses their preview and accept. | Prompt §10. |
| RD-32 | A block import copies the name, length, deload cadence, split type, sessions with days, exercises with sets and rep ranges, and planned cardio. It never copies the start date, status, gyms, or logged data. | RD-9 and RD-11 (the plan-structure-only rule). |
| RD-33 | Blocks can also be shared by link (`kind = block`, `source_mesocycle_id`, one live link per block). | Prompt §11 and §13 (all three actions on every share). |
| RD-34 | **Supersedes 27A RD-30.** Copy link on the iPhone uses React Native core's `Clipboard` (its native module ships in every build), so no new native dependency is needed and the runtime is unchanged. The web uses `navigator.clipboard`. | Prompt §13; native runtime rule (21e RD-17). |
| RD-35 | The share message puts the intro, the URL, and the code on separate lines with a blank line between each. The URL comes from the server's configured `APP_URL`, as in 27A. | Prompt §13. |
| RD-36 | Navigation: web account-group items with a count; iPhone More's "People & sharing" group with counts. No tab-bar badge or new tab. | Prompt §14; design §1. |
| RD-37 | A block ends the friendship or request and withdraws pending invitations both ways, all in one transaction. | RD-6 (blocking overrides). |
| RD-38 | Deleting an account removes every social row on both sides; invitations it sent disappear from inboxes. Copies already accepted stay with their owners. | CLAUDE.md account deletion; RD-8. |
| RD-39 | A suspended account is invisible: not searchable, not openable, not a recipient. Its pending invitations stay hidden from recipients. | Admin suspension semantics (CLAUDE.md). |
| RD-40 | Display name and bio are public fields typed by the account owner, separate from first and last name (which stay private: "never show another account's name"). | CLAUDE.md personal data. |
| RD-41 | Linear is at the free-plan issue limit: a milestone only, with workstreams tracked in this folder's runbook. | 27A RD-29. |
| RD-42 | The web adds shadcn `switch` on the existing `radix-ui` package. Cards use the app's existing card classes. No new dependency. | CLAUDE.md stack rule. |
| RD-43 | The backdated-baseline question from 27A stays a separate owner decision. 27B doesn't change it. | Prompt §12. |
| RD-44 | Sending starts from the workout or block (Share → Send in Overload). A profile has no "Send a workout" picker. | Keeps one send path with the snapshot built from the source the sender is looking at; the owner's flow (prompt §4, §20) starts there (judgment; supersedes design W2/N4 "Send a workout"). |
| RD-45 | On the iPhone, an accepted block ends on a confirmation with Open Plan: the native plan is read-only, and the draft is finished and started on the web. | Mobile parity rule (CLAUDE.md: the plan builder is web-only for now). |

## Open Questions

None blocking. The owner may revisit the RD-21 and RD-22 defaults after beta feedback.
