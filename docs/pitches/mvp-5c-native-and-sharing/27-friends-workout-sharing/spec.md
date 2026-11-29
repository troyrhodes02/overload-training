# Friends & Workout Sharing — Technical Specification

> Pitch 27 (MVP 5C). Inputs: `pitch.md`, `design.md`, `preview.tsx` (binding visual contract for the web), the PRD, the Architecture Doc, `CLAUDE.md`, and the code on `staging` at `0d073bd`. Client scope: web and iPhone, one run. Plan placement: Free.

## 1. Summary

A **workout share** is an owned `WorkoutShare` row: a 20-character code (which is also the link), a kind (`template` or `structure`), a frozen, minimal **snapshot** of one workout, an expiry, and an optional revocation. The sender creates, lists, and revokes their shares through the account-scoped client. A recipient resolves a code through **one sanctioned cross-account read** (`src/lib/data/workout-share-access.ts`) that returns the snapshot and nothing else, then imports it with their own account:

- **template → Add to my plan:** a new `Session` (and `SessionExercise` rows) in a block the recipient chooses, on a free day or off the schedule, through the plan write module;
- **structure → Record my workout:** a prepared Wing-It `LoggedSession` with the shared exercises and a `prepared_sets` layout hint per exercise, on the date and at the gym the recipient chooses, through the Wing-It module. **No `LoggedSet` is written.** The recipient logs sets through `logged-sets.ts` and finishes through `completeWorkout`.

## 2. Problem

See `pitch.md` §1. No model, route, or module for sharing exists. The architecture already states the rule this must keep: "Sharing, when built, works by copy: the recipient reviews and imports their own copy, so no account ever reads another account's data live."

## 3. Scope and non-scope

**In scope:** migration `9u_workout_sharing`; `packages/shared/src/sharing/` (code, snapshot, copy, limits); `src/lib/data/workout-share-access.ts`; `src/lib/sharing/` (create/list/revoke, snapshot builders, preview, both imports); `importSharedSession` in `src/lib/plan/sessions.ts`; `prepareSharedWorkout` in `src/lib/logging/wing-it.ts`; prepared rows in the workout read; six mobile endpoints; web S1–S5; native M1–M5; login return path for share links; account deletion; isolation, guard, and integration tests; a release note; runbook; upstream doc amendment.

**Out of scope:** everything in `pitch.md` §5; Universal Links; any change to progression, baselines, scheduling, missed days, completion, or history rules; entitlements; billing; the tour registry; Production.

## 4. Core concepts

| Term | Meaning |
| --- | --- |
| Share code | 20 symbols of Crockford base32 (`0-9A-Z` without `I L O U`), 100 bits from `crypto.randomBytes`. Displayed `XXXX-XXXX-XXXX-XXXX-XXXX`. Input is normalized: uppercase, separators and spaces removed, `O→0`, `I/L→1`. |
| Share link | `${NEXT_PUBLIC_APP_URL}/share/<code>` (the server composes it; clients never build it). |
| Snapshot | Versioned JSON (`v: 1`): `kind`, `title`, `exercises[]` with `ref` (`{ library: id }` or `{ custom: { name, primaryMuscle, equipmentType } }`), `name`, `primaryMuscle`, `equipmentType`, `sets`, and for templates `repMin`/`repMax`. Nothing else. |
| Snapshot version | First 16 hex of SHA-256 over the canonical snapshot JSON. A preview returns it; an import must send it back. |
| Live share | Not revoked and `expiresAt > now()`. |
| Prepared workout | A Wing-It workout created by Record my workout. Identical to any Wing-It workout except that its exercises carry `preparedSets`. |

## 5. States and lifecycle

```
(none) --share(source)--> live --share again (same source)--> live (snapshot refreshed, expiry +30 d)
live --revoke--> revoked (terminal; share again issues a NEW code)
live --30 days--> expired (terminal; share again issues a NEW code)
account deleted --> row deleted (code resolves as invalid)
```

