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
| **Block finished** | A block with status `active` or `archived` and a start date, with at least one finished workout (`mesocycleId` = the block) whose `scheduledFor` falls in the block's final week, `[startDate + 7·(lengthWeeks − 1), startDate + 7·lengthWeeks − 1]`. Its date is the latest such `scheduledFor` (RD-B-9) |
| **Finished workouts per block** | Count of finished workouts per `mesocycleId` (Wing-It workouts have none) |
| **Working sets of a workout** | `splitWorkingSets(le.sets, le.plannedSets).workingSets.length` summed over its exercises, as `historyRowFacts` and the summary count (extras never count) |
| **Planned sets of a workout** | For a planned workout, the sum of its exercises' `plannedSets` (an exercise without one adds nothing); for Wing-It, null |

Every value moves the moment history changes: editing, correcting or finishing a workout, reaching or archiving a goal, archiving a block, or making or ending a friendship. Nothing is cached.

### 6.3 Reads

| Read | Where | Queries |
|---|---|---|
| Profile summary | `getProfileSummary(account)` (new, §8.1) | Four scoped reads and one `social-access` count (RD-B-41) |
| Highlights | `listLoggedExercises(account, { calls: false })` (shipped) + `selectHighlights` (new, shared) | Shipped |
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

Keeps items with `bestSet !== null` and `!isArchived`; sorts by `newBest` (true first), then `kind` (`loaded`, `machine`, `bodyweight`), then `lastIso` descending, then `name` ascending (locale-independent `<`); returns the first four (RD-B-7). It never reads `calls` or `locked`.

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
export function blockFinishedOn(block: { startDate: string; lengthWeeks: number },
  finishedDates: string[]): string | null;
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

Keeps invitations whose `person.username === username` and whose `status` is `pending` or `accepted`; incoming pending → `open`, incoming accepted → `view`, outgoing → `null`; newest `createdAt` first; at most ten (RD-B-13, RD-B-15). Subtitles: "{Kind} from {name} · waiting for you", "{Kind} from {name} · added {respondedAt}", "You sent the {kind} · {createdAt} · waiting", "You sent the {kind} · {createdAt} · added". Kind words: Block / block, Template / template, Workout structure / structure.

### 7.5 `profile/blocks.ts` (new, pure)

`blockMetaLine(summary: MesocycleSummaryDto, todayIso: string, finishedWorkouts: number | undefined): string` — design §6.4: active "Week {w} of {L} · {splitLabel} · {sessionCount} days" (week from the start date and today, clamped to 1…L, with the shipped `activeWeekNumber` arithmetic), draft "{L} weeks · not started", archived "{start} – {end} · {L} weeks · {n} workouts" (the count omitted when undefined). `orderBlocks(lib: PlanLibraryDto)`: active, drafts newest first, archived newest first.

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

`workouts`, `achievement`, `ownerOnly`, `sharedTemplate`, `requested`, `blockedPerson`, `personNotFound`, `calendar`, `menuOpen`, as design §13 lists them (RD-B-33). The shipped map test checks every Lucide name is canonical.

## 8. Server functions (web, `apps/web/src/lib/`)

### 8.1 `profile/summary.ts` (new, server-only)

```ts
export async function getProfileSummary(account: Account): Promise<ProfileSummaryDto>;
```

On `account.db` (scoped), in parallel:

1. `loggedSession.findMany({ where: { status: "complete" }, select: { id: true, scheduledFor: true, mesocycleId: true }, orderBy: [{ scheduledFor: "asc" }, { completedAt: "asc" }, { id: "asc" }] })` → Workouts, milestones, first workout, `blockWorkouts`, and the final-week dates per block.
2. `goal.findMany({ where: { status: "archived", archiveReason: "completed" }, select: { id, targetWeightLbs, targetReps, archivedAt, exercise: { select: { name: true } }, gym: { select: { name: true } } } })` (no `deletedAt` filter: history never hides an archived exercise).
3. `mesocycle.findMany({ where: { status: { in: ["active", "archived"] }, startDate: { not: null } }, select: { id, name, startDate, lengthWeeks } })`.
4. The account's time zone, as Today reads it (the shipped profile read), to date `archivedAt`.
5. `countFriends(account)` (§8.2).

