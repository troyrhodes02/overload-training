---
version: 0.1.0
status: draft
author: Claude (planning run, read-only investigation)
last_updated: 2026-12-07
pitch_reference: pitch.md
design_reference: design.md
preview_reference: not yet generated (required before this spec is final; see Open Question 2)
prd_reference: docs/planning/prd.md
architecture_reference: docs/planning/architecture.md
linear_issue: none created
---

# Weight Units (lb/kg) — Technical Specification

> **Status (2026-12-08): integrity review done; pounds stay canonical (OVE-346).** Implementation waits for the UI preview (`preview.tsx`), the owner's approval of the upstream amendments named below, and an independent migration review before 9y is applied to overload-dev.

## 1. Summary

Weight Units lets each account choose pounds or kilograms once. Every weight is then typed, stepped, suggested and shown in that unit, on the web and the iPhone.

**The core abstraction is canonical pounds, plus the typed kilograms kept exactly.**

- Every stored weight still has its canonical pound value in the existing `*_lbs` column. All comparisons happen there: the engine, e1RM, goals, records, baselines and the Spotlight.
- A weight typed in kilograms also stores the kilograms exactly as typed, in a new nullable `*_kg` column.
- A database CHECK ties the two columns together, so they can never disagree.
- The preference is only a view. It decides how numbers are printed and which unit a new entry is typed in. It never rewrites a stored value, and it never changes a call.

**"Working" means:**

- A lifter types 100 kg, reads 100 kg back, switches to lb and sees 220.46 lb, then switches back and sees 100 kg. The only row written in all of this is `profiles.weight_unit`.
- Every progress/hold/deload call, goal percentage, record and Spotlight choice is identical in either unit.
- An installed iPhone build that has never heard of kilograms keeps working, entirely in pounds.

## 2. Problem

The app cannot yet:

- record that a set was typed in kilograms, so a kg lifter must convert mid-set or corrupt their history;
- step a bar by 2.5 kg or suggest "+2.5 kg", because steps (`packages/shared/src/logging/increments.ts`) and the engine increment (`packages/shared/src/progression/config.ts`: `PROGRESS_INCREMENT_LBS = 5`, `LOAD_STEP_LBS = 5`) are pound constants;
- show a goal typed as 100 kg × 5 as "100 kg × 5", because `goals.target_weight_lbs` is the only target column;
- tell an installed app and a new app apart for server-built text such as "Try 190 lb today (+5 lb)" (`packages/shared/src/progression/recommendation.ts`).

## 3. Investigation findings

### 3.1 Where weights are stored

`apps/web/prisma/schema.prisma` has three weight columns, all `Decimal(6,2)`, in pounds:

| Model | Column | Notes |
|---|---|---|
| `LoggedSet` | `weight_lbs` (nullable) | NULL iff a bodyweight set; CHECK `> 0` (migration 8) |
| `Goal` | `target_weight_lbs` | CHECK `> 0` (migration 5) |
| `GymExerciseBaseline` | `weight_lbs` | the median of a completed exercise's working sets; read by no surface except the export (method note; `tests/unit/baseline-read-guard.test.ts`) |

Places that hold no weight:

- `SessionExercise` stores no planned load (sets and a rep range only).
- `WorkoutShare.snapshot` and `ShareInvitation.snapshot` carry no weights. `packages/shared/src/sharing/snapshot.ts` says "Never a weight, reps, RIR, …".
- Progress cards are never stored. They are built on read (`packages/shared/src/contracts/cards.ts`).
- Plan import observes "load" as raw text for review only and never persists it (`apps/web/src/lib/import/confirm.ts`, spec RD-3). It already preserves kg as written and flags mixed units (`apps/web/src/lib/import/parse/shorthand.ts`, `detectMixedUnits`; the extraction prompt says "Never convert kilograms to pounds").
- The admin area reads no weight (`apps/web/src/lib/data/admin/metrics.ts`).

### 3.2 Rules and constants

| Item | Where | Today |
|---|---|---|
| Validator | `packages/shared/src/logging/weight.ts` `checkWeightLbs` | > 0, ≤ 9,999.99 (`WEIGHT_LBS_MAX`), ≤ 2 decimals; used by sets, edits, goals and client forms (16 references) |
| Formatter | same file, `formatWeightLbs` | trims trailing zeros; 20 references |
| Steps | `logging/increments.ts` | pound steps per equipment (OD-13, RD-A3-12), `stepChipLabel` "± 5 lb", `stepSpoken` "5 pounds" |
| Engine increment | `progression/config.ts` | `PROGRESS_INCREMENT_LBS = 5`, used once at `apps/web/src/lib/progression/queries.ts:531` |
| Deload rounding | `progression/deload.ts` `scheduledDeloadLoad` | 90% rounded down to `LOAD_STEP_LBS = 5` |
| e1RM | `progression/e1rm.ts` `estimateOneRepMax` | Epley. It is unit-agnostic arithmetic, but its parameter is named `weightLbs`. |
| Stall gate | `progression/engine.ts` | compares e1RM with `>` and `===` (flat versus falling) |
| Trusted working weight | `queries.ts` | `read === decision.latestTopLoadLbs`, number equality |
| Goal reached | `goals/progress.ts` | `best.e1rm >= targetE1rm - GOAL_REACHED_EPSILON` |

### 3.3 The surface to change

- **Identifiers ending in `Lbs`:**
  - `apps/web/src/`: 168 occurrences in 26 files.
  - `packages/shared/src/`: 172 in 23 files.
  - `apps/mobile/src/`: 63 in 11 files.
  - The most common are `weightLbs` (247), `targetWeightLbs` (63), `formatWeightLbs` (20), `suggestedWeightLbs` (17) and `checkWeightLbs` (16).
- **Files that render or format weights:**
  - 19 web component and app files (listed in §8.4);
  - 21 iPhone files;
  - 19 web `lib` files;
  - 28 shared files.

  This excludes the landing page and the design-system gallery.
- **User-visible unit words:** about 60 lines print "lb", "lbs" or "pound(s)": 22 web, 31 shared, 22 iPhone (with overlaps). The spelling is inconsistent today: "lbs" in `history/[loggedSessionId]/page.tsx`, `edit-set-dialog.tsx` "Weight (lbs)", `EditSetScreen` and `workout/labels.ts`; "lb" elsewhere.
- **Mobile API contracts with weights** (`packages/shared/src/contracts/`):
  - `logging.ts`: `suggestedWeightLbs`, set `weightLbs` ×3.
  - `requests.ts`: `weightLbs` on set, edit and workout-edit requests; `targetWeightLbs` on goal create.
  - `goals.ts`: `targetWeightLbs`, best `weightLbs`, `targetE1rm`, `e1rm`.
  - `cards.ts`: `targetWeightLbs`, `achieved.weightLbs`, set `weightLbs` ×2.
  - `views.ts`: `weightLbs`.
  - Progression types: `SuggestedLoadDto.lbs`, `E1rmPointDto.e1rm`, `RecordSetDto.weightLbs`, `bestE1rm`, `TrendPointDto.value`, `projected`, `TrendDto.latest`.
