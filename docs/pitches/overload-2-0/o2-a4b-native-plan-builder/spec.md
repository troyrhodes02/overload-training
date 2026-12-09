---
version: 0.1.0
status: draft (pending preview.tsx; see Open Questions)
author: Claude (unattended planning run)
last_updated: 2026-12-07
pitch_reference: pitch.md
design_reference: design.md
preview_reference: preview.tsx (not yet generated)
prd_reference: docs/planning/prd.md
architecture_reference: docs/planning/architecture.md
linear_issue: none yet (milestone "Overload 2.0 — A4b Native Plan Builder")
---

# Overload 2.0 A4b — Native Plan Builder — Spec

> **Status (2026-12-08): approved by the owner (OVE-345).** The upstream amendments are made (CLAUDE.md, the PRD, the pitch and mobile roadmaps, the architecture docs and the `overload-cross-platform` skill). The preview (`preview.tsx`) is in and this spec is reconciled with it (RD-18 to RD-36). Implementation is next: server and API (PR 1), then the iPhone screens (PR 2).

## 1. Summary

The iPhone gets the Split & Mesocycle Builder. The phone builds and edits drafts and the active block through new mobile API endpoints. Each endpoint is a thin adapter over the web's own plan write modules (`apps/web/src/lib/plan/mesocycles.ts`, `sessions.ts`, `cardio.ts`), so there is one rule set.

The plan is lifter-authored data. Nothing here generates a plan, suggests a prescription, or reads or writes logged history, goals or baselines.

"Working" means four things:

- a phone-only lifter can go from no blocks to an active block and start Today's workout;
- every web builder write has a retry-safe mobile equivalent that refuses exactly what the web refuses;
- another account's ids are a 404 everywhere;
- the active-block rules hold on both clients.

## 2. Problem

- The app cannot yet create a block, so a phone-only lifter cannot start training.
- It cannot change a planned exercise's sets or rep range, replace an archived exercise, or add a session. The checklist on a draft says "finish on the web" (`apps/mobile/src/plan/library-model.ts`).
- The mobile API has three plan writes: activate, duplicate and archive a draft (27C). The other fifteen builder writes in `apps/web/src/app/(app)/plan/actions.ts` exist only as server actions.
- One builder write, `moveSessionExercise` (up or down), is relative and not retry-safe (`docs/planning/mobile-roadmap.md` "Web-only for now").
- **Domain gap found:** `clearDayFor` (`sessions.ts`) with `replace: true` moves an occupant session to "Not on the schedule" on an **active** block, through `addSession` and `duplicateSession`. That changes a session's weekday on an active block, which CLAUDE.md forbids and `moveSession` already refuses (`ACTIVE_DAY_LOCKED`, OVE-138). The web dialogs offer Replace on active blocks today.

## 3. Scope and non-scope

**In scope:**

- create a draft;
- edit block details;
- add, rename, set the day of, duplicate and remove a session;
- add, edit (sets and rep target), replace, remove and reorder planned exercises;
- add, edit and remove planned cardio;
- the readiness checklist and its navigation;
- the named-weekday offer;
- the 27C lifecycle with its copy updated;
- the active-block displacement fix on the server, which reaches both clients;
- isolation and integration coverage.

**Out of scope:**

- plan import (web-only);
- clone forward as its own flow (covered by Duplicate, RD-5);
- archiving the active block (27C RD-6);
- editing archived blocks;
- drag-and-drop;
- a native date picker;
- A3b's add-to-a-planned-workout (workout-level, its own pitch);
- any web builder redesign (A4 owns the web Plan screens).

## 4. Core concepts

| Concept | Description |
|---|---|
| `Mesocycle` (block) | `draft`, `active` or `archived`. Created only as a draft. At most one active per account (partial unique index). Archived is read-only and never deleted. |
| `Session` | A planned template. `dayOfWeek` 1–7 or null ("Not on the schedule"). At most one per weekday (`@@unique([mesocycleId, dayOfWeek])`). `lineageId` is server-owned, minted on create and copied by duplicate and clone. |
| `SessionExercise` (slot) | An active exercise, `plannedSets` 1–20, `targetRepMin` ≤ `targetRepMax`, 1–100. One per exercise per session. `position` orders it. No weight, no gym. |
| `PlannedCardio` | Type and whole minutes on a weekday (one per day). Never on a session. |
| Readiness | A pure function of the plan (`evaluateReadiness`), computed on read and again inside activation. Never stored. |
| Effective schedule | Derived on read from the plan plus moves and resolutions. A session added to an active block counts from its creation day (`sessionCountsFrom`, `apps/web/src/lib/logging/schedule-context.ts`). |
| Prescription snapshot | `LoggedExercise.plannedSets` and `targetRepMin/Max` are copied at workout start (`lib/logging/sessions.ts`), so plan edits never change a started or logged workout. |

## 5. States and rules per write

