# Workout Corrections & Recovery — Technical Specification

> Ad hoc pitch (MVP 5C). Inputs: `pitch.md`, `design.md`, `preview.tsx` (the binding visual contract for the web), the OVE-316 investigation, the owner's approved direction and final decision (2026-12-06), the PRD, the Architecture Doc, `CLAUDE.md`, and the code on `staging` at `6d0ca92`.
>
> - **Client scope:** web and iPhone, one run.
> - **Plan placement:** Free.
> - **Linear milestone:** "Workout Corrections & Recovery" (OVE-317 to OVE-323, parent OVE-316).

## 1. Summary

Three changes to the logging layer, each on the existing scoped client and the workout lock, and none needing a migration:

1. **`correctLoggedExercise`** repoints one `LoggedExercise` to another exercise. Its sets move with it untouched, and no `LoggedSet` is written.
2. **`addSetToFinishedWorkout`** (in `logged-sets.ts`) adds a set to a finished workout without the baseline step.
3. **`saveWorkoutEdits`** applies a whole Edit workout draft to a finished workout in one transaction. Goals are then reconciled once, after the commit.

On top of these:
- Web History gets Resume for in-progress workouts and drops the wrong Wing-It label.
- Finish always confirms, on both clients.
- The web Wing-It footer matches the iPhone's.
- Both clients get Change exercise (with the owner's confirmation) and Edit workout.

## 2. Problem

See `pitch.md` §1 and OVE-316.

## 3. Scope and non-scope

**In scope:** §6 to §9, the planning-doc amendments (§14), a What's New entry, and tests.

**Out of scope:**
- Deleting a set or exercise.
- Reopening a workout.
- Changing a workout's date, gym, or block.
- Merging exercises.
- Adding an off-plan exercise to a planned workout. The 9t trigger `logged_exercises_snapshot_matches_kind` requires a plan snapshot.
- Baseline replay.
- Reopening goals.
- Production.

## 4. Core concepts

| Term | Meaning |
| --- | --- |
| Correction | Changing which exercise a `LoggedExercise` performed (`exerciseId`), keeping every set. On a Wing-It exercise `plannedExerciseId` follows; on a planned one it stays the plan. |
| Edit mode | The client's draft of changes to a **finished** workout, committed by one Save changes request. The workout stays `complete` throughout. |
| Shown exercise | A planned exercise (always shown), or an open-ended exercise that has sets or is not marked not done (`isShownOpenEnded`). |
| Loading mode | `requiresExternalWeight` (external load vs bodyweight), the one rule that decides whether a set carries a weight. |

## 5. States and lifecycle

```
in_progress --log set / swap (no sets) / correct (sets, confirmed)--> in_progress
in_progress --finish (always confirmed)--> complete
complete --edit set (existing) / lower planned sets (existing)--> complete
complete --save edits (atomic batch)--> complete       (status, completedAt, dates unchanged)
```

Nothing moves a workout from `complete` back to `in_progress`.

## 6. Data model

No migration and no schema shape change. One doc comment in `schema.prisma` changes: `LoggedExercise.plannedExerciseId` is "immutable except a Wing-It correction, which follows the performed exercise".

Existing guarantees relied on:
- The `(loggedExerciseId, setNumber)` unique key.
- The same-owner triggers (9).
- The snapshot/kind trigger (9t). A correction never writes the snapshot columns.
- RLS on every table.

## 7. Server modules

### 7.1 `apps/web/src/lib/logging/corrections.ts` (new)

The module writes `LoggedExercise` rows only, never a `LoggedSet`. Every write takes the workout lock first; the module is added to `workout-lock-guard`'s modules.

#### `correctLoggedExercise(account, { loggedExerciseId, exerciseId }, opts?: { requireStatus?: "in_progress" }, tx?)`

Steps, in order:
1. Lock the workout.
2. Read the `LoggedExercise` with its session `{ status, kind }`, its exercise's `equipmentType`, a set count, and the workout's other exercises (`exerciseId`, `skippedAt`, a set count, `plannedSets`). The read is scoped, so a missing or foreign row is `not_found` with "That exercise isn't part of this workout."
3. If `requireStatus` is set and the status differs, return `invalid_state_transition`. On a finished workout the message is "This workout is finished. Change it from History with Edit workout."
4. If the target equals the current `exerciseId`, do nothing and return `{ changed: false }`. This is the replay case.
5. Look up the target with `exercise.findFirst({ id, deletedAt: null })`, which covers the library plus this account's own exercises. A malformed id, an archived exercise, or another account's custom exercise is `validation_error` with "That exercise isn't available."
6. If the exercise has sets and `requiresExternalWeight(target) !== requiresExternalWeight(current)`, return `validation_error` with "Choose an exercise logged the same way (with weight, or bodyweight)."
7. If another shown exercise of this workout already performs the target, return `conflict` with "{Name} is already in this workout."
8. Update `{ exerciseId }`. A Wing-It workout also updates `plannedExerciseId`. `skippedAt`, `gymId`, `plannedSets`, the targets, and every set are left unchanged. No baseline is written.

Returns `{ loggedExerciseId, exerciseId, changed, movedSets }`.

#### `getCorrectionContext(account, loggedExerciseId, muscle?)`

Read only; returns `CorrectionContextDto` (§8), or null when the exercise is not found.
- Candidates: active, visible exercises in the chosen muscle group (default: the current exercise's primary muscle), favorites first.
- Excluded: the current exercise, the targets of other shown exercises in the workout, and (when sets exist) any exercise with a different loading mode.

#### `saveWorkoutEdits(account, { loggedSessionId, edits }, tx?)`

Validation (shape first, then scope):
- `edits` is a non-empty array of at most `WORKOUT_EDIT_MAX_EDITS` (100).
- Every edit is one of the four kinds below with typed fields. Anything else is `validation_error` with "Those changes couldn't be read. Nothing was saved."
- No two `change_exercise` edits name the same exercise, and no two `edit_set` edits name the same set.

Steps:
1. Lock the workout, then read it. A missing or foreign workout is `not_found` with "That workout doesn't exist." If the status is not `complete`, return `invalid_state_transition` with "Finish this workout first. A workout in progress is changed in the workout."
2. Apply the edits in a **canonical order**: `change_exercise` (input order) → `add_exercise` (input order) → `edit_set` → `add_set` (sorted by target, then `setNumber`). Every row referenced must belong to **this** workout; a row of another workout, even the same account's, is `not_found`.
   - **`change_exercise { loggedExerciseId, exerciseId }`** runs `correctLoggedExercise`'s rules on the same transaction, with no status requirement.
   - **`add_exercise { exerciseId }`** is Wing-It only; on a planned workout it is `invalid_state_transition` ("Exercises can be added only to a Wing-It workout."). It uses `addOpenEndedExerciseInTx`, the core extracted from `addWingItExercise`, with the same dedupe, restore, and 30-card cap. It runs on a finished workout here.
   - **`edit_set { loggedSetId, weightLbs, reps, rir }`** is `editLoggedSet` on the same transaction, once the set is confirmed to be in this workout.
   - **`add_set { loggedExerciseId? | exerciseId?, setNumber, weightLbs, reps, rir }`** has exactly one target. An `exerciseId` target resolves to this workout's shown exercise performing it, which is how sets reach an exercise added in the same save. The set is written through `addSetToFinishedWorkout`.
3. **Normalize:** an open-ended exercise created or restored by this save that ended with no sets gets `skippedAt = now`, the same rule Finish applies.
4. Do not touch `LoggedSession`: `status`, `completedAt`, `performedOn`, `scheduledFor`, and `updatedAt` all stay.

Returns `{ loggedSessionId, changed }`. `changed` is false only when every edit was already in place (a replay).

**Errors:** any `DomainError` rolls back everything. The client shows its message followed by "Nothing was saved."

### 7.2 Changes to existing modules

**`logged-sets.ts`**
- Extract `prepareSetInTx(account, input, tx)`. It holds the exercise read, the value validation, the skipped check, the set-number rule, and the replay/conflict check that `logSetInTx` already performs.
- `logSetInTx` keeps the in-progress check and the baseline step.
- New **`addSetToFinishedWorkout(account, input, tx)`**:
  1. Takes the lock.
  2. Requires `status === "complete"`.
  3. If the exercise is marked not done, clears `skippedAt` in the same transaction: a set logged means it was done.
  4. Runs `prepareSetInTx`, then creates the set.
  5. Does **not** call `applyBaselineOnCompletion` (owner decision 3, extending RD-53/54).

  It is the second, and only other, `loggedSet.create` caller. It is listed in the invariant guard's allowance, inside the same module. Its `createdAt` is the save time.

**`wing-it.ts`**
- Extract `addOpenEndedExerciseInTx(account, tx, ls, exerciseId)` from `addWingItExercise`. `addWingItExercise` still requires `in_progress`.
- The duplicate lookup prefers a shown card over a hidden one, because a correction can leave a hidden row with the same exercise.
- `getAddExerciseContext` gains `opts.purpose?: "edit"`. With `edit` it also accepts a finished Wing-It workout. Without it, behaviour is unchanged.

**`sessions.ts`**
- Unchanged. `swapExercise` stays the fast path with no sets.

**`workflows.ts`**
- `correctExerciseAndReconcile(account, input)`: the correction (requires `in_progress`), then `reconcileGoalCompletionsSafely`.
- `saveWorkoutEditsAndReconcile(account, input)`: the save, then reconcile.
- `reconcileAfterKeyedWrite(account)`, used by the mobile edits route after its idempotent transaction.

**`queries.ts` `getLoggedWorkoutDetail`**
- Adds `primaryMuscle` to each exercise (additive).
- Wing-It exercises carry `swapped: false`, because their `plannedExerciseId` follows a correction.

### 7.3 Transactions, retry, and concurrency

**Transactions**
- Each public write opens one transaction on `account.db`, or composes with the caller's.
- The workout lock (`FOR NO KEY UPDATE` on the session row) comes before any read that a write depends on.
- Two saves of the same workout run one after the other. The second reads committed rows (READ COMMITTED), so an identical `add_set` is a replay and a different one is a `conflict`.
- Goals are reconciled only after the commit, so no goal is ever completed from a state that was not saved (owner decision 4).

**Idempotency**
- **Corrections:** absolute. Repeating the same target is a no-op.
- **Edits:**
  - `edit_set` is absolute.
  - `add_set` uses the natural key, and an identical repeat is a no-op.
  - `add_exercise` is deduped.
  - `change_exercise` is absolute.

  A repeated save is therefore a no-op.
- **Mobile `POST /workouts/{id}/edits`:** also takes an `Idempotency-Key` (`withIdempotency`, scope `POST /v1/workouts/{id}/edits`). A retry answers with the stored response, and goals are reconciled after the keyed transaction commits.

**Unique-violation retry**
- The standalone `saveWorkoutEdits` re-runs once on a unique violation, the pattern `logSet` uses.
- In practice the lock makes such a violation unreachable between two saves. A concurrent `logSet` can't race either, because a finished workout refuses `logSet`.

**Values**
- Value corrections are last-write-wins, as `editLoggedSet` is today.

## 8. Contracts (`@overload/shared`)

**`contracts/requests.ts`**

```ts
export type WorkoutEdit =
  | { kind: "change_exercise"; loggedExerciseId: string; exerciseId: string }
  | { kind: "add_exercise"; exerciseId: string }
  | { kind: "edit_set"; loggedSetId: string; weightLbs?: number | null; reps: number; rir?: number | null }
  | { kind: "add_set"; loggedExerciseId?: string; exerciseId?: string; setNumber: number; weightLbs?: number | null; reps: number; rir?: number | null };
export type SaveWorkoutEditsInput = { loggedSessionId: string; edits: WorkoutEdit[] };
export type CorrectExerciseInput = { loggedExerciseId: string; exerciseId: string };
```

**`contracts/logging.ts`**
- `CorrectExerciseResponseDto { loggedExerciseId; exerciseId; changed; movedSets }`
- `SaveWorkoutEditsResponseDto { loggedSessionId; changed }`
- `CorrectionContextDto { loggedExerciseId; currentExerciseName; currentMuscle; currentMuscleLabel; loggedSetCount; selectedMuscle; selectedMuscleLabel; candidates: SwapCandidate[] }`
- `LoggedWorkoutDetailDto.exercises[].primaryMuscle?` (additive)
- `AddExerciseCandidateDto.requiresExternalWeight?` (additive)

**`logging/corrections.ts` (new, pure)**
- Constants: `WORKOUT_EDIT_MAX_EDITS`, `CORRECTIONS_COPY`.
- `changeExerciseConfirmation({ from, to, sets })`, giving the title, body, and confirm label.
- `finishConfirmation(unfinished)`, giving the title, message, and actions. Both clients use it.
- `parseWorkoutEdits(raw)`, the shape check shared by the server and the clients.
- `nextDraftSetNumber(...)`, which follows the server's set-number rule.

### Mobile API (`/api/mobile/v1`, additive)

| Endpoint | Purpose |
| --- | --- |
| `PUT /logged-exercises/{id}/correction` `{ exerciseId }` | `correctExerciseAndReconcile` (in progress only) → `CorrectExerciseResponseDto` |
| `GET /logged-exercises/{id}/correction-candidates?muscle=` | → `CorrectionContextDto` |
| `POST /workouts/{id}/edits` `{ edits }` + `Idempotency-Key` | → 200 `SaveWorkoutEditsResponseDto` |
| `GET /workouts/{id}/exercise-candidates?purpose=edit` | Existing route; `purpose=edit` admits a finished Wing-It workout |

Every new route is in `tests/support/mobile-endpoints.ts`, with isolation cases. The existing `/exercise` swap route is untouched. Installed 1.0.0 builds see only additive fields; no minimum-version change.

## 9. UI integration

### Web

| Screen | Data | Write |
| --- | --- | --- |
| `/history/[id]` | `getLoggedWorkoutDetail` | Existing edit-set and planned-sets actions. Resume / Edit workout links |
| `/history/[id]/edit` | detail + `listEditCandidates` (server-rendered, every active visible exercise with muscle, loading mode, favorite) | `saveWorkoutEditsAction` |
| `/log/[id]/[leId]/change` | `getCorrectionContext` | `correctExerciseAction` (after the confirmation) |
| Runner | `getWorkoutView` | `completeWorkoutAction` after the confirmation |

The editor is a client island (`WorkoutEditor`). It holds the draft and builds `WorkoutEdit[]`. Its pickers filter the server-provided candidate list, so there is no client fetch.

### iPhone

- **Runner:**
  - `exercise-actions` adds `change`.
  - `SwapScreen` gains `mode="change"`, using `useCorrectionCandidates` and `useCorrectExercise`.
  - Finish uses the shared `finishConfirmation`.
- **History detail:** an Edit header action opens `workout/[id]/edit`.
- **`EditWorkoutScreen`:**
  - draft in component state;
  - `ExerciseChoiceSheet`, a page-sheet `Modal` over `GET correction-candidates` (change) or `exercise-candidates?purpose=edit` (add);
  - `useSaveWorkoutEdits`, a POST with a per-intent `Idempotency-Key`. Success invalidates the logged detail, History, the exercise history, and goals.
- **Today:** `markTodayComplete` clears `wingIt.open` for the finished id.

### User guidance

- A What's New entry (OVE-322).
- No tour step (RD-26).

## 10. Authorization and access control

- **Acting account:** every route and action resolves the acting account from the session or bearer token; ids come only from paths and bodies.
- **Scoping:**
  - Every read and write goes through `account.db`.
  - Another account's workout, logged exercise, set, or custom exercise reads as missing (`not_found`, or "isn't available"), never as forbidden.
  - Every referenced row is also checked against the workout being edited.
- **No new owned model:** the isolation coverage registry is unchanged, and the new endpoints get cases.

## 11. Validation rules

- Weight, reps, and RIR use the existing shared rules (`checkWeightLbs`, `checkLoggedReps`, `isRir`) against the performed exercise's loading mode **after** any `change_exercise` in the same save.
- Set numbers follow the existing rule: planned rows `1..plannedSets` in any order, extras in sequence after all planned; open-ended rows `1, 2, 3, …` with no gaps.
- At most 100 edits per save, and the existing 30-card Wing-It cap.

## 12. Testing strategy

**Integration** (`workout-corrections.int.test.ts`, `workout-edits.int.test.ts`)
- **Corrections:**
  - sets are unchanged (ids, values, numbers, `createdAt`);
  - planned vs Wing-It `plannedExerciseId`;
  - the loading-mode refusal;
  - the duplicate refusal;
  - archived and foreign targets are unavailable;
  - a replay is a no-op;
  - in progress only, through the action;
  - the lock serializes with `logSet`;
  - baselines are unchanged;
  - progression, records, and exercise history move from the old exercise to the new one.
- **Edits:**
  - status, `completedAt`, and the dates are unchanged;
  - a mixed batch commits atomically, and a failing edit leaves zero changes (with a snapshot comparison);
  - a replay is a no-op;
  - a conflicting `add_set` changes nothing;
  - add to an exercise marked not done clears the mark;
  - an added Wing-It exercise receives sets in the same save;
  - an added exercise with no sets is hidden;
  - a planned `add_exercise` is refused;
  - an in-progress save is refused;
  - another workout's rows are refused;
  - baselines are unchanged;
  - a goal completes once after a save that reaches it;
  - a save that would reach a goal only in a half-saved state completes none;
  - a completed goal stays completed after its sets move away;
  - concurrent identical saves give one set.
- **Isolation** (`isolation/logging.int.test.ts`, `isolation/mobile-api.int.test.ts`): account B can't correct, list candidates, or save edits on A's rows, and A's custom-exercise ids read as unavailable. Every new endpoint also gets the standard matrix.
- **Mobile:**
  - the idempotent replay returns the stored answer;
  - a different body with the same key is a 409;
  - goal reconciliation runs once.

**Unit**
- Guards: the invariant guard's `loggedSet.create` allowance, the lock guard over `corrections.ts`, and the mobile endpoint registry.
- Shared copy and the parser.
- Web: the runner footer and Finish dialog; the History detail states; the editor's draft-to-edits building; and the discard dialog.

**iPhone tests:**
- Finish alert, action sheet `change`, and SwapScreen change mode with its confirmation.
- The edit screen: draft, Save, Cancel/discard, refused save keeps the draft.
- Today cleanup.

## 13. Acceptance criteria

1. Web History in progress shows "In progress" and Resume workout. Wing-It labels never say "(as planned)".
2. Finish asks for confirmation on both clients for every workout. Keep logging changes nothing.
3. On the web, the Wing-It footer has Previous + Add exercise, then Finish alone.
4. Change exercise on a card with sets confirms, naming both exercises and the set count. Confirming moves the sets with their values and times; Cancel changes nothing. With no sets, the existing fast swap works as before.
5. Edit workout on a finished workout can change an exercise, edit sets, add sets (including to an exercise marked not done), and add Wing-It exercises.
6. In edit mode, Save commits everything at once, Cancel discards, and a refused save changes nothing.
7. After any edit the workout is still finished, with the same dates and `completedAt`. Existing sets keep their `createdAt`, gym baselines are unchanged, and nothing is deleted.
8. Goals: completed goals stay completed, a goal reached by a saved edit completes exactly once, and no goal completes from a half-saved edit.
9. Another account can neither reach nor detect any of it.
10. Installed iPhone builds keep working.

## 14. Planning-doc amendments (owner-approved, 2026-12-06)

- **PRD**, "Editing a past log": the finished-workout sentence is replaced (corrections, Change exercise, Edit workout, no deletion, baselines kept).
- **Guided Workout Logging spec:** an amendment note on RD-51 (exercise correction allowed) and RD-25 to RD-27 (swap stays the pre-set path; correction after). RD-52 and RD-53/54 are reaffirmed.
- **Pitch 25 spec:** an amendment note on RD-19 (a Wing-It exercise can be corrected, and `plannedExerciseId` follows).
- **CLAUDE.md:**
  - the swap and finished-workout rules;
  - Layer 1 (`addSetToFinishedWorkout` lives in `logged-sets.ts`);
  - the baseline paragraph (corrections and edit-mode sets never write baselines).

## Resolved Decisions

Owner-decided (2026-12-06):

- **RD-1 All four issues, both clients, before Overload 2.0.** *Owner.*
- **RD-2 Exercise correction is allowed after sets exist, including on finished workouts.** The docs are amended deliberately. *Owner.*
- **RD-3 Wing-It and planned workouts are both editable, with no age cutoff.** *Owner.*
- **RD-4 Existing gym baselines are kept.** Neither a correction nor an edit-mode set calls `applyBaselineOnCompletion`. *Owner; extends GWL RD-53/54.*
- **RD-5 Completed goals stay completed.** The consistency effects are documented (§12) and tested, and there are no incorrect new completions. *Owner; Goals §11b.*
- **RD-6 No deletion of sets or exercises.** *Owner; GWL RD-52.*
- **RD-7 A Wing-It correction updates `plannedExerciseId`.** *Owner.*
- **RD-8 Confirmation before a correction that moves sets.** It names the original, the replacement, and the set count, and says values and times are kept. A change with no sets keeps the fast swap. *Owner (final decision).*
- **RD-9 Edit mode with Save changes, not reopen.** Cancel discards; a failed or conflicting save makes no change. *Owner.*
- **RD-10 Finish always confirms, on both clients.** *Owner.*

Run decisions:

- **RD-11 Edits only on `complete` workouts.** An in-progress workout is changed in the runner. *One lifecycle per state; avoids two editors of a live workout.*
- **RD-12 Same loading mode required when sets exist.** Otherwise stored weights become invalid for the new exercise. *CLAUDE.md bodyweight rule; `validateValues`.*
- **RD-13 No merging.** A target already shown in the workout is a `conflict`. *Merging would renumber sets (a LoggedSet rewrite).*
- **RD-14 Planned `plannedExerciseId` stays the plan.** History then reads "swapped from …", which is the truth. *GWL RD-8 snapshot.*
- **RD-15 Canonical server order** (change → add exercise → edit set → add set). *A deterministic result regardless of client order.*
- **RD-16 Adding a set to an exercise marked not done clears the mark;** an added open-ended exercise left with no sets is hidden. *The Finish rule.*
- **RD-17 No off-plan exercises for planned workouts.** *9t trigger; parity with the runner.*
- **RD-18 Natural-key idempotency everywhere, plus `Idempotency-Key` on the mobile save.** No revision token; value edits are last-write-wins. *Existing patterns (21c RD-7, `logSet`).*
- **RD-19 At most 100 edits per save.** *Input sanity; a 30-exercise workout with sets fits.*
- **RD-20 The response carries no detail;** clients re-read it. *Keeps the keyed response small and the read path single.*
- **RD-21 Web candidates are server-rendered into the edit page.** *CLAUDE.md: no client fetch of application data.*
- **RD-22 New mobile routes:** `correction`, `correction-candidates`, and `edits`; the swap route is untouched. *Backward compatibility with installed builds.*
- **RD-23 The correction route and action require `in_progress`.** A finished workout is changed only through Save changes. *One path per state (RD-9).*
- **RD-24 iPhone edit mode is a root-stack full-screen modal with the swipe-to-dismiss gesture off.** Pickers are page-sheet `Modal`s, so the draft survives. *`overload-mobile-ui`; no new navigation library.*
- **RD-25 `primaryMuscle` on the detail exercises and `requiresExternalWeight` on the add candidates are additive.** *21c compatibility rule.*
- **RD-26 No tour step;** a What's New entry instead. *Edit lives on the History record, where corrections already are.*
- **RD-27 `LoggedSession` is never written by an edit.** *"Edited workouts remain completed"; `updatedAt` stays the finish time.*

## Open Questions

None.

## 15. Future considerations

- Deleting a mistaken set, if ever wanted, needs its own pitch. A soft "voided" mark read everywhere is the likely shape.
- Adding off-plan exercises to a planned workout needs a 9t trigger change.
- An audit trail of corrections, if support ever needs one.
