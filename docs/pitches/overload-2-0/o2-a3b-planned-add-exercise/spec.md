# Overload 2.0 · A3b — Add an exercise to a planned workout (spec)

Inputs: [pitch.md](pitch.md), [design.md](design.md), [preview.tsx](preview.tsx), the program brief §6, OD-7, and the A3 spec (RD-A3-10, RD-A3-15, RD-A3-22). The visual references are the A3 workout boards (`p3w-workout-*`, `p3w-all-exercises-*`) and the shipped Wing-It picker.

## 1. What changes

A planned workout can hold an **added exercise**: one the lifter chose during the workout, or later in Edit workout, that the plan doesn't have. It belongs to that `LoggedSession` only. `Session` and `SessionExercise` are never written. It is an **open-ended** exercise, with no plan snapshot, exactly as a Wing-It exercise is:
- sets numbered 1, 2, 3… with no gaps;
- no target;
- no progression call;
- its sets still count for records, the e1RM trend and goals.

## 2. Data model: migration `9x_planned_added_exercises` (overload-dev only)

```sql
ALTER TABLE "logged_exercises" ADD COLUMN "added_at" TIMESTAMPTZ NULL;

-- An added exercise has no plan snapshot and no planned SessionExercise.
ALTER TABLE "logged_exercises" ADD CONSTRAINT "logged_exercises_added_shape_check" CHECK (
  "added_at" IS NULL
  OR ("planned_sets" IS NULL AND "target_rep_min" IS NULL AND "target_rep_max" IS NULL
      AND "session_exercise_id" IS NULL)
);
```

The 9t trigger function `overload_logged_exercise_snapshot_matches_kind` is replaced (`CREATE OR REPLACE`):
- **Wing-It workout:** no snapshot, and `added_at` NULL. Every Wing-It exercise is chosen, so "added" doesn't apply.
- **Planned workout:** a snapshot, **unless** `added_at` is set.
- **On update:** `added_at` never changes. An exercise can't become "added" after it was created, or stop being added, so a planned exercise's snapshot stays protected exactly as before.
- The trigger also fires on `UPDATE OF "added_at"`.

Grants: the same `REVOKE` lines as 9t. RLS is unchanged; the table already has deny-all RLS. Prisma: `addedAt DateTime? @map("added_at") @db.Timestamptz` on `LoggedExercise`.