| Write | Draft | Active | Archived |
|---|---|---|---|
| Edit details | any valid values; incomplete allowed | name, length and deload editable; start date must stay the same (`invalid_state_transition`); start date required and deload ≤ length (`validation_error`) | refused, `READ_ONLY` |
| Add session | any day; occupied day → `conflict` with `occupiedBy`; `replace` moves the occupant off the schedule | free day or unscheduled; counts from today; occupied + `replace` → **`invalid_state_transition` (new, RD-2)** | refused |
| Set a session's day | any; occupied as above | refused, `ACTIVE_DAY_LOCKED` (OVE-138); same day is a no-op | refused |
| Duplicate session | as add | as add (RD-2) | refused |
| Rename session | yes | yes | refused |
| Remove session | yes (its moves go with it) | yes, unless it has logged workouts (FK Restrict → `invalid_state_transition`) | refused |
| Add, edit, replace, remove or reorder planned exercises | yes | yes; applies from the next workout | refused |
| Planned cardio add, edit, remove | yes | yes; a day change is delete + create, so the new day counts from now (Cardio R56) | refused |
| Activate (exists) | under lock; readiness re-checked; `expectedActiveId` must match; previous active archived in the same transaction | already active → `invalid_state_transition` | refused |
| Archive (exists) | draft only | refused (27C RD-6) | refused |
| Duplicate block (exists) | new draft, no start date | same | same ("Use again") |

Every write takes the mesocycle row lock (`lockMesocycle`) inside its transaction. No transition returns a block to draft or reactivates an archived one.

## 6. Web builder write inventory

| Web action (`plan/actions.ts`) | Lib function | Mobile today | Endpoint (this spec) |
|---|---|---|---|
| `createMesocycleAction` | `createMesocycle` | no | E1 `POST /mesocycles` (keyed) |
| `updateMesocycleDetailsAction` | `updateMesocycleDetails` | no | E2 `PUT /mesocycles/{m}/details` |
| `activateMesocycleAction` | `activateMesocycle` | yes (27C) | unchanged |
| `duplicateMesocycleAction` | `duplicateMesocycle` | yes (27C) | unchanged |
| `archiveDraftMesocycleAction` | `archiveDraftMesocycle` | yes (27C) | unchanged |
| `cloneMesocycleAction` | `cloneMesocycle` | no | none (RD-5) |
| `addSessionAction` | `addSession` | no | E3 `POST /mesocycles/{m}/sessions` (keyed) |
| `renameSessionAction` | `renameSession` | no | E4 `PATCH /mesocycles/{m}/sessions/{s}` |
| `removeSessionAction` | `removeSession` | no | E5 `DELETE /mesocycles/{m}/sessions/{s}` (keyed) |
| `moveSessionAction` | `moveSession` | no | E6 `PUT /mesocycles/{m}/sessions/{s}/day` |
| `duplicateSessionAction` | `duplicateSession` | no | E7 `POST /mesocycles/{m}/sessions/{s}/duplicate` (keyed) |
| `addSessionExerciseAction` | `addSessionExercise` | no | E8 `POST /mesocycles/{m}/sessions/{s}/exercises` (keyed) |
| `moveSessionExerciseAction` | `moveSessionExercise` (relative) | no | E9 `PUT /mesocycles/{m}/sessions/{s}/exercises/order` → new `reorderSessionExercises` (absolute) |
| `updateSessionExerciseAction` | `updateSessionExercise` | no | E10 `PATCH /mesocycles/{m}/sessions/{s}/exercises/{e}` |
| `replaceSessionExerciseAction` | `replaceSessionExercise` | no | E11 `PUT /mesocycles/{m}/sessions/{s}/exercises/{e}/exercise` |
| `removeSessionExerciseAction` | `removeSessionExercise` | no | E12 `DELETE /mesocycles/{m}/sessions/{s}/exercises/{e}` (keyed) |
| `addPlannedCardioAction` | `addPlannedCardio` | no | E13 `POST /mesocycles/{m}/planned-cardio` (keyed) |
| `updatePlannedCardioAction` | `updatePlannedCardio` | no | E14 `PUT /mesocycles/{m}/planned-cardio/{c}` (keyed) |
| `removePlannedCardioAction` | `removePlannedCardio` | no | E15 `DELETE /mesocycles/{m}/planned-cardio/{c}` (keyed) |

**Reads reused as they are:**

- `GET /mesocycles` (library);
- `GET /mesocycles/{m}` (`MesocycleWeekDto`: week, cardio, unscheduled, readiness, `activeOther`);
- `GET /mesocycles/{m}/sessions/{s}` (`PlanSessionDto`);
- `GET /plan`;
- `GET /exercises` (picker; it excludes archived exercises);
- `POST /exercises` (custom exercise).

Day occupancy for the day picker comes from the block read's `week`, so no read changes.

## 7. Data model

**No migration.** Every field the builder writes exists:

- `Mesocycle`: name, start_date, length_weeks, deload_week, split_type, status;
- `Session`: name, day_of_week, position;
- `SessionExercise`: exercise_id, position, planned_sets, target_rep_min, target_rep_max;
- `PlannedCardio`: day_of_week, type, duration_min.

