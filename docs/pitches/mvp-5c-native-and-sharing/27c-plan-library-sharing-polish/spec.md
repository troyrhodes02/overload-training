# Pitch 27C — Spec: Plan Library & Sharing Polish

Inputs: `pitch.md`, `design.md`, `preview.tsx`, the Pitch 3 builder spec (lifecycle D1–D3, D46–D49, D61), Pitch 21h (the native Plan tab), and Pitch 27B `spec.md` (RD-21, RD-22, which are superseded here).

## 1. Product context

The pitch has three bounded workstreams:
- the Plan Library and safe activation;
- private-by-default social settings;
- native navigation.

It is Free throughout, and both clients are built in one run.

## 2. Lifecycle (no new state)

`MesocycleStatus` stays `draft | active | archived`:

| From | To | Path | Notes |
| --- | --- | --- | --- |
| (none) | draft | create, clone forward, import (27A/27B), **duplicate (new)** | Always a draft |
| draft | active | `activateMesocycle` | Optional `startDate` (new) set in the same transaction. The previous active block is archived in that transaction |
| active | archived | only by activating another block | Unchanged (RD-6) |
| draft | archived | `archiveDraftMesocycle` | Unchanged |
| archived | (new draft) | **duplicate ("Use again")** | The archived block itself never changes (RD-5) |

None of these reads or writes `LoggedSession`, `LoggedExercise`, `LoggedSet`, `CardioLog`, `MissedDayResolution`, `ScheduleMove`, `Goal`, or `GymExerciseBaseline`. History and the History Calendar read logged rows across every block (all-time), so they are unaffected. Tests prove the logged rows are byte-identical after activate, archive, and duplicate.

### 2.1 `activateMesocycle(account, { mesocycleId, expectedActiveId, startDate? }, tx?)`

The existing function is extended in four places:
1. After `lockMesocycle` and the draft check, if `startDate` is provided it is parsed with `parseIsoDate` (`validation_error` on failure) and written to the locked draft.
2. The plan is read and readiness is evaluated after that write, so the chosen date satisfies `start_date_missing`.
3. The `expectedActiveId` check is unchanged. The confirmation names that block, and any change is a `conflict`, so a stale confirmation never archives a block the lifter didn't see.
4. The archive of the current block and the activation of the draft are unchanged, in one transaction, under the row lock. The `mesocycles_single_active_per_user` partial unique index is the last guard (unique violation → `conflict`).

When a call is refused, nothing is written. That includes the start date: it is written in the same transaction, so a refusal rolls it back.

### 2.2 `duplicateMesocycle(account, { sourceMesocycleId }, tx?)` (new)