**A planned workout keeps its gym on its own row too** (review of PR 1, finding 5). 9t required `gym_id IS NULL` on a planned workout, so the gym chosen at start lived only on its exercises, and a planned session with no exercises (an empty session, or one whose exercises were all removed from the plan) lost it. That is exactly where Add exercise matters most. 9x replaces `logged_sessions_kind_shape_check` so a planned workout's `gym_id` may be set (a Wing-It workout's shape is unchanged). From PR 2 the start, resume and change-gym paths write it, and `changeGym` keeps it equal to every exercise's gym. Existing planned rows keep NULL and stay valid. Reads that name a planned workout's gym (`getWorkout`, `getLoggedWorkoutDetail`, the History month and Today's in-progress preview) use its first exercise's gym and, from PR 2, fall back to the row's own gym when it has none. Because the two are always equal, nothing they show changes for a workout with exercises. The unfinished list, Recent and last-trained reads already prefer the row's gym.

**Why a marker, rather than only relaxing the trigger:** without it, a planned exercise could be updated to a NULL snapshot, and History couldn't tell "added" from "the plan was edited and the SessionExercise was deleted" (`session_exercise_id` is SET NULL in that case). The marker keeps the 9t guard as strict as it is today for every planned exercise.

**Production steps** (documented in the runbook, never run by a pipeline):
1. Take a backup.
2. Apply `9x` after `9w`.
3. Verify the column, both CHECKs and the trigger.
4. Apply 9x before any web build that reads `added_at` deploys. A build that reads it fails against a database without it ("column added_at does not exist").

It is additive and nullable, and existing rows stay valid.

## 3. Reads: decide by plan context, not workout kind (PR 1, no behavior change)

Every read that splits "planned" history from "Wing-It" history today filters on `loggedSession.kind`. They change to filter on the exercise's own snapshot:

| Read | Today | After |
|---|---|---|
| `gatherRows` (`lib/progression/queries.ts`): progression segments, calls and the stall check | `loggedSession: { kind: "planned" }` | `plannedSets: { not: null }` |
| `gatherWingItRows` (strength rows: records, trend, goals) | `loggedSession: { kind: "wing_it" }` | `plannedSets: null` (renamed `gatherOpenEndedRows`) |
| `loadCardHistory` (`lib/logging/queries.ts`): a planned card's offer and reference lines | `loggedSession: { kind: "planned" }` | `plannedSets: { not: null }` |

Today the 9t trigger makes "planned workout" and "has a snapshot" the same rows, so PR 1 changes no result. A guard test pins the filters.

Two more rules the review of PR 1 found (independent review, findings 1 and 2):

- **Which rows History judges.** Every row from `gatherOpenEndedRows` carries `openEnded: true`. History's judged rows are the ones without it (`history-queries.ts`). `wingIt` still says which workout a row came from, for display only, and never decides judging.
- **Scheduled deload.** An open-ended row in a planned workout sits in its block's week, so `gatherOpenEndedRows` computes `scheduledDeload` from the workout's block exactly as `gatherRows` does. A Wing-It workout has no block and is never a deload week. Goals already leave deload-week performances out.

These open-ended branches already key on `plannedSets === null`: `logged-sets.ts`, `sessions.ts` (swap), `baselines.ts`, `workout-edits.ts` and the card in `queries.ts`. Four places still decide by workout kind. They change in PR 2, where the first added row can exist:

| Place | Today | After (PR 2) |
|---|---|---|
| `corrections.ts`: whether `plannedExerciseId` follows a correction | `kind === "wing_it"` | `plannedSets === null` |
| `getWorkout` and `getLoggedWorkoutDetail` (`lib/logging/queries.ts`): hiding an open-ended exercise removed with no sets | Wing-It workouts only | any workout |
| the web runner (`workout-runner.tsx`): the same rule on the client | Wing-It workouts only | any workout (PR 3) |
| `getSessionProgressionSummary`: an exercise without a plan in the finish summary's list | a "0 of 0" entry with an attempted call | kept in place, marked `openEnded`, with no call |

`getSessionProgressionSummary` returns null for a Wing-It workout. For a planned one it lists every exercise with sets, in order. Before 9x each of them has a plan snapshot.

## 4. Writes (PR 2)

### `addExerciseToWorkout(account, { loggedSessionId, exerciseId }, tx?)` (`lib/logging/wing-it.ts`, renamed from `addWingItExercise`; the old name stays as an alias)

Steps:
1. Takes the workout lock (`lockWorkoutForUpdate`, OVE-220).
2. Reads the workout through the scoped client. Another account's id, or a missing one, gives `not_found`.
3. Refuses a finished workout (`invalid_state_transition`, "This workout is already finished.", the shipped Wing-It wording; the clients send the lifter to Edit workout).
4. Planned and Wing-It workouts both go to `addOpenEndedExerciseInTx`. A planned workout passes `added: true`, and the row gets `addedAt: now()`.

`addOpenEndedExerciseInTx` (unchanged rules, generalized):
- **The exercise must be available:** active, and the library or the account's own (`validation_error`).
- **One card per exercise per workout:** an exercise already shown in the workout, planned or added, answers with its card (`added: false`). This is the RD-22 natural key, and it matches the correction rule "refuses an exercise already shown". Swap is not changed: on a planned workout it can still produce two cards for one exercise, as it can today. The lookup is therefore deterministic: the first shown card in position order answers (RD-A3b-9).
- **Coming back:** an added card removed earlier (not done, no sets) comes back. A planned card the lifter marked "Didn't do" is answered as it is (`added: false`). The lifter undoes "Didn't do" from that card, as today.
- **The cap:** at most `WING_IT_MAX_EXERCISES` shown added exercises. On a planned workout this counts added exercises only; planned ones never count.
- **The gym:** the workout's gym. On a Wing-It workout that is `LoggedSession.gymId`. On a planned workout it is the gym its exercises share (`changeGym` keeps them equal), else the workout row's own gym (9x). A planned workout started before 9x with no exercises has neither, and the add is refused ("Choose a gym for this workout first."). Changing the gym writes the row's gym, after which the add succeeds.
- **The position:** after the last exercise.

**Baselines:** an added exercise follows the shipped open-ended rule (`applyBaselineOnCompletion`, Pitch 25 RD-24). Each set establishes or corrects that gym's baseline inside the set's own transaction, for a gym-variable exercise only. Edit workout never touches a baseline (unchanged).

**Remove:** unchanged. Removing an open-ended exercise is `setExerciseSkipped` on it (no sets; it sets `skippedAt`), the same call as "Didn't do", and the clients label it Remove because the card is open-ended. Reads then hide it in any workout (see Finishing). A planned exercise stays a card marked "Didn't do".

**Swap:** refused for an added exercise. The `plannedSets === null` branch already exists in `swapExercise`. **Correct:** on an added exercise, `plannedExerciseId` follows the correction, as on Wing-It. `corrections.ts` changes from `kind === "wing_it"` to `plannedSets === null` for this (review of PR 1, finding 3).

**Edit workout** (`saveWorkoutEdits`): the guard `adds.length > 0 && ls.kind !== "wing_it"` is lifted. Adds on a finished planned workout use the same `addOpenEndedExerciseInTx`, with `added: true`, under the workout lock and inside the save's one transaction. The workout's status, `completedAt` and dates never change. Sets added there go through `addSetToFinishedWorkout` (logged-sets.ts) and never touch a baseline. Goals reconcile once after the commit (unchanged).

**Finishing:** unchanged. An added exercise with no sets is stamped not done, and hidden like a removed Wing-It exercise. `getWorkout` and `getLoggedWorkoutDetail` hide an open-ended exercise marked not done with no sets in any workout, not only in Wing-It ones (finding 4).

**The finish summary:** `getSessionProgressionSummary` keeps every exercise with sets in its list, in the record's order, because every client (installed builds included) pairs the list with the record's exercises by order. An added exercise is marked `openEnded: true` (an additive contract field) and gets no call. Its `plannedSets` and `loggedWorkingSets` are both the number of sets logged, so no "N of M planned sets" line appears, and it never makes a Free account's summary "locked", since nothing is withheld (finding 6). A planned workout where only added exercises were logged therefore shows each of them with its sets and no Next time call. The Next time section shows the same plain rows it shows today for an exercise with no call yet.

## 5. API (PR 2)

- `PUT /api/mobile/v1/workouts/{loggedSessionId}/exercises/{exerciseId}`: the existing natural-key endpoint now accepts a planned workout. The same response is `AddWingItExerciseResponseDto { loggedExerciseId, exerciseId, added }`. Old app versions never call it for a planned workout.
- `GET …/add-exercise` (the picker context): `getAddExerciseContext` accepts a planned workout, in progress or (with `purpose=edit`) finished.
- Remove: the existing remove endpoint accepts an added exercise.
- Edit workout's `PATCH` accepts adds on a planned workout.
- **Contracts (additive):** `ExerciseCardDto.added?: boolean` and the history workout exercise `added?: boolean`. Both are true only for an added exercise. Old apps ignore them.
- **Backward compatibility:** an app that predates Wing-It (1.0.0 (2)) reads an open-ended card through its legacy fields (`plannedSets` = the rows shown, a 1–N rep range). It would show an added exercise with a made-up 1–N target and "Didn't do" in place of Remove, which misstates the plan (finding 8). Builds 1.0.0 (3) and later render open-ended cards by `openEnded`. Builds (3) to (5) run the workout screen from before A3, and how they show an added card in a planned workout needs a device check. The Production release must set the minimum supported version (`app-config`) to at least 1.0.0 (3), and run that device check, before planned adds ship. Recorded in the runbook.

## 6. UI (PR 3)

As design.md:
- `workoutActions` (shared) adds `addExercise` for every in-progress workout, not only Wing-It.
- The All exercises sheet shows Add exercise for every workout.
- The picker's subtitle on a planned workout reads "Added to this workout only. Your plan stays the same."
- An added card shows the **Added** tag (spoken as "Added to this workout"), with Remove in place of Didn't do, and Swap disabled with its reason.
- The summary, History and Edit workout show the tag.
- Edit workout shows Add exercise on a finished planned workout.
- Up next and the end note count added cards like any other (RD-A3-22).
- Guidance: a What's New line ("Add an exercise to any workout"), and the workout help article when A5 lands.

## 7. Isolation and invariants

- Every path reads and writes through `account.db`. An id belonging to another account answers `not_found`. The isolation suite gains:
  - a planned add, a planned remove and a planned Edit-workout add, each against another account's workout and exercise;
  - another account's custom exercise used as `exerciseId`.
- No `LoggedSet` write is added. Sets still go only through `logged-sets.ts`.
- No `Session` or `SessionExercise` write. A guard test asserts that the add path's module never references `tx.session` or `tx.sessionExercise` writes.
- Nothing derived is stored.

## 8. Tests

- **PR 1:** a guard test pins the filters, the `openEnded` judging rule and the open-ended deload week. Before 9x no open-ended row can sit in a planned workout, so the rows themselves are tested in PR 2: the existing integration suites pass unchanged, and the new suite covers History, goals and the summary for an added exercise.
- **Migration** (against overload-dev in the DB-backed suite):
  - an added row in a planned workout is accepted;
  - an added row with a snapshot is refused;
  - an added row in a Wing-It workout is refused;
  - a planned row updated to a NULL snapshot is still refused;
  - `added_at` can't be set or cleared on update.
- **Domain:**
  - adding to an in-progress planned workout;
  - an exercise already there answers with its card;
  - the cap counts added exercises only;
  - a finished workout is refused, except through Edit workout;
  - the gym is the workout's;
  - logging sets on an added card (open-ended numbering, baseline per set for gym-variable);
  - remove;
  - swap refused;
  - correct;
  - finishing stamps an unlogged added card;
  - progression: an added exercise gets no call, and its sets appear in records and goals;
  - a resumed workout keeps its added cards;
  - a completed workout's History shows them.
- **Isolation:** as in §7.
- **UI:**
  - the action row has four enabled actions on a planned workout;
  - the All exercises row;
  - the picker subtitle;
  - the Added tag and its spoken name;
  - Remove;
  - History and summary tag;
  - Edit workout add on a finished planned workout.

## 9. Pull requests

1. **OVE-342:** reads by plan context (no behavior change).
2. **OVE-343:** migration 9x, the domain writes, the server actions, the API and Edit workout, with the isolation additions.
3. **OVE-344:** web and iPhone UI, tags in History and the summary, and guidance.

Each gets an independent review before it merges to `staging`. The staging OTA goes out after PR 3; there is no native change.

## Independent review (PR 2, OVE-343)

No blocking issues. The reviewer applied 9x on a fresh database and probed the trigger and both CHECKs with raw SQL. The full integration suite (134 suites) and the unit suite passed on an exported copy.

| # | Finding | Resolution |
|---|---|---|
| 1 | Edit workout's set-by-exercise lookup wasn't ordered, so with two cards of one exercise a set could land on the other card | Ordered by position, like the add (RD-A3b-9); test added |
| 2 | §8 cases missing: the cap counts added exercises only; a resume moves an added card's gym; another account's custom exercise on a planned workout | Tests added |
| 3 | The cap message named a Wing-It workout on a planned one; §4's refusal wording differed from the code | "A workout takes up to 30 added exercises." on a planned workout; §4 now quotes the shipped wording |
| 4 | Stale Wing-It-only comments (mobile API, picker context, Edit workout, the PUT route) | Fixed |
| 5 | Between PR 2 and PR 3 the web runner shows an added card with the planned layout | PR 3 merges straight after PR 2, and no staging OTA goes out between them |

Not verified: lint and the Next build (run by this PR's own checks), and how installed builds 1.0.0 (3) to (5) show an added card (a device check in the runbook).

## Independent review (PR 3, OVE-344)

| # | Finding | Resolution |
|---|---|---|
| 1 | Web Edit workout read the tag twice | One `AddedTag` per client (visible word hidden from screen readers, "Added to this workout" spoken once), used on the card, the summary, History and Edit workout |
| 2 | The tag sat under the name, not above it (design §3) | Moved above the name on both clients |
| 3 | The cap message says "A Wing-It workout" on a planned workout | Fixed in PR 2 (`wing-it.ts`) |
| 4 | An empty planned workout started before 9x has no gym and no way to choose one | Choose gym shows on a planned workout with no gym; on iPhone one gym is chosen without asking |
| 5 | Web empty states used `Plus`, not the mapped `CirclePlus` | Fixed |
| 6 | History and the summary showed "added" as text | The tag, per design §5 |
| 7 | Stale Wing-It-only comments; an unused sheet prop | Fixed |
| — | Test gaps | Picker note, Edit workout and summary tags, the iPhone History tag, Remove on an added card |

Not verified by the review: rendering and VoiceOver on a device, a web screen reader, and the staging browser flow.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-A3b-1 | An added exercise is open-ended: no target, no progression call. Its sets feed records, the trend and goals. | No invented target (CLAUDE.md: the plan comes from the lifter; Pitch 25 RD-18); OD-7 |
| RD-A3b-2 | An immutable `added_at` marker, with the 9t trigger extended, rather than a relaxed trigger alone. | It keeps every planned exercise's snapshot as protected as today, and lets History tell an added exercise from a deleted plan row |
| RD-A3b-3 | Reads split by snapshot, not by kind. | One rule for "has a plan" across Wing-It and added exercises; provably the same rows before 9x |
| RD-A3b-4 | One card per exercise per workout. An exercise already in the workout answers with its card. | Pitch 25 RD-22; the correction rule refuses duplicates |
| RD-A3b-5 | Edit workout can add to a finished planned workout. | Program brief §6 asks for it; it mirrors OVE-320 on Wing-It; baselines stay untouched (CLAUDE.md) |
| RD-A3b-6 | It reuses the existing natural-key PUT endpoint and the picker; no new route. | Retry-safe by key; old apps unaffected |
| RD-A3b-7 | Free. | Capture is never gated (CLAUDE.md, plans and entitlements) |
| RD-A3b-8 | The Production release needs a minimum app version of 1.0.0 (3) or later. | Older builds show an open-ended card with a made-up 1–N target (review finding 8) |
| RD-A3b-9 | Swap keeps its current rules. The add's lookup answers with the first shown card in position order. | Refusing a duplicate swap would change shipped planned-workout behavior; a deterministic answer is enough for RD-A3b-4 (review finding 7) |
| RD-A3b-10 | A planned workout also stores its gym on its own row (9x relaxes the 9t shape check). | An empty planned session otherwise loses its gym, and Add exercise is its only way forward (review finding 5); reads already fall back between the row and its exercises |
| RD-A3b-11 | History judges rows by `openEnded`, never by workout kind. An open-ended row in a planned workout takes its block's deload week. | Same rule as RD-A3b-3; without it an added exercise is judged with an empty rep range, and a deload-week set counts toward goals (review findings 1 and 2) |

## Open Questions

None.