Retry records use the existing `ApiIdempotencyKey` (RLS on, owned, isolation-covered).

The absolute reorder rewrites the existing `position` column. No table is created, so no RLS statement is needed. Derived values (readiness, the effective schedule, deload weeks) stay computed on read.

## 8. Authorization and access

- Every route uses `mobileRoute`, which runs these steps in order:
  1. the version gate;
  2. the bearer token, verified with `getUser`;
  3. the account;
  4. suspension;
  5. the per-account rate limit (120 a minute).

  The account comes only from the token. No body field names an account, and unknown fields are ignored.
- **Path membership.** Paths nest ids (`{m}/sessions/{s}/exercises/{e}`), but the lib functions take only the leaf id. A new helper `requirePlanPath(account, ids, tx?)` in `lib/api/mobile/plan-builder.ts` checks the chain with scoped reads before the write:
  - a non-UUID, a missing id, another account's id, or ids that don't belong together all answer the **same** 404 body for that resource kind;
  - sessions never change blocks, and slots never change sessions, so the check can't go stale before the write;
  - the write still re-locks the block.
- **Capability:** Free. No endpoint calls `requireCapability` or any progression reader. The existing static guard ("no ungated builder in mobile handlers") still applies.
- **Route files** keep the guard (`tests/unit/mobile-api-guards.test.ts`): they never import the database, cookie auth or redirects.

## 9. Server changes

### 9.1 New: `reorderSessionExercises` (`apps/web/src/lib/plan/sessions.ts`)

```ts
/**
 * Absolute reorder: `order` must be exactly the session's current slot ids
 * (a permutation). Positions are rewritten 0..n-1 in that order, under the
 * block lock. A list that doesn't match (a slot added or removed elsewhere)
 * is a `conflict` and changes nothing. Re-sending the same order is a no-op,
 * so a retry is safe.
 */
export async function reorderSessionExercises(
  account: Account,
  input: { sessionId: string; order: unknown },
  tx?: Db,
): Promise<{ id: string; order: string[] }>;
```

- `order` must be an array of UUID strings with no duplicates, else `validation_error` (`details.order`).
- It is written in `sessions.ts`, one of the two sanctioned plan writers (`deliberate-absences.test.ts`). The web keeps `moveSessionExercise`; switching the web to the absolute form is optional and out of scope.

### 9.2 Changed: active-block displacement (`clearDayFor`)

`clearDayFor` takes the locked block's status. When the block is `active` and the day is occupied:

- without `replace`, it is the same `conflict` (with `occupiedBy`) as today;
- with `replace`, it is now `invalid_state_transition` with `PLAN_BUILDER_COPY.activeDayTaken(day, name)`: "Thursday already has Pull Day 1. This block is active, so its sessions can't move off their days. Choose a free day or Not on the schedule."

Callers are `addSession` and `duplicateSession`. `importSharedSession` never passes `replace`, so it is unchanged. Drafts are unchanged. The web shows the message in its dialogs' existing inline error.

### 9.3 Shared words

`packages/shared/src/plan/builder-copy.ts` (new, pure) holds:

- `ACTIVE_DAY_LOCKED` and the start-date lock message, moved from `sessions.ts` and `mesocycles.ts`;
- `activeDayTaken`;
- the occupied-day title and replace body;
- the remove-session body;
- the active lock line;
- the active add note;
- the "applies from your next workout" caption.

The web server code and components import them verbatim, so nothing visible changes.

### 9.4 Shared order helper

`packages/shared/src/plan/order.ts` (new, pure):

- `moveInOrder(ids, id, "up" | "down"): string[]` returns the same array at either end;
- `sameMembers(a, b): boolean`.

The app computes the next order with it. The server validates the permutation independently.

### 9.5 Adapters

`apps/web/src/lib/api/mobile/plan-builder.ts` (new). Thin shells in the 21h and 27C pattern:

1. `requirePlanPath`;
2. a shape check (`readJsonObject`, `RESOURCE_BODY_LIMIT` 4 KiB; 16 KiB for E9);
3. `withIdempotency` for keyed routes;
4. the lib call with the transaction.

`activeDayTaken` and every rule stay in the lib.

## 10. Mobile API contracts (additive within v1)

**Conventions:**

- Bodies are JSON. Numbers are JSON numbers; a string where a number belongs is a shape error.
- Successful writes return ids only, so the app refetches the block and the session.
- Every route can also answer the pipeline's 401 `unauthorized`, 403 `account_suspended`, 426 `upgrade_required`, 429 `rate_limited` and 500/503 `internal_error`. They are not repeated below.
- **Keyed** means the `Idempotency-Key` header is required:
  - a missing or invalid key is a 400;
  - a replay answers the stored result with `Idempotent-Replayed: true`;
  - reusing a key for a different request is a 409.
- Scope strings follow `"METHOD /v1/<template>"`.