- **Mobile write endpoints with weights:**
  - E3 `PUT /logged-exercises/{id}/sets/{setNumber}` (`lib/api/mobile/workouts.ts`);
  - E12 `PATCH /sets/{id}` (`lib/api/mobile/logging.ts`);
  - `POST /workouts/{id}/edits`;
  - `POST /goals` (`lib/api/mobile/goals.ts`).
- **Export:** one JSON document of whole Prisma rows (`apps/web/src/lib/accounts/export.ts`), `formatVersion: 1`. **There is no CSV export.** Installed apps save the file only if `isAccountExport` sees `formatVersion === 1` (`packages/shared/src/accounts/export-file.ts`, `apps/mobile/src/account/export-file.ts`).
- **Precedent for a per-account preference:** `Profile.appearance` (enum, migration `9b`), with:
  - `apps/web/src/lib/accounts/appearance.ts` (scoped read and write);
  - `updateAppearanceAction`;
  - `PUT /api/mobile/v1/me/appearance`, an absolute write that needs no idempotency key;
  - `MeDto.appearance`;
  - the enum registry (`packages/shared/src/enums.ts`, parity-tested).

  `Profile.timeZone` is carried on `Account` by `requireAccount()` (`src/lib/data/account.ts`).
- **The Spotlight** (OD-6) is not on `staging` yet. It is A3's third pull request (RD-A3-6).

## 4. Scope and non-scope

**In scope:**

- the `weight_unit` preference;
- `weight_kg` on `logged_sets` and `target_weight_kg` on `goals`;
- unit-aware validation, steps, formatters and suggestions;
- unit-aware writes, with exact unchanged-detection;
- additive API fields, a `PUT /me/weight-unit` endpoint, and server text in the client's display unit;
- the export additions;
- web and iPhone UI per `design.md`;
- tests;
- the release note and method-note constants.

**Out of scope:**

- stones, and per-exercise or per-gym units;
- a CSV export;
- unit handling in plan import (already correct);
- share snapshots (no weights);
- the admin area;
- landing-page figures;
- snapping stepper taps to a grid (Open Question 3);
- any change to the progress/hold/deload rules, thresholds, or the e1RM formula.

**Adjacent work this must not absorb:**

- the Spotlight's own build (A3);
- A3b's added exercises;
- A4's Settings restyle. This pitch adds one row to the Settings page as it stands on `staging`.

## 5. Storage decision

### 5.1 Options

| | (A) Canonical lb + typed kg kept | (B) Value + unit, normalize on read | (C) Canonical high-precision mass |
|---|---|---|---|
| Shape | Keep `weight_lbs`. Add nullable `weight_kg` (the exact typed kg). A CHECK pins `weight_lbs = round(weight_kg / 0.45359237, 2)`. | `weight_lbs` (or a new `weight`) holds the typed number, and a `unit` column says what it means. Every reader converts. | A new integer mass column. Grams are not enough: 0.01 lb = 4.5359237 g, so exactness for both units needs 1e-10 kg units in a BigInt. |
| Existing rows | Untouched (the new column is NULL) | Untouched if reusing `weight_lbs`; a full backfill if adding `weight` | A full backfill of every set's history, or a column swap |
| Readers to change | Display and input only. The engine, baselines, goals, records and the stall gate keep reading `weight_lbs`. | Every reader. One missed reader silently treats 100 kg as 100 lb. | Every reader, plus every `Decimal` contract and formatter |
| Comparisons | One scale. Same-unit comparisons are exact. Cross-unit comparisons are within 0.005 lb (2.3 g). | Converted floats at read. Equality checks (`===` in the stall gate, the trusted working weight) depend on conversion order: drift risk. | Exact |
| Typed-value display | Exact: from `weight_kg`, or from `weight_lbs` for an lb entry | Exact | Needs the typed unit stored too (or a divisibility trick) |
| Old apps | `weightLbs` keeps its meaning | `weightLbs` must be converted on the way out; any raw SQL or export reader of `weight_lbs` is misled | `weightLbs` must be derived on the way out |
| Production risk | Two nullable columns, one enum column and two CHECKs. No data write. | A misread column, or a backfill | The largest migration in the product's history, touching every logged set |

**Decision: (A).** It keeps the only source of truth untouched. It adds no backfill. It changes no reader that draws conclusions. It makes the inconsistent state impossible at the database. B is rejected because a column whose meaning depends on a sibling is the silent-wrong-number failure the logged-history invariant exists to prevent. C is rejected because its exactness costs a rewrite of every set, and the rest of the system gains nothing from it.

### 5.2 Why (A) is not a stored derived value

CLAUDE.md forbids storing derived *conclusions*: the tag, e1RM, and "needs deload". `weight_lbs` for a kg entry is not a conclusion drawn from several facts. It is the canonical representation of one fact, written in the same insert by one pure function and enforced equal by a CHECK. It can't drift, it needs no recompute path, and nothing maintains it later. The typed kg value is the fact "stored exactly as entered". This keeps that invariant more strictly than today, where a kg lifter's typed value isn't stored at all. CLAUDE.md should say this explicitly (amendment A2).

### 5.3 Round trip, step by step

| Step | Stored (`weight_kg`, `weight_lbs`) | Shown |
|---|---|---|
| Lifter (pref kg) types 100 | (100.00, 220.46): `kgToLbs(100) = round(220.462262…, 2)` | 100 kg, from `weight_kg` |
| Switch preference to lb | unchanged; only `profiles.weight_unit` is written | 220.46 lb, from `weight_lbs` |
| Edit reps in lb; the weight box shows 220.46, untouched | unchanged: 220.46 equals the stored weight shown in lb (§10.3) | 220.46 lb |
| Switch back to kg | unchanged | 100 kg, from `weight_kg` |

**Why there is no drift:**