- **One live share per source.** `share(source)` locks the source row, finds the account's live share for it, and refreshes it (snapshot, title, `expiresAt = now + 30 d`), or creates one. So repeating Share returns the same link (natural-key idempotency, no `Idempotency-Key`), and the sender can copy it again from the list. A partial unique index enforces it per source (`revoked_at IS NULL`); an expired-but-unrevoked row is revoked in the same transaction before a new one is created.
- **Revoke** sets `revokedAt` (idempotent). It never touches a recipient's copy (there is no reference to touch).
- **Import vs. revoke race.** The import reads the share with `FOR SHARE` inside the recipient's transaction; a revoke's `UPDATE` waits for it. An import that started first commits; one that starts after the revoke commits sees it revoked. Linearizable on the share row.
- **Source deleted** (a session removed from the plan): the FK is `SET NULL`; the share keeps working from its snapshot until it expires or is revoked. A logged session is never deleted except with its account.

## 6. Data model — migration `9u_workout_sharing` (hand-written, additive)

```sql
CREATE TYPE "WorkoutShareKind" AS ENUM ('template', 'structure');
CREATE TABLE workout_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(user_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  kind "WorkoutShareKind" NOT NULL,
  code text NOT NULL UNIQUE CHECK (code ~ '^[0-9A-HJKMNP-TV-Z]{20}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  source_session_id uuid NULL REFERENCES sessions(id) ON DELETE SET NULL,
  source_logged_session_id uuid NULL REFERENCES logged_sessions(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL,
  CONSTRAINT workout_shares_kind_source_check CHECK (
    (kind = 'template' AND source_logged_session_id IS NULL)
    OR (kind = 'structure' AND source_session_id IS NULL))
);
CREATE INDEX workout_shares_user_id_idx ON workout_shares (user_id);
CREATE UNIQUE INDEX workout_shares_one_live_per_session ON workout_shares (source_session_id) WHERE revoked_at IS NULL;
CREATE UNIQUE INDEX workout_shares_one_live_per_logged_session ON workout_shares (source_logged_session_id) WHERE revoked_at IS NULL;
ALTER TABLE workout_shares ENABLE ROW LEVEL SECURITY;   -- deny-all, no policies
-- user_id immutable + same-owner for both source references (the shared 9_account_ownership functions)
ALTER TABLE logged_exercises ADD COLUMN prepared_sets integer NULL;
ALTER TABLE logged_exercises ADD CONSTRAINT logged_exercises_prepared_sets_check CHECK (
  prepared_sets IS NULL OR (prepared_sets BETWEEN 1 AND 20 AND planned_sets IS NULL));
```

- **Why a table:** a share must outlive edits to its source and be revocable; a frozen snapshot is the only way the recipient never reads the source rows. **Why `prepared_sets`:** a Wing-It exercise has no plan snapshot (Pitch 25 RD-18), and the set count must survive leaving and reopening the workout. It is a layout fact (how many empty rows to show), never a target: nothing reads it except the card's row builder, and it is not part of the plan snapshot CHECK.
- **Existing rows:** no change (`prepared_sets` NULL). **RLS:** enabled on the new table. **Prisma:** `enum WorkoutShareKind`, `model WorkoutShare`, back-relations on `Profile`, `Session` (`shares`), `LoggedSession` (`shares`); `LoggedExercise.preparedSets Int?`. Enum added to `packages/shared/src/enums.ts` with the parity test.
- **No cross-account reference in training data.** The recipient's session, slots, custom exercises, and workout reference only the recipient's rows and library exercises. Nothing records which share they came from.

## 7. Server modules

### 7.1 Shared, pure (`packages/shared/src/sharing/`)