| # | Method and path | Body (shared type) | Success | Errors | Retry |
|---|---|---|---|---|---|
| E1 | `POST /mesocycles` | `CreateBlockRequest` `{ name, splitType, lengthWeeks, deloadEveryWeeks, startDate?: IsoDate \| null }` | 201 `{ id }` | 400 `validation_error` (`name`, `splitType`, `lengthWeeks`, `deloadEveryWeeks`, `startDate`) | keyed |
| E2 | `PUT /mesocycles/{m}/details` | `UpdateBlockDetailsRequest` `{ name, startDate: IsoDate \| null, lengthWeeks, deloadEveryWeeks }` (full replace) | 200 `{ id }` | 404; 400 `validation_error`; 400 `invalid_state_transition` (archived; active start date changed) | absolute |
| E3 | `POST /mesocycles/{m}/sessions` | `AddSessionRequest` `{ name, dayOfWeek: 1..7 \| null, replace?: boolean }` | 201 `{ id }` | 404; 400 `validation_error` (`name`, `dayOfWeek`); 409 `conflict` `details: { occupiedBy, dayOfWeek }`; 400 `invalid_state_transition` (archived; active + replace) | keyed |
| E4 | `PATCH /mesocycles/{m}/sessions/{s}` | `RenameSessionRequest` `{ name }` | 200 `{ id }` | 404; 400 `validation_error`; 400 `invalid_state_transition` | absolute |
| E5 | `DELETE /mesocycles/{m}/sessions/{s}` | none | 200 `{ id, mesocycleId }` | 404; 400 `invalid_state_transition` (archived; has logged workouts) | keyed |
| E6 | `PUT /mesocycles/{m}/sessions/{s}/day` | `SetSessionDayRequest` `{ dayOfWeek: 1..7 \| null, replace?: boolean }` | 200 `{ id, displacedId }` | 404; 400 `validation_error`; 409 `conflict` (occupied); 400 `invalid_state_transition` (active `ACTIVE_DAY_LOCKED`; archived) | absolute (same day is a no-op) |
| E7 | `POST /mesocycles/{m}/sessions/{s}/duplicate` | `DuplicateSessionRequest` `{ dayOfWeek: 1..7 \| null, replace?: boolean }` | 201 `{ id }` | as E3 | keyed |
| E8 | `POST /mesocycles/{m}/sessions/{s}/exercises` | `AddPlannedExerciseRequest` `{ exerciseId, plannedSets, targetRepMin, targetRepMax }` | 201 `{ id }` | 404 (path, or the exercise isn't the account's or the library's); 400 `validation_error` (sets and reps; archived exercise; "Already in this session."); 400 `invalid_state_transition` | keyed |
| E9 | `PUT /mesocycles/{m}/sessions/{s}/exercises/order` | `ReorderPlannedExercisesRequest` `{ order: string[] }` | 200 `{ id, order }` | 404; 400 `validation_error` (`order`); 409 `conflict` (not the current slots); 400 `invalid_state_transition` | absolute |
| E10 | `PATCH /mesocycles/{m}/sessions/{s}/exercises/{e}` | `UpdatePlannedExerciseRequest` `{ plannedSets, targetRepMin, targetRepMax }` | 200 `{ id }` | 404; 400 `validation_error`; 400 `invalid_state_transition` | absolute |
| E11 | `PUT /mesocycles/{m}/sessions/{s}/exercises/{e}/exercise` | `ReplacePlannedExerciseRequest` `{ exerciseId }` | 200 `{ id }` | 404; 400 `validation_error` (archived; already in session); 400 `invalid_state_transition` | absolute (same exercise is a no-op) |
| E12 | `DELETE /mesocycles/{m}/sessions/{s}/exercises/{e}` | none | 200 `{ id, sessionId }` | 404; 400 `invalid_state_transition` | keyed |
| E13 | `POST /mesocycles/{m}/planned-cardio` | `PlannedCardioRequest` `{ dayOfWeek: 1..7, type, durationMin }` | 201 `{ id }` | 404; 400 `validation_error` (`dayOfWeek`, `type`, `durationMin`); 409 `conflict` (day has cardio); 400 `invalid_state_transition` | keyed |
| E14 | `PUT /mesocycles/{m}/planned-cardio/{c}` | `PlannedCardioRequest` | 200 `{ id }` (a new id when the day changed) | as E13 | keyed (a day change replaces the row, so a by-id retry would 404) |
| E15 | `DELETE /mesocycles/{m}/planned-cardio/{c}` | none | 200 `{ id, mesocycleId }` | 404; 400 `invalid_state_transition` | keyed |

**Route files:**

- `mesocycles/route.ts` adds `POST`;
- `mesocycles/[mesocycleId]/sessions/[sessionId]/route.ts` adds `PATCH` and `DELETE`.

New folders:

- `details`;
- `sessions`;
- `sessions/[sessionId]/day`;
- `sessions/[sessionId]/duplicate`;
- `sessions/[sessionId]/exercises`;
- `sessions/[sessionId]/exercises/order`;
- `sessions/[sessionId]/exercises/[sessionExerciseId]` (with `exercise`);
- `planned-cardio`;
- `planned-cardio/[plannedCardioId]`.

The static `order` segment takes precedence over `[sessionExerciseId]`. All fifteen go in `tests/support/mobile-endpoints.ts`.

**Contracts:**

- request types in `packages/shared/src/contracts/requests.ts`;
- response types in `contracts/plan.ts`: `PlanWriteResponseDto { id }`, `SetSessionDayResponseDto`, `RemoveSessionResponseDto`, `ReorderPlannedExercisesResponseDto`, `RemovePlannedExerciseResponseDto`, `RemovePlannedCardioResponseDto`.

The adapters annotate returns with them, so the compiler holds the server to the contract.

## 11. Validation (all from `packages/shared`, unchanged)

| Field | Parser | Rule |
|---|---|---|
| block name, session name | `parseName` | trimmed, 1–80 |
| start date | `parseMesocycleDetails` | ISO date or null |
| length, deload | `parseMesocycleDetails` | whole numbers, 1–52; deload > length is a readiness issue on a draft and an error on the active block |
| split type | `parseSplitType` | `ppl`, `arnold`, `bro` or `custom` |
| day | `parseDayOfWeek` | 1–7 or null; cardio requires a day |
| sets and reps | `parsePlannedExercise` | sets 1–20; reps 1–100; max ≥ min; never swapped |
| exercise | `requireActiveExercise` (lib) | exists in scope and is not archived |
| cardio | `parseCardioEntry` | type 1–40 characters; minutes 1–600 |
| order | `reorderSessionExercises` | UUID array, no duplicates, equal to the current slots |

**The app runs the same parsers before sending.** Other shared code reused on the phone:

- `deloadCadenceMessage`;
- `formatPrescription`, `formatRepTarget`, `repModeFor`, `switchRepMode`, `submittedReps`;
- `readinessIssueMessage`, `activationBlockers`;
- `PRESET_STRUCTURES`, `SPLIT_TYPE_LABELS`;
- `startDateOptions`, `defaultStartDate`;
- `weekdaysFromNames`, `dayName`, `DAYS_OF_WEEK`;
- `CARDIO_TYPE_SUGGESTIONS`.

## 12. Native integration

| Screen (design) | Route | Endpoints |
|---|---|---|
| P1 Plan tab | `/plan` | `GET /plan`; links to N1, B1 |
| L1 Plan Library | `/plan/library` | `GET /mesocycles` |
| N1 New block | `/plan-new` (root modal) | E1 |
| B1 Block | `/plan/block/[mesocycleId]` | `GET /mesocycles/{m}`; E3–E7, E13–E15; 27C activate, duplicate, archive |
| D1 Details | `/plan-details` (root modal, `?block=`) | E2 |
| A1, C1, R1 | root modals | E3, E6, E7, E4 |
| S1 Session | `/plan/session/[sessionId]?block=` | `GET /mesocycles/{m}/sessions/{s}`; E4–E12 |
| X1 Picker | `/plan-exercise-pick` (root modal) | `GET /exercises`; E8 or E11; `exercise-new` |
| E1 Sets & reps | `/plan-exercise` (root modal) | E8, E10, E11, E12 |
| PC1 Cardio | `/plan-cardio` (root modal) | E13–E15 |

**Data layer.** Hooks live in `apps/mobile/src/api/plan-builder.ts`, next to `library.ts`:

- they use the same `useApi().request` and `useIntentKey`;
- after each successful write they invalidate every query (27C `useRefreshAll`), because the active block drives Today, Plan and History;
- the `useRefetchWhenFocused` refetch on B1 and S1 stays.

**Pure models** go in `apps/mobile/src/plan/builder-model.ts`:

- readiness issue → native route;
- form state ↔ request;
- server `details` → field errors;
- whether replace or a day change is offered by status.

**Icons:** add `moreActions`, `moveUp`, `moveDown` and `add` to `packages/shared/src/design/icons.ts` before use.

**Guard.** `deliberate-absences.test.ts` ("plan code never chooses exercises…") is extended to `apps/mobile/src/plan/**` and the new API hooks: no `suggest`, `recommend`, `defaultSets`, `defaultReps` or `generate(Program|Plan|Mesocycle|Session)` in code.

**User guidance:**

- the release note `2026-12-xx-plan-builder-iphone` (design §13);
- no tour step;
- help articles once A5 exists.

**Visual acceptance:**

- `preview.tsx` (to be generated);
- the board `p3p-plan-{light,dark}.jpg`;
- simulator captures of N1, B1 (draft, active, archived), S1 (normal, reorder, archived slot), X1, E1 (add, edit, error) and PC1, in light, dark and the largest accessibility text size.

Interaction checks can't be automated on this Mac and are reported as unverified with owner steps.

## 13. Backward compatibility, OTA and build impact

- **Additive.** No existing route, response or status changes. Old builds (TestFlight 1.0.0 (5), runtime bf0aa15a) never call the new endpoints and keep their read-only screens and "on the web" copy. The minimum app version is unchanged.
- The one behaviour change, refusing `replace` on an active block, is reachable only from the web dialogs and the new app.
- **Ordering:** a bundle that calls E1–E15 must reach a server that has them. On staging both ship together. For Production, the web and API release comes first, then the app update. A missing route answers the catch-all JSON 404, which the app shows as a load or save error, never a crash.
- **OTA-safe.** The change is JavaScript only:
  - new expo-router files, screens and hooks;
  - shared modules and icon map entries.

  It adds no native module (`ActionSheetIOS`, `Alert` and `AccessibilityInfo` are React Native core) and makes no `app.config.ts`, font, token or mobile `package.json` script change. The run must confirm `apps/mobile/tests/fingerprint-inputs.test.ts` is unchanged. It ships to the Expo `staging` channel on the current staging development build. There is no Production channel or TestFlight work (OD-14).

## 14. Testing

**Isolation (first): `tests/integration/isolation/mobile-api.int.test.ts`**, one case set per registry entry, using the existing helpers (`accountEndpointMatrix`, `twoAccounts`, `snapshotAccount`):

- **Matrix:** no token, a rejected token, an old version, a suspended account, and a random id → 404.
- **B uses A's ids** (block, session, slot, cardio, and A's exercise in E8/E11) → 404 with a body equal to a missing id's. A's snapshot is unchanged.
- **Mixed paths:** B's block with A's session; A's block with B's session; and B's own session under B's other block → 404. Nothing changes.
- **E1:** with a body naming another `userId`, the block belongs to B only.
- **Keyed routes:** the same key used by A and B runs separately per account. A replay inside one account returns the first id (`mobile-idempotency.int.test.ts`).
- **Picker:** E8 with another account's custom exercise is a 404, the same as a missing one.