1. Display never feeds storage. The weight columns are written only from a typed value, never from a displayed one.
2. A typed value equal to the stored value shown in the typed unit counts as "unchanged", so prefilled forms can't rewrite a set.
3. kg → lb → kg is exact for every kg value:
   - `L = round2(k / c)` is within 0.005 lb of `k / c`;
   - so `L × c` is within 0.00227 kg of `k`, which is below half a kg hundredth;
   - so `round2(L × c) = k`.

   The test in §14 checks all 453,592 values.
4. lb → kg → lb is **not** exact (100.01 lb → 45.36 kg → 100.00 lb), which is why an lb entry is never re-derived from kg.
5. kg → lb has no rounding ties: `kgHundredths × 10⁸ / 45,359,237` is never exactly x.5, because 45,359,237 is odd.

## 6. Core concepts

| Concept | Description |
|---|---|
| `WeightUnit` | `"lb" \| "kg"`. A Prisma enum `weight_unit` and a shared tuple `WEIGHT_UNITS`, parity-tested. |
| `Profile.weightUnit` | The account's preference. Default `lb`. The only authority. Both clients read it from the server. |
| Canonical weight | `weight_lbs` / `target_weight_lbs`. Always present for a loaded value. Every comparison, e1RM, median and goal check uses it. |
| Typed kg | `weight_kg` / `target_weight_kg`. Non-NULL iff the value was typed in kg, and exactly what was typed. |
| Entered unit | Derived on read: `weightKg !== null ? "kg" : "lb"`. No separate column (RD-U2). |
| Display unit | The unit a response's server-built text uses. The account's preference for the web and for unit-aware apps, `lb` otherwise (RD-U9). |
| `WeightDto` | `{ lb, kg, unit }`. A stored weight in both units at ≤ 2 decimals, plus its entered unit. The entered unit's value is exact. |
| `LoadByUnitDto` | `{ lb, kg }`. A derived load (e1RM, suggestion), each rounded once from the exact canonical number, the way its legacy field is rounded. |
| `WeightInput` | `{ value, unit }`. A typed weight in a request. The unit always travels with the value; the server never reads the preference to interpret a number. |
| Baseline | Unchanged: canonical pounds, written only in its set's transaction, read by no surface. |

## 7. States and lifecycle

- `Profile.weightUnit` is `lb` or `kg`. Changing it is an absolute write, with no side effect on any other row.
- A `LoggedSet` or `Goal` moves between "typed in lb" and "typed in kg" only when the lifter types a *different* weight in the other unit. An untouched weight never changes its entered unit.

| From | Event | To | Side effects |
|---|---|---|---|
| set typed 225 lb | edit in kg, weight untouched (102.06) | unchanged | reps and RIR only |
| set typed 225 lb | edit in kg to 105 | typed 105 kg | `weight_kg` 105, `weight_lbs` 231.49; normal edit rules (no baseline replay) |
| set typed 100 kg | old app edit, `weightLbs` 220.46 | unchanged | reps and RIR only |
| set typed 100 kg | old app edit, `weightLbs` 225 | typed 225 lb | `weight_kg` NULL, `weight_lbs` 225 |
| preference lb | set kg | kg | `profiles` row only |

## 8. UI integration

`design.md` is the visual contract until `preview.tsx` exists (Open Question 2).

### 8.1 Screens and data

| Screen | Data | Action |
|---|---|---|
| Settings → Units (web) | `account.weightUnit` | `updateWeightUnitAction(unit)` |
| Settings → Units (iPhone, `more/units`) | `MeDto.weightUnit` | `PUT /me/weight-unit` |
| Workout editor | card DTO `suggestedWeight`, set `weight`, the unit | `logSetAction` / E3 with `weight: WeightInput` |
| Edit set | set `weight` | `editLoggedSetAction` / E12 with `weight` |
| Edit workout | detail sets `weight` | `saveWorkoutEditsAction` / `POST …/edits` with `weight` |
| New goal | the unit | `createGoalAction` / `POST /goals` with `targetWeight` |
| Reading surfaces | `WeightDto`, `LoadByUnitDto`, server text | none |

### 8.2 Client rules

- A client shows `dto[preference]` and never converts a stored weight itself.
- A client may convert a *derived* number only through the shared `lbsToKgExact`, and only when a `ByUnit` field is missing (an older server).
- A draft carries the unit it was typed in. A preference change never reinterprets typed text.
- Steps reset to the new unit's suggested step when the unit changes (RD-A3-13).
- Every unit word comes from the shared formatter (`formatWeightWithUnit`, `unitLabel`, `unitSpoken`). A guard test enforces it (§14).

### 8.3 User guidance

- No tour step.
- A What's New entry (design §12), shown in the modal.
- A help article for A5, recorded in the A5 backlog. The Help Center does not exist on `staging` yet.

### 8.4 Visual acceptance

**References:** `p3s-settings-*` (the row), `r3c-workout-*`, `r3c-workoutKb-*` and `r3x-logging-*` (the editor), `p3x-spotlight-*` (when the Spotlight exists).

**New Playwright baselines** in `apps/web/e2e/visual/`, at 390 and 1440 px, light and dark:

- Settings with kg;
- the workout editor with kg and the step-chip sheet;
- the edit-set dialog with "Logged as 225 lb";
- records and goal detail in kg.

**iPhone states to capture or report unverified:** the Units screen, the editor in kg, Edit set with "Logged as", and the goal form.

**Web files touched** (19):

- `app/(app)/cards/workout/[loggedSessionId]/page.tsx`
- `app/(app)/exercises/[id]/page.tsx`
- `app/(app)/goals/[goalId]/page.tsx`
- `app/(app)/goals/actions.ts`
- `app/(app)/history/[loggedSessionId]/page.tsx`
- `app/(app)/history/actions.ts`
- `components/exercises/history/{exercise-goals,exercise-records,exercise-trend,session-history-list,trend-chart}.tsx`
- `components/goals/{goal-list,goal-target-form}.tsx`
- `components/history/workout-editor.tsx`
- `components/logging/{edit-set-dialog,exercise-card}.tsx`
- `components/progression/suggested-load.tsx`
- `components/today/today-goals.tsx`
- `components/workout/set-steppers.tsx`

Also `app/(app)/log/actions.ts`, `app/(app)/settings/{page,actions}.tsx|ts`, and a new `components/settings/units-setting.tsx`.

**iPhone files touched** (21 today, plus `app/(tabs)/more/{settings,units}.tsx`):

- `workout/{ExerciseCard,WorkoutScreen,EditSetScreen,EditWorkoutScreen,StepChip,labels,card-model,edit-set-model}`
- `goals/{GoalScreen,NewGoalScreen,goal-model}`
- `today/{TodaySections,TodayView}`
- `exercise-history/{ExerciseHistoryScreen,history-model,chart-model,TrendChart}`
- `cards/ProgressCardScreen`
- `api/{training,queries,client}.ts`

