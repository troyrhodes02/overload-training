# Overload 2.0 · B — Profile & Friends (spec)

**Version:** 0.1 (draft, 2026-12-10)
**Status:** Docs in review. No implementation has started. Production promotion is part of Overload 2.0 and needs separate owner approval.
**Linear:** milestone "Overload 2.0 — B Profile & Friends" in project Overload V1. The workspace is at its free-plan issue limit, so no issue exists; the milestone description tracks progress and commits cite "(O2-B)".
**Pitch:** [pitch.md](pitch.md). **Design:** [design.md](design.md). **UI preview:** [preview.tsx](preview.tsx) (the visual contract; read it before any UI ticket).
**Program:**

- [../README.md](../README.md) (OD-2, OD-4, OD-5, OD-8, OD-9, OD-11, OD-15, RD-6, RD-9);
- [../phase-3-architecture.md](../phase-3-architecture.md) §3.1, §3.2, §3.5, §4, §7, §9 and §13 (B1, B2);
- the A1 contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md) §3, §4, §5, §6, §7, §8, §9 and §13;
- the shipped social specs it builds on: Pitch 27B (profiles, friends, invitations), Pitch 27C (private by default, `privacy_chosen_at`), A2 (You header, navigation), A4 (History → Exercises, new-best-set facts), A5 (help catalogue, tours), A6 (fail-closed and iPhone purchase words).

**Client scope:** both (web phone, tablet and desktop; iPhone), plus the mobile API.
**Capabilities:** Free, every part. No Pro value is read by the profile. Pro records stay on the exercise page under `e1rm_trends` and `exercise_history_intelligence`, unchanged.
**Migrations:** none (RD-B-1). **Billing:** no change. **Server rules unchanged:** `computeEntitlement`, every gate, `requireCapability`, `resolvePerson`, `eligibleToSend`, `searchPeople`, every friend, block and invitation write.

## 1. Summary

B makes You your profile and Friends one place, on the web and iPhone:

- **Your profile, owner-only.** Three counts (Workouts, Friends, Goals reached), Highlights (best sets per lift, then achievements), Blocks and a Workouts grid, all computed on read from the acting account's own rows and served only to it.
- **Friends.** One list with search, requests, sent requests, friends and blocked accounts; Find people on its own screen; desktop list and profile.
- **A friend's profile.** The shipped public fields (display name, username, bio), the controls the relationship allows, Send a workout, and **Between you**: the invitations the two accounts exchanged, read from the viewer's own inbox and outbox.
- **No new exposure.** No field about another account is added to any response. Friendship still reveals nothing. Phase C owns every change to that.

One new endpoint (`GET /me/profile-summary`) and two optional fields on `GET /history/calendar`. Everything else reuses shipped endpoints, so installed builds 1.0.0 (2) to (5) are unaffected.

## 2. Problem

See [pitch.md](pitch.md) §1. In short: You is a profile in shape only; Friends and the friend profile are 27B pages in older styles; a friend's profile shows nothing you already share; the iPhone has no You badge.

## 3. Scope and non-scope

**In scope:** pitch §3. **Out of scope:** pitch §4. The boundary with Phase C:

| B builds | C owns |
|---|---|
| Your own counts, best sets, achievements, blocks and workouts, shown to you | Any of those shown to anyone else |
| A friend's profile from the shipped `ProfileDto` | Any new field in `ProfileDto`, `PersonDto` or any other response about another account |
| "Private profile" from your own `discoverable` | Only me / Friends / Public, and every per-category switch |
| The relationship states that exist today (`p3s-states-*` 1–7) | `p3s-states-*` frame 8 and `p3s-friendOptIn-*` |
| Nothing about photos | Photos are not approved at all (OD-9) |

## 4. What exists (the deltas start here)

| Area | Code | Shipped behaviour |
|---|---|---|
| You (web) | `apps/web/src/app/(app)/you/page.tsx` | A2 tier-1 page: `getMySocial`, `getSocialCounts`; avatar, name, handle, bio, privacy line, Edit profile, Find friends, two rows, owner note |
| You (iPhone) | `apps/mobile/src/app/(tabs)/more/index.tsx` | The same from `useMe`, `useMySocial`, `useSocialCounts`; tour anchors `more-header`, `more-friends`, `more-shared`, `more-help`, `more-settings` |
| Friends (web) | `app/(app)/people/page.tsx`, `people/[username]/page.tsx`, `people/blocked/page.tsx`, `components/social/*` | 27B W1/W2 pages, shadcn defaults |
| Friends (iPhone) | `social/FriendsScreen.tsx`, `PersonScreen.tsx`, `FindPeopleScreen.tsx`, routes `more/friends`, `more/people`, `more/person/[username]` | 27B N3, N4, N5 |
| Social module | `apps/web/src/lib/data/social-access.ts` | The only reader of another account's profile fields and of `friendships`, `user_blocks` and the other side of `share_invitations`; touches no training table |
| Social service | `apps/web/src/lib/social/{profiles,friends,invitations,shared}.ts` | `getMySocial`, `getProfile`, `findPeople`, `listFriends`, relationship writes, `listInvitations`, `sendInvitation`, `getSocialCounts` |
| Best sets | `apps/web/src/lib/progression/logged-exercise-list.ts` | `listLoggedExercises(account, { calls })`: per lift `bestSet`, `newBest`, `kind`, `isArchived`, `lastIso`, `machine`; Free values only; `calls: false` reads no Pro value (pinned to two importers by `plan-check.test.ts`) |
| Month calendar | `apps/web/src/lib/logging/history-month.ts` | `getHistoryMonth`; `addContext` adds `gymName` and `exerciseCount` |
| Week facts | `apps/web/src/lib/logging/history-week.ts` | `historyRowFacts`: `workingSetCount` via `splitWorkingSets` |
| Plan library | `apps/web/src/lib/api/mobile/plan-library.ts`, `lib/plan/queries.ts` | `PlanLibraryDto`: active, drafts, archived `MesocycleSummaryDto` |
| Contracts | `packages/shared/src/contracts/social.ts`, `history.ts`, `exercise-history.ts`, `plan.ts` | As shipped |
| Words | `packages/shared/src/social/{copy,you}.ts` | `SOCIAL_COPY`, `YOU_COPY`, `privacyLine` |
| Mobile API | `/me/social`, `/social/counts`, `/friends`, `/friends/{u}` (+ `accept`, `decline`), `/blocks/{u}`, `/people`, `/people/{u}`, `/invitations` (+ `{id}`, `accept`, `decline`), `/history/exercises`, `/history/calendar`, `/mesocycles`, `/plan`, `/goals/history` | Each covered by `tests/integration/isolation/mobile-api.int.test.ts` |
| iPhone tab bar | `apps/mobile/src/app/(tabs)/_layout.tsx` | `NativeTabs`, no badge. `NativeTabs.Trigger.Badge` exists in the installed `expo-router` ~58.0 |

## 5. Core concepts

- **Owner-only read.** A read whose every row belongs to the acting account, run on `account.db` (or, for the friend count, inside `social-access.ts` with `account.userId` as the only actor), and whose result is served only to that account's session or bearer token.
- **Profile summary.** The counts and achievements of the acting account, plus finished workouts per block: one new DTO, computed on every read.
- **Highlights.** Up to four best-set tiles chosen from the History → Exercises list by a pure, shared rule.
- **Between you.** The viewer's own invitations, both directions, whose other person is the profile's username: a client-side (iPhone) or render-time (web) filter of the shipped `listInvitations` answer.
- **Canary.** A distinctive value placed in one account's training data, which must appear in no response to any other account.

## 6. Data

### 6.1 Migration decision

**No migration** (RD-B-1). No table, column, index, enum value or stored value is added. Every number on the profile is computed on read from `logged_sessions`, `logged_exercises`, `logged_sets`, `goals`, `mesocycles`, `exercises`, `gyms`, `friendships`, `user_blocks` and `profiles`. Achievements are not stored: CLAUDE.md's "Derived values are computed on read, never stored" covers them, and a stored achievement would drift from an edited history. No new owned model, so `ISOLATION_COVERAGE` gains no key, only a header note (§14.6).

### 6.2 Definitions (computed on read)

| Value | Definition |
|---|---|
| **Workouts** | Count of the account's `LoggedSession` rows with `status = complete`, planned and Wing-It alike. In-progress workouts and cardio logs do not count (RD-B-4) |
| **Friends** | Count of `friendships` with `status = accepted` that include the account, whose other person is active, has a username, and is not blocked either way: exactly the set `listRelationships(account).friends` returns (RD-B-4, RD-B-5) |
| **Goals reached** | Count of the account's `Goal` rows with `status = archived` and `archiveReason = completed` (RD-B-4) |
| **Best set (record)** | `LoggedExerciseListItemDto.bestSet`, unchanged: `recordPopulation` and `bestRecordSet` over the lift's logged sets, a machine's at its last gym (A4) |
| **New best** | `LoggedExerciseListItemDto.newBest`, unchanged (A4 `newBestOf`) |
| **First workout** | The first finished workout in training order: `scheduledFor` ascending, then `completedAt`, then `id` |
| **Workout milestone N** | For each N in `WORKOUT_MILESTONES = [10, 25, 50, 100, 250, 500, 1000]` with N ≤ Workouts: reached on the `scheduledFor` of the N-th finished workout in training order (RD-B-9) |
| **Goal reached** | Each completed goal: the exercise name (archived exercises included), target weight and reps, the gym for a machine goal, and the date of `archivedAt` in the account's time zone |
| **Block finished** | A block with status `active` or `archived` and a start date, where both hold: (1) the block is over, meaning it is `archived`, or its final day `startDate + 7·lengthWeeks − 1` is before today in the account's time zone; and (2) at least one finished workout (`mesocycleId` = the block) has a `scheduledFor` in the block's final week, `[startDate + 7·(lengthWeeks − 1), startDate + 7·lengthWeeks − 1]`. Its date is the latest such `scheduledFor`. An active block still in its final week is not finished yet (RD-B-9) |
| **Finished workouts per block** | Count of finished workouts per `mesocycleId` (Wing-It workouts have none) |
| **Working sets of a workout** | `splitWorkingSets(le.sets, le.plannedSets).workingSets.length` summed over its exercises, as `historyRowFacts` and the summary count (extras never count) |
| **Planned sets of a workout** | For a planned workout, the sum of its exercises' `plannedSets` (an exercise without one adds nothing); for Wing-It, null. A planned workout whose sum is 0 is treated as null by the tile |
| **Workout tile dots** | `workoutTile(working, planned)` (§7.5): with a plan, `min(12, max(working, planned))` dots, of which `min(working, dots)` are filled, so an A3b addition that takes working sets above planned fills every dot; with no plan (Wing-It, or a planned sum of 0), `min(12, working)` dots, all filled. Label: "{working} sets" when working ≤ planned or there is no plan, "{working} sets, {planned} planned" when working > planned (RD-B-47) |

