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

**Why a marker, rather than only relaxing the trigger:** without it, a planned exercise could be updated to a NULL snapshot, and History couldn't tell "added" from "the plan was edited and the SessionExercise was deleted" (`session_exercise_id` is SET NULL in that case). The marker keeps the 9t guard as strict as it is today for every planned exercise.

**Production steps** (documented in the runbook, never run by a pipeline):
1. Take a backup.
2. Apply `9x` after `9w`.
3. Verify the column, the CHECK and the trigger.

It is additive and nullable, and existing rows stay valid.

## 3. Reads: decide by plan context, not workout kind (PR 1, no behavior change)

Every read that splits "planned" history from "Wing-It" history today filters on `loggedSession.kind`. They change to filter on the exercise's own snapshot:

| Read | Today | After |
|---|---|---|
| `gatherRows` (`lib/progression/queries.ts`): progression segments, calls and the stall check | `loggedSession: { kind: "planned" }` | `plannedSets: { not: null }` |
| `gatherWingItRows` (strength rows: records, trend, goals) | `loggedSession: { kind: "wing_it" }` | `plannedSets: null` (renamed `gatherOpenEndedRows`) |
| `loadCardHistory` (`lib/logging/queries.ts`): a planned card's offer and reference lines | `loggedSession: { kind: "planned" }` | `plannedSets: { not: null }` |

Today the 9t trigger makes "planned workout" and "has a snapshot" the same rows, so PR 1 changes no result. A test pins this: the same fixture gives the same rows before and after. Every other open-ended branch already keys on `plannedSets === null` (`logged-sets.ts`, `sessions.ts`, `baselines.ts`, `corrections.ts`, `workout-edits.ts`, `queries.ts`).

`getSessionProgressionSummary` (`progression/queries.ts:1086`) returns null for a Wing-It workout. For a planned one it already builds per-exercise summaries from snapshot rows. An added exercise has none, so it gets no call. It doesn't appear as "locked" on a Free account either, since nothing is withheld.

## 4. Writes (PR 2)

### `addExerciseToWorkout(account, { loggedSessionId, exerciseId }, tx?)` (`lib/logging/wing-it.ts`, renamed from `addWingItExercise`; the old name stays as an alias)

Steps:
1. Takes the workout lock (`lockWorkoutForUpdate`, OVE-220).
2. Reads the workout through the scoped client. Another account's id, or a missing one, gives `not_found`.
3. Refuses a finished workout (`invalid_state_transition`, "This workout is finished. Change it from History.").
4. Planned and Wing-It workouts both go to `addOpenEndedExerciseInTx`. A planned workout passes `added: true`, and the row gets `addedAt: now()`.

`addOpenEndedExerciseInTx` (unchanged rules, generalized):
- **The exercise must be available:** active, and the library or the account's own (`validation_error`).
- **One card per exercise per workout:** an exercise already shown in the workout, planned or added, answers with its card (`added: false`). This is the RD-22 natural key, and it matches the correction rule "refuses an exercise already shown".
- **Coming back:** an added card removed earlier (not done, no sets) comes back. A planned card the lifter marked "Didn't do" is answered as it is (`added: false`). The lifter undoes "Didn't do" from that card, as today.
- **The cap:** at most `WING_IT_MAX_EXERCISES` shown added exercises. On a planned workout this counts added exercises only; planned ones never count.
- **The gym:** the workout's gym. On a Wing-It workout that is `LoggedSession.gymId`. On a planned workout it is the gym shared by its exercises, since `changeGym` keeps them equal. With no exercise at all, the add is refused ("Choose a gym first"); this can't happen, because a planned workout always has exercises.
- **The position:** after the last exercise.

**Baselines:** an added exercise follows the shipped open-ended rule (`applyBaselineOnCompletion`, Pitch 25 RD-24). Each set establishes or corrects that gym's baseline inside the set's own transaction, for a gym-variable exercise only. Edit workout never touches a baseline (unchanged).

**Remove:** `removeWingItExercise` becomes `removeAddedExercise`. It accepts an added exercise of a planned workout (no sets; sets `skippedAt`) and refuses a planned exercise. That one uses "Didn't do".

**Swap:** refused for an added exercise. The `plannedSets === null` branch already exists in `swapExercise`. **Correct:** unchanged. On an added exercise, `plannedExerciseId` follows the correction, as on Wing-It (corrections.ts keys on `plannedSets === null`).

**Edit workout** (`saveWorkoutEdits`): the guard `adds.length > 0 && ls.kind !== "wing_it"` is lifted. Adds on a finished planned workout use the same `addOpenEndedExerciseInTx`, with `added: true`, under the workout lock and inside the save's one transaction. The workout's status, `completedAt` and dates never change. Sets added there go through `addSetToFinishedWorkout` (logged-sets.ts) and never touch a baseline. Goals reconcile once after the commit (unchanged).

**Finishing:** unchanged. An added exercise with no sets is stamped not done, and hidden like a removed Wing-It exercise.

## 5. API (PR 2)

- `PUT /api/mobile/v1/workouts/{loggedSessionId}/exercises/{exerciseId}`: the existing natural-key endpoint now accepts a planned workout. The same response is `AddWingItExerciseResponseDto { loggedExerciseId, exerciseId, added }`. Old app versions never call it for a planned workout.
- `GET …/add-exercise` (the picker context): `getAddExerciseContext` accepts a planned workout, in progress or (with `purpose=edit`) finished.
- Remove: the existing remove endpoint accepts an added exercise.
- Edit workout's `PATCH` accepts adds on a planned workout.
- **Contracts (additive):** `ExerciseCardDto.added?: boolean` and the history workout exercise `added?: boolean`. Both are true only for an added exercise. Old apps ignore them.
- **Backward compatibility:** an installed app that predates Wing-It (1.0.0 (2)) can't render an open-ended exercise in a planned workout. Builds 1.0.0 (3) and later render open-ended cards by `openEnded`. That is the state of every build in Testing. The Production release must confirm that the minimum supported version (`app-config`) is at least 1.0.0 (3) before planned adds ship. Recorded in the runbook.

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

- **PR 1:** the read filters return identical rows for a mixed fixture (planned and Wing-It) before and after. A Wing-It exercise never enters `gatherRows`.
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
| RD-A3b-8 | The Production release needs a minimum app version of 1.0.0 (3) or later. | Older builds can't render an open-ended card in a planned workout |

## Open Questions

None.