### 8.5 Client scope and native build

Both clients. On the iPhone everything is JavaScript, plus one icon-map entry (`weightUnit`: Lucide `weight`, SF Symbol `scalemass`, a system symbol). It ships by staging OTA on the current development build. It does not change the Expo fingerprint (no font, no native module, no `app.config.ts`, and no `tokens.ts` value change).

## 9. Data model

### 9.1 Prisma

```prisma
/// Weight Units: the unit an account types and reads weights in. Display and
/// entry only; never used to interpret a number a client sends.
enum WeightUnit {
  lb
  kg

  @@map("weight_unit")
}

model Profile {
  // …
  /// Weight Units: the only authority for display and entry unit. lb by default.
  weightUnit WeightUnit @default(lb) @map("weight_unit")
}

model LoggedSet {
  // weightLbs unchanged: the canonical pound value, always set for a loaded set.
  /// Weight Units: the kilograms the lifter typed, exactly. NULL when typed in
  /// pounds and for a bodyweight set. When set, weightLbs = round(weight_kg /
  /// 0.45359237, 2) (CHECK logged_sets_weight_kg_check, 9y). Written only by
  /// src/lib/logging/logged-sets.ts. Never read by e1RM, baselines or goals.
  weightKg Decimal? @map("weight_kg") @db.Decimal(6, 2)
}

model Goal {
  /// Weight Units: the target kilograms as typed; NULL when typed in pounds.
  /// CHECK goals_target_weight_kg_check pins target_weight_lbs to it (9y).
  targetWeightKg Decimal? @map("target_weight_kg") @db.Decimal(6, 2)
}
```

`GymExerciseBaseline` is unchanged.

### 9.2 Migration `9y_weight_units` (the next free name after A3b's `9x`)

```sql
-- Weight Units. Additive only: an enum, one defaulted column, two nullable
-- columns, two CHECKs. No UPDATE, no backfill, no existing value changes.
CREATE TYPE "weight_unit" AS ENUM ('lb', 'kg');

ALTER TABLE "profiles"
  ADD COLUMN "weight_unit" "weight_unit" NOT NULL DEFAULT 'lb';

ALTER TABLE "logged_sets" ADD COLUMN "weight_kg" DECIMAL(6,2);
ALTER TABLE "logged_sets" ADD CONSTRAINT "logged_sets_weight_kg_check" CHECK (
  "weight_kg" IS NULL OR (
    "weight_kg" > 0 AND "weight_kg" <= 4535.92
    AND "weight_lbs" IS NOT NULL
    AND "weight_lbs" = round("weight_kg" / 0.45359237, 2)
  )
);

ALTER TABLE "goals" ADD COLUMN "target_weight_kg" DECIMAL(6,2);
ALTER TABLE "goals" ADD CONSTRAINT "goals_target_weight_kg_check" CHECK (
  "target_weight_kg" IS NULL OR (
    "target_weight_kg" > 0 AND "target_weight_kg" <= 4535.92
    AND "target_weight_lbs" = round("target_weight_kg" / 0.45359237, 2)
  )
);
```

- No table is created, so no RLS statement is needed. Every touched table already has RLS with no policies; the RLS test confirms it is still enabled.
- `ADD COLUMN … DEFAULT 'lb'` and the nullable columns are metadata-only on Postgres 11 and later.
- The CHECKs scan the tables once to validate. Every existing row has NULL kg, so they pass.

### 9.3 Derived fields

| Field | Stored? | Computed from |
|---|---|---|
| entered unit | no | `weightKg !== null` |
| kg shown for an lb entry | no | `lbsToKg(weightLbs)`, 2 decimals, half up |
| e1RM in either unit | no | `estimateOneRepMax(weightLbs, reps)`; for kg, `× 0.45359237`, then rounded for display |
| suggestion in kg | no | §11.4 |
| goal percent | no | canonical, so it is unit-independent |

## 10. Shared logic (`packages/shared`)

### 10.1 New `src/units/`

```ts
// units/weight-unit.ts
export const WEIGHT_UNITS = ["lb", "kg"] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];
export const DEFAULT_WEIGHT_UNIT: WeightUnit = "lb";
export function isWeightUnit(v: unknown): v is WeightUnit;

// units/convert.ts — the ONLY home of the conversion constant (guard test).
export const KG_PER_LB = 0.45359237; // exact, by international definition
/** Canonical pounds for a typed kg value: integer hundredths, half up (no ties exist). */
export function kgToLbs(kg: number): number;
/** A stored pound value shown in kg: integer hundredths, half up. */
export function lbsToKg(lbs: number): number;
/** A derived pound number (e1RM, chart value) in kg, unrounded; callers round once. */
export function lbsToKgExact(lbs: number): number;

// units/format.ts
export function unitLabel(u: WeightUnit): "lb" | "kg";
export function unitSpoken(value: number, u: WeightUnit): string; // "1 kilogram", "2.5 kilograms"
export function formatWeightWithUnit(value: number, u: WeightUnit): string; // "100 kg"
export function weightIn(w: WeightDto, u: WeightUnit): number; // w[u]
```

`kgToLbs` and `lbsToKg` work in integer hundredths: `n = hundredths × 10⁸` or `hundredths × 45,359,237`, which is at most 4.6 × 10¹³, below 2⁵³. They divide with an integer quotient and remainder, rounding half up. They never round a float to two places.

### 10.2 Changed modules

- `logging/weight.ts`:
  - adds `WEIGHT_KG_MAX = 4535.92` (the largest kg whose canonical pounds fit `Decimal(6,2)`);
  - adds `checkWeight(value, unit)` with unit-worded messages ("Enter a weight of 4,535.92 kg or less.");
  - `checkWeightLbs` stays as `checkWeight(v, "lb")`;
  - `formatWeightLbs` stays, and is the formatter for any value.
- `logging/increments.ts`:
  - `weightSteps(equipment, unit = "lb")` with the kg table (design §5.1);
  - `stepWeight(text, step, dir, unit = "lb")` bounded by the unit's max;
  - `stepChipLabel`, `stepSpoken` and `stepSuggestionLine` take the unit.
  - The defaults keep every shipped caller's behaviour.