- **Source:** any status, owned (scoped `lockMesocycle`, so another account's id is not found).
- **Copied:** a new **draft** with:
  - `copyName(source.name)`, the source's length, deload cadence, and split;
  - **`startDate: null`**;
  - every session's name, day, order, and `lineageId`;
  - every planned exercise (exercise, order, sets, and rep range, archived exercises included as repair slots);
  - every planned-cardio row.
- **Shared routine:** this is the same copy `cloneMesocycle` does. Both call one internal `copyPlan(t, sourceId, details)`, so the two copies can't drift.
- **Lineage:** kept, as clone forward keeps it (Prescription-Aware Intelligence RD-4). It is the same recurring workout, so its weight memory continues, and no new progression state is created.

### 2.3 Unchanged

- Archived blocks are read-only (`requireEditableMesocycle`).
- Mesocycles are never deleted.
- A draft is edited only on the web builder.

## 3. Privacy defaults — migration `9w_privacy_defaults` (after 9v)

```sql
ALTER TABLE "profiles" ADD COLUMN "privacy_chosen_at" TIMESTAMPTZ;
-- Staging only has 9v rows: a row that differs from 9v's defaults was chosen.
UPDATE "profiles" SET "privacy_chosen_at" = now()
  WHERE "discoverable" = false OR "incoming_shares" <> 'anyone';
UPDATE "profiles" SET "discoverable" = false, "incoming_shares" = 'friends'
  WHERE "privacy_chosen_at" IS NULL;
ALTER TABLE "profiles" ALTER COLUMN "discoverable" SET DEFAULT false;
ALTER TABLE "profiles" ALTER COLUMN "incoming_shares" SET DEFAULT 'friends';
```

- **Prisma:** `discoverable @default(false)`, `incomingShares @default(friends)`, and `privacyChosenAt DateTime? @map("privacy_chosen_at")`.
- **Writes:** `updateMySocial` stamps `privacyChosenAt = now()` whenever the input carries `discoverable` or `incomingShares`, from web settings or the mobile `PATCH`.
- **Production:** 9v and 9w apply together and in order. Every existing account then lands hidden and friends-only, and no row is stamped.
- **Additive:** a nullable column, default changes, and data updates only on the two 27B columns, which no Production code reads yet.
- **No edit to 9v:** overload-dev's migration checksum stays consistent.
- **Export:** the account export includes `privacyChosenAt` with the other profile fields.

## 4. Mobile API (additive within v1)

| Method and path | Body | Response | Notes |
| --- | --- | --- | --- |
| GET `/mesocycles` | — | `PlanLibraryDto { today, active, drafts, archived }` | Summaries (`MesocycleSummaryDto`) |
| GET `/mesocycles/{id}` | — | `PlanLibraryBlockDto { today, block: MesocycleWeekDto }` | Another account's id, or a malformed one, returns 404 |
| POST `/mesocycles/{id}/activate` | `{ expectedActiveId: string \| null, startDate?: string \| null }` | `{ id, archivedId }` | Requires an `Idempotency-Key`; scope `POST /v1/mesocycles/{id}/activate` |
| POST `/mesocycles/{id}/duplicate` | `{}` | `{ id, name }` | Requires an `Idempotency-Key` |
| POST `/mesocycles/{id}/archive` | `{}` | `{ id }` | Requires an `Idempotency-Key`; drafts only |

- **Ownership:** every handler takes the acting account from the bearer token, and every id is checked through the scoped client.
- **Older clients:** `GET /plan` is unchanged, including `otherBlocks`, so TestFlight 1.0.0 (2) and older staging builds behave as before.
- **Coverage:** each route is in `tests/support/mobile-endpoints.ts` and in the isolation CASES.

## 5. Web

- `/plan` gets the Plan Library heading and three groups (Active, Drafts, Archived).
- `MesocycleMenu` gains Duplicate, through `duplicateMesocycleAction`, which redirects to the new draft with `?duplicated=1`.
- Archived blocks get a sticky "Use again as a draft".
- `ActivateButton` gets:
  - the §1 design words;
  - a `Starts` date input with a default from `todayIso(account timezone)`;
  - enablement when only `start_date_missing` remains (`activationBlockers(readiness)` in shared);
  - an `autoOpen` prop for the import banner.
- `AddBlockForm` success redirects to `/plan/{id}?added=1`. The block page renders `ImportedBanner` there, with View in Plan Library and Activate now.
- People links to Profile & privacy. Find people shows the hidden notice when the viewer is undiscoverable.

## 6. Native

- **Tabs:** the `more` trigger's label is **You** and its icon is `person.crop.circle`. Routes are unchanged.
- **New routes:**
  - `(tabs)/plan/library.tsx` → `PlanLibraryScreen`;
  - `(tabs)/plan/block/[mesocycleId].tsx` → `BlockScreen`;
  - `(tabs)/more/settings.tsx` → `SettingsScreen`.
- **New code:**
  - `src/api/library.ts`: `usePlanLibrary`, `useLibraryBlock`, `useActivateBlock`, `useDuplicateBlock`, and `useArchiveBlock`. The mutations invalidate `plan`, `today`, `this-week`, `history`, and the library keys.
  - `src/plan/library-model.ts`: pure words and start-date options.
- **Existing screens:**
  - the `PlanScreen` Library row, first on the tab (it has no navigation bar for a header action);
  - the `SharedPreviewContent` success state;
  - the `MoreScreen` hub reorganized;
  - `InvitationsScreen` gains "More ways to share".
- **Runtime:** no new native module and no change to `tokens.ts` or the `package.json` scripts, so the runtime fingerprint is unchanged.

## 7. Testing

- **Integration (`plan-library.int.test.ts`):**
  - grouping;
  - activating with and without an active block;
  - a stale `expectedActiveId` refused, with no change and no start date written;
  - concurrent activations of two drafts leave exactly one active;
  - a double activation of one draft;
  - duplicate and use again (independent rows, `startDate` null, lineage kept, source untouched);
  - archive draft only;
  - logged rows identical after every operation;
  - the History week and the calendar month still show earlier blocks' workouts;
  - an imported block stays a draft.
- **Isolation:**
  - another account's ids return 404 on every new route, and lists show only the account's own blocks;
  - friendship exposes nothing.
- **Privacy (`social.int.test.ts` and a migration test):**
  - new-account defaults;
  - the 9w backfill on 9v-shaped rows (defaults made private, explicit rows kept and stamped);
  - an update stamps `privacy_chosen_at`;
  - friends-only enforced;
  - hidden accounts absent from search;
  - blocks intact.
- **Mobile:**
  - the library and block screens;
  - activation alert copy, Keep current plan changing nothing, and confirm calling activate with `expectedActiveId` and `startDate`;
  - the import success buttons;
  - the You hub and Settings;
  - the tab label;
  - contrast and header guards.
- **Web:** the activate dialog wording and enablement, and the import banner.
- **Regression:** the full suites.

## Resolved Decisions

| RD | Decision | Rationale and authority |
| --- | --- | --- |
| RD-1 | No new lifecycle state; reuse `draft / active / archived`. | Prompt §4 ("reuse"); Pitch 3 lifecycle. |
| RD-2 | Activation remains `activateMesocycle`, with an optional start date written inside its locked transaction. | One lifecycle; atomic (prompt §5). |
| RD-3 | The server accepts any valid ISO start date, matching what web drafts already allow. The iPhone offers today to six days ahead, or the draft's own future date; the web offers a date field defaulting to today. | Parity with the existing builder; the phone avoids backdating by design (judgment). |
| RD-4 | Duplicate copies any block into a new draft named "… Copy", with **no start date** and lineage kept, through the same routine as clone forward. | Prompt §4, §7; Prescription-Aware Intelligence RD-4 (judgment). |
| RD-5 | "Restore" is **Use again as a draft** (duplicate). The archived block is never reactivated or edited. | Prompt §7 ("safe independent draft"; old dates don't return). |
| RD-6 | No separate "archive the active block". It leaves Active only when another is activated. | Existing rule D2; avoids a no-plan state by accident (judgment). |
| RD-7 | With an active block, the iPhone confirms with a system alert using the prompt's words. With none, it activates from the explicit button with no warning. The web keeps its dialog in both cases, with the start date. | Prompt §5 ("avoid unnecessary warnings"). |
| RD-8 | The web Activate is enabled when the only readiness issue is a missing start date, because the dialog supplies it. | Imported blocks arrive with no date (27B). |
| RD-9 | New mobile routes under `/mesocycles`; the three writes require an Idempotency-Key. | Mobile API rules (create endpoints keyed; replays answer the same). |
| RD-10 | The iPhone cannot edit a draft. Issues read "Finish N items on the web first". | CLAUDE.md: the plan builder is web-only. |
| RD-11 | No "from a friend" label on drafts. The block keeps the sender's name for the block. | No provenance column exists, and adding one for a label is a schema change outside scope (judgment). |
| RD-12 | New accounts default to hidden and **friends only**, the same as existing accounts. | Prompt §8 (privacy-preserving). Tradeoff: two new users can't find each other until one opts in, so Find people explains how. |
| RD-13 | Migration 9w: an explicit-choice timestamp, a backfill that keeps rows differing from 9v's defaults, private defaults for the rest, and new column defaults. 9v is not edited. | Prompt §8 (additive; preserve choices; migration history consistent). |
| RD-14 | Saving either privacy field stamps `privacy_chosen_at`. | A durable record for any future default change (judgment). |
| RD-15 | Find people shows "You're hidden from search…" when the viewer is undiscoverable, on web and iPhone. | Makes the new default understandable (judgment). |
| RD-16 | Navigation: five fixed tabs, with More renamed **You** and a person icon. Plan Library lives on the Plan tab. There is no scrolling bar and no sixth tab (design §3.1). | Prompt §9 evaluation. |
| RD-17 | A Settings screen holds Account details, Plan & access, Appearance, Export, Privacy Policy, and Delete account (last, apart). | Declutters the hub, and deletion stays two taps from the tab (judgment; 21j RD-1 placement kept within Settings). |
| RD-18 | "Shared by me", "Open a link or code", and "Links you've shared" move onto Shared with me. | They belong to sharing; the hub keeps three people rows (judgment). |
| RD-19 | The web `/plan` h1 stays "Plan" (nav, tour). It gains an h2 "Plan Library", and Previous becomes "Archived". | Prompt §10 (no shell redesign). |
| RD-20 | Import success on the web is a banner on `/plan/{id}?added=1`; on the iPhone it is a two-button success view. Neither activates anything. | Prompt §6. |
| RD-21 | `GET /plan` is unchanged. The new native Plan row reads `otherBlocks` counts it already has. | Backward compatibility (TestFlight 1.0.0 (2)). |
| RD-22 | A new note `2026-11-29-plan-library` is added. The 27B note (unreleased) names no tab, so it is unchanged. | `overload-onboarding`; one release ships both. |
| RD-23 | 27B RD-21 and RD-22 (open defaults) are superseded by RD-12 and RD-13. | Owner direction, prompt §8. |

## Open Questions

None blocking.