- `code.ts`: `SHARE_CODE_LENGTH = 20`, `generateShareCode(randomBytes)`, `normalizeShareCode(raw)`, `parseShareInput(raw)` (accepts a bare code with or without separators, or any URL whose path is `/share/<code>` or the app scheme `…://share/<code>`), `formatShareCode(code)`, `spokenShareCode(code)`.
- `snapshot.ts`: the snapshot types, `parseShareSnapshot(json)` (strict: version, kind, 1..`SHARE_MAX_EXERCISES` exercises, `sets` 1..20, rep range valid for templates, absent for structures, string lengths, enums), `snapshotVersion` input (`canonicalSnapshot`).
- `limits.ts`: `SHARE_LIFETIME_DAYS = 30`, `SHARE_MAX_LIVE_PER_ACCOUNT = 50`, `SHARE_MAX_EXERCISES = 30`, `SHARED_WORKOUT_DAYS_BACK = 14` (Bucket C).
- `copy.ts`: every user-facing string of design.md, so both clients say the same words.

### 7.2 `apps/web/src/lib/data/workout-share-access.ts` (new; the only cross-account read)

- `readShareByCode(account, code, tx?, { lock })`: raw SQL on the account's scoped client or transaction — `SELECT id, kind, title, snapshot, expires_at, revoked_at, (user_id = $acting) AS is_own FROM workout_shares WHERE code = $1 [FOR SHARE]`. Validates the code format first (malformed → null, no query). Returns `{ id, kind, title, snapshot, live, isOwn }`, never `user_id`, source ids, or timestamps beyond liveness. The guard tests pin this file as the only reader of another account's `workout_shares` row and assert its selected columns.

### 7.3 `apps/web/src/lib/sharing/` (new)