**Integration: `tests/integration/mobile-plan-builder.int.test.ts`** (new), plus additions to `active-block-schedule-edits.int.test.ts` and `plan-session-exercises.int.test.ts`:

- **Happy paths:** E1–E15, each matching the web lib's result. A preset creates named, empty sessions only.
- **Validation:** each parser's boundaries; numbers sent as strings are a shape error; a backwards range is refused, not swapped.
- **States:**
  - archived refuses every write;
  - active refuses a start-date change, a day change, and replace onto an occupied day (new);
  - active allows a free-day add, which counts from today with no past missed days;
  - removing a trained session is refused and changes nothing;
  - activation still re-checks readiness.
- **Reorder:**
  - a permutation is applied;
  - a stale list → 409, unchanged;
  - duplicates or non-UUIDs → 400;
  - the same order twice is a no-op.
- **Cardio:** a day change returns a new id; a keyed retry replays it; logged cardio is untouched.
- **History integrity:** no plan write changes any `LoggedSession`, `LoggedExercise`, `LoggedSet`, `Goal` or `GymExerciseBaseline` (snapshot equality). A started workout keeps its snapshotted prescription after E10.
- **Web regression:** the web `addSessionAction` with replace on an active block now returns `invalid_state_transition` and moves nothing; on a draft it still replaces.