Then `achievementsOf` (§7.3). It never reads another account's rows, never reads `db.ts`, and imports from `social-access.ts` only `countFriends`. It writes nothing.

### 8.2 `data/social-access.ts` (one addition)

```ts
/** The actor's accepted friends that listRelationships would list (Overload 2.0 B). */
export async function countFriends(account: Account): Promise<number>;
```

One `$queryRaw` on `account.db`: `count(*)` over `friendships` that include `account.userId` with `status = 'accepted'`, joined to the other side's `profiles` with `status = 'active'` and a username, and `NOT EXISTS` a block either way: the same predicates as `listRelationships`, and nothing else. It reads no profile field and no training table, and returns a number only.

### 8.3 `logging/history-month.ts` (additive)

`addContext` selects, per logged exercise, `plannedSets` and `sets: { select: { setNumber: true } }` (replacing `_count.sets`, from which `exerciseCount` is still derived), and sets on each logged workout entry `workingSetCount` (`splitWorkingSets`, §6.2) and `plannedSetCount` (§6.2; null for `kind = wing_it`). No other field, id, name or state changes. The History calendar ignores the two fields.

### 8.4 `profile/send-sources.ts` (new, server-only; web send page)

`listSendSources(account)` returns the three picker sections from shipped owner-only reads: the active block's sessions (`listMesocyclesForHome` or the plan read the web Plan page uses), finished workouts of this and the previous month from `getHistoryMonth` (newest first, at most ten), and the plan library. It returns `{ kind, sourceId, title, subtitle }` items only. The iPhone builds the same sections from `GET /plan`, `GET /history/calendar` and `GET /mesocycles` (§9.3).

### 8.5 `api/mobile/profile.ts` (new)

`readProfileSummary(account)` → `getProfileSummary(account)`, serialized as-is.

### 8.6 Unchanged and reused

`getMySocial`, `updateMySocial`, `getProfile`, `findPeople`, `listFriends`, every relationship write, `listInvitations`, `sendInvitation` (the send page and picker call it with `{ username, kind, sourceId }` exactly as Send in Overload does), `getSocialCounts`, `listLoggedExercises`, `getHistoryMonth`, the plan library reads, `getProfile`'s `ProfileDto`.

## 9. Mobile API (`/api/mobile/v1`)

### 9.1 New

| # | Endpoint | Answer | Notes |
|---|---|---|---|
| E1 | `GET /me/profile-summary` | 200 `ProfileSummaryDto` | `mobileRoute` pipeline: bearer verified with `getUser`, 401 `unauthorized`, 403 `account_suspended`, 426 `upgrade_required`; the account comes only from the token; no query parameters (any is ignored); a read, so no `Idempotency-Key` |

### 9.2 Changed (additive)

| # | Endpoint | Change |
|---|---|---|
| E2 | `GET /history/calendar?month=` | Workout entries gain the optional `workingSetCount` and `plannedSetCount` (§7.7). Old builds ignore them |

### 9.3 Reused unchanged

`GET /me`, `GET|PATCH /me/social`, `GET /social/counts`, `GET /friends`, `POST|DELETE /friends/{username}`, `POST /friends/{username}/accept`, `POST /friends/{username}/decline`, `POST|DELETE /blocks/{username}`, `GET /people?q=`, `GET /people/{username}`, `GET /invitations`, `GET /invitations/{id}`, `POST /invitations`, `GET /history/exercises`, `GET /history/{loggedSessionId}`, `GET /exercises/{id}/history`, `GET /mesocycles`, `GET /mesocycles/{id}`, `GET /plan`, `GET /goals/history`.

**No response about another account changes.** `ProfileDto`, `PersonDto` and `InvitationSummaryDto` keep exactly their shipped keys (RD-B-2), pinned by a test (§14.4).

### 9.4 Compatibility

- Builds 1.0.0 (2) to (5) never call E1 and ignore E2's fields. Nothing is removed or renamed. The `finished`-not-`status` and `?fields=core` compatibility rules are untouched.
- A staging OTA of B on an older runtime is not published: B targets the current staging development build's runtime (no fingerprint change, §12).