- `snapshots.ts`: `templateSnapshot(account, sessionId, tx)` (the account's session, its slots in order: library exercise → `{library}`; custom → `{custom}` definition; ≥ 1 slot, else `validation_error` "Add an exercise to share this workout."); `structureSnapshot(account, loggedSessionId, tx)` (the account's **complete** workout; each exercise with ≥ 1 saved set, by position, performed exercise; set count = saved sets including extras, capped at 20; the same exercise twice is merged into its first position with summed sets, capped; no exercise with a set → `validation_error`; not complete → `invalid_state_transition`). Reads only ids, names, muscle, equipment, and counts — **never a weight, reps, RIR, gym, date, or tag**.
- `shares.ts`: `shareWorkout(account, { kind, sessionId | loggedSessionId })` → `ShareDto`; `listShares(account)` → live shares, newest first; `revokeShare(account, shareId)` (another account's id → `not_found`). Cap: creating the 51st live share → `validation_error` "You have 50 shared links. Stop sharing one to share another." A code collision on insert (unique violation) retries once with a new code.
- `preview.ts`: `getSharePreview(account, code)` → `SharePreviewDto | null` (null = invalid). Unavailable shares return `{ status: "unavailable" }` with no snapshot. Live: the snapshot rows with availability (a library ref is available when its library row exists and is not archived), the version, `isOwn`, and the recipient's own import options: template → their draft and active blocks with each weekday's occupant name; structure → their active gyms, today, and the earliest allowed date.
- `imports.ts`: `addSharedToPlan(account, { code, version, mesocycleId | null, dayOfWeek | null })` and `recordSharedWorkout(account, { code, version, date, gymId })`. Each, in one recipient transaction: lock-read the share (§7.2); invalid → `not_found` "This share link isn't valid."; not live → `not_found` "This shared workout is no longer available."; version mismatch → `conflict` "This shared workout was updated. Review it and try again."; then call the domain writer (§7.4, §7.5) in the same transaction.

### 7.4 `importSharedSession` in `src/lib/plan/sessions.ts` (the plan write module)

`importSharedSession(account, { mesocycleId | null, dayOfWeek | null, name, exercises: { exerciseRef, plannedSets, repMin, repMax }[] }, tx)`:
- `mesocycleId = null` → `createMesocycle` with `name = "<title> block"` (trimmed to 80), `DEFAULT_LENGTH_WEEKS`, `DEFAULT_DELOAD_EVERY_WEEKS`, split `custom`, no start date (a draft the recipient activates on the web).
- Otherwise `requireEditableMesocycle` (draft or active; archived → `invalid_state_transition`).
- Day: `parseDayOfWeek`; an occupied day → `conflict` (**`replace` is never passed**: nothing is displaced). A session added to an active block counts from the day it was created (existing rule).
- Exercises: a library ref resolves to that library row (missing or archived → `validation_error` "<name> isn't available anymore."). A custom ref resolves to the recipient's **active** custom exercise with the same normalized name, primary muscle, and equipment, else a new custom exercise through `createCustomExercise` (its validation and limits). Repeated refs (impossible in a session snapshot; defended anyway) are refused.
- Writes the session (name from the snapshot, `parseName`) and its slots with `parsePlannedExercise` per slot. Reads or writes nothing of logged history, goals, or baselines.

### 7.5 `prepareSharedWorkout` in `src/lib/logging/wing-it.ts`

`prepareSharedWorkout(account, { gymId, date, exercises: { exerciseRef, sets }[] }, tx)`:
- `date`: ISO, between today − `SHARED_WORKOUT_DAYS_BACK` and today in the account's timezone, else `validation_error`. `gymId`: an active gym of the account (`requireActiveGym`).
- Exercises resolve as in §7.4 (custom: match or create).
- Open Wing-It workout exists: with a saved set → `conflict` with `details { loggedSessionId, sessionName }` (the start rule); with no set (a draft, Pitch 25 §5) → it is reused: date and gym set on the session and its exercises, every visible exercise not in the share is removed (the existing not-done mark; it has no sets), each shared exercise added or kept with `preparedSets`. Another workout in progress with saved sets → the same `conflict` as `startWingItWorkout`.
- Otherwise a new Wing-It `LoggedSession` (`scheduledFor = performedOn = date`) and one `LoggedExercise` per shared exercise (position order, `gymId`, NULL plan snapshot, `preparedSets = min(sets, 20)`).
- **Writes no `LoggedSet`.** Takes the workout lock before writing (OVE-220 guard). A retry (same share, same choices) finds its own draft and returns it unchanged (natural-key idempotency).
- **Past date semantics (RD-21):** the workout is dated `date`, exactly as logging a missed day late is dated its day. Its sets count in history, records, the e1RM trend, and goals on that date; a machine baseline is applied when a loaded set is saved, as for every Wing-It exercise, and live logging keeps the latest value (the existing rule). The engine never reads a Wing-It workout.

### 7.6 Workout read (`src/lib/logging/queries.ts`)

Open-ended rows: the saved sets, then — while the workout is open and the exercise is not removed — open rows numbered `saved + 1 … max(preparedSets ?? 0, saved + 1)`. `plannedSets` on the wire stays `rows.length` (legacy). New additive field `preparedSets: number | null` on `ExerciseCardDto`. Completion, `allComplete`, and finish are unchanged (an open-ended exercise needs ≥ 1 saved set to count; unsaved rows are not sets).

## 8. Mobile API contract (additive within v1)

| # | Method and path | Body | Answer |
| --- | --- | --- | --- |
| E1 | `POST /api/mobile/v1/shares` | `{ kind: "template", sessionId }` or `{ kind: "structure", loggedSessionId }` | 200 `{ share: ShareDto }`. Natural key: repeating returns the same share. |
| E2 | `GET /api/mobile/v1/shares` | — | 200 `{ shares: ShareDto[] }` (live only) |
| E3 | `DELETE /api/mobile/v1/shares/{shareId}` | — | 200 `{ share: { id, revoked: true } }`; repeat → same; another account's id → 404 |
| E4 | `GET /api/mobile/v1/shared/{code}` | — | 200 `SharePreviewDto`; invalid → 404 `not_found` |
| E5 | `POST /api/mobile/v1/shared/{code}/plan` + `Idempotency-Key` | `{ version, mesocycleId: string \| null, dayOfWeek: 1..7 \| null }` | 200 `{ mesocycleId, sessionId, created: { mesocycle: boolean } }` |
| E6 | `POST /api/mobile/v1/shared/{code}/workout` | `{ version, date, gymId }` | 200 `{ loggedSessionId }`; 409 conflict as Wing-It start |

`ShareDto = { id, kind, title, code, url, exerciseCount, expiresAt, createdAt }`. `SharePreviewDto = { status: "live", kind, title, version, isOwn, exercises: [{ position, name, primaryMuscle, equipmentType, custom, sets, repRange: {min,max} | null, available }], options: { blocks?: [{ id, name, status, days: [{ dayOfWeek, occupiedBy: string | null }] }], gyms?: [{ id, name }], today?, earliestDate? } } | { status: "unavailable" }`.

Every handler is `mobileRoute` (bearer verification, suspension, version gate, rate limit). The code in the path is validated by `normalizeShareCode` before any query. Errors use the existing codes. Nothing existing changes shape: `preparedSets` is a new optional field, and an app that ignores it sees the server's rows (it already renders `sets` as sent, and its legacy `plannedSets` equals the row count). TestFlight 1.0.0 (2) never calls E1–E6.

## 9. UI integration

### Web
- **S1** `ShareWorkoutButton` (client island → server action `shareWorkoutAction`) in the session page header and on a complete workout's detail page; the dialog per preview (Copy via `navigator.clipboard`, Stop sharing via `revokeShareAction`).
- **S2** `src/app/(app)/share/[code]/page.tsx` (server component; `getSharePreview`), forms posting to `addSharedToPlanAction` (with a per-render idempotency key, reusing the mobile API's `ApiIdempotencyKey` mechanism under the same scope as E5) and `recordSharedWorkoutAction` → redirect to the session page with `?notice=added` or to `/log/<id>`.
- **S3** `src/app/(app)/share/page.tsx` (code entry; `parseShareInput`) → redirect; link from the Plan page header.
- **S4** a Settings section (`listShares`, Copy link, Stop sharing).
- **Login return:** the proxy sends a signed-out `/share/<code>` to `/login?next=/share/<code>`; the sign-in action redirects to `next` only when it matches `^/share/[0-9A-HJKMNP-TV-Z]{20}$` (no open redirect). The login page keeps `next` across a failed attempt.

### iPhone
- **M1** `src/app/share-workout.tsx` (modal; params `kind`, `id`) → E1 on mount; React Native `Share.share` for the link; E3 for Stop sharing. Entry points: the plan session screen header and the logged workout screen (complete workouts).
- **M3** `src/app/share/[code].tsx` (E4). Deep link `overload-dev://share/<code>` (staging scheme; Production `overload://`) resolves by expo-router's file route: JavaScript only, no native configuration change, so the existing runtime fingerprint holds.
- **M4a/M4b** `src/app/share/[code]/plan.tsx`, `…/workout.tsx` (E5 with a key generated once per screen, E6) → the plan tab's session screen, or `workout/<id>` (replace).
- **M5** More rows "Shared workouts" (`(tabs)/more/shares.tsx`, E2/E3) and "Open a shared workout" (`(tabs)/more/open-share.tsx`).
- Signed out on a deep link: the auth gate's existing sign-in stack, then the pending share route is reopened (stored in memory for the app session).

### User guidance
Release note `2026-11-28-share-a-workout` (not significant), placed above the reserved "Overload on iPhone" note. No tour step.

## 10. Testing strategy

- **Shared unit:** code generation alphabet and length, normalization and parsing (bare, grouped, lowercase, URLs, app scheme, junk), snapshot parser (every field rejected when wrong; extra fields refused), version stability.
- **Integration (embedded Postgres):** create/refresh/one-live-per-source/revoke/expiry/cap; structure snapshot contains no weight/reps/RIR/gym/date (asserted by key walk) and merges duplicates; template import into active/draft/new block, free day, unscheduled, occupied day refused with no change, archived block refused; custom match vs create; library unavailable refused; record import: no `LoggedSet` rows, prepared rows rendered empty, past date bounds, gym required and must be own, open draft reuse, conflict with an in-progress workout, retry returns the same workout; logging the prepared workout then finishing → History, History Calendar on that date, exercise history; sender rows byte-identical after every import; revoke-before-preview, revoke-after-preview (import refused), version mismatch refused, revoke racing an import (serialized); deleting the sender makes the code invalid and leaves the copy; deleting the recipient removes their copy only.
- **Isolation suite (`isolation/sharing.int.test.ts`):** another account cannot list, revoke, refresh, or detect A's shares by id; the preview exposes only snapshot keys (no ids of A's sessions, logged sessions, gyms, custom exercises, or user id); A's plan, logged sets, history, records, gyms remain unreadable by B through every new path; coverage registry and deletion order include `WorkoutShare`.
- **Guards:** `workout-share-access.ts` added to the raw-SQL allowlist only as a `src/lib/data` module; no other module reads `workout_shares` by code; `prepareSharedWorkout` writes no `LoggedSet` (invariant guard); the plan-writer guard still names exactly two writers.
- **Mobile API:** E1–E6 contract tests (status, shape, auth 401, suspended 403, version 426, foreign ids 404, idempotent replay of E5, natural-key repeat of E1 and E6); the legacy 1.0.0 (2) card fixture still parses a prepared workout.
- **Mobile unit:** share input parsing on the code entry, the M4b date list, the card with prepared rows (active row = first unsaved; saving set 1 keeps rows 2..n), deep-link route params.
- **Web unit:** S1 dialog copy states, S2 forms, the `next` sanitizer.

## 11. Acceptance criteria

1. A planned session can be shared from both clients; repeating Share returns the same link; the link and code work on both clients.
2. A recipient's preview shows the title, kind, exercises in order, sets, and (template) rep ranges, and writes nothing.
3. Add to my plan creates an independent session in the recipient's chosen block and day; nothing is replaced; editing it changes nothing of the sender's.
4. A finished workout's structure can be shared; its snapshot holds no weight, reps, RIR, record, gym, date, or recommendation.
5. Record my workout creates an in-progress workout with the shared exercises and empty rows, on the chosen date and gym, with no logged set; it is complete only after the recipient logs and finishes it, and then appears in History and the History Calendar on that date.
6. Revoking stops new previews and imports and leaves every copy intact; an expired link behaves the same.
7. Retrying either import never creates a second copy.
8. Another account cannot read, change, or detect a share except by its code, and the code reveals only the snapshot.
9. Old app versions keep working; the staging OTA runs on the existing Overload Dev build.

## 12. Explicit non-goals

See `pitch.md` §5. Also: no share analytics, no import counts, no recipient list, no sender identity on a preview.

## Resolved Decisions

1. **RD-1 Both share kinds on one mechanism.** Template and structure are the `kind` of one `WorkoutShare` model. *Authority: owner (run prompt RD-1).*
2. **RD-2 No sender performance.** A structure snapshot carries exercise identity, order, and saved-set counts only; the builder never selects weight, reps, RIR, dates, gyms, or derived values, and a test walks the stored JSON. *Owner RD-2.*
3. **RD-3 Empty recipient fields.** Prepared rows are unsaved rows with null values; no set is created or marked complete. *Owner RD-3; CLAUDE.md second invariant.*
4. **RD-4 No sender reference values in V1.** The beta question is recorded in the runbook only. *Owner RD-4.*
5. **RD-5 Private codes.** 100-bit random codes, no listing or search endpoint for codes, no public page. *Owner RD-5.*
6. **RD-6 No friendship model.** A friend is whoever holds a code. *Owner RD-6.*
7. **RD-7 Preview writes nothing.** `getSharePreview` is read-only (it does not even record a view). *Owner RD-7.*
8. **RD-8 Independent copies, no cross-account references.** Imported rows reference only the recipient's rows and library exercises; no share id is stored on them. *Owner RD-8; CLAUDE.md first invariant.*
9. **RD-9 Revocation.** `revokedAt`, terminal; copies untouched. *Owner RD-9.*
10. **RD-10 No automatic completion.** A prepared workout is `in_progress`; finishing needs a saved set (existing Wing-It rule). *Owner RD-10.*
11. **RD-11 Recipient chooses date and gym.** No sender date or gym is in the snapshot. *Owner RD-11.*
12. **RD-12 Free.** No capability check. *Owner RD-12.*
13. **RD-13 Parity.** One code works on both clients; the server composes the link. *Owner RD-13.*
14. **RD-14 No sender identity.** Previews say "Someone shared…". *Owner RD-14.*
15. **RD-15 Training semantics unchanged.** Engine, baselines, scheduling, completion, and history rules are untouched; the only read change is extra empty rows. *Owner RD-15.*
16. **RD-16 Staging only.** *Owner RD-16.*
17. **RD-17 Codes are stored as-is, not hashed.** The code is a capability for a snapshot the sender chose to expose, not a credential to an account; storing it lets the sender re-copy a link and lets Share be naturally idempotent (one live share per source). The table is deny-all to the Data API and read only by the server; anyone able to read it could already read the source workout itself. Codes are never logged by the app, validated before lookup, and compared by unique index. *Judgment; architecture (deny-all RLS).*
18. **RD-18 One live share per source; sharing again refreshes it.** The link always delivers the workout as last shared; the version check stops an import of something other than what was previewed. *Judgment.*
19. **RD-19 Lifetime 30 days, cap 50 live shares, 30 exercises, 14 days back.** Bucket C constants in `packages/shared/src/sharing/limits.ts`; abuse is bounded by the cap, the existing mobile rate limit, and 100-bit codes. *Judgment, flagged for owner review.*
20. **RD-20 The structure flow is a prepared Wing-It workout.** Wing-It already is "a workout with no plan behind it" with open-ended exercises, so no new workout kind, progression path, or completion rule is needed. The one addition is `prepared_sets`, a layout hint. *Pitch 25 spec; design principle 3.*
21. **RD-21 A past date behaves like logging a missed day late.** Up to 14 days back; dated that day; a machine baseline is applied on the saved set like every live log. *CLAUDE.md missed-day and baseline rules; Pitch 25 RD-24.*
22. **RD-22 An open Wing-It draft (no saved set) is reused** by Record my workout; one with saved sets, or another in-progress workout with saved sets, is a conflict with Resume. A draft has nothing logged and cannot be discarded otherwise. *Pitch 25 §5.*
23. **RD-23 Template destination.** Draft or active block, or a new draft block with default length and cadence; a free weekday or "Not on the schedule" (default). Occupied days are shown and refused, never replaced. *Plan builder rules (spec D14/D15).*
24. **RD-24 Custom exercises.** Matched to the recipient's active custom exercise by normalized name, muscle, and equipment, else created as the recipient's own; never the sender's row. *CLAUDE.md custom-exercise ownership.*
25. **RD-25 Duplicates in a structure.** The same exercise twice is merged at its first position with summed sets (Wing-It allows one card per exercise). *Pitch 25 RD (one card per exercise).*
26. **RD-26 Unavailable states are not distinguished.** Revoked and expired both say "no longer available"; an unknown code says "isn't valid"; a deleted sender is unknown. *Design principle 5.*
27. **RD-27 Deep links use the existing app scheme**, not Universal Links (which need an associated-domains entitlement and a new build). A web link opens the web preview; the app opens a pasted link or code. *Mobile rules (native runtime).*
28. **RD-28 Login returns only to share links.** The `next` parameter is accepted only for `/share/<code>`. *Security judgment.*
29. **RD-29 Linear tickets.** The workspace is at its free-plan issue limit, so the milestone "Pitch 27 — Friends & Workout Sharing" carries the progress record and no ticket identifiers are cited. *Run prompt §13.*
30. **RD-30 Native share sheet only.** No clipboard package (it would change the native runtime); the system sheet includes Copy, and the code is selectable text. *Mobile rules.*

## Open Questions

None that block the run. The owner reviews the Bucket C constants in RD-19.

## 13. Future considerations

The beta question (sender reference values), Universal Links with the next native build, a "share again" on expired links, and sharing a whole block.