- `progression/config.ts` adds:
  - `PROGRESS_INCREMENT_KG = 2.5` and `LOAD_STEP_KG = 2.5` (the smallest common bar jump with 1.25 kg plates);
  - `CONVERTED_LOAD_RESOLUTION = 0.5` (§11.4);
  - `progressIncrement(unit)` and `loadStep(unit)`.

  The `*_LBS` constants keep their values and names.
- `progression/deload.ts`: `scheduledDeloadLoad(base, unit = "lb")`.
- `progression/recommendation.ts`, `suggested-load.ts`, `goals/progress.ts` (`formatGoalTarget`), `cards/content.ts`, `logging/{set-entry,weight-guidance,workout-nav,workout-draft}.ts` and `progression/history-format.ts` take a unit, and print through `units/format.ts`. `cards/content.ts`'s spoken regex (`/(\d+…) lb × …/`) is replaced by a structured spoken line.
- `enums.ts`: `WEIGHT_UNITS` is added to `SHARED_ENUMS` and covered by `enum-parity.test.ts`.
- `design/icons.ts`: adds `weightUnit`.
- `contracts/*`: the additive fields in §11.

### 10.3 Unchanged-detection (one function, shared)

```ts
/** The stored weight as the lifter sees it in `unit`. */
export function storedIn(stored: { lbs: number; kg: number | null }, unit: WeightUnit): number {
  return unit === "kg" ? (stored.kg ?? lbsToKg(stored.lbs)) : stored.lbs;
}
/** A typed weight is unchanged when it equals the stored weight shown in the typed unit. */
export function isUnchangedWeight(stored: { lbs: number; kg: number | null }, typed: WeightInput): boolean {
  return toHundredths(typed.value) === toHundredths(storedIn(stored, typed.unit));
}
```

A legacy `weightLbs: x` is the input `{ value: x, unit: "lb" }`.

## 11. Server surface

### 11.1 Writes (all in `src/lib/logging/logged-sets.ts` or the goals module; no new write path)

- `LogSetInput`, `EditLoggedSetInput` and `AddSetInput` gain `weight?: WeightInput | null`. Precedence:
  - if the key `weight` is present (including null), it is used;
  - otherwise `weightLbs` is read as an lb entry.

  Sending both is allowed, and `weight` wins (RD-U8).
- `validateValues` becomes unit-aware. It returns `{ lbs: Decimal; kg: Decimal | null } | null`:
  - lb: `lbs = value`, `kg = null`;
  - kg: `kg = value`, `lbs = kgToLbs(value)`.
- **`logSet` replay check:** an existing `(loggedExerciseId, setNumber)` with `isUnchangedWeight(stored, typed)` and the same reps and RIR is an identical replay. A concurrent duplicate keeps the shipped unique-violation retry.
- **`editLoggedSet`:** if `isUnchangedWeight`, the weight columns are not written, and only reps and RIR change. Otherwise it writes both columns from the typed input.
- **`saveWorkoutEdits`** uses the same function for its "same" check (`workout-edits.ts` line ~193). Its set writes still go through `editLoggedSet` and `addSetToFinishedWorkout`.
- **Baselines:** `applyBaselineOnCompletion` still reads `weightLbs` (canonical) inside the set's transaction. It does not change, and a test with mixed-unit sets pins it.
- **Goals:** `createGoal` accepts `targetWeight?: WeightInput` (or legacy `targetWeightLbs`). Progress, reconcile and completion are unchanged.
- **Preference:** `src/lib/accounts/weight-unit.ts` mirrors `appearance.ts`. `updateWeightUnit(account, raw, tx?)` does a scoped `profile.updateMany` and answers `validation_error` "Choose pounds or kilograms." `requireAccount()` selects `weightUnit` with `timeZone` and puts it on `Account` (`readonly weightUnit: WeightUnit`), so no extra query is needed.
- **Server action:** `updateWeightUnitAction(unit: unknown): Promise<ActionResult<{ weightUnit }>>` in `app/(app)/settings/actions.ts`. It calls `revalidatePath("/", "layout")`.

### 11.2 Mobile API (`/api/mobile/v1`, additive within v1)

| Endpoint | Change | Retry safety |
|---|---|---|
| `GET /me` | adds `weightUnit` | read |
| `PUT /me/weight-unit` (new) | body `{ weightUnit }` → `{ weightUnit }`; 400 `validation_error` | an absolute write; no idempotency key |
| E3 `PUT /logged-exercises/{id}/sets/{n}` | accepts `weight` | natural key; replay is §11.1 |
| E12 `PATCH /sets/{id}` | accepts `weight` | absolute; unchanged-detection |
| `POST /workouts/{id}/edits` | `edit_set` / `add_set` accept `weight` | shipped workout lock and draft semantics |
| `POST /goals` | accepts `targetWeight` | shipped `Idempotency-Key` |
| every read carrying a weight | adds the sibling fields below | read |

- **The new endpoint:** `PUT /me/weight-unit` takes the account from the token, is covered by the isolation suite, and is registered in the endpoint registry.
- **Display-unit signal:** a unit-aware app sends `X-Overload-Weight-Units: 1`. `mobileRoute` resolves `displayUnit`:
  - the header present: `account.weightUnit`;
  - otherwise: `lb`.

  The web always uses `account.weightUnit`. A header, rather than the app version, because a JavaScript OTA can make an old native version unit-aware (RD-U9).

### 11.3 Contract additions (every new field optional on the type, so a new app tolerates an older server and stored idempotent replays)

| Contract | Kept | Added |
|---|---|---|
| set shapes (`LoggedSetDto`, logging/views/card sets, history rows) | `weightLbs` | `weight?: WeightDto \| null` |
| `ExerciseCardDto` | `suggestedWeightLbs` | `suggestedWeight?: WeightDto \| null` |
| `SuggestedLoadDto` | `lbs` | `byUnit?: LoadByUnitDto` |
| `GoalContextDto` | `targetWeightLbs`, `targetLabel` | `targetWeight?: WeightDto` (`targetLabel` in the display unit) |
| `GoalBestDto` | `weightLbs`, `e1rm` | `weight?`, `e1rmByUnit?` |
| `ActiveGoalDto` | `targetE1rm` | `targetE1rmByUnit?` |
| `RecordSetDto` / `ExerciseRecordsDto` | `weightLbs`, `bestE1rm` | `weight?`, `bestE1rmByUnit?: LoadByUnitDto \| null` |
| `E1rmPointDto`, `TrendPointDto`, `TrendDto` | `e1rm`, `value`, `projected`, `latest` | `e1rmByUnit?`, `valueByUnit?` (null on the reps series), `projectedByUnit?`, `latestByUnit?` |
| card sources | `targetWeightLbs`, `achieved.weightLbs`, `weightLbs` | `targetWeight?`, `achieved.weight?`, `weight?` |
| `MeDto` | — | `weightUnit?` |
| requests | `weightLbs`, `targetWeightLbs` | `weight?: WeightInput \| null`, `targetWeight?: WeightInput` |