## 10. Web UI (`apps/web/src/`)

### 10.1 Routes

| Route | Change |
|---|---|
| `app/(app)/you/page.tsx` | Rebuilt (design §6.1–§6.5): reads `getMySocial`, `getProfileSummary`, `listLoggedExercises(account, { calls: false })`, the plan library, `getHistoryMonth` (only for `?tab=workouts`: this month, then each earlier month down to `?through=YYYY-MM`, which "Show {month}" sets; an invalid or future `through` is ignored, and never earlier than the calendar's first month), `listFriends` and `listInvitations` (for the rows' subtitles), and `getSocialCounts`. Each read is caught separately and renders its own error line (RD-B-32). `searchParams.tab` ∈ `highlights` (default), `blocks`, `workouts`; anything else is `highlights` |
| `app/(app)/people/layout.tsx` (new) | At `lg` and up, a two-pane layout: the Friends list (server-rendered) beside `children`. Below `lg`, `children` only |
| `app/(app)/people/page.tsx` | Phone: the Friends list. `lg`: the right pane's "Choose someone to see their profile." (RD-B-38) |
| `app/(app)/people/find/page.tsx` (new) | Find people (the shipped `PeopleSearch`, restyled) |
| `app/(app)/people/[username]/page.tsx` | Design §6.8–§6.9: `getProfile`; on `not_found`, the in-layout not-found state (not the generic 404 page, so the Friends pane stays); `listInvitations` → `betweenYou`, rendered only when the profile resolved and is not `blocked` |
| `app/(app)/people/[username]/send/page.tsx` (new) | The send picker (design §6.10): `getProfile` (not found → the not-found state; `canSend` false → the shipped line and no list), `listSendSources`, and a server action |
| `app/(app)/people/actions.ts` | `sendToPersonAction(username, kind, sourceId)` → `sendInvitation(account, { username, kind, sourceId })`; returns the shipped result shape; `revalidatePath` of the profile and `/shared` |

Every page calls `requireAccount()`. No page takes an account id from input; a username only selects a target through `getProfile` (`resolvePerson`).

### 10.2 Components

Design §13's table: `components/profile/*` (new) and `components/social/*` (restyled or new). Tabs are links (`nav aria-label="Profile sections"`, `aria-current="page"`), so the profile stays server-rendered with no client fetch (RD-B-25). The Friends search is a client island filtering the server-rendered list in memory (RD-B-31). Accept, Decline, Cancel, Remove, Block and Unblock reuse the shipped `RelationshipButton` actions inside the restyled `RelationshipControl` (a Radix dropdown for "Friends ▾" and "Requested ▾").

### 10.3 Navigation and badges

Unchanged (A2): sidebar You → Profile · Friends · Shared with badges; `navCount`. The phone and rail You badge is unchanged.

### 10.4 Guard and test updates in place

- `tests/unit/plan-check.test.ts`: the `calls: false` importer pin gains `app/(app)/you/page.tsx`, the only new importer.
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

- `api/profile.ts` (new): `useProfileSummary()` (`GET /me/profile-summary`, key `["profile-summary"]`); invalidated by finishing or editing a workout, goal writes, block activation and archive, and every friend write (the existing mutation hooks add the key).
- Reused hooks: `useMe`, `useMySocial`, `useSocialCounts`, `useFriends`, `useInvitations`, `useLoggedExercises`, `usePlanLibrary`, `useHistoryMonth`, `usePlan`, `useProfile`, `useRelationship`, `useSendInvitation`.
- `profile/ProfileScreen.tsx`: design §6.1, §6.3–§6.5, §6.11; tab state in the screen (kept across a push and pop); the compact bar (RD-B-27) from the scroll offset past the header, with `useReduceMotion` and the reduced-transparency flag; pull to refresh refetches every query on the screen.
- `social/FriendsScreen.tsx`, `PersonScreen.tsx`, `BetweenYou.tsx`, `RelationshipControl.tsx` (an action sheet for "Friends ▾", "Requested ▾" and "···"), `SendPickerScreen.tsx`.
- Tour anchors stay: `more-header` (on the handle header), `more-friends` (the Friend requests row), `more-shared` (the Shared with you row), `more-help`, `more-settings`.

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