**Unit (web and shared):**

- `moveInOrder` and `sameMembers`;
- the builder copy;
- the registry guard (`mobile-api-guards.test.ts` lists exactly the exported methods);
- the route-file guard;
- the extended deliberate-absence guard.

**Mobile (`apps/mobile/tests`):**

- `builder-model` units: issue routing, the status gating of replace and day changes, and server `details` → fields;
- screen tests with `renderRouter` (fake timers):
  - N1 creates and opens B1;
  - E1 keeps input on a failed save;
  - the replace alert on a draft 409;
  - the active block hides Change day;
  - reorder sends the full order and handles 409;
  - X1 disables in-session exercises;
  - archived blocks show no controls.
- `useIntentKey` is reused once per intent.

**Per commit:** lint, typecheck, format and unit tests. **Per ticket:** plus build. **Per branch:** the full suite. Device and simulator interaction is unverified unless captured.

## 15. Slicing (reviewable PRs into the feature branch, then `staging`)

1. **API and shared:** contracts, builder copy (the web imports it, no visible change), the order helper, `reorderSessionExercises`, the active displacement fix, the adapters, E1–E15, the registry, isolation, idempotency and integration tests.
2. **Native read-and-edit:** B1 and S1 become editable for drafts and the active block (D1, A1, C1, R1, session remove and duplicate, X1, E1, reorder, PC1, the readiness list, named weekdays), the hooks and models, the icon map entries, and the mobile tests. The "on the web" edit copy is removed from B1, S1 and P1.
3. **Native create and lifecycle:** N1, the entry points on P1 and L1 and their empty states, the 27C action copy ("Finish N items first."), and `PLAN_LIBRARY_COPY.empty`. Then the guidance ticket: the release note, with help deferred to A5.

## 16. Acceptance criteria