- **Gating:** a locked Pro result keeps `locked: true` with every Pro field null, and that includes its `byUnit` siblings. A Free account must never receive a Pro number in either unit.
- **Server text:** every server-built string with a load is built through `units/format.ts` in the display unit. That covers `RecommendationDto.action` and `evidence`, `targetLabel`, trend `setsLabel`, and any Today or recent line.

### 11.4 Suggestions in either unit

- **The call:** the engine's call is computed once, on canonical pounds. The working-weight source (`segmentWorkingWeight`) returns the top set `{ lbs, kg | null }`. The trust check stays `lbs === decision.latestTopLoadLbs`.
- **The number, for each unit `u`:**
  1. `working_u` is the set's typed value when it was typed in `u`. Otherwise it is the conversion (`lbsToKg`, or `weight_lbs` for lb).
  2. Progress: `working_u + progressIncrement(u)`. When `working_u` was converted, round half up to the nearest `CONVERTED_LOAD_RESOLUTION` (0.5).
  3. Scheduled deload: `floor(working_u × 0.9 / loadStep(u)) × loadStep(u)`.
- **Examples:**
  - 100 kg typed → "Try 102.5 kg (+2.5 kg)", or in lb "Try 225.5 lb (+5 lb)" (220.46 + 5, rounded to 0.5).
  - 225 lb typed → "Try 230 lb", or in kg "Try 104.5 kg" (102.06 + 2.5 = 104.56 → 104.5).
  - Deload from 100 kg → 90 kg / 195 lb.
- **Compatibility:** `lbs` (legacy) is always the lb result, so an installed app sees the shipped lb arithmetic for every lb-typed history.

### 11.5 Export

- **Rows:** export rows are whole Prisma rows, so `profile.weightUnit`, `loggedSets[].weightKg` and `goals[].targetWeightKg` appear automatically. Every existing key and value is unchanged.
- **New top-level key:** `units: { preference, kgPerLb: 0.45359237, rule: "A set or goal with weightKg/targetWeightKg was typed in kg; weightLbs is its canonical pound value." }`.
- **Version:** `formatVersion` stays `1`. The change is additive, and installed apps refuse anything but 1 (RD-U12).
- **CSV:** none exists. If one is added later, it must carry `weight_lbs`, `weight_kg` and the entered unit as separate columns.

## 12. Validation

| Field | Rule | Error |
|---|---|---|
| `weight.unit` | `lb` or `kg` | `validation_error` "Choose pounds or kilograms." |
| `weight.value` (lb) | > 0, ≤ 9,999.99, ≤ 2 decimals | shipped messages |
| `weight.value` (kg) | > 0, ≤ 4,535.92, ≤ 2 decimals | "Enter a weight of 4,535.92 kg or less." / shipped messages |
| bodyweight exercise | `weight` null or absent | shipped "This is a bodyweight exercise — log reps only." |
| `weightUnit` (preference) | `lb` or `kg` | `validation_error` |
| DB | the CHECKs in §9.2 | a DB error is a bug and is never shown raw |

A value with more decimals is refused, never rounded (OVE-135).

## 13. Authorization and access

- Every write and read keeps the shipped path: `requireAccount()` or the mobile token, `account.db`, and not-found for another account's id. No new model is added, so the scope layer needs no new coverage. The isolation suite gains the new endpoint, and kg writes on the existing endpoints.
- The preference is owner-only:
  - `social-access.ts` must not select it;
  - it is not on any profile, friend or card identity DTO;
  - admin code does not read it.
- The capability is Free. Pro gating is unchanged, and covers the `byUnit` fields.

## 14. Testing

1. **Isolation (first):**
   - `PUT /me/weight-unit` changes only the caller;
   - B's kg set or edit on A's ids returns not-found;
   - A's preference is never visible in B's `GET /me`, `/people` or card responses.
2. **History integrity:**
   - kg set stored as `(100.00, 220.46)`;
   - legacy `weightLbs` stored as lb with kg NULL;
   - a raw insert that breaks the CHECK fails;
   - a preference switch writes no `logged_sets` or `goals` row (row hashes before and after equal);
   - an untouched weight in a kg-view edit, a lb-view edit, an old-app edit and an Edit workout save leaves both columns as they were;
   - a changed weight changes the entered unit;
   - kg replay is identical, and a legacy replay of a kg set is identical;
   - the `LoggedSet` write guard still passes, now also covering `weightKg`.
3. **Baselines:** mixed-unit working sets give the canonical median, in the set's transaction. A failed kg set leaves the baseline untouched.
4. **Engine:** for every fixture in the progression suite, the call, evidence, tag and stall trend are identical when the same history is typed in kg and rendered in either unit. Suggestion arithmetic follows §11.4.
5. **Shared pure functions:**
   - kg → lb → kg exact for all 453,592 kg hundredths;
   - **the shared `kgToLbs` equals Postgres `round(k / 0.45359237, 2)` for all 453,592 kg hundredths**, in one integration query (`generate_series`) on the embedded database, so the 9y CHECK can never refuse a value the app computed (integrity review R1);
   - no kg → lb ties;
   - the documented lb → kg → lb counterexample;
   - validators per unit and their bounds;
   - steps per equipment and unit;
   - formatters and spoken words;
   - `isUnchangedWeight`;
   - enum parity.
6. **Goals:** a kg target round-trips, and the percent is equal in either unit. A goal reached by a lb set against a kg target is pinned with fixtures near the epsilon.
7. **Records and Spotlight:** mixed-unit history picks the same records in either unit. The displayed record is the chosen set's typed value. The Spotlight ranking is unit-independent (when built).
8. **API and contracts:**
   - JSON-safety;
   - every new field is optional;
   - old-shaped requests still work;
   - server text is in lb without the header and in the preference with it;
   - Free accounts get null `byUnit` on locked results.
9. **Export:** the new keys are present, existing keys are unchanged, and `formatVersion` is 1.
10. **Guards (unit tests):**
    - `0.45359237`, `2.2046` and `KG_PER_LB` appear only in `packages/shared/src/units/`;
    - user-visible "lb"/"lbs"/"pound" literals appear only in `units/format.ts` and an allowlist (the landing page, the design-system gallery, the plan-import parser and prompt).