### 14.2 The friend canary sweep (`friend-canary.int.test.ts`, new)

**World.** Owner A holds canaries in every training table: a custom exercise "Canary Press", a gym "Canary Gym", a block "Canary Block" with a session "Canary Session", finished workouts whose sets are 7731.25 × 13, a completed goal of 7731.25 × 13, a Wing-It workout named by the shipped rule, and a cardio log of 77 minutes. Around A:

- B, an accepted friend; A sent B one template invitation built only from library exercises and titled "Between Us Template", and B sent A one block invitation titled "Between Us Block" (the only A-related strings B may see);
- C, with a pending request to A; D, to whom A sent a request;
- E, a discoverable stranger; F, whom A blocked; G, who blocked A.

**Sweep.** For each of B to G, as that account:

1. every `GET` route in the mobile route registry, with A's username, A's ids and a random UUID substituted into every path parameter in turn, and every query parameter the route reads;
2. the web server functions the pages call: `getProfile(A)`, `listFriends`, `listInvitations`, `getSocialCounts`, `getProfileSummary`, `listLoggedExercises`, `getHistoryMonth` (this and last month), the plan library, `listSendSources`, `betweenYou(listInvitations(), A)`.

**Assertions.**

- No serialized body contains "Canary", "7731", "77 min" or any of A's `loggedSessionId`, `loggedExerciseId`, `loggedSetId`, `goalId`, `mesocycleId`, `sessionId`, `gymId` or custom `exerciseId`.
- No body contains A's Workouts count, Goals reached count or Friends count as the value of a `counts` key, and every `counts` object equals the caller's own computed counts.
- An id route given A's id answers exactly as it answers a random UUID: 404 `not_found` with the same body.
- B's `GET /people/{A}` body has exactly the keys `username`, `displayName`, `relationship`, `bio`, `canSend`; C's, D's and E's likewise; F's is the blocked view of the same keys; G's is `not_found`, identical to a missing username's.
- B, and only B, sees "Between Us Template" and "Between Us Block", and only inside `/invitations` answers and `betweenYou` rows.

The registry sweep enumerates routes from the same registry `mobile-api.int.test.ts` checks for completeness, so a future `GET` route joins the sweep automatically.

### 14.3 Mobile API registry (`mobile-api.int.test.ts`)

- `"GET api/mobile/v1/me/profile-summary"`: `accountEndpointMatrix` (401, 403 suspended, 426, a deleted account's token) and an isolation block (§14.1's answers through the route; `noIds` of the other account).
- `"GET api/mobile/v1/history/calendar"`: the two new fields are computed from the bearer's own sets only (another account's sets in the same month change nothing).

### 14.4 Guards (`apps/web/tests/unit/social-privacy-guards.test.ts`, new)