**Create**
- [ ] From an account with no blocks, the iPhone creates a draft with a name, a structure, a length and a deload cadence. A preset adds only named, empty sessions on its days.
- [ ] A retried create (same key) makes one block.

**Edit**
- [ ] Details save on a draft (incomplete allowed). On the active block the start date is read-only, and a request changing it is refused with nothing changed.
- [ ] Sessions can be added, renamed, duplicated, removed and placed on days on a draft. An occupied day asks before replacing, and the replaced session appears under Not on the schedule.
- [ ] On the active block Change day is not offered, replace onto an occupied day is refused (both clients), and a session added on a free day creates no past missed days.
- [ ] A session with logged workouts can't be removed; the server's message shows and nothing changes.
- [ ] Adding an exercise opens empty sets and reps. A backwards range is an error. Fixed saves equal ends.
- [ ] An archived exercise's slot can be replaced (sets and reps kept) or removed, which clears its checklist item.
- [ ] Reorder sends the absolute order. A stale order is refused and the latest loads.
- [ ] Planned cardio can be added, edited (including a day change) and removed; logged cardio never changes.

**Lifecycle**
- [ ] The checklist shows the server's issues (minus the start date) and each opens its fix. Activate stays disabled until they are clear, then works with the 27C confirmation.
- [ ] Archived blocks show no edit controls. Use again makes a draft.

**Safety**
- [ ] Every new endpoint is in the registry, has isolation cases, and passes. Another account's ids are an identical 404.
- [ ] No plan write changes logged history, goals or baselines (tests). The one exception is existing schema behaviour the web shares: removing a planned exercise clears `logged_exercises.session_exercise_id` (`onDelete: SetNull`). The logged exercise keeps its exercise, gym, prescription snapshot and every set, and the history-integrity test pins that this link is the only change.
- [ ] No endpoint is gated or returns Pro data; a Free account can do all of the above.

**Quality**
- [ ] VoiceOver labels, reorder actions, Dynamic Type at accessibility sizes, 44 pt targets, Reduce Motion, and light and dark are checked in the simulator or reported unverified with steps.
- [ ] The mobile fingerprint is unchanged and the change ships by staging OTA.

## 17. Explicit non-goals

- ❌ Program or prescription generation, and suggested sets or reps. **Permanent.**
- ❌ Plan import on iPhone. **Deferred** (web-only by decision).
- ❌ Archiving the active block, and editing archived blocks. **Permanent** (27C RD-5, RD-6).
- ❌ Drag-and-drop, a native date picker, and clone forward as a separate phone flow. **Deferred.**
- ❌ Purchase links or Pro gating. **Permanent** for this surface.

## Resolved Decisions