11. **UI:**
    - web unit tests for the Units tiles (last choice wins, revert on failure), the editor label, steps and chip, the edit dialog prefill and "Logged as", and the goal form;
    - iPhone unit tests for the same;
    - visual baselines per §8.4.

## 15. Rollout

### 15.1 overload-dev (the run)

1. Before: record `count(*)`, `sum(weight_lbs)` and an `md5(string_agg(…))` of `(id, weight_lbs, reps, rir)` for `logged_sets`, the same for `goals` and `gym_exercise_baselines`, and the `profiles` count.
2. Apply `9y_weight_units` with the shipped development migration flow, after the environment identity guards (OVE-111).
3. After: the same figures, which must be equal. Also check that `weight_kg` / `target_weight_kg` are all NULL, that `weight_unit = 'lb'` on every profile, and that both constraints are present and validated.

### 15.2 Production (documented in the runbook, never executed by a run)

1. The owner approves the release, which carries the web code and `9y`, after Overload 2.0's `9x` (Open Question 1).
2. Take a backup immediately before.
3. Run the 15.1 "before" queries.
4. The owner applies `9y` from the runbook.
5. Run the "after" queries, which must be equal.
6. Deploy the release.
7. Verify that an installed build (1.0.0 (5)) logs, edits and reads in lb unchanged.
8. Publish the iPhone update (OTA to `production`, or a build): a human step.

**Rollback:** roll back the code only. Never drop the columns. Old code ignores `weight_kg`. If it edits a kg-typed set's *weight*, the CHECK refuses the write loudly; reps-only edits rewrite the same `weight_lbs` and pass. The runbook says so.

## 16. Slices (reviewable PRs into `staging`)

| # | PR | Contents | Ships |
|---|---|---|---|
| S1 | Shared units core | `units/`, validators, steps, constants, formatters, `isUnchangedWeight`, enum tuple, icon, contract types. Pure tests. No behaviour change (all defaults lb). | web build |
| S2 | Schema and writes | `9y` on overload-dev, Prisma, `Account.weightUnit`, the preference module, action and endpoint, unit-aware `logged-sets.ts` / `workout-edits.ts` / goals, `MeDto.weightUnit`. Integration, isolation and integrity tests. UI still lb. | staging |
| S3 | Reads and API | `WeightDto` / `ByUnit` fields on every read, the display-unit header, server text, suggestions per unit, records, cards sources, export. Contract and gating tests. | staging |
| S4 | Web UI | Settings → Units and every web surface (§8.4); visual baselines; `overload-visual-review`. | staging |
| S5 | iPhone UI | Settings → Units screen, editor, edit set, Edit workout, goals, history, records, chart, cards, Today; header sent; cache invalidation. | staging OTA |
| S6 | Guidance | Release note (`overload-onboarding`), method-note section for the kg constants, runbook, help article recorded for A5. | staging |

## 17. Acceptance criteria

**Preference**

- [ ] Every existing and new account reads `lb`.
- [ ] Choosing kg on the web shows kg on the iPhone after its next `GET /me` (foreground), and the reverse.
- [ ] A preference change writes only `profiles.weight_unit`.

**Entry**

- [ ] In kg, the editor, edit set, Edit workout and goal form label, speak, validate and step in kg, with the §5.1 steps.
- [ ] 100 kg typed reads 100 kg in kg view and 220.46 lb in lb view, and switching back shows 100 kg.
- [ ] Saving any form with the weight untouched never changes the stored weight or its entered unit.
- [ ] An edit form for a set typed in the other unit shows "Logged as …".

**Engine and goals**

- [ ] Calls, tags, evidence, goal percent, records and the Spotlight choice are identical in lb and kg views.
- [ ] Progress suggests +2.5 kg in kg. The scheduled deload rounds down to 2.5 kg in kg.
- [ ] A Free account receives no Pro number in either unit.

**Compatibility**

- [ ] An app without the header sees only lb text, and its `*Lbs` fields keep their meaning.
- [ ] Old-shaped requests store lb entries.
- [ ] The export keeps every key and `formatVersion` 1, and adds `weightKg`, `targetWeightKg`, `weightUnit` and `units`.

**Integrity**

- [ ] `9y` changes no existing value (checksums equal).
- [ ] The CHECKs make a mismatched pair impossible.
- [ ] No baseline is written outside its set's transaction.

## 18. Explicit non-goals

- Stones, per-exercise units, a unit toggle in the workout. **Deferred** (not planned).
- A CSV export. **Deferred.**
- Converting or backfilling history. **Permanent.**
- Program generation, an AI coach, a social feed, a rest timer, dated goals, cardio progression. **Permanent.**

## 19. Risks

| Risk | Mitigation |
|---|---|
| A missed surface prints lb for a kg lifter | The unit-literal guard test; the S4/S5 file lists; visual baselines in kg |
| A prefilled form rewrites a kg set as lb | `isUnchangedWeight` in every write; integration tests for each form and the old-app path |
| Conversion drift in engine comparisons | The engine reads only canonical pounds; the "identical calls in either unit" property test |
| Old apps confused by kg text | The display-unit header; legacy text stays lb |
| Stored idempotent replays lack new fields | New fields optional; clients fall back to `weightLbs` in lb |
| Migration order versus A3b `9x` | Ship with or after Overload 2.0 (Open Question 1) |
| Rollback edits of kg sets fail | The CHECK fails loudly (no corruption); documented in the runbook |
| Converted suggestion looks arbitrary (104.5 kg) | Rounded to 0.5; the first kg-typed session makes it exact; Open Question 3 |
| Cross-unit "same load" within 2.3 g | Physically identical; pinned in tests and stated in the method note |

## Integrity review (2026-12-08)

The owner asked for a review of keeping the typed kg next to canonical pounds, for data integrity and conversion drift. **Verdict: option A holds. Keep pounds canonical.** Findings:

| # | Concern | Finding | Resolution |
|---|---|---|---|
| R1 | The CHECK rounds in Postgres; the app converts in JavaScript. If they ever disagree on one value, a valid kg entry is refused. | Ties can't occur (§5.3 point 5), but float arithmetic in JavaScript could still land a hundredth off. | `kgToLbs` uses integer hundredths (no floats), and a §14 integration test compares it with Postgres for every kg value. A disagreement fails loudly at the database, never as a silent wrong number. |
| R2 | Does any engine rule compare a logged weight with a suggestion? A kg lifter following "Try 102.5 kg" logs 225.97 lb, not the engine's 225.46 lb. | No. The engine's equalities are between logged weights (grouping identical sets in `history-format.ts`, the heaviest set in `history.ts`); the top-load and stall checks use `>` on logged weights. Suggestions are never inputs. | None needed. A test pins that the progression call is identical whatever the preference (RD-U5). |
| R3 | A preference switch mid-block: the lifter is shown 220.46 lb for a 100 kg set. | Keeping the prefilled value is "unchanged" (§10.3), so the set and every equality survive. Typing 220.5 is a different load (0.04 lb heavier), and the engine treats it as one, which is correct. | Copy only: the weight box shows the converted value with two decimals, never rounded, so "unchanged" is visible. |
| R4 | Every writer must keep the pair consistent: an lb edit of a kg set must clear `weight_kg`. | Only `logged-sets.ts` writes sets and only the goals module writes goals. A writer that forgets fails the CHECK instead of corrupting. | Tests per writer (log, edit, add to a finished workout, Edit workout, goal create and edit) in both units, plus a legacy `weightLbs` edit of a kg set. |
| R5 | Older apps and exports. | Old apps read and write `weightLbs` unchanged (RD-U8). The export is additive (RD-U12). | The isolation suite covers the new fields; a compatibility test drives the v1 API without the units header. |
| R6 | Baselines and records. | Stored and compared in pounds. A kg lifter's repeated kg value always yields the same pounds, so a baseline is never falsely "corrected" by conversion. | Covered by the existing baseline tests with kg inputs added. |

**Gates before implementation:** the UI preview; the owner's approval of the upstream amendments (A1 to A5 below); and this review's tests in the slice's first PR. Migration 9y goes to overload-dev only after an independent migration review, and never to Production in a run.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-U1 | Storage option A: canonical pounds plus the exact typed kg. | §5.1: no backfill, no reader change for conclusions, inconsistent state impossible. CLAUDE.md logged-history invariant (authority 2) |
| RD-U2 | The entered unit is implied by `weight_kg IS NOT NULL`, with no separate column. | One nullable column, pinned by a CHECK; no impossible unit/value combinations |
| RD-U3 | Canonical pounds stay `Decimal(6,2)`. A kg entry's pounds are rounded half up to 0.01 lb. | Keeps every reader and the 9,999.99 contract; cross-unit error ≤ 2.3 g; kg round trip is exact (§5.3) |
| RD-U4 | kg entries are > 0, ≤ 4,535.92 and ≤ 2 decimals. | The largest kg whose pounds fit `Decimal(6,2)`; 1.25 kg plates need 2 decimals |
| RD-U5 | The engine, e1RM, baselines, goals, records and the Spotlight compute only on canonical pounds. Units apply at display and entry. | One e1RM function (CLAUDE.md); no drift; a preference change never changes a call |
| RD-U6 | The kg Progress step is 2.5 and the kg deload step is 2.5. Lb constants are unchanged. Converted bases round to 0.5. | The owner asked for a kg step; OD-13 keeps the lb engine step; 1.25 kg plates; no false precision |
| RD-U7 | The kg stepper steps are as in design §5.1. There is no grid snapping. | OD-13 semantics unchanged in both units; the owner named 1.25/2.5/5 |
| RD-U8 | When a request has `weight`, it wins over `weightLbs`. A legacy `weightLbs` is an lb entry. | Additive API; old apps unchanged (CLAUDE.md mobile rules) |
| RD-U9 | Server text uses a display unit. Unit-aware apps say so with `X-Overload-Weight-Units: 1`; without it the text is lb. | An OTA can change the JavaScript without changing the native version; installed builds stay consistent |
| RD-U10 | Numeric payloads carry both units (`WeightDto`, `LoadByUnitDto`). Clients pick `dto[preference]` and never convert stored weights. | A preference flip re-renders without refetching; one conversion implementation |
| RD-U11 | The preference is a `Profile` enum column, with a precedent-matching module, action and `PUT /me/weight-unit`. | The Appearance precedent (9b, 21d RD-10) |
| RD-U12 | The export is additive and keeps `formatVersion` 1. | Installed apps' `isAccountExport` requires 1 |
| RD-U13 | On screen the unit words are "lb" and "kg" (the "lbs" spellings go). Spoken words are "pounds"/"kilograms". | One formatter; Layered copy already uses "lb" |
| RD-U14 | The capability is Free. | Capture and display are never gated (CLAUDE.md plans) |
| RD-U15 | The migration is `9y_weight_units`, on overload-dev only during a run. | `9x` is reserved by A3b; CLAUDE.md migration rules |
| RD-U16 | No tour step; a What's New modal entry; a help article deferred to A5. | `overload-onboarding`; the Help Center is not built yet |

**Upstream amendments the owner makes (runs don't edit `docs/planning/` or CLAUDE.md):**

- **A1:** `architecture.md` data model, "All weights are pounds stored as Decimal(6,2)": add the typed `weight_kg` / `target_weight_kg` and `Profile.weightUnit`.
- **A2:** CLAUDE.md:
  - the weight rule ("Weights are pounds, above 0, at most 9,999.99…") gains the kg rule;
  - "Derived values are computed on read" gains the sentence from §5.2.
- **A3:** the `overload-spec` and `overload-design-doc` skills: "Weights are stored in lbs" and "Weights are in lbs" become unit-aware.
- **A4:** a pitch-roadmap row and a docs folder.
- **A5:** README OD-13 note: the lb engine step is unchanged, and a kg step is added.

## Open Questions

1. **(Blocking for Production, not for staging) Release order.** `9y` follows A3b's `9x`, and the UI builds on the A3 editor. The default is to ship to Production with or after Overload 2.0. If the owner wants kg before 2.0, the migration must be renamed before it is applied anywhere, and S4/S5 must be rebuilt against `main`'s UI.
2. **(Blocking for implementation of S4/S5) UI preview.** CLAUDE.md requires `preview.tsx` (via `overload-ui-design`) before the spec is final. This planning run wrote only pitch, design and spec.
3. **(Non-blocking) Converted values.** Should a stepper tap on a converted value (102.06 kg) snap to the step grid? Should converted suggestions keep the 0.5 rounding? Default: no snap, 0.5 rounding.
4. **(Non-blocking) Dumbbell and kettlebell kg steps** (1/2/2.5/5 and 2/4) are judgment calls about common gym stock. The owner may tune them, because they are display steps, not rules.

## Future considerations

- Stones or per-exercise units could add `WeightUnit` values and a typed-value column, using the same canonical-pound pattern.
- If body metrics (Pitch 38) record bodyweight, it uses the same preference and the same formatter.