- `social-access.ts`'s SQL names only `profiles`, `friendships`, `user_blocks` and `share_invitations` (no `logged_`, `goals`, `mesocycles`, `sessions`, `gyms`, `exercises`, `cardio_logs`, `workout_shares`).
- `lib/profile/**` imports nothing from `lib/data/db`, imports from `social-access.ts` only `countFriends`, and imports no `workout-share-access`.
- The serialized key sets of `ProfileDto`, `PersonDto` and `InvitationSummaryDto` (built from fixtures through `personDto`, `getProfile`'s mapper and `summaryDto`) equal the shipped sets.
- `apps/web/src/app/(app)/people/**` and `apps/mobile/src/social/**` reference no field outside those DTOs for another person (a type-level check: the person components accept `ProfileDto | PersonDto` only).

### 14.5 Existing suites kept green

`social.int.test.ts` (27B), `sharing.int.test.ts`, `exercise-history.int.test.ts`, `history-calendar.int.test.ts`, `history-row-facts.int.test.ts`, `account-deletion.int.test.ts`, `export.int.test.ts`.

### 14.6 Coverage registry

No new owned model. `coverage.ts`'s header gains: "Overload 2.0 B (Profile & Friends): no new owned model; new owner-only reads. profile-summary.int.test.ts proves the profile summary and the friend count never read or reveal another account's rows; friend-canary.int.test.ts proves a friend, a requester, a stranger and a blocked or blocking account read none of the owner's training data through any mobile GET route or profile read; mobile-api.int.test.ts covers GET /me/profile-summary."

## 15. Testing (beyond §14)

**Shared unit** (`apps/web/tests/unit/`):

- `profile-highlights.test.ts`: the order (new best, kind, recency, name), at most four, archived and no-best-set lifts excluded, `calls` and `locked` ignored.
- `profile-achievements.test.ts`: each milestone at exactly N workouts and not at N − 1; dates in training order (a late-logged earlier workout moves the date); first workout; goal dates in the account's time zone across midnight; block finished in its final week only, by the latest date, not for a draft or a block without a start date; tie order; the 50 cap; empty input.
- `profile-between-you.test.ts`: username filter (case as stored), statuses, directions and actions, newest first, ten at most, subtitles.
- `profile-blocks.test.ts`: the three meta lines, week clamping, order.
- `profile-copy.test.ts`: `PROFILE_COPY` pinned to design §6; `personName`; every string passes `assertIphoneWords`.
- The icon-map test covers the nine additions.

**Server integration** (`apps/web/tests/integration/profile-summary.int.test.ts`, new): §6.2's definitions one by one; computed on read (finish a workout, correct one, reach a goal, archive a block, end a friendship: the next read changes and no table changed); `history-calendar` fields (`workingSetCount` equals `historyRowFacts` for the same workout; Wing-It `plannedSetCount` null).

**Web:** component tests where the web unit project renders components (ProfileHeader states, rows with zero, tabs `aria-current`, the relationship states table of design §6.9, Between you hidden on not found and blocked).

**iPhone** (`apps/mobile/tests/`):

- `profile.test.tsx`: header with and without username and display name, the lock's label, counts as links, tabs (state kept across a push), Highlights from a `LoggedExerciseListDto` fixture, achievements collapsed to five, Blocks, Workouts with "Show {month}", every empty and error line, never zeros on a failed summary, compact bar with Reduce Motion (no animation) and Reduce Transparency (solid).
- `friends-profile.test.tsx`: the list and local search, each relationship state, Between you from an `InvitationsResponseDto` fixture (another person's invitations never shown), not found with no Between you, Send a workout disabled with the shipped line, the picker's sections and its empty line, `share-send?to=` opening on the confirmation.
- `you-badge.test.tsx`: the sum, hidden at 0, "99+".
- The rendered-text purchase-word scan over the new screens.

**Visual:** §17.

**Not run by an unattended run:** device checks (VoiceOver, Dynamic Type, the compact bar's feel, the badge on a device). Reported as unverified.

## 16. Slicing (reviewable PRs into a feature branch, then `staging`)

| PR | Content | Tests | Clients | OTA or build |
|---|---|---|---|---|
| 1. Shared words, selectors, contracts, icons | §7 (no UI uses them yet) | §15 shared unit | — | None |
| 2. Server reads and API | §8.1–§8.3, §8.5, E1, E2, `countFriends` | §14 (all), §15 server integration | API | None (web deploy to staging) |
| 3. Web You profile | §10.1 `/you`, profile components, gallery additions | Web component tests, guard pin updates, gallery baselines | Web | None |
| 4. Web Friends and friend profile | §10.1 `/people/**`, `/people/find`, `/people/[username]/send`, §8.4 | Web component tests, route tests, gallery baselines | Web | None |
| 5. iPhone You profile and badge | §11 profile, badge, `more/block`, `more/goal-history` | `profile.test.tsx`, `you-badge.test.tsx`, words scan | iPhone | Staging OTA |
| 6. iPhone Friends and friend profile | §11 social screens, picker, `share-send?to=` | `friends-profile.test.tsx`, words scan | iPhone | Staging OTA |
| 7. Guidance and final review | Help articles, tour words, release note (§18 of design, RD-B-35, RD-B-36), final visual review against §17 | Help catalogue and link-integrity tests, tour registry test, release-note catalogue test | Both | Staging OTA (help and tour words ship in the bundle; the release note arrives through the API) |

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
2. **Counts.** Workouts, Friends and Goals reached equal §6.2's definitions; each opens its destination.
3. **Highlights.** Up to four best-set tiles chosen by RD-B-7, each opening the exercise page; "New" where `newBest`; no Pro value, no lock, no Pro note; achievements as quiet rows, newest first.
4. **Blocks and Workouts.** Blocks in order with their meta lines and tags; Workouts by month with dot rows, Show {month}, and Calendar.
5. **States.** Loading in shape; each read's failure is its own line with Retry; a failed summary never shows zeros; a new account and a username-less account read as design §6.11.
6. **Friends.** Search filters locally; Requests, Sent, Friends and Blocked accounts work with the shipped writes; Find people is its own screen; desktop is list and profile.
7. **A friend's profile.** Shows only display name, username, relationship, bio, the controls, Send a workout, Between you and the privacy line. Every state of design §6.9 renders as specified. Not found is identical for missing, hidden, suspended and blocking accounts and shows no Between you.
8. **No new exposure.** §14.2 and §14.4 pass: no friend, requester, stranger, blocked or blocking account reads any of the owner's counts, records, achievements, blocks, workouts, goals, gyms or ids through any endpoint or profile read, and no response about another account gains a key.
9. **Send a workout.** The picker lists the three sections; sending uses the shipped invitation path, its confirmation and its refusals; disabled with the shipped line when `canSend` is false.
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
| RD-B-6 | **Records on the profile are best sets (Free),** read through `listLoggedExercises(account, { calls: false })`. Best e1RM, rep records and trends stay on the exercise page under their shipped gates, one tap away. The profile reads no Pro value, so it has no lock, Pro note or plan-check state. | Architecture §9 (Best set is Free; best e1RM and rep records are Pro); architecture §7.3 ("Pro rules apply: best e1RM and rep records stay Pro"); OD-11; A6 RD-A6-45 (`calls: false`). |
| RD-B-7 | **Highlights:** at most four non-archived lifts with a best set, ordered new best first, then loaded, machine, bodyweight, then most recently trained, then name. Pure and shared, so both clients agree. | `p3s-me-*` and `p3w-dProfile-*` draw four; architecture §7.2 ("best sets per lift"); boards favour main lifts; determinism (OD-6 precedent for a fixed ranking). |
| RD-B-8 | **Achievements** are four kinds of quiet milestone, computed on read: first workout; 10, 25, 50, 100, 250, 500 and 1,000 workouts; each goal reached; each block trained into its final week. Plain rows with a medal tile and a date. No art, streaks, progress to the next milestone, confetti or comparison. | OD-8 ("records and achievements"); `overload-ui-design` Avoid list (no gamification badges, streaks, confetti); contract §13 voice. |
| RD-B-9 | **Achievement dates** follow training order (`scheduledFor`, then `completedAt`, then `id`), so a late-logged earlier workout moves a milestone's date, as every derived value moves with history. A block is finished by a finished workout in its final week, dated by the latest one. | CLAUDE.md (history is the source of truth; derived on read); a fixed, testable rule. |
| RD-B-10 | **One new endpoint,** `GET /me/profile-summary` (counts, achievements, finished workouts per block). Highlights, Blocks, Workouts, the rows and the friend profile reuse shipped endpoints. | Owner brief for this run ("Prefer reusing existing endpoints"); CLAUDE.md mobile API rules (additive within v1). |
| RD-B-11 | **The Workouts grid reads `GET /history/calendar`,** which gains the optional `workingSetCount` and `plannedSetCount` on logged workout entries; the grid shows complete logged workouts only. | Reuse of Pitch 26's month read and A4's working-set rule; additive and backward compatible. |
| RD-B-12 | **Grid paging:** the current month first, then "Show {previous month}" appends the previous month while one exists; an empty current month loads the previous month at once; Calendar opens History's calendar at that month. | `p3s-meWorkouts-*` (month line and Calendar); the calendar DTO's `prevMonth`. |
| RD-B-13 | **Between you** is the viewer's own `listInvitations` answer filtered to the profile's username: pending and accepted, both directions, newest first, at most ten, with "All in Shared". Declined, withdrawn and unavailable stay in Shared. Share-link imports are not included (they record no sender). Never shown for a not-found or blocked profile. | Architecture §7.2 ("comes from your own inbox and outbox, so it is not new exposure"); `p3s-friend-*`; 27B RD-29 (not-found sameness). |
| RD-B-14 | **Relationship notes never reveal another account's settings.** The incoming-request note says "{Name} wants to be friends. Accepting shares nothing about your training." instead of the board's "Tess isn't in search…"; the outgoing state uses the shipped "That person isn't accepting workouts from you." (from `canSend`) instead of "Nina accepts workouts from friends only." | RD-B-2; design-system social rules 1 and 4; `overload-design-system` ("never infers hidden data"); a word change, not an OD-2 detail. |
| RD-B-15 | **Your sends read "waiting" or "added"** instead of "not opened" (Overload records no reads), and have no chevron (the outbox has no detail screen). | Truthful words (contract §13); no read receipts exist; `p3s-friend-*` otherwise matched. |
| RD-B-16 | **Send a workout is on the friend profile** (supersedes 27B RD-44, "sending starts from a workout or block"): a picker of the active block's sessions, finished workouts of this and last month (ten at most), and blocks, sent through the shipped `sendInvitation` with its confirmation, eligibility, caps and refusals. Disabled when `canSend` is false; hidden when blocked. | `p3s-friend-*` and `p3w-dFriends-*` draw it as the primary action; OD-8 ("friend controls"); no new server rule. |
| RD-B-17 | **Header and handle line:** the tab root's title is `@username` with a lock when hidden from search; the handle line reads "@username · Private profile" (accessibility label adds "hidden from search"). The A2 privacy line leaves the header and stays on Settings → Profile & privacy's row. | `p3s-me-*`; architecture §3.2 and §7.2 ("Private profile" when hidden from search); A4 Settings row subtitle. |
| RD-B-18 | **Owner note:** "Only you see Highlights, Blocks and Workouts. Friends see your name, username and bio." with the eye-off icon, replacing A2's `YOU_COPY.ownerNote`. | Architecture §7.2 (the standing note, verbatim); `p3w-dProfile-*`; design-system social rule 2. |
| RD-B-19 | **No glow:** Send a workout and every primary button are solid with no shadow, although the boards draw a blur. The own avatar keeps the boards' 1.5 px `accentEdge` ring (a ring, not a glow); a friend's avatar uses the contract's `edgeStrong` ring. | OD-15; README ("Where a board conflicts with a later decision, the decision wins"); `p3s-me-*`, `p3s-friend-*`. |
| RD-B-20 | **The two rows with nothing waiting:** "Friends · No requests waiting" and "Shared with you · Nothing waiting", same anchors and destinations, no badge. | Stable tour anchors (`you-friends`, `more-friends`, `you-shared`, `more-shared`); contract §5.1 empty states. |
| RD-B-21 | **Names:** a person is named by their display name as they typed it, or `@username` (`personName`); never a shortened or guessed first name, never a legal name. The boards' "Jordan" becomes "Jordan Lee". | CLAUDE.md (never show first or last name on social surfaces); architecture §7.4. |
| RD-B-22 | **Web routes:** `/you` (`?tab=`, `?through=`), `/people`, `/people/[username]` unchanged; new `/people/find` and `/people/[username]/send`; a `people/layout.tsx` gives desktop its list and profile panes. | A2-1 (URLs unchanged); architecture §3.5 (Friends: list and profile). |
| RD-B-23 | **iPhone routes:** the `more` segment stays; new `more/block/[mesocycleId]`, `more/goal-history` and `more/send-to/[username]` keep navigation in the You stack; `share-send` gains an optional `to`. | README RD-6; A2-6 (stack param pattern); 27B N6 reused. |
| RD-B-24 | **Desktop Highlights** shows the four tiles, then BLOCKS (as `p3w-dProfile-*` draws), then Achievements. On phone, Highlights is tiles then Achievements, and Blocks has its own tab. | `p3w-dProfile-*`; OD-8. |
| RD-B-25 | **Tabs:** web tabs are links with URL state and `aria-current` (server-rendered, no client fetch); iPhone tabs are a `tablist` with screen state. A new `ProfileTabs` component (underline style), not the segmented control. | CLAUDE.md data access (server-first web); `p3s-me-*` (underline tabs with icons). |
| RD-B-26 | **iPhone You badge** via `NativeTabs.Trigger.Badge`: incoming requests plus pending invitations from `GET /social/counts`, hidden at 0, "99+" above 99. | Architecture §3.1; OTA-safe (JavaScript API in the installed `expo-router`). |
| RD-B-27 | **Compact bar on scroll** is iPhone only (avatar 28, name, gear), glass with a solid fallback, no fade under Reduce Motion. Cut first if the slice grows. | `p3s-meWorkouts-*`; contract §8.2. |
| RD-B-28 | **Entitlements:** every part of B is Free. The profile makes no plan check and shows no plan word; A6's fail-closed rules hold trivially. New iPhone screens pass the purchase-word guard. | Architecture §9 ("sharing, friends: Free"; best set Free); OD-11; A6 RD-A6-14. |
| RD-B-29 | **Units:** weights are pounds on the wire; tiles and goal achievements show pounds until A4c ships, then follow its preference through its formatter. | A4c (required before Production); contract §13. |
| RD-B-30 | **Isolation proof** is adversarial: the canary sweep over every mobile `GET` route and profile read as a friend, requester, recipient, stranger, blocked and blocking account; DTO key pins; and guards on `social-access.ts` and `lib/profile/**`. | CLAUDE.md testing priority 1; owner brief for this run. |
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
| RD-B-41 | **Performance:** the summary is four scoped reads plus one count, each bounded by the account's own rows (small per account); no cache. | CLAUDE.md ("the data per account is small"; no cache layer). |

## Open Questions

None. The owner's gate is the Production promotion of Overload 2.0.

**Owner notes:**

- **Decisions made on your behalf:**
  - Send a workout on a friend's profile, superseding 27B RD-44 (RD-B-16), because the approved boards draw it.
  - What counts as an achievement and when it is reached (RD-B-8, RD-B-9), and which four lifts are Highlights (RD-B-7).
  - Two `p3s-states-*` sentences reworded so no screen reveals another person's search or sharing setting (RD-B-14); "not opened" becomes "waiting" (RD-B-15); names are shown as typed, never shortened (RD-B-21).
  - The profile shows best sets only; Pro records stay on the exercise page (RD-B-6).
- **Migration:** none. Nothing to apply to `overload-dev` or Production.
- **Deferred to Phase C:** `p3s-friendOptIn-*`, `p3s-states-*` frame 8, any friend-visible stat, the friend count shown to others, visibility switches, public profiles. Photos stay unapproved (OD-9).
- **Upstream amendments (not edited here):**
  - `phase-3-architecture.md` §7.2: the request-from-a-private-profile and request-sent notes use RD-B-14's words.
  - `overload-design-system` social rule 1 ("never shows … counts or dates"): clarify that Between you shows invitation dates (sent, added), which the Shared inbox already shows, and never training dates.
  - 27B spec RD-44: superseded by RD-B-16.
  - CLAUDE.md product boundaries (27B paragraph): optionally add "Your own profile shows your own training data to you alone (Overload 2.0 B)."
  - `docs/planning/pitch-roadmap.md`: unchanged by B.
- **Linear:** no issues (free-plan limit). The milestone description lists the docs PR and will list the seven implementation PRs.
- **Unverified by any run:** VoiceOver order and labels on the profile and the friend profile, Dynamic Type at accessibility sizes, the compact bar's feel, and the You badge on a device. Reported as unverified in PRs 5 and 6.
- **Production:** not authorized. Nothing here touches Production data, Stripe, the free-Pro period or a Production OTA.

## Future considerations

- Phase C's opt-in highlights would read through `social-access.ts` and reuse `selectHighlights` and `achievementsOf` for the shared subset, never the owner-only DTO.
- A "Show all" for Highlights could open History → Exercises filtered to records, if lifters ask.
- An outbox detail screen would let your sends in Between you open.