| RD | Decision | Rationale and authority |
|---|---|---|
| RD-1 | The plan builder comes to iPhone, superseding "web-only for now". | The owner's requirement (2026-12-07), and the owner's approval of the amendments (2026-12-08, OVE-348): CLAUDE.md, `prd.md`, `pitch-roadmap.md`, `mobile-roadmap.md`, `architecture.md`, `phase-3-architecture.md` §4 and the `overload-cross-platform` skill now say so. |
| RD-2 | On an active block, `replace` onto an occupied day is refused on the server (both clients). Without `replace` it stays a `conflict`. On a draft, Replace is an explicit choice behind a confirmation that names both sessions. Nothing replaces silently, and no logged workout is ever touched. | CLAUDE.md: a session's weekday can't change on an active block; OVE-138 refuses the same effect through `moveSession`. Confirmed by the owner's scheduled-day rule (2026-12-08): "do not silently replace… if safe replacement is unsupported, preserve the restriction and explain why." |
| RD-3 | The phone reorders through a new absolute `reorderSessionExercises`. The web keeps `moveSessionExercise`. | The mobile roadmap names the relative move as unsafe to retry. The web change is optional and out of scope. |
| RD-4 | Creates and removes are keyed. Edits are absolute PUT or PATCH. Planned-cardio edits are keyed, because a day change replaces the row. | CLAUDE.md mobile rules (create endpoints keyed); the 21c/27C pattern. |
| RD-5 | No separate clone flow on the phone. Duplicate or Use again, then Details, then a start date at activation, covers it. | 27C RD-4 and RD-5 made Duplicate the copy path. Avoids three similar actions (judgment). |
| RD-6 | Plan building is Free. | No capability check in `plan/actions.ts`; CLAUDE.md "capture is free". |
| RD-7 | No migration. | Every field exists; the order uses `position`. |
| RD-8 | Paths nest under `/mesocycles/{m}`, with a membership check that answers 404 for any mismatch. | Matches the existing GET session path; an id is not authorization. |
| RD-9 | Writes return ids and the app refetches. | Keyed replays must not serve stale plan bodies (judgment). |
| RD-10 | No start date in N1. D1 offers no date (drafts), the current date, or today to six days ahead. No native date picker. | 27C RD-3 and RD-8; no new native module (RD-4 of Overload 2.0). |
| RD-11 | Forms are root-stack modals with header Cancel and Save. Short choices use action sheets or system alerts. | 21f RD-13 (the keyboard can't cover actions); the design contract's platform table. |
| RD-12 | Removing a session or an exercise is styled as authoring, not destructive. | The web's `session-controls.tsx` decision. |
| RD-13 | Native uses "block" and "session", the 27C library words and the OVE-341 Plan words. | Consistency with shipped native copy. |
| RD-14 | The builder's words move to `packages/shared/src/plan/builder-copy.ts`, and the web imports them verbatim. | One source of words for both clients (overload-cross-platform). |
| RD-15 | Four icon map entries are added (`moreActions`, `moveUp`, `moveDown`, `add`). | A1 rule: never use an icon outside the map. |
| RD-16 | No app-config kill switch for the builder. | The server rules are authoritative and identical to the web's; there is nothing phone-specific to switch off (judgment). |
| RD-17 | Proposed placement: an Overload 2.0 slice "A4b", after OVE-341, before the 2.0 Production promotion. | The owner said "required before Production"; README RD-1 slice layout. |
| RD-18 | `preview.tsx` (36 iPhone frames, light and dark) is the visual contract; this spec is reconciled with it. | CLAUDE.md artifact order |
| RD-19 | Edit block is a labelled capsule in the Plan tab's title row next to Share, not inside the Strength Block card. | OD-2: don't change the approved card |
| RD-20 | P1's no-plan message becomes "Build a block, or add one a friend shares. Activate it, and Today and History follow it here." | "Build a block on the web" is no longer true once A4b ships |
| RD-21 | B1's header has no ⋯ menu; every block action is in the screen body. | Avoids a duplicate, unspecified menu (judgment) |
| RD-22 | Readiness problems and the deload-length warning are `attention` text with no glyph. | Neither "!" nor "⚠" is in the icon map (A1 rule) |
| RD-23 | On the active block a taken day is never offered (C1 disables it). If a race still answers `conflict`, the app shows `activeDayTaken(day, occupiedBy)` with no Replace, and refreshes the days. | Nothing replaces silently; active sessions can't move (RD-2) |
| RD-24 | E1's Add enables when every field has a value; parser errors show under the fields on Add. | The 21f form pattern |
| RD-25 | E1 opens from X1 as the next root modal; its Cancel returns to the picker. | `/plan-exercise` is a root modal (RD-11) |
| RD-26 | S1 shows a long session name as a wrapping title at the top; the navigation title truncates. | Long names stay readable (Dynamic Type) |
| RD-27 | Reorder mode hides Share session and Add exercise until Done. | One mode at a time, so no accidental add while reordering |
| RD-28 | An archived slot shows a neutral Archived tag with "Replace or remove it." in `attention`; B1's "N archived" tag is `attention`. | `attention` marks only what needs the lifter |
| RD-29 | D1's start-date action sheet shows the current value in its message ("Now: no start date"). | iOS action sheets have no checkmark |
| RD-30 | A1's confirm is "Add"; PC1's removal is "Remove from plan". | Plain authoring words (RD-12) |
| RD-31 | Selection (chips, start-date chips, the chosen structure row, picker rows) is `accentSoft` with `accentEdge`; in-session picker rows are `textSecondary` with "In this session", never an opacity fade. `ExerciseChoiceList` changes, which also updates the workout's Swap and Add pickers. | OD-15 and the design system: no opacity for secondary text, one selection style |
| RD-32 | The row menu icon is the map's `moreActions`: Lucide `ellipsis`, SF Symbol `ellipsis.circle`. | RD-15; the design's claim that ExerciseCard already uses it was wrong |
| RD-33 | Block meta lines stay the shipped `blockMetaLines` output. | Shipped and owner-accepted in 27C and OVE-341; the design's sketch was approximate |
| RD-34 | The active lock line drops its leading "Active ·" (the state note already says it): "The start date and training days are fixed while this block is active." | Avoids repeating the same words twice |
| RD-35 | The replace confirmation uses `formatPrescription` ("3 sets · 10–12 reps"). | One prescription format across the app |
| RD-36 | D1's active-block deload error uses the shipped `deloadCadenceMessage` text. | The server's existing words |

## Open Questions

1. **Not blocking: should length and deload cadence lock on an active block?** Today the web lets both change. A cadence change re-labels which past weeks were scheduled deloads, so the suppressed reactive calls for those weeks change on read. This is the same family as the start-date lock (OVE-138). The default here is parity (editable), with no new rule. The owner decides whether to add a lock on both clients in a follow-up.
2. ~~**Blocking spec approval:** the preview.~~ Done: `preview.tsx` (RD-18), reconciled in RD-19 to RD-36.
3. **Not blocking:** Linear issue identifiers are assigned when the milestone is created. None are referenced here.

## Future considerations

- The web could adopt the absolute reorder and the shared words fully.
- A native date picker could come with the next development build if far-future start dates matter.
- Drag-and-drop could reuse the same absolute order endpoint unchanged.