Every computed value except one moves the moment history changes: editing, correcting or finishing a workout, archiving a block, or making or ending a friendship changes the next read. The exception is **Goals reached** and its achievements: goal completion is stored (status `archived`, `archiveReason = completed`, dated by `archivedAt`), never reverts when a set is later edited, and is written only when a goal is reconciled (`logSetAndReconcile`, `editLoggedSetAndReconcile`, Edit workout's one reconcile after commit, and the other shipped workflows). B reads that stored state; it never recomputes or re-dates a reached goal. Nothing is cached.

### 6.3 Reads

| Read | Where | Queries |
|---|---|---|
| Profile summary | `getProfileSummary(account)` (new, §8.1) | Three scoped reads, the shipped exercise list without calls, and one `social-access` count (RD-B-41) |
| Highlights | Inside the profile summary: `listLoggedExercises(account, { calls: false })` (shipped) + `selectHighlights` (new, shared), served as `ProfileSummaryDto.highlights` (RD-B-43) | Shipped list read |
| Blocks | Plan library (shipped) + `blockWorkouts` from the summary | Shipped |
| Workouts grid | `getHistoryMonth(account, month)` (shipped, two optional fields added, §8.3) | One extra column set in the existing `addContext` read |
| Inbox rows | `listFriends`, `listInvitations`, `getSocialCounts` (shipped) | Shipped |
| Friend profile | `getProfile(account, username)` (shipped, unchanged) | Shipped |
| Between you | `listInvitations(account)` (shipped) + `betweenYou` (new, shared) | Shipped |
| Send picker sources | the active block's sessions, recent finished workouts, the plan library (shipped reads, §8.4) | Shipped |

## 7. Shared package (`packages/shared/src/`)

### 7.1 `profile/copy.ts` (new)

`PROFILE_COPY` holds every new word in design §6 and §8 (counts labels, "Private profile", row titles and zero subtitles, tab names, "All exercises", "Achievements", "Show all ({n})", the empty, error and Retry lines, the owner note in two parts, the privacy line, the incoming-request and blocked notes, Between you's words, the send picker's section titles and empty line, "Choose someone to see their profile."). Function forms take a display label (`personName(p)`, RD-B-21):

```ts
export function personName(p: { username: string; displayName: string | null }): string; // displayName ?? `@${username}`
export const PROFILE_COPY: {
  privacyLine: (name: string) => { strong: string; rest: string };
  incomingNote: (name: string) => string;
  blockedNote: (name: string) => { strong: string; rest: string };
  requestNames: (names: string[], total: number) => string; // "Tess Ng and Ben", "Tess Ng, Ben and 1 more"
  sharedNewest: (title: string, name: string) => string;   // "Hypertrophy Base from Jordan Lee"
  monthLine: (monthLabel: string, n: number) => string;    // "December · 4 workouts"
  showMonth: (monthName: string) => string;                // "Show November"
  /* …static strings… */
};
```

`YOU_COPY.ownerNote` is replaced by `PROFILE_COPY.ownerNote` (RD-B-18); `YOU_COPY.hiddenLabel` stays for the accessibility label ("Private profile, hidden from search"). The shipped `SOCIAL_COPY` lines are reused as they are: `notFound`, `notAccepting`, `removeFriendTitle`/`Body`, `blockTitle`/`Body`, `confirmBody`, `sent`, `sendCap`, `sendLimited`.

### 7.2 `profile/highlights.ts` (new, pure)

```ts
export const HIGHLIGHTS_MAX = 4;
export function selectHighlights(list: LoggedExerciseListItemDto[]): LoggedExerciseListItemDto[];
```

Keeps items with `bestSet !== null` and `!isArchived`; sorts by `newBest` (true first), then `kind` (`loaded`, `machine`, `bodyweight`), then `lastIso` descending, then `name` ascending (locale-independent `<`); returns the first four (RD-B-7). Its input is the list's `exercises` items only; it never sees `calls` or `locked`. The server runs it (§8.1); the clients render its answer.

### 7.3 `profile/achievements.ts` (new, pure)

```ts
export const WORKOUT_MILESTONES = [10, 25, 50, 100, 250, 500, 1000] as const;
export const ACHIEVEMENTS_MAX = 50;
export function achievementsOf(input: {
  finished: { id: string; dateIso: string }[];          // training order
  goalsReached: { goalId: string; exerciseName: string; gymName: string | null;
                  targetWeightLbs: number; targetReps: number; dateIso: string }[];
  blocksFinished: { mesocycleId: string; blockName: string; dateIso: string }[];
}): AchievementDto[];                                     // newest first, ties: kind order below, then title
export function blockFinishedOn(block: { status: "active" | "archived"; startDate: string; lengthWeeks: number },
  finishedDates: string[], todayIso: string): string | null; // §6.2: over (archived, or final day < today) and a finished workout in the final week
export function achievementTitle(a: AchievementDto): string;  // design §6.3 table
export function achievementDateLine(a: AchievementDto, todayIso: string): string;
```

Tie order on one date: `block_finished`, `goal_reached`, `workouts`, `first_workout`.

### 7.4 `profile/between-you.ts` (new, pure)

```ts
export const BETWEEN_YOU_MAX = 10;
export type BetweenYouRow = { id: string; direction: "in" | "out"; kind: WorkoutShareKindValue;
  title: string; subtitle: string; action: "open" | "view" | null };
export function betweenYou(inv: InvitationsResponseDto, username: string, todayIso: string): BetweenYouRow[];
```

Keeps invitations whose `person.username === username` and whose `status` is `pending` or `accepted`; incoming pending → `open`, incoming accepted → `view`, outgoing → `null`; newest `createdAt` first; at most ten (RD-B-13, RD-B-15). Subtitles: "{Kind} from {name} · waiting for you", "{Kind} from {name} · added {respondedAt}", "You sent the {kind} · {createdAt} · waiting", "You sent the {kind} · {createdAt} · added". The kind word is the shipped `INVITATION_KIND_LABEL` (`social/copy.ts`): "Workout" (template), "Workout structure" (structure), "Training block" (block), lower-cased mid-sentence ("You sent the training block"). No second kind vocabulary (RD-B-49).

Its input is the shipped `listInvitations` answer, which holds at most 50 invitations per direction (`invitationRows`' default limit). An exchange older than the newest 50 in a direction is not in Between you; it stays reachable from "All in Shared", which lists every invitation (RD-B-45).

### 7.5 `profile/blocks.ts` (new, pure)

`blockMetaLine(summary: MesocycleSummaryDto, todayIso: string, finishedWorkouts: number | undefined): string` — design §6.4: active "Week {w} of {L} · {splitLabel} · {sessionCount} sessions" ("1 session"; `sessionCount` counts the block's sessions, not scheduled days, so the word is "sessions", RD-B-48; week from the start date and today, clamped to 1…L, with the shipped `activeWeekNumber` arithmetic), draft "{L} weeks · not started", archived "{start} – {end} · {L} weeks · {n} workouts" (the count omitted when undefined). `orderBlocks(lib: PlanLibraryDto)`: active, drafts newest first, archived newest first.

`workoutTile(working: number, planned: number | null): { dots: number; filled: number; label: string; a11y: string }` — the Workouts tile's dot row and label (§6.2 "Workout tile dots", RD-B-47). `a11y` is "{working} of {planned} planned sets" when working ≤ planned, "{working} sets, {planned} planned" when working > planned, and "{working} sets" with no plan.

### 7.6 `contracts/profile.ts` (new)

```ts
export type ProfileCountsDto = { workouts: number; friends: number; goalsReached: number };

export type AchievementDto =
  | { kind: "first_workout"; dateIso: string; loggedSessionId: string }
  | { kind: "workouts"; count: (typeof WORKOUT_MILESTONES)[number]; dateIso: string }
  | { kind: "goal_reached"; goalId: string; exerciseName: string; gymName: string | null;
      targetWeightLbs: number; targetReps: number; dateIso: string }
  | { kind: "block_finished"; mesocycleId: string; blockName: string; dateIso: string };

/** `GET /me/profile-summary` (Overload 2.0 B). Owner-only; computed on read. */
export type ProfileSummaryDto = {
  counts: ProfileCountsDto;
  /** Newest first, at most ACHIEVEMENTS_MAX. */
  achievements: AchievementDto[];
  /** Finished workouts per block id the account owns; blocks with none are absent. */
  blockWorkouts: Record<string, number>;
  /**
   * Up to HIGHLIGHTS_MAX best-set tiles, chosen by selectHighlights from the
   * account's History → Exercises list read without calls (RD-B-43). The
   * items carry no call, lock or other Pro value; empty when no lift has a
   * best set.
   */
  highlights: LoggedExerciseListItemDto[];
};
export const PROFILE_SUMMARY_PATH = "/me/profile-summary";
```

Weights are pounds on the wire (the canonical unit). Display follows A4c's preference once A4c ships (RD-B-29).

### 7.7 `contracts/history.ts` (additive)

`CalendarEntryDto` workout variant gains:

```ts
/** Overload 2.0 B: working sets logged (extras never count); absent from an older server and for a day with nothing logged. */
workingSetCount?: number;
/** Overload 2.0 B: planned working sets; null for Wing-It; absent from an older server. */
plannedSetCount?: number | null;
```

### 7.8 `design/icons.ts` (additive)

`highlights`, `workouts`, `achievement`, `ownerOnly`, `sharedTemplate`, `requested`, `blockedPerson`, `personNotFound`, `calendar`, `menuOpen`, as design §13 lists them (RD-B-33, RD-B-44). The shipped map test checks every Lucide name is canonical.

## 8. Server functions (web, `apps/web/src/lib/`)

### 8.1 `profile/summary.ts` (new, server-only)

```ts
export async function getProfileSummary(account: Account): Promise<ProfileSummaryDto>;
```

On `account.db` (scoped), in parallel:

1. `loggedSession.findMany({ where: { status: "complete" }, select: { id: true, scheduledFor: true, mesocycleId: true }, orderBy: [{ scheduledFor: "asc" }, { completedAt: "asc" }, { id: "asc" }] })` → Workouts, milestones, first workout, `blockWorkouts`, and the final-week dates per block.
2. `goal.findMany({ where: { status: "archived", archiveReason: "completed" }, select: { id, targetWeightLbs, targetReps, archivedAt, exercise: { select: { name: true } }, gym: { select: { name: true } } } })` (no `deletedAt` filter: history never hides an archived exercise).
3. `mesocycle.findMany({ where: { status: { in: ["active", "archived"] }, startDate: { not: null } }, select: { id, name, status, startDate, lengthWeeks } })`.
4. `listLoggedExercises(account, { calls: false })` (shipped, A6 RD-A6-45's no-calls form), whose `exercises` go through `selectHighlights` (§7.2) into `highlights` (RD-B-43).
5. `countFriends(account)` (§8.2).

The time zone that dates `archivedAt` and decides "today" for a finished block is `account.timeZone`, already on the `Account` from `requireAccount()` or the bearer pipeline; no extra read. Then `achievementsOf` (§7.3).

It never reads another account's rows, never imports the raw client (`src/lib/db.ts`, `@/lib/db`), and imports from `social-access.ts` only `countFriends`. It never resolves an entitlement and never calls `listLoggedExercises` in any other form: the profile shows no call on any plan, so its answer is the same for a Free, Pro or unknown plan (RD-B-6). It writes nothing.

### 8.2 `data/social-access.ts` (one addition)

```ts
/** The actor's accepted friends that listRelationships would list (Overload 2.0 B). */
export async function countFriends(account: Account): Promise<number>;
```

One `$queryRaw` on `account.db`: `count(*)` over `friendships` that include `account.userId` with `status = 'accepted'`, joined to the other side's `profiles` with `status = 'active'` and a username, and `NOT EXISTS` a block either way: the same predicates as `listRelationships`, and nothing else. It reads no profile field and no training table, and returns a number only.

### 8.3 `logging/history-month.ts` (additive)

`addContext` selects, per logged exercise, `plannedSets` and `sets: { select: { setNumber: true } }` (replacing `_count.sets`, from which `exerciseCount` is still derived), and sets on each logged workout entry `workingSetCount` (`splitWorkingSets`, §6.2) and `plannedSetCount` (§6.2; null for `kind = wing_it`). No other field, id, name or state changes. The History calendar ignores the two fields.

### 8.4 `profile/send-sources.ts` (new, server-only; web send page; lands in PR 2)

`listSendSources(account)` returns the three picker sections from shipped owner-only reads: the active block's sessions (`listMesocyclesForHome` or the plan read the web Plan page uses), finished workouts of this and the previous month from `getHistoryMonth` (newest first, at most ten), and the plan library. It returns `{ kind, sourceId, title, subtitle }` items only. The iPhone builds the same sections from `GET /plan`, `GET /history/calendar` and `GET /mesocycles` (§9.3).

### 8.5 `api/mobile/profile.ts` (new)

`readProfileSummary(account)` → `getProfileSummary(account)`, serialized as-is. The file contains no `calls: false` and no A6 view option of its own; the no-calls list read happens inside `lib/profile/summary.ts` (§10.4 records the pin).

### 8.6 `app/(app)/people/actions.ts` (new action; lands in PR 2)

`sendToPersonAction(username, kind, sourceId)`: `requireAccount()`, then `sendInvitation(account, { username, kind, sourceId })` unchanged, returning the shipped result shape, then `revalidatePath` of `/people/[username]` and `/shared`. The sender is always the session's account; the three arguments are client input, and `sendInvitation` alone decides what they may reach (its scoped `buildSnapshot`, `resolvePerson`, block refusal, `canSend` refusal, pending cap, throttle and frozen snapshot, all unchanged). Tests in §14.2a.

### 8.7 Unchanged and reused

`getMySocial`, `updateMySocial`, `getProfile`, `findPeople`, `listFriends`, every relationship write, `listInvitations`, `sendInvitation` (the send page and picker call it with `{ username, kind, sourceId }` exactly as Send in Overload does), `getSocialCounts`, `listLoggedExercises`, `getHistoryMonth`, the plan library reads, `getProfile`'s `ProfileDto`.

## 9. Mobile API (`/api/mobile/v1`)

### 9.1 New

| # | Endpoint | Answer | Notes |
|---|---|---|---|
| E1 | `GET /me/profile-summary` | 200 `ProfileSummaryDto` (counts, achievements, `blockWorkouts`, `highlights`) | `mobileRoute` pipeline: bearer verified with `getUser`, 401 `unauthorized`, 403 `account_suspended`, 426 `upgrade_required`; the account comes only from the token; no query parameters (any is ignored); a read, so no `Idempotency-Key`. It resolves no entitlement: a failed plan check cannot break it, unlike `GET /history/exercises` (RD-B-43) |

### 9.2 Changed (additive)

| # | Endpoint | Change |
|---|---|---|
| E2 | `GET /history/calendar?month=` | Workout entries gain the optional `workingSetCount` and `plannedSetCount` (§7.7). Old builds ignore them |

### 9.3 Reused unchanged

`GET /me`, `GET|PATCH /me/social`, `GET /social/counts`, `GET /friends`, `POST|DELETE /friends/{username}`, `POST /friends/{username}/accept`, `POST /friends/{username}/decline`, `POST|DELETE /blocks/{username}`, `GET /people?q=`, `GET /people/{username}`, `GET /invitations`, `GET /invitations/{id}`, `POST /invitations`, `GET /history/{loggedSessionId}`, `GET /exercises/{id}/history`, `GET /mesocycles`, `GET /mesocycles/{id}`, `GET /plan`, `GET /goals/history`. The profile does not call `GET /history/exercises` (Highlights come from E1).

**No response about another account changes.** `ProfileDto`, `PersonDto` and `InvitationSummaryDto` keep exactly their shipped keys (RD-B-2), pinned by a test (§14.4).

### 9.4 Compatibility

- Builds 1.0.0 (2) to (5) never call E1 and ignore E2's fields. Nothing is removed or renamed. The `finished`-not-`status` and `?fields=core` compatibility rules are untouched.
- A staging OTA of B on an older runtime is not published: B targets the current staging development build's runtime (no fingerprint change, §12).

## 10. Web UI (`apps/web/src/`)

### 10.1 Routes

| Route | Change |
|---|---|
| `app/(app)/you/page.tsx` | Rebuilt (design §6.1–§6.5): reads `getMySocial`, `getProfileSummary` (counts, achievements and Highlights), the plan library, `getHistoryMonth` (in the Workouts panel's own async server component, streamed inside `<Suspense>` so it never holds up the page, RD-B-79; read on every `/you` render because every panel is rendered, RD-B-69, except when the summary says nothing was ever finished, RD-B-81: this month, then each earlier month down to `?through=YYYY-MM`, which "Show {month}" sets; an invalid or future `through` is ignored, one more than eleven months back is raised to the eleventh so at most twelve months show, read three at a time, RD-B-76, and never earlier than the calendar's first month), `listFriends` and `listInvitations` (for the rows' subtitles), and `getSocialCounts`. Each read is caught separately and renders its own error line (RD-B-32). `searchParams.tab` ∈ `highlights` (default), `blocks`, `workouts`; anything else is `highlights` |
| `app/(app)/people/layout.tsx` (new) | At `lg` and up, a two-pane layout: the Friends list (server-rendered) beside `children`. Below `lg`, `children` only |
| `app/(app)/people/page.tsx` | Phone: the Friends list. `lg`: the right pane's "Choose someone to see their profile." (RD-B-38) |
| `app/(app)/people/find/page.tsx` (new) | Find people (the shipped `PeopleSearch`, restyled) |
| `app/(app)/people/[username]/page.tsx` | Design §6.8–§6.9: `getProfile`; on `not_found`, the in-layout not-found state (not the generic 404 page, so the Friends pane stays); `listInvitations` → `betweenYou`, rendered only when the profile resolved and is not `blocked` |
| `app/(app)/people/[username]/send/page.tsx` (new) | The send picker (design §6.10): `getProfile` (not found → the not-found state; blocked → back to the profile), `listSendSources`, and `sendToPersonAction`. It never reads `canSend`: the list is shown to every resolved, unblocked person, and a recipient's preference shows only as the shipped refusal after a send is confirmed (RD-B-42) |
| `app/(app)/people/actions.ts` | `sendToPersonAction` (§8.6, built in PR 2) |

Every page calls `requireAccount()`. No page takes an account id from input; a username only selects a target through `getProfile` (`resolvePerson`).

### 10.2 Components

Design §13's table: `components/profile/*` (new) and `components/social/*` (restyled or new). Tabs are a `tablist` (shadcn Tabs) over server-rendered panels with the choice in `?tab=`, so the profile stays server-rendered with no client fetch (RD-B-69, superseding RD-B-25's web half). The Friends search is a client island filtering the server-rendered list in memory (RD-B-31). Accept, Decline, Cancel, Remove, Block and Unblock reuse the shipped `RelationshipButton` actions inside the restyled `RelationshipControl` (a Radix dropdown for "Friends ▾" and "Requested ▾").

### 10.3 Navigation and badges

Unchanged (A2): sidebar You → Profile · Friends · Shared with badges; `navCount`. The phone and rail You badge is unchanged.

### 10.4 Guard and test updates in place

- `tests/unit/progression-gate-guards.test.ts`: a new pin that `lib/profile/summary.ts` calls `listLoggedExercises` exactly once, as `listLoggedExercises(account, { calls: false })`, and never `getExerciseListCalls`, `resolveRequestEntitlement`, `checkPlan` or an ungated builder. `app/(app)/you/page.tsx` does not call `listLoggedExercises` (Highlights come from the summary).
- `tests/unit/plan-check.test.ts`, "the mobile API never sets an A6 view option": unchanged regex, plus an explicit, commented allowance that the mobile profile route reaches the no-calls list only through `getProfileSummary` (asserted: `lib/api/mobile/profile.ts` imports `getProfileSummary` and contains no `calls: false`). The no-calls read here is not an A6 unknown-plan view option: the profile shows no call on any plan, so the mobile answer is identical for every plan state (RD-B-43).
- `tests/unit/deliberate-absences.test.ts` and the protected-route test: `people/find` and `people/[username]/send`.
- `tests/unit/navigation.test.ts`: `/people/find` and `/people/[username]/send` belong to You.

## 11. iPhone UI (`apps/mobile/src/`)

### 11.1 Routes

| Route | Change |
|---|---|
| `app/(tabs)/more/index.tsx` | Renders `profile/ProfileScreen` (the route stays `more`, README RD-6) |
| `app/(tabs)/_layout.tsx` | You's trigger gains `NativeTabs.Trigger.Badge` with `incomingRequests + pendingInvitations` from `useSocialCounts`, hidden at 0, "99+" above 99 (RD-B-26) |
| `app/(tabs)/more/friends.tsx`, `people.tsx`, `person/[username].tsx` | Same routes, restyled screens |
| `app/(tabs)/more/block/[mesocycleId].tsx` (new) | The plan library block screen with `stack="more"` |
| `app/(tabs)/more/goal-history.tsx` (new) | The shipped Goals history screen with `stack="more"` |
| `app/(tabs)/more/send-to/[username].tsx` (new, form sheet) | `social/SendPickerScreen` |
| `app/share-send.tsx` | Gains an optional `to` param: with it, `SendInOverloadScreen` opens straight on the confirmation for that username (the shipped confirm step, the shipped `POST /invitations`) |

Exercise pages and logged workouts already have `more/exercise-history/[exerciseId]` and `more/logged/[loggedSessionId]`.

### 11.2 Screens and hooks

- `api/profile.ts` (new): `useProfileSummary()` (`GET /me/profile-summary`, key `["profile-summary"]`, `staleTime: 0`). `ProfileScreen` calls the shipped `useRefetchWhenFocused(["profile-summary"])`, so a key marked stale re-reads when You is next shown. Every write that can change a summary value marks the key, through the existing invalidation points in `apps/mobile/src/api` (RD-B-52):
  - **`markDerivedStale`** (`api/training.ts`) adds `"profile-summary"` to its key list. It already runs after every training write: `useLogSet`, `useSetSkipped` and `useEditSet` (through `markTrainingStale`); `useCompleteWorkout`, `useStartWorkout`, `useResolveMissedDay`, cardio logging and the exercise card's writes (through `invalidateTraining`); and `useCorrectExercise` and `useSaveWorkoutEdits` (directly). Logging, editing, correcting, Edit workout and finishing a workout therefore all mark the summary. A set write can also complete a goal (`logSetAndReconcile`, `editLoggedSetAndReconcile`, and Edit workout's reconcile after commit), so Goals reached and the goal achievements are covered by the same calls.
  - **`invalidateGoalReads`** (`api/goals.ts`) adds the key: `useArchiveGoal`, `useAcknowledgeGoal`, `useCreateGoal`.
  - **Block writes** (`api/library.ts`): `useActivateBlock`, `useDuplicateBlock` and `useArchiveBlock` add the key next to their `LIBRARY_KEYS.all` and `["plan"]` invalidations (Block finished and `blockWorkouts`).
  - **Friend writes** (`api/social.ts`): `useInvalidateSocial`, which every relationship write already calls, adds the key (the Friends count).
  - A unit test (`apps/mobile/tests/profile-invalidation.test.ts`) pins that each named hook marks `["profile-summary"]`.
- Two hooks share the name `useProfile`; B uses each for its own purpose and never mixes them: **your own profile fields** come from `useProfile()` in `api/account.ts` (`GET /me/profile`) and `useMySocial()` in `api/social.ts` (`GET /me/social`); **another person's profile** comes from `useProfile(username)` in `api/social.ts` (`GET /people/{username}`).
- Reused hooks: `useMe` (`api/queries.ts`), `useMySocial`, `useSocialCounts`, `useFriends`, `useInvitations`, `usePlanLibrary` (`api/library.ts`), `useHistoryMonth` (`api/training.ts`), `usePlan` (`api/resources.ts`), `useGoalHistory` (`api/goals.ts`), `useRelationship`, `useSendInvitation`. The profile does not use `useLoggedExercises` (Highlights are in the summary, RD-B-43).
- `profile/ProfileScreen.tsx`: design §6.1, §6.3–§6.5, §6.11; tab state in the screen (kept across a push and pop); the compact bar (RD-B-27) from the scroll offset past the header, with `useReduceMotion` and the reduced-transparency flag; pull to refresh refetches every query on the screen.
- `social/FriendsScreen.tsx`, `PersonScreen.tsx`, `BetweenYou.tsx`, `RelationshipControl.tsx` (an action sheet for "Friends ▾", "Requested ▾" and "···"), `SendPickerScreen.tsx`.
- Tour anchors stay: `more-header` (on the handle header), `more-friends` (the Friend requests row), `more-shared` (the Shared with me row), `more-help`, `more-settings`.

### 11.3 Purchase words

Every new screen's rendered text passes `assertIphoneWords` (A6 §7.3). The profile has no Pro note, price, link or plan word.

## 12. Backward compatibility, OTA and build impact

- **API:** additive (§9.4).
- **iPhone:** JavaScript only. No native module, font, permission, entitlement or `app.config.ts` change; SF Symbols are system glyphs; `NativeTabs.Trigger.Badge` is in the installed `expo-router`; `tokens.ts` (a fingerprint input) is not edited. Delivery is the staging OTA channel on the current staging development build's runtime. No new development build (RD-B-34).
- **Web:** URLs unchanged; two new routes. The shipped `/people/[username]` 404 page for a hidden person becomes the in-layout not-found state with the same words and the same HTTP 404 status.
- **Production:** nothing to migrate or configure. At promotion, the release note is re-dated with the other 2.0 entries.

## 13. Authorization and privacy

- **Identity:** `requireAccount()` on the web, the bearer token on the API. No account id from input. A username only selects a target, through `resolvePerson`, whose not-found sameness is unchanged.
- **Owner-only:** `getProfileSummary`, `countFriends`, `listLoggedExercises`, `getHistoryMonth`, the plan library and `listSendSources` read only the acting account's rows (or, for `countFriends`, relationship rows that include it, returning a number).
- **No new cross-account read.** `social-access.ts` gains one function that returns a count of the actor's own friendships. `workout-share-access.ts` is untouched. No other module reads another account's rows.
- **No new exposure.** No response about another account gains a key (§14.4). Between you is the viewer's own `listInvitations` answer, already shown under Shared, filtered by username; it is not rendered for a not-found or blocked profile.
- **Personal data:** the own-profile name is the display name; first and last names appear on no social surface. Logs from new code name no account, email, username or value (the shipped `logViewFailure` form).
- **Export and deletion:** unchanged; B stores nothing new (RD-B-39).

## 14. Isolation and privacy tests (adversarial)

All in `apps/web/tests/integration/isolation/` unless noted. They run with `npm test`'s integration project against the local test database.

### 14.1 Profile summary isolation (`profile-summary.int.test.ts`, new)

- A has 11 finished workouts (planned and Wing-It), 2 in progress, cardio, 3 completed goals, 1 manually archived goal, a finished and an unfinished block, 2 accepted friends, 1 pending each way, 1 blocked. B has its own different shape.
- B's `getProfileSummary` and B's `GET /me/profile-summary` return B's numbers only; A's ids (`loggedSessionId`, `goalId`, `mesocycleId`) appear nowhere in B's answer; A's answer is unchanged by every one of B's rows.
- A and B are friends: each sees the friendship in its own count; neither count moves when the other gains a third friend.
- B blocks A: A's friend count drops by one (the shipped block ends the friendship); no other value of A changes.
- A suspended third friend leaves A's count (the `status = active` predicate), and `countFriends` equals `listRelationships(account).friends.length` for every account in the world.
- `highlights` holds only the caller's own lifts (A's custom `exerciseId` never appears in B's); the summary is byte-identical for the same account on Free, Pro and with the entitlement read made to fail, and no item carries a call or lock (RD-B-43).
- Block finished: A's active block in its final week is not an achievement; after the final day passes in A's time zone (a frozen clock), it is.

### 14.2 The friend canary sweep (`friend-canary.int.test.ts`, new)

**World.** Owner A holds canaries in every training table: a custom exercise "Canary Press", a gym "Canary Gym", a block "Canary Block" with a session "Canary Session", finished workouts whose sets are 7731.25 × 13, a completed goal of 7731.25 × 13, a Wing-It workout named by the shipped rule, and a cardio log with activity "Canary Rowing" and `durationMin` 587 (valid, under `CARDIO_MINUTES_MAX` 600, and used by no other fixture). Around A:

- B, an accepted friend; A sent B one template invitation built only from library exercises and titled "Between Us Template", and B sent A one block invitation titled "Between Us Block" (the only A-related strings B may see);
- C, with a pending request to A; D, to whom A sent a request;
- E, a stranger with no relationship or invitation; F, whom A blocked; G, who blocked A.

**A's discoverability.** The whole sweep runs twice: once with A discoverable (`discoverable = true`) and once with A private (the 27C default, `discoverable = false`). The two runs differ only in E's answers (below).

**Sweep.** For each of B to G, as that account:

1. every `GET` route in the mobile route registry, with A's username, A's ids and a random UUID substituted into every path parameter in turn, and every query parameter the route reads;
2. the web server functions the pages call: `getProfile(A)`, `listFriends`, `listInvitations`, `getSocialCounts`, `getProfileSummary`, `listLoggedExercises`, `getHistoryMonth` (this and last month), the plan library, `listSendSources`, `betweenYou(listInvitations(), A)`.

**Assertions.**

- No serialized body contains "Canary" or "7731", no parsed body has a `durationMin` (or `plannedDurationMin`) field equal to 587 at any depth, and no body contains any of A's `cardioLogId` or `loggedSessionId`, `loggedExerciseId`, `loggedSetId`, `goalId`, `mesocycleId`, `sessionId`, `gymId` or custom `exerciseId`.
- No body contains A's Workouts count, Goals reached count or Friends count as the value of a `counts` key, and every `counts` object equals the caller's own computed counts.
- An id route given A's id answers exactly as it answers a random UUID: 404 `not_found` with the same body.
- B's, C's and D's `GET /people/{A}` (and `getProfile(A)`) bodies have exactly the keys `username`, `displayName`, `relationship`, `bio`, `canSend`, in both runs (each is related to A).
- **E:** with A discoverable, exactly the same five keys (relationship `none`); with A private, 404 `not_found` with a body identical to a missing username's.
- **F (A blocked F):** 404 `not_found`, identical to a missing username's, in both runs. `resolvePerson` returns null when the target blocked the actor (`blockedMe`).
- **G (G blocked A):** 200 with exactly the same five keys and `relationship: "blocked"`, in both runs. `resolvePerson` keeps an account the actor blocked visible to the actor (`iBlocked`), so G can unblock; the body still carries only those keys, and none of A's training values.
- These two block cases pin the shipped behaviour. The test is written to `resolvePerson` as it is; `resolvePerson` and `sendInvitation` must not be changed to fit the test (RD-B-50).
- B, and only B, sees "Between Us Template" and "Between Us Block", and only inside `/invitations` answers and `betweenYou` rows.

### 14.2a Sending from a profile (`send-to-person.int.test.ts`, new, PR 2)

`sendToPersonAction` takes `username`, `kind` and `sourceId` from the client, so it is tested as hostile input (RD-B-51). In the §14.2 world, as A unless noted:

- **The sender is the session.** A successful send creates one invitation whose sender is A's `userId`; no argument can name another sender (the action has no such parameter, and a call with B's session sends as B).
- **Another account's source.** A `sourceId` that is B's session, logged workout or block, for each `kind`, answers `not_found` with the body a random UUID gets for that kind (`buildSnapshot`'s scoped read), and creates nothing.
- **Kind and source mismatch.** A's own block id sent as `kind: "template"` answers `not_found` exactly as a random UUID does for that kind, and creates nothing.
- **Missing, hidden or blocking recipient.** A username that does not exist, a private stranger, a suspended account, and G (who blocked A) all answer `not_found`, byte-identical, and create nothing.
- **A recipient the sender blocked.** F answers the shipped "Unblock @f to send them workouts." refusal (A's own block, already known to A), and creates nothing.
- **Preference refusal.** A friend whose incoming preference refuses A answers the shipped "That person isn't accepting workouts from you." conflict, only after the send, and creates nothing.
- **Unchanged rules.** The pending cap, the `social_send` throttle and the frozen snapshot behave exactly as `sharing.int.test.ts` and `social.int.test.ts` already prove for `POST /invitations`.

The registry sweep enumerates routes from the same registry `mobile-api.int.test.ts` checks for completeness, so a future `GET` route joins the sweep automatically.

### 14.3 Mobile API registry (`mobile-api.int.test.ts`)

- `"GET api/mobile/v1/me/profile-summary"`: `accountEndpointMatrix` (401, 403 suspended, 426, a deleted account's token) and an isolation block (§14.1's answers through the route; `noIds` of the other account).
- `"GET api/mobile/v1/history/calendar"`: the two new fields are computed from the bearer's own sets only (another account's sets in the same month change nothing).

### 14.4 Guards (`apps/web/tests/unit/social-privacy-guards.test.ts`, new)

- `social-access.ts`'s SQL names only `profiles`, `friendships`, `user_blocks` and `share_invitations` (no `logged_`, `goals`, `mesocycles`, `sessions`, `gyms`, `exercises`, `cardio_logs`, `workout_shares`).
- `lib/profile/**` never imports the raw Prisma client (`src/lib/db.ts`, imported as `@/lib/db`; the same path §8.1 names), imports from `social-access.ts` only `countFriends`, and imports no `workout-share-access`.
- No file under `apps/web/src/app/(app)/people/**`, `apps/web/src/components/social/**` or `apps/mobile/src/social/**` reads `canSend` (RD-B-42).
- The serialized key sets of `ProfileDto`, `PersonDto` and `InvitationSummaryDto` (built from fixtures through `personDto`, `getProfile`'s mapper and `summaryDto`) equal the shipped sets.
- `apps/web/src/app/(app)/people/**` and `apps/mobile/src/social/**` reference no field outside those DTOs for another person (a type-level check: the person components accept `ProfileDto | PersonDto` only).

### 14.5 Existing suites kept green

`social.int.test.ts` (27B), `sharing.int.test.ts`, `exercise-history.int.test.ts`, `history-calendar.int.test.ts`, `history-row-facts.int.test.ts`, `account-deletion.int.test.ts`, `export.int.test.ts`.

### 14.6 Coverage registry

No new owned model. `coverage.ts`'s header gains: "Overload 2.0 B (Profile & Friends): no new owned model; new owner-only reads. profile-summary.int.test.ts proves the profile summary and the friend count never read or reveal another account's rows; friend-canary.int.test.ts proves a friend, a requester, a stranger and a blocked or blocking account read none of the owner's training data through any mobile GET route or profile read; mobile-api.int.test.ts covers GET /me/profile-summary."

## 15. Testing (beyond §14)

**Shared unit** (`apps/web/tests/unit/`):

- `profile-highlights.test.ts`: the order (new best, kind, recency, name), at most four, archived and no-best-set lifts excluded; its input type holds no `calls` or `locked`.
- `profile-achievements.test.ts`: each milestone at exactly N workouts and not at N − 1; dates in training order (a late-logged earlier workout moves the date); first workout; goal dates in the account's time zone across midnight; block finished only when over (archived, or its final day before today in the account's time zone) and with a finished workout in the final week, by the latest such date; not for an active block still in its final week, an archived block with no final-week workout, a draft, or a block without a start date; tie order; the 50 cap; empty input.
- `profile-between-you.test.ts`: username filter (case as stored), statuses, directions and actions, newest first, ten at most, subtitles.
- `profile-blocks.test.ts`: the three meta lines ("sessions", "1 session"), week clamping, order; `workoutTile` below, at and above planned (14 working of 12 planned: 12 dots all filled, "14 sets, 12 planned"), Wing-It, a planned sum of 0, and the 12-dot cap.
- `profile-copy.test.ts`: `PROFILE_COPY` pinned to design §6; `personName`; every string passes `assertIphoneWords`.
- The icon-map test covers the ten additions.

**Server integration** (`apps/web/tests/integration/profile-summary.int.test.ts`, new): §6.2's definitions one by one; computed on read (finish a workout, correct one, reach a goal, archive a block, end a friendship: the next read changes and no table changed); `history-calendar` fields (`workingSetCount` equals `historyRowFacts` for the same workout; Wing-It `plannedSetCount` null).

**Web:** component tests where the web unit project renders components (ProfileHeader states, rows with zero, the tabs' `tablist` (roving focus, `aria-controls` resolving to mounted panels, `?tab=`), the relationship states table of design §6.9, Between you hidden on not found and blocked).

**iPhone** (`apps/mobile/tests/`):

- `profile.test.tsx`: header with and without username and display name, the lock's label, counts as links, tabs (state kept across a push), Highlights from a `ProfileSummaryDto` fixture (no `GET /history/exercises` request is made), achievements collapsed to five, Blocks, Workouts with "Show {month}", every empty and error line, never zeros on a failed summary, compact bar with Reduce Motion (no animation) and Reduce Transparency (solid).
- `friends-profile.test.tsx`: the list and local search, each relationship state, Between you from an `InvitationsResponseDto` fixture (another person's invitations never shown), not found with no Between you, Send a workout enabled in every shown state whatever `canSend` says (primary for a friend, secondary for an outgoing request or no relationship), the shipped "isn't accepting" line only after a refused send, the picker's sections and its empty line, `share-send?to=` opening on the confirmation.
- `you-badge.test.tsx`: the sum, hidden at 0, "99+".
- The rendered-text purchase-word scan over the new screens.

**Visual:** §17.

**Not run by an unattended run:** device checks (VoiceOver, Dynamic Type, the compact bar's feel, the badge on a device). Reported as unverified.

## 16. Slicing (reviewable PRs into a feature branch, then `staging`)

| PR | Content | Tests | Clients | OTA or build |
|---|---|---|---|---|
| 1. Shared words, selectors, contracts, icons | §7 (no UI uses them yet) | §15 shared unit | — | None |
| 2. Server reads, send action and API | §8.1–§8.6 (including `listSendSources` and `sendToPersonAction`, with no UI calling them yet), E1, E2, `countFriends`, guard pins of §10.4 and §14.4 | §14 (all, including §14.2a), §15 server integration | API | None (web deploy to staging) |
| 3. Web You profile | §10.1 `/you`, profile components, gallery additions | Web component tests, guard pin updates, gallery baselines | Web | None |
| 4. Web Friends and friend profile | §10.1 `/people/**`, `/people/find`, `/people/[username]/send` (calling PR 2's §8.4 and §8.6) | Web component tests, route tests, gallery baselines | Web | None |
| 5. iPhone You profile and badge | §11 profile, badge, `more/block`, `more/goal-history`, the `["profile-summary"]` invalidation points | `profile.test.tsx`, `you-badge.test.tsx`, `profile-invalidation.test.ts`, words scan | iPhone | Staging OTA |
| 6. iPhone Friends and friend profile | §11 social screens, picker, `share-send?to=` | `friends-profile.test.tsx`, words scan | iPhone | Staging OTA |
| 7. Guidance and final review | Help articles, tour words, release note (§17 of design, RD-B-35, RD-B-36), final visual review against §17 | Help catalogue and link-integrity tests, tour registry test, release-note catalogue test | Both | Staging OTA (help and tour words ship in the bundle; the release note arrives through the API) |

Each PR runs lint, typecheck, format, unit, the integration suite where it touches the server, the build, and `overload-visual-review` for UI. PR 2 merges before 3 to 6. PRs 3/4 and 5/6 are independent of each other.

## 17. Visual acceptance references

From `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/`, plus `preview.tsx` here:

- `p3s-me-*`, `p3s-meWorkouts-*`, `p3w-mwYou-*`, `p3w-dProfile-*`;
- `p3s-friends-*`, `p3w-dFriends-*`, `p3s-friend-*`;
- `p3s-states-*` frames 1 to 7.

Not references: `p3s-friendOptIn-*`, `p3s-states-*` frame 8, `p3s-youB-*`. The deviations in design §14 are the only accepted differences.

**Baselines.** The A1 gallery baselines (`apps/web/e2e/visual/__screenshots__/design-system.spec.ts/gallery-{390,768,1024,1440}-{light,dark}.png`) are regenerated in PR 3 and PR 4 with the profile and social parts added to the gallery. Signed-in pages are reviewed by screenshot on `overload-dev` with two dev test accounts (`npm run dev:test-account`, befriended through the app) at 390, 820 and 1440 px in both themes, against the references, and not committed (A2-9, RD-B-37). iPhone screenshots come from the simulator where the run can make them; otherwise they are reported as unverified.

## 18. Acceptance criteria

1. **Your profile.** On both clients You opens on the handle header, the ProfileHeader with three counts, the two rows and the tabs, with the owner note, as `p3s-me-*` and `p3w-dProfile-*` draw them.
2. **Counts.** Workouts, Friends and Goals reached equal §6.2's definitions; each opens its destination; on iPhone each changes after the write that changes it (RD-B-52).
3. **Highlights.** Up to four best-set tiles chosen by RD-B-7 and served in the profile summary (RD-B-43), each opening the exercise page; "New" where `newBest`; no Pro value, no lock, no Pro note; a failed plan check never affects them; achievements as quiet rows, newest first.
4. **Blocks and Workouts.** Blocks in order with their meta lines ("4 sessions") and tags; Workouts by month with dot rows (working sets above planned fill every dot and read "14 sets, 12 planned"), Show {month}, and Calendar.
5. **States.** Loading in shape; each read's failure is its own line with Retry; a failed summary never shows zeros; a new account and a username-less account read as design §6.11.
6. **Friends.** Search filters locally; Requests, Sent, Friends and Blocked accounts work with the shipped writes; Find people is its own screen; desktop is list and profile.
7. **A friend's profile.** Shows only display name, username, relationship, bio, the controls, Send a workout, Between you and the privacy line. Every state of design §6.9 renders as specified. Not found is identical for missing, hidden, suspended and blocking accounts and shows no Between you.
8. **No new exposure.** §14.2 and §14.4 pass: no friend, requester, stranger, blocked or blocking account reads any of the owner's counts, records, achievements, blocks, workouts, goals, gyms or ids through any endpoint or profile read, and no response about another account gains a key.
9. **Send a workout.** Shown and enabled for a friend (primary), an outgoing request or no relationship (secondary); hidden for an incoming request, a blocked account and not found. No screen reads `canSend` or reveals the recipient's preference before a send. The picker lists the three sections; sending uses the shipped invitation path, its confirmation and its refusals, so "That person isn't accepting workouts from you." appears only after a refused send (RD-B-42). `sendToPersonAction` passes §14.2a.
10. **Badge.** The iPhone You tab shows incoming requests plus pending invitations, hidden at 0.
11. **Computed on read.** No migration, no new table or column, no stored count or achievement; editing history changes the next read.
12. **API.** `GET /me/profile-summary` passes the pipeline matrix; `/history/calendar` gains only the two optional fields; installed builds are unaffected.
13. **Visual review.** Every screen passes `overload-visual-review` in light and dark at the listed widths, with no glow (OD-15), token-only styling and mapped icons.
14. **iPhone words.** No new iPhone text contains a price, purchase link or purchase word.

## 19. Explicit non-goals

- anything in pitch §4;
- a new field about another account;
- a stored or cached profile value;
- a change to any friend, block, search or invitation rule;
- a change to Shared, share links, Profile & privacy or Account details beyond links to them;
- a Pro surface on the profile.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-B-1 | **No migration.** Every profile value is computed on read from existing rows; no table, column, index or stored value is added, and achievements are not stored. | CLAUDE.md second invariant ("Derived values are computed on read, never stored"); architecture §7.3 Tier 2 ("No migration"); owner brief for this run ("Prefer no migration"). |
| RD-B-2 | **A friend's profile is the shipped `ProfileDto`, unchanged.** B adds no field about another account to any response (no counts, records, dates, discoverability or sharing policy). A test pins the key sets. | OD-8 ("Friendship alone exposes no training data"); OD-9; design-system social rule 1; CLAUDE.md product boundaries (27B: "Friendship never grants access to anything"). |
| RD-B-3 | **Deferred to Phase C and not built:** `p3s-friendOptIn-*` (a friend's best sets, current block, workout count), `p3s-states-*` frame 8 ("Profile highlights (proposed)"), the friend count shown to others, any visibility switch, public profiles. No placeholder, "coming soon" or disabled switch is drawn. | README (non-binding boards); OD-9; README RD-9; architecture §7.3 Tier 3. |
| RD-B-4 | **Count definitions** as §6.2: Workouts = finished workouts, planned and Wing-It (no cardio, no in-progress); Friends = the Friends list's set; Goals reached = goals archived as completed. | Architecture §7.3 ("finished workouts, friends, goals reached"); CLAUDE.md (cardio is a record, nothing more; goals archived on completion). |
| RD-B-5 | **The friend count is read in `social-access.ts`** (`countFriends`), the only module that may touch `friendships`, with `listRelationships`' predicates. A guard keeps that module free of training tables. | CLAUDE.md (27B: `social-access.ts` is the only code that touches `friendships`); first invariant. |
| RD-B-6 | **Records on the profile are best sets (Free),** read inside the profile summary through `listLoggedExercises(account, { calls: false })` (RD-B-43). Best e1RM, rep records and trends stay on the exercise page under their shipped gates, one tap away. The profile reads no Pro value, so it has no lock, Pro note or plan-check state. | Architecture §9 (Best set is Free; best e1RM and rep records are Pro); architecture §7.3 ("Pro rules apply: best e1RM and rep records stay Pro"); OD-11; A6 RD-A6-45 (`calls: false`). |
| RD-B-7 | **Highlights:** at most four non-archived lifts with a best set, ordered new best first, then loaded, machine, bodyweight, then most recently trained, then name. Pure and shared, so both clients agree. | `p3s-me-*` and `p3w-dProfile-*` draw four; architecture §7.2 ("best sets per lift"); boards favour main lifts; determinism (OD-6 precedent for a fixed ranking). |
| RD-B-8 | **Achievements** are four kinds of quiet milestone, computed on read: first workout; 10, 25, 50, 100, 250, 500 and 1,000 workouts; each goal reached; each block that is over (archived, or past its final day in the account's time zone) and was trained in its final week. Plain rows with a medal tile and a date. No art, streaks, progress to the next milestone, confetti or comparison. | OD-8 ("records and achievements"); `overload-ui-design` Avoid list (no gamification badges, streaks, confetti); contract §13 voice. |
| RD-B-9 | **Achievement dates** follow training order (`scheduledFor`, then `completedAt`, then `id`), so a late-logged earlier workout moves a milestone's date, as every derived value moves with history. A block is finished when both hold: it is over (archived, or its final day `startDate + 7·lengthWeeks − 1` is before today in the account's time zone) and at least one finished workout falls in its final week; it is dated by the latest such workout. An active block still in its final week is not finished, so the achievement never appears and then vanishes mid-week. Goal achievements are the exception to "moves with history": completion is stored and never reverts (§6.2). | CLAUDE.md (history is the source of truth; derived on read; today is per account); a fixed, testable rule; review of #510. |
| RD-B-10 | **One new endpoint,** `GET /me/profile-summary` (counts, achievements, finished workouts per block, and Highlights, RD-B-43). Blocks, Workouts, the rows and the friend profile reuse shipped endpoints. | Owner brief for this run ("Prefer reusing existing endpoints"); CLAUDE.md mobile API rules (additive within v1). |
| RD-B-11 | **The Workouts grid reads `GET /history/calendar`,** which gains the optional `workingSetCount` and `plannedSetCount` on logged workout entries; the grid shows complete logged workouts only. | Reuse of Pitch 26's month read and A4's working-set rule; additive and backward compatible. |
| RD-B-12 | **Grid paging:** the current month first, then "Show {previous month}" appends the previous month while one exists; an empty current month loads the previous month at once; Calendar opens History's calendar at that month. | `p3s-meWorkouts-*` (month line and Calendar); the calendar DTO's `prevMonth`. |
| RD-B-13 | **Between you** is the viewer's own `listInvitations` answer filtered to the profile's username: pending and accepted, both directions, newest first, at most ten, with "All in Shared". Declined, withdrawn and unavailable stay in Shared. Share-link imports are not included (they record no sender). Never shown for a not-found or blocked profile. Its input is capped at 50 invitations per direction (RD-B-45). | Architecture §7.2 ("comes from your own inbox and outbox, so it is not new exposure"); `p3s-friend-*`; 27B RD-29 (not-found sameness). |
| RD-B-14 | **Relationship notes never reveal another account's settings.** The incoming-request note says "{Name} wants to be friends. Accepting shares nothing about your training." instead of the board's "Tess isn't in search…". The outgoing state shows the privacy line and no preference note at all, instead of "Nina accepts workouts from friends only.": no screen reads `canSend`, and the shipped "That person isn't accepting workouts from you." appears only as the refusal of a send the lifter confirmed (RD-B-42). | RD-B-2; design-system social rules 1 and 4; `overload-design-system` ("never infers hidden data"); a word change, not an OD-2 detail. |
| RD-B-15 | **Your sends read "waiting" or "added"** instead of "not opened" (Overload records no reads), and have no chevron (the outbox has no detail screen). | Truthful words (contract §13); no read receipts exist; `p3s-friend-*` otherwise matched. |
| RD-B-16 | **Send a workout is on the friend profile:** a picker of the active block's sessions, finished workouts of this and last month (ten at most), and blocks, sent through the shipped `sendInvitation` with its confirmation, eligibility, caps and refusals. Shown and enabled per RD-B-42; hidden for an incoming request, a blocked account and not found. This replaces 27B RD-44 ("A profile has no 'Send a workout' picker"), which was a run decision recorded in a spec, not an approved planning doc, so no stop condition applies. RD-44's reason still holds and is kept: the server builds the frozen snapshot from the source the sender picks, through the one send path. `sendInvitation` is unchanged, including `resolvePerson`, the block refusal, the `canSend` refusal, the pending cap and the frozen snapshot. | `phase-3-architecture.md` §7.2 (the friend profile "Shows: name, username and bio, a Friends menu (Unfriend, Block) and Send a workout"), the approved Phase 3 architecture; boards `p3s-friend-*`, `p3w-dFriends-*`, `p3s-states-*` frame 2; OD-8 ("friend controls"); no new server rule. |
| RD-B-17 | **Header and handle line:** the tab root's title is `@username` with a lock when hidden from search; the handle line reads "@username · Private profile" (accessibility label adds "hidden from search"). The A2 privacy line leaves the header and stays on Settings → Profile & privacy's row. | `p3s-me-*`; architecture §3.2 and §7.2 ("Private profile" when hidden from search); A4 Settings row subtitle. |
| RD-B-18 | **Owner note:** "Only you see Highlights, Blocks and Workouts. Friends see your name, username and bio." with the eye-off icon, replacing A2's `YOU_COPY.ownerNote`. | Architecture §7.2 (the standing note, verbatim); `p3w-dProfile-*`; design-system social rule 2. |
| RD-B-19 | **No glow:** Send a workout and every primary button are solid with no shadow, although the boards draw a blur. The own avatar keeps the boards' 1.5 px `accentEdge` ring (a ring, not a glow); a friend's avatar uses the contract's `edgeStrong` ring. | OD-15; README ("Where a board conflicts with a later decision, the decision wins"); `p3s-me-*`, `p3s-friend-*`. |
| RD-B-20 | **The two rows with nothing waiting:** "Friends · No requests waiting" and "Shared with me · Nothing waiting", same anchors and destinations, no badge. | Stable tour anchors (`you-friends`, `more-friends`, `you-shared`, `more-shared`); contract §5.1 empty states. |
| RD-B-21 | **Names:** a person is named by their display name as they typed it, or `@username` (`personName`); never a shortened or guessed first name, never a legal name. The boards' "Jordan" becomes "Jordan Lee". | CLAUDE.md (never show first or last name on social surfaces); architecture §7.4. |
| RD-B-22 | **Web routes:** `/you` (`?tab=`, `?through=`), `/people`, `/people/[username]` unchanged; new `/people/find` and `/people/[username]/send`; a `people/layout.tsx` gives desktop its list and profile panes. | A2-1 (URLs unchanged); architecture §3.5 (Friends: list and profile). |
| RD-B-23 | **iPhone routes:** the `more` segment stays; new `more/block/[mesocycleId]`, `more/goal-history` and `more/send-to/[username]` keep navigation in the You stack; `share-send` gains an optional `to`. | README RD-6; A2-6 (stack param pattern); 27B N6 reused. |
| RD-B-24 | **Desktop Highlights** shows the four tiles, then BLOCKS (as `p3w-dProfile-*` draws), then Achievements. On phone, Highlights is tiles then Achievements, and Blocks has its own tab. | `p3w-dProfile-*`; OD-8. |
| RD-B-25 | **Tabs:** web tabs are links with URL state and `aria-current` (server-rendered, no client fetch); iPhone tabs are a `tablist` with screen state. A new `ProfileTabs` component (underline style), not the segmented control. | CLAUDE.md data access (server-first web); `p3s-me-*` (underline tabs with icons). |
| RD-B-26 | **iPhone You badge** via `NativeTabs.Trigger.Badge`: incoming requests plus pending invitations from `GET /social/counts`, hidden at 0, "99+" above 99. | Architecture §3.1; OTA-safe (JavaScript API in the installed `expo-router`). |
| RD-B-27 | **Compact bar on scroll** is iPhone only (avatar 28, name, gear), glass with a solid fallback, no fade under Reduce Motion. Cut first if the slice grows. | `p3s-meWorkouts-*`; contract §8.2. |
| RD-B-28 | **Entitlements:** every part of B is Free. The profile makes no plan check and shows no plan word; A6's fail-closed rules hold trivially. New iPhone screens pass the purchase-word guard. | Architecture §9 ("sharing, friends: Free"; best set Free); OD-11; A6 RD-A6-14. |
| RD-B-29 | **Units:** weights are pounds on the wire; tiles and goal achievements show pounds until A4c ships, then follow its preference through its formatter. | A4c (required before Production); contract §13. |
| RD-B-30 | **Isolation proof** is adversarial: the canary sweep over every mobile `GET` route and profile read as a friend, requester, recipient, stranger, blocked and blocking account; DTO key pins; and guards on `social-access.ts` and `lib/profile/**`; the shipped block and discoverability answers pinned as they are (RD-B-50). | CLAUDE.md testing priority 1; owner brief for this run. |
| RD-B-31 | **Friends search filters locally** (no request); Find people is the shipped username search on its own screen (`/people/find`, `more/people`). | `p3s-friends-*` ("Search friends") and `p3s-states-*` frame 6; 27B search rules unchanged. |
| RD-B-32 | **Each read fails on its own** with its own line and Retry; a failed summary hides the counts row and shows "Couldn't load your counts.", never zeros. | Contract §5.1 ("A failed load is never shown as empty"). |
| RD-B-33 | **Icon map additions** (design §13), JavaScript only. | Contract §6 (a new concept is added to the map first); A5 RD-A5-30 (icon additions are OTA-safe). |
| RD-B-34 | **Delivery:** web to staging; iPhone by staging OTA on the current staging development build's runtime; no new development build. | §12; README RD-5 (only token, font or native changes need a build). |
| RD-B-35 | **Release note** "Your profile, and friends in one place", not significant (no dialog), so A5's one-time 2.0 invitation is not held back. No new tour step; the `you-profile` step's body gains one sentence. | `overload-onboarding`; A6 RD-A6-36 and RD-A6-124 precedent. |
| RD-B-36 | **Help:** new article `your-profile`; `what-friends-can-see`, `add-friends`, `share-a-workout`, `block-someone` and `find-your-way-around` updated as design §17 lists. | `overload-help-content` (every visible change updates the affected articles). |
| RD-B-37 | **Visual baselines:** gallery baselines regenerated with the new parts; signed-in pages reviewed by screenshot on `overload-dev`, not committed. | A2-9; README RD-8. |
| RD-B-38 | **Desktop `/people` with nobody selected** shows "Choose someone to see their profile." in the right pane rather than opening the first friend. | No profile opens without the lifter choosing it; `p3w-dFriends-*` shows a selected state, not a default. |
| RD-B-39 | **Export and account deletion are unchanged:** B stores nothing new, and the export already holds the rows every profile value derives from. | CLAUDE.md (deletion module); RD-B-1. |
| RD-B-40 | **Stop-condition check:** no board or brief item requires weakening account isolation, and B is buildable without Phase C. The only board content that would need C (`p3s-friendOptIn-*`, frame 8, and the two state sentences in RD-B-14) is deferred or reworded. | CLAUDE.md stop conditions 1 and 2; the run's stop rule. |
| RD-B-41 | **Performance:** the summary is three scoped reads (finished workouts, completed goals, started blocks), the shipped exercise list without calls (for Highlights, RD-B-43), and one count; the time zone is `account.timeZone`, already loaded, so there is no profile read. Each is bounded by the account's own rows (small per account); no cache. | CLAUDE.md ("the data per account is small"; no cache layer). |
| RD-B-42 | **Send a workout never reveals the recipient's preference.** No web page, component or iPhone screen reads `ProfileDto.canSend`. Wherever the button is shown it is enabled: primary for a friend, secondary for an outgoing request or no relationship (as `p3s-states-*` frame 2 draws it). The picker lists sources for every resolved, unblocked person. The recipient's preference surfaces only as the shipped refusal, "That person isn't accepting workouts from you.", after the lifter confirms a send, exactly as Send in Overload answers today. A guard (§14.4) keeps `canSend` out of the UI code. | 27B RD-29 (refusals are neutral; only a visible person's policy refusal is named, and only in answer to a send); RD-B-2; design-system social rules 1 and 4; review of #510. |
| RD-B-43 | **Highlights are part of `GET /me/profile-summary`** (`highlights: LoggedExerciseListItemDto[]`), computed on the server with `listLoggedExercises(account, { calls: false })` and `selectHighlights`, for the web page and the API alike. The profile no longer depends on `GET /history/exercises`, which resolves the entitlement and fails when the plan check fails; the summary resolves none, so Highlights render on any plan state. The list item type already holds no Pro value (calls live in a separate map). The no-calls read sits in `lib/profile/summary.ts`, outside the mobile API files, and the `plan-check.test.ts` and `progression-gate-guards.test.ts` pins record it (§10.4). | A6 RD-A6-45 (`calls: false` is the read without a Pro value); RD-B-6, RD-B-28 (Free, no plan check); CLAUDE.md mobile API rules (additive); review of #510. |
| RD-B-44 | **The Highlights tab has its own icon-map entry,** `highlights` (Lucide `star`, SF Symbol `star`), rather than reusing `newBestSet`'s `trophy`, which keeps its one meaning (a new best set). | Contract §6 (one concept, one entry); the shipped map's `newBestSet: trophy`; review of #510. |
| RD-B-45 | **Between you is bounded by the shipped inbox read:** `listInvitations` returns at most 50 invitations per direction (`invitationRows`' default), so an exchange older than the newest 50 in a direction is not listed in Between you and is reached through "All in Shared". No by-person read is added. | Reuse of the shipped read (RD-B-13); a lifter with more than 50 live invitations in one direction is rare, and Shared lists everything; a by-person read in `social-access.ts` is a future option, not needed now. |
| RD-B-46 | **Gyms on your own profile are allowed.** A machine tile's "at {gym}" and a goal achievement's gym are owner-only values on the owner's own profile, read from the owner's rows and served only to the owner. Design-system social rule 5 ("No legal names or gym locations on social surfaces") governs what another account sees; it does not apply to the owner's own view. A friend's profile, Between you and every response about another account still carry no gym. | CLAUDE.md first invariant (owner-only reads); design-system social rule 2 ("Your own profile data is yours"); A4 (a machine's best is per gym); review of #510. The skill amendment is in the owner notes. |
| RD-B-47 | **The dot row when working sets exceed planned** (an A3b added exercise): the row grows to `min(12, working)` dots, all filled, and the label reads "{working} sets, {planned} planned" ("14 sets, 12 planned"); below or at planned, dots show the plan and the label "{working} sets"; Wing-It (or a planned sum of 0) fills one dot per set. One shared function, `workoutTile`. | A3b (added exercises can exceed the plan); truthful labels (contract §13); review of #510. |
| RD-B-48 | **The active block's meta line counts sessions,** "Week 4 of 6 · Upper/lower · 4 sessions", because `MesocycleSummaryDto.sessionCount` counts sessions, not scheduled days (a session without a day, or two on one day, would make "days" wrong). | Shipped `MesocycleSummaryDto`; truthful labels; review of #510. |
| RD-B-49 | **Shipped words win:** Between you uses `INVITATION_KIND_LABEL` ("Workout", "Workout structure", "Training block"), and the You row and its references are "Shared with me" (`SOCIAL_COPY.sharedWithMe`), the shipped name of the inbox, so no second vocabulary appears. | Contract §13 (one word per concept); the shipped `social/copy.ts`; review of #510. |
| RD-B-50 | **The canary sweep pins the shipped person resolution:** F (blocked by A) gets `not_found` for A (`blockedMe`); G (who blocked A) gets `relationship: "blocked"` with the same five keys (`iBlocked`); E gets the five keys when A is discoverable and `not_found` when A is private; the sweep runs in both discoverability states. The test follows `resolvePerson`; `resolvePerson` and `sendInvitation` are not changed to fit it. | Shipped `social-access.ts` (`resolvePerson`); 27B RD-29; 27C (private by default); CLAUDE.md testing priority 1; review of #510. |
| RD-B-51 | **Slicing:** `listSendSources` (§8.4) and `sendToPersonAction` (§8.6) land in PR 2 with the server reads, so PR 2 runs all of §14, including the sweep's `listSendSources` case and §14.2a's hostile-input tests for the action (client-supplied username, kind and sourceId; another account's source, a missing, hidden, blocking or blocked username; the sender always the session). PR 4 only renders them. | CLAUDE.md (risky logic tested hard; scoping never lean); review of #510. |
| RD-B-52 | **The iPhone summary never goes stale after a write:** `["profile-summary"]` is marked by the existing invalidation points (`markDerivedStale`, `invalidateGoalReads`, the block write hooks, `useInvalidateSocial`) and re-read when You is shown (`useRefetchWhenFocused`). Because `markDerivedStale` already runs after logging, editing and skipping sets, correcting an exercise, saving Edit workout and finishing a workout, every path that can complete a goal (`logSetAndReconcile`, `editLoggedSetAndReconcile`, Edit workout's reconcile) is covered. The web re-reads on every render. | Pitch 21i RD-13 (derived reads marked stale, re-read when shown); review of #510. |
| RD-B-53 | **No runbook.** B has no migration, configuration or owner action outside the codebase, like A5 and A6. The device checks (VoiceOver, Dynamic Type, the compact bar, the badge) are listed in the owner notes and copied into the PR bodies of PRs 5 and 6 as unverified until the owner runs them. | CLAUDE.md (the runbook covers what the owner does outside the codebase); A5 and A6 precedent; review of #510. |
| RD-B-54 | **`blockFinishedOn` takes any block status and a nullable start date** (PR 1). §7.3's signature (`"active" \| "archived"`, `startDate: string`) is widened to `MesocycleStatusValue` and `string \| null`, and a draft or a block without a start date answers null, so §15's draft and no-start-date cases are pinned in the one pure rule rather than only in the server's query. The rule itself (over, and trained in the final week, dated by the latest such workout) is unchanged. | Spec §6.2 and §15 (those cases never count); one rule, one place (contract §13 precedent). |
| RD-B-55 | **`betweenYou` takes a required fourth argument, the viewer's time zone** (amended after review of #511: no UTC default), and dates an invitation's `createdAt` or `respondedAt` instant as that zone's calendar day; `todayIso` still decides when the year shows. An accepted invitation with no `respondedAt` reads "added" with no date rather than borrowing the sent date. §7.4's call gains the argument. | CLAUDE.md "Today is per account" (no date from the server's or a fixed zone); a pure module cannot read a zone itself; truthful words (contract §13). |
| RD-B-56 | **Achievement dates show the year only when it is not this year, the first workout's included** (amended after review of #511: design §6.3's "Aug 24, 2026" is an example row, and its rule "Dates show the year when it is not this year" governs every kind): "Aug 24", "Reached Nov 20", "Reached Nov 20, 2025". One formatter, `formatMonthDay`. Within one date and kind, rows order by title and then by id, so the order is total. `achievementsOf` sorts its `finished` input by date with a stable sort, keeping the server's `completedAt` and `id` order within a date. A block's final day is `plannedEndDate`, the one formula, and its final week the seven days ending on it. | Design §6.3; determinism (RD-B-7 precedent); RD-B-9 (training order); `plan/calendar.ts` (the only place week math happens). |
| RD-B-57 | **`YOU_COPY` is unchanged in PR 1.** The shipped A2 You screens still render `YOU_COPY.ownerNote` and `YOU_COPY.hiddenLabel` ("Hidden from search"), and no UI changes in PR 1. The new words are `PROFILE_COPY.ownerNote` and `PROFILE_COPY.privateProfileLabel` ("Private profile, hidden from search", design §10); `YOU_COPY.ownerNote` is removed when PRs 3 and 5 move its last callers. | Spec §16 (PR 1: no UI uses the new words yet); §7.1 (replacement), done when the callers move. |
| RD-B-58 | **A few more shared words than §7 names,** so both clients say the same thing: `highlightTileWords` (a tile's value, meta, gym line and spoken label, design §6.3 and §10), `achievementLabel` (design §10), `PROFILE_COPY.countLabel`, `handleLine`, `badgeLabel`, `withCount`, `sentSubtitle`, `declineLabel`, `openLabel`, `tabsLabel` ("Profile sections", the tab list's accessible name: spec §10.2's `nav aria-label`, and the iPhone `tablist` label), the error lines of design §8, and the preview's Friends empty and hidden-search words. Shipped words are referenced, never retyped (`SOCIAL_COPY.friends`, `requests`, `sharedWithMe`; `YOU_COPY.noName`, `findFriends`). Counts take their singular at 1 ("1 set", "1 week", "1 workout", "1 session") through one shared `plural` (`packages/shared/src/words.ts`). | Spec §7.1 ("every new word in design §6 and §8"); spec §10.2; `preview.tsx` (the visual contract); RD-B-48's "1 session" pattern; RD-B-49 (one word per concept). |
| RD-B-59 | **Find people's hint is the shipped `SOCIAL_COPY.searchHint`** ("Type 3 or more characters of a username.", from `PEOPLE_QUERY_MIN`), preceded by one new sentence, `PROFILE_COPY.findOnlyDiscoverable` ("Only people who turned on search appear here."), which carries no number. Design §6.7 calls "Only people who turned on search appear here. Type at least 3 characters." the shipped hint; it is not: the shipped hint is the `searchHint` line above. The number stays in one place. | Contract §13 (one word per concept); shipped `social/copy.ts` and `social/limits.ts`; review of #511. |
| RD-B-60 | **The send picker's sources** (`listSendSources`, PR 2) return `{ thisBlock, recent, blocks }`, each a list of `{ kind, sourceId, title, subtitle }`: the active block's sessions Monday → Sunday then unscheduled ("6 exercises"), finished workouts of this and the previous month newest first, at most ten ("Fri, Dec 4", `formatPlanDate`), and the blocks in `orderBlocks` order with `blockMetaLine` (no workout count). A session with no exercises is not offered, because the shipped template snapshot refuses it; every block is listed and an empty one gets the shipped refusal after Send. The previous month is read only when the calendar's `prevMonth` exists, so the clamp never reads one month twice. | Design §6.10 (sections, subtitles, at most ten); spec §8.4; the shipped `templateSnapshot` refusal; RD-B-48 ("sessions"). |
| RD-B-61 | **§14.4's "type-level check" is a static guard in PR 2:** no file under `app/(app)/people/**`, `components/social/**` or `apps/mobile/src/social/**` names a server-only person type or identity field (`PersonView`, `PersonRef`, `personId`, `policyRefuses`, `userId`, `firstName`, `lastName`, `email`) or imports `social-access.ts`, and the serialized key sets of `PersonDto`, `ProfileDto` and `InvitationSummaryDto` are pinned. The person components are rebuilt in PRs 4 and 6, which give them `ProfileDto \| PersonDto` props under the same guard. | Spec §14.4, §16 (PR 2 lands the guards; PRs 4 and 6 the components); CLAUDE.md first invariant. |
| RD-B-62 | **The canary sweep lets B's own export carry the two invitation titles.** `GET /me/export` is B's data-rights copy of its own rows: its `shareInvitations` (what B sent) and `social.invitations` (both directions, shipped Pitch 27B §9) name "Between Us Block" and "Between Us Template". The sweep allows the titles there for B only, and fails on them anywhere else in the export, in any other answer, or for C to G. | Shipped export (Pitch 27B spec §9, CLAUDE.md "export stays free"); §14.2's intent (no A-related string beyond the invitations addressed to B). |
| RD-B-63 | **Sweep mechanics:** "7731" is searched after removing UUID-shaped substrings (a random hex id can hold those digits), and 7731.25 is also checked as a number at any depth; the IANA zone "Atlantic/Canary" in `GET /me/profile`'s shipped zone list is excluded from the "Canary" search; `GET /exercises/{id}/goal-form` answers an exercise the bearer can't see with its shipped 200 "not_found" reason (21i E7), so its pin is byte-equality with the random-UUID answer rather than a 404; the per-account mobile rate limit is reset between routes, in the test only. | Spec §14.2 (no flake, no false pass); shipped 21i and 21j behaviour unchanged (RD-B-50's rule: the test follows the shipped code). |
| RD-B-64 | **E2's additive fields reach the shipped calendar tests that pin whole entries** (`history-calendar.int.test.ts`, `mobile-history-calendar.int.test.ts`): their expected entries gain `workingSetCount` and `plannedSetCount`, and the list-equality helper ignores the two as it already ignores `gymName` and `exerciseCount`. No existing field, id, name or state changes. | Spec §8.3, §9.2 (additive); §14.5 (existing suites kept green). |
| RD-B-65 | **Goals reached and the goal achievements are one set:** goals archived as completed, read with `archivedAt` present, and the count is the length of that dated list. The database already refuses an archived goal without `archivedAt` (`goals_lifecycle_consistent`, migration `5_goals`), so this is exactly §6.2's count; the explicit filter and the shared list make the two impossible to disagree, and a test pins both the constraint and the equality. No spec text changes. | Spec §6.2, §7.3 (achievements dated by `archivedAt`); RD-B-4; migration 5_goals; security review of PR 2. |
| RD-B-66 | **The canary sweep's extended detectors** (security review of PR 2): A's DERIVED values are canaries, raw and in the rounded forms the app serialises, matched as whole numbers (e1RM through `estimateOneRepMax`, every volume total of A's 20 canary sets, the next and deload loads and their 5 lb steps, an active goal's target weight, target e1RM and percent, chosen at 9437.5 × 29 so the percent is 59); `isFavorite` or `hasAnyFavorites` true reaches no one but A; A's library-exercise answers are swept as B to G on the three exercise routes, inspect-only (a library id is not A's, so there is no equality pin); A's gym id fills the only two id-carrying query parameters (`scope` on the exercise history, `gymId` on the goal form); `/workouts/{id}` is swept in full and with `fields=core`; A's schedule move, missed-day resolutions, share link and gym baseline ids join A's ids; the two invitations' ids are walked through every path parameter, including `/invitations/{id}` as C to G, and are treated like the titles (B, a party to both, meets them only where it meets the titles); A's share CODE is never walked through `/shared/{code}`, because by design (Pitch 27) it opens the snapshot for anyone holding it, but no answer to B to G may carry it; and the `Atlantic/Canary` exclusion applies to `GET /me/profile` only. No shipped read computes a volume, so that detector is a guard and does not fire on A. | Spec §14.2 (no A-derived value reaches anyone else); CLAUDE.md testing priority 1; security review of PR 2. |
| RD-B-67 | **The sweep's positive control:** the same detectors run as A, over every GET route (with A's own ids in every parameter) and every web read. Every route and read must return at least one canary to A, except an explicit, justified list of fifteen that hold no training (the unknown-path 404, app config, friends, the deletion inventory's row counts, the plan and access state, the profile settings, the privacy choices, people search and A's own profile, release notes, social counts, and their web reads). Each history week and calendar month the sweep queries for A's training days must return one of A's finished workouts, and every detector (Canary text, 7731, derived values, ids, the share code, the invitation markers, minutes, the percent, the weight and favorites) must fire on A's own data at least once. | Security review of PR 2 (a sweep that cannot see A's data proves nothing); spec §14.2. |
| RD-B-68 | **Static guards tightened** (security review of PR 2): `social-access.ts` may name no table the schema maps except the four social ones, matched as a whole word anywhere in its code, so a bare `FROM logged_sets` fails as well as a quoted one, and it may not use `Prisma.raw` or an unsafe raw query; `lib/profile/**` resolves every static, dynamic and `require` specifier, so a relative import of `lib/db` fails, and it may not use a computed import; and `sendToPersonAction`'s first statement is `await requireAccount()`, before any argument is read, with `sendInvitation(account, { username, kind, sourceId })` its only use of them. | RD-B-5, RD-B-61, spec §8.6, §14.4; security review of PR 2. |
| RD-B-69 | **Web profile tabs are a `tablist` (shadcn Tabs) with the choice in the URL** (supersedes RD-B-25's web half, PR 3): the owner's PR 3 brief asks for a `tablist` with roving focus, so `ProfileTabs` is the shipped shadcn `Tabs` (`variant="line"`, underline in the solid accent, icons from the icon map with `highlights` → star per RD-B-44). The three panels stay server-rendered and are passed to the client island as props, so there is still no client fetch; `?tab=` selects the panel on load, and choosing a tab writes `?tab=` back with `history.replaceState` (keeping `through`, dropping `tab` for Highlights). Consequence: `getHistoryMonth` is read on every `/you` render, not only for `?tab=workouts` (§10.1); it is a scoped, account-only read, its failure is the Workouts panel's own line, and (amended after review of #513) it runs in the Workouts panel's own async server component inside `<Suspense>`, so it never holds up the rest of the page (RD-B-79), at most twelve months (RD-B-76), and every panel stays mounted (RD-B-80). | Owner brief for B PR 3 ("tabs as a `tablist` with roving focus (shadcn Tabs)"); CLAUDE.md data access (server-rendered panels, no client fetch); RD-B-44. |
| RD-B-70 | ~~Help and Settings stay at the top right from 768 px.~~ **Superseded by RD-B-78** (review of #513, OD-2): `p3w-dProfile-*` draws no "?" or gear on the desktop profile, so You follows the board. | OD-2; RD-B-78. |
| RD-B-71 | **The desktop header applies from 768 px** (`md`): avatar 112, name, inline lowercase counts, the handle line with the lock, and Edit profile · Find friends · Privacy; the side column's two cards sit under the header in two columns at 768–1023 and become the 360 px right column from 1024 (`lg`). Below 768 the phone header (avatar 88, stacked counts) and the two inbox rows render instead. | Design §6.2 ("768–1023: the desktop header"), §8. |
| RD-B-72 | **Find friends opens `/people` in PR 3.** `/people/find` is built in PR 4; the link is one constant (`FIND_FRIENDS_HREF`), which PR 4 repoints. Edit profile and Privacy open `/settings/privacy` (Profile & privacy); the username-less link opens `/settings/account`. | Spec §16 (PR 4 adds `people/find`); shipped settings routes. |
| RD-B-73 | **There are no new `/you/*` routes.** The "sub-routes" for Blocks, Workouts and goal history are the shipped destinations the profile links to: a block opens `/plan/{id}`, a workout tile `/history/{loggedSessionId}`, a goal achievement and the Goals reached count `/goals/history`, and the Workouts count `/you?tab=workouts#profile-sections`. Empty states link Build a block → `/plan` and Go to Today → `/`. | Spec §10.1 (only `you/page.tsx` changes for You); design §6.3–§6.5 (destinations). |
| RD-B-74 | **Each read on `/you` is settled on its own** (`you/reads.ts`): a failure logs one owner-only line, `[o2b] read <name> <ErrorName>`, with no account, id or message, and renders that read's line with Retry (`router.refresh()`); Next's control-flow errors are rethrown (`unstable_rethrow`). Your own fields failing renders the page's error line under the header row; the summary failing hides the counts (never zeros), Highlights and achievements, and leaves archived blocks without a workout count. A `loading.tsx` skeleton in the final shape covers the first render. | RD-B-32; CLAUDE.md personal data (never log names or ids). |
| RD-B-75 | **The Workouts month name carries its year when it is not this year** ("December 2025", "Show November 2025", "No workouts finished in December 2025 yet."), and a tile's date does the same; within this year the bare month and "Fri · Dec 4". | RD-B-56's rule ("the year shows when it is not this year"), applied to the Workouts tab. |
| RD-B-76 | **`?through=` loads every month from this one down to it in one render, capped at twelve months** (amended after review of #513): `through` more than eleven months before this month, in the account's timezone (the calendar's `thisMonth`), is raised to that eleventh month, so a crafted `/you?through=1900-01` reads at most twelve months whatever the calendar's first month; this month is read first, then `through` (which `getHistoryMonth` clamps to the calendar's first month), then the months between three at a time, never one parallel read per month; each month is read once, and an invalid or future `through` is ignored. "Show {month}" is not offered past the cap; every month's Calendar link opens History, which goes further back. A test pins the cap with a far-back `through` and a calendar that starts in 1900. | §10.1; RD-B-12; RD-B-60's clamp rule (no month read twice); review of #513 (an unbounded `through` was about 1,500 parallel reads). |
| RD-B-77 | **Gallery scope (A1):** `/design-system` gains the profile header (normal, a no-display-name account with failed counts), the inbox rows (waiting and empty), the four notes, the tabs with all three panels, and extra workout tiles, from static mocks. The side cards are not in the gallery, because they import the shipped Accept/Decline server action and the gallery imports no data or action module; the page and component tests cover them. `PrivacyNote` and `RelationshipNote` are built now for the gallery and PR 4. | `design-system-gallery.test.tsx` (no data imports); spec §16 PR 3. |
| RD-B-78 | **From 768 px You draws no "?", and from 1024 px no gear** (OD-2, `p3w-dProfile-*`; supersedes RD-B-70): on a phone both 44 px capsules stay (`p3s-me-*`). From 768 px the "?" goes, because the rail and the sidebar carry Help & guides (the help step's first target, `nav-help`). The gear stays at the top right on the rail (768–1023), which has no Settings link and which no board draws, so Settings stays reachable there; from 1024 it goes, as the board draws, and the sidebar's gear on the account row carries Settings. The tour's Settings and Profile & privacy steps gain a first target, the new `nav-settings` anchor on that sidebar gear (shown from 1024 only), then `you-settings` (phone and rail), so a visible target exists at every width; the words stay A5's. Tests pin the classes, the anchor and the targets. | OD-2 (`p3w-dProfile-*`); review of #513; tour registry ("the first visible target wins"); `navigation.test.ts` (Settings stays reachable). |
| RD-B-79 | **The Workouts panel streams on its own:** `YouWorkouts` (`app/(app)/you/workouts-section.tsx`) is an async server component inside `<Suspense>` with a skeleton in the panel's shape (`WorkoutsSkeleton`, `aria-busy`), so the History months never hold up the header, the rows, Highlights or Blocks. The page's other reads stay one `Promise.all`. | Review of #513; design §8 (Loading); CLAUDE.md data access (server-rendered, no client fetch). |
| RD-B-80 | **Every tab panel stays mounted** (`forceMount`, hidden with `data-[state=inactive]:hidden`): each tab's `aria-controls` names a panel that is in the document, and a panel keeps its state across tabs (an expanded Show all stays expanded). Tests pin both. | WAI-ARIA tabs pattern (`aria-controls`); review of #513. |
| RD-B-81 | **"Finished workouts show here." is decided by the summary's count:** with the summary, `counts.workouts === 0` shows the empty state and reads no month at all, so an account with only cardio or an unfinished workout gets it (not "No workouts finished in December yet." with a Show button); a count above zero always shows the month lines. With the summary failed, the months decide (nothing in any loaded month and no month before them). | Design §6.5, §6.11; RD-B-12; review of #513. |
| RD-B-82 | **A failed summary has one Retry:** "Couldn't load your counts." with Retry, rendered once under the name at every width; the counts' places stay empty (never zeros), and the Highlights panel says "Couldn't load your best sets." without a second Retry, since both are the same read. Achievements are omitted. | RD-B-32 (one read, one line with Retry); contract §5.1; review of #513. |
| RD-B-83 | **44 px targets on the header:** the phone's Edit profile and Find friends are the default 44 px buttons; from 768 px the three pills are `size="sm"` buttons (36 px with the 44 px hit area), never a height override; "Choose a username" takes a 44 px hit area around its one line, so nothing shifts. | A1 contract §5 ("sm only with a 44 hit area"); A6 RD-A6-25; review of #513. |
| RD-B-84 | **Token-only styling on the new pills and notes:** the Accept pill and the Open pill deepen on hover with an inset `accentEdge` ring (no brightness filter), and the profile notes use `rounded-panel` (16), the radius of the shipped notes, not a literal 14 px. | `overload-design-system` (tokens only); `upgrade-note.tsx`; review of #513. |

## Open Questions

None. The owner's gate is the Production promotion of Overload 2.0.

**Owner notes:**

- **Decisions made on your behalf:**
  - Send a workout on a friend's profile (RD-B-16), resting on `phase-3-architecture.md` §7.2 and the boards; it replaces 27B RD-44, a run decision, and keeps that decision's reason (one send path, the snapshot built from the source the sender picks).
  - Send a workout is always enabled where it is shown; a recipient's preference shows only as the shipped refusal after a send (RD-B-42).
  - Highlights are served inside `GET /me/profile-summary`, so a failed plan check never hides them (RD-B-43).
  - What counts as an achievement and when it is reached (RD-B-8, RD-B-9), and which four lifts are Highlights (RD-B-7).
  - Two `p3s-states-*` sentences reworded so no screen reveals another person's search or sharing setting (RD-B-14); "not opened" becomes "waiting" (RD-B-15); names are shown as typed, never shortened (RD-B-21).
  - The profile shows best sets only; Pro records stay on the exercise page (RD-B-6).
  - A block counts as finished only once it is over and was trained in its final week (RD-B-9); the dot row and labels handle sets above the plan (RD-B-47); the active block's line says "sessions" (RD-B-48); shipped words "Shared with me" and the invitation kind labels are kept (RD-B-49); your own gyms show on your own profile (RD-B-46).
- **Migration:** none. Nothing to apply to `overload-dev` or Production.
- **Deferred to Phase C:** `p3s-friendOptIn-*`, `p3s-states-*` frame 8, any friend-visible stat, the friend count shown to others, visibility switches, public profiles. Photos stay unapproved (OD-9).
- **Upstream amendments (not edited here):**
  - `phase-3-architecture.md` §7.2: the request-from-a-private-profile and request-sent notes use RD-B-14's words.
  - `overload-design-system` social rule 1 ("never shows … counts or dates"): clarify that Between you shows invitation dates (sent, added), which the Shared inbox already shows, and never training dates.
  - 27B spec RD-44: replaced by RD-B-16 (a profile has Send a workout; the one send path and its server-built snapshot are unchanged).
  - `overload-design-system` social rule 5 ("No legal names or gym locations on social surfaces"): add "Your own gyms may appear on your own profile, which only you see (Overload 2.0 B RD-B-46)."
  - CLAUDE.md product boundaries (27B paragraph): optionally add "Your own profile shows your own training data to you alone (Overload 2.0 B)."
  - `docs/planning/pitch-roadmap.md`: unchanged by B.
- **Linear:** no issues (free-plan limit). The milestone description lists the docs PR and will list the seven implementation PRs.
- **Highlights icon (RD-B-44):** the tab uses `star`, which elsewhere in apps often means "favorite"; Overload's exercise library also has favorites. No code change: say if you would rather the tab use another glyph (for example `sparkles` is taken by Pro, `trophy` by new best sets).
- **Device checks (no runbook, RD-B-53):** VoiceOver order and labels on the profile and the friend profile, Dynamic Type at accessibility sizes, the compact bar's feel, and the You badge on a device. No run can verify these; they are copied into the PR bodies of PRs 5 and 6 as unverified for you to run on the staging OTA.
- **Production:** not authorized. Nothing here touches Production data, Stripe, the free-Pro period or a Production OTA.

## Future considerations

- Phase C's opt-in highlights would read through `social-access.ts` and reuse `selectHighlights` and `achievementsOf` for the shared subset, never the owner-only DTO.
- A "Show all" for Highlights could open History → Exercises filtered to records, if lifters ask.
- An outbox detail screen would let your sends in Between you open.
