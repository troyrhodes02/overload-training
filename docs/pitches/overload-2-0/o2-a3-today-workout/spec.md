# Overload 2.0 · A3 — Spec: Today and the workout

**Inputs:**

- [pitch.md](pitch.md);
- [design.md](design.md);
- [preview.tsx](preview.tsx);
- the program [contract](../o2-00-design-governance/design.md) §5.2 and §6;
- the [README](../README.md) decisions OD-2 and OD-6.

**Linear:** milestone "Overload 2.0 — A3 Today & Workout". A3a: OVE-335 (implementation) and OVE-336 (review and staging delivery). A3 workout: OVE-337 (implementation) and OVE-338 (review and staging delivery).

**Client scope:** both. **Capability:** Free. Calls stay behind `progression_insights`, unchanged. **Migrations:** none.

## A3a — Today

### 1. API and shared contracts (additive, all optional)

Old app versions ignore the new fields, and a new app reading an older server hides what is missing.

| Contract                   | Field                                                     | Source                                                                                                                              |
| -------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `DashboardExercisePreview` | `plannedSets`, `setsDone`                                 | `plannedPreview` / `loggedPreview` in `lib/logging/queries.ts`: the planned set count, and the logged sets of that `LoggedExercise` |
| `DashboardTodayDto`        | `lastTrained {on, gymName}`                               | The latest complete `LoggedSession` of this `Session`, through the account's scoped client                                          |
| `ThisWeekDto`              | `blockName`, `deloadWeeks`, `nextDeload {week, startsOn}` | `lib/logging/this-week.ts`, computed on read from `deloadEveryWeeks` with `isScheduledDeloadWeek` (the one rule)                    |
| `TodayDto`                 | `recent: RecentWorkoutDto[]`                              | `listRecentWorkouts(account, 4)`: complete sessions by `performedOn` then `completedAt`, with the set count from `_count`           |

Every read goes through `account.db`. Nothing is stored, and no read touches another account. The isolation test in `views.int.test.ts` proves that a second account's `recent` is empty.

### 2. Shared logic: `packages/shared/src/today/today.ts`

Pure functions:

- `longDateLabel`;
- `splitGreeting` (the first sentence, then the rest);
- `setRing` (falls back to `setsLogged` from an older server);
- `workoutMetaLine`;
- `workoutGymName` (the workout's gym, else the last-trained gym);
- `blockSegments` (past, current, future, deload);
- `deloadLine`;
- `blockTitle`;
- `recentSetsLabel`.

They are unit-tested in `apps/web/tests/unit/today-shared.test.ts`.

`goals/dashboard.ts`: `dashboardShowsGoals` is true for every kind except `missed_day` (see RD-A3-1).

### 3. Web

| File                                                   | Contract                                                                                                                                                                         |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/today/today-header.tsx`                    | `data-brand-row`: the phone-only mark and the long date. The h1 greeting carries the tour anchor `today-heading`.                                                                |
| `components/logging/this-week-strip.tsx`               | The block card (design §2). The day cells stay the tablist. `TodayScheduleActions` gives the quiet actions through `WeekActionsContext`; the old above-card actions are removed. |
| `components/today/workout-card.tsx`                    | The hero card on a CSS grid, with phone and lg areas. `CallTag`. The lg column header and evidence. Start is xl with Play (`today-start`).                                       |
| `components/layered/ring.tsx`                          | Optional `sublabel` for a two-line centre.                                                                                                                                       |
| `components/today/today-goals.tsx`, `today-recent.tsx` | Design §4 and §5.                                                                                                                                                                |
| `app/(app)/page.tsx`                                   | The order. The lg two-column grid (`data-wide-page`). `wingItQuiet` moves Wing-It into the quiet actions.                                                                        |
| `components/shell/app-shell.tsx`                       | The phone header hides when `[data-brand-row]` is on the page.                                                                                                                   |

### 4. iPhone

| File                      | Contract                                                                                                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui/TabScreen.tsx`        | An optional `header` replaces the title block.                                                                                                                                                            |
| `today/TodayHeader.tsx`   | The mark (`assets/splash-icon.png`, bundled and OTA-safe), the long date, and the greeting as the header, with tour anchor `today-header`.                                                                |
| `today/WeekSchedule.tsx`  | `WeekStrip` becomes the block card. `todayQuietActions(week, changes)` gives Swap day and Skip workout, which open the same sheet and alert as before.                                                    |
| `today/quiet-actions.tsx` | `QuietActionsContext` and `QuietActions` (44 pt, haptic selection). Wing-It is labelled "Wing-It" and spoken "Start Wing-It workout".                                                                     |
| `today/TodayView.tsx`     | The workout card (design §3) and the order. Wing-It moves into the quiet actions when nothing Wing-It is pending and the start is idle or busy. The Wing-It section returns for a gym choice or an error. |
| `today/TodaySections.tsx` | `TodayGoals` reads `useGoals()` (`GET /goals`, the Goals tab's query and cache). `TodayRecent` reads `today.recent`.                                                                                      |
| `ui/Ring.tsx`             | Optional `sublabel`.                                                                                                                                                                                      |

**Fingerprint:** JS and a bundled image only, so the change ships by OTA on development build 0.1.0 (4).

### 5. Tests

- **Shared:** `today-shared.test.ts`, and `goal-dashboard.test.ts` rewritten for RD-A3-1.
- **Integration:** `views.int.test.ts` covers the ring counts, last trained, Recent, and Recent's isolation. `mobile-schedule.int.test.ts` covers `blockName`, `deloadWeeks` and `nextDeload`.
- **iPhone:**
  - new: `today-a3.test.tsx` (order, block card, deload tag, ring, quiet actions ask first, Goals, Recent, older server);
  - updated: `today`, `today-calls`, `week-schedule`, `deload-week`, `wing-it`.

## A3 workout — the workout screen and the web summary

**Design:** [design.md §9](design.md#9-the-workout-a3-workout-pull-request). **Preview:** `WorkoutPreview` in [preview.tsx](preview.tsx). **References:** `r3c-workout-*`, `r3c-workoutKb-*`, `r3x-logging-*`, `p3t-summary-*`.

**Client scope:** both. **Capability:** Free; calls stay behind `progression_insights` exactly as shipped. **Migrations:** none. **Writes:** none new. Every set, swap, correction, skip, extra set, planned-set change and finish goes through the shipped actions and endpoints, unchanged.

### 6. API and shared contracts (additive, optional)

| Contract          | Field            | Source                                                                                                                                           |
| ----------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ExerciseCardDto` | `equipmentType?` | The performed exercise's `equipmentType`, already selected by `getWorkout` (`lib/logging/queries.ts`). Display only: it picks the editor's steps |

An older app ignores it; a new app reading an older server uses the default steps (RD-A3-12).

### 7. Shared logic

- `packages/shared/src/logging/increments.ts`: `weightSteps(equipment)`, `stepSuggestionLine`, `stepChipLabel`, `stepSpoken`, `readWeight`, `stepWeight(text, step, ±1)` (one step, two decimals, never ≤ 0 or above 9,999.99; + on empty starts at one step), `stepReps(text, ±1, start)` (never below 1 or above `LOGGED_REPS_MAX`).
- `packages/shared/src/logging/workout-nav.ts`: `workingSetsDone`, `exerciseState`, `exerciseStatusLabel`, `exerciseRing`, `targetLine`, `exercisePositionLabel`, `upNextIndex`, `upNextDetail`, `prefillHint`, `logSetValue`, `logSetSpoken`.
- Unit tests: `apps/web/tests/unit/workout-shared.test.ts`.

### 8. Web

| File                                               | Contract                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/logging/workout-runner.tsx`            | Header (Back, name, gym · date, Finish), the pager (dots, "EXERCISE n OF N", Previous and Next buttons, All exercises), swipe on the card body (pointer events of type touch or pen, the §8.3 thresholds), ← → keys outside fields, the actions row, Up next, the forward action when the card has nothing to log, the All exercises sheet. The finish confirmation is unchanged; a finish goes to the summary. |
| `components/logging/exercise-card.tsx`             | The Layered card, ring, call panel, Last time, rows, and the inline editor (`SetEditor`): weight and reps fields keep their labels ("Set 2 weight in pounds", "Set 2 reps"), the steppers and `StepChip`, RIR, errors. Log set is the sticky pill at the end of the card's block; Enter in reps still submits. Every draft, check and server call is the shipped one.                                           |
| `components/logging/exercise-actions.tsx`          | Swap, Correct, Didn't do, Add exercise with the RD-A3-15 rules.                                                                                                                                                                                                                                                                                                                                                 |
| `components/logging/all-exercises-sheet.tsx`       | Design §9.6.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `app/(app)/log/[loggedSessionId]/summary/page.tsx` | The web summary: `getLoggedWorkoutDetail`, `getSessionProgressionSummary` (gated with `resolveEntitlement`) and `getSessionGoalSummary`, all account-scoped. An in-progress workout redirects to the workout; another account's is not found.                                                                                                                                                                   |

### 9. iPhone

| File                                                                                      | Contract                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workout/WorkoutScreen.tsx`                                                               | The header subtitle, the pager, the card pager with swipe (`PanResponder` on the card body; RN core, OTA-safe), the actions row, Up next, the pinned Log set bar (keyboard-aware), the All exercises page sheet (`Modal`), VoiceOver Previous and Next actions. |
| `workout/ExerciseCard.tsx`                                                                | The card and the inline editor. `Log set` moves to the screen's pinned bar through a handle the card registers (`onLogSetChange`). Field labels, keypad bars (one per input), drafts and every write are the shipped ones.                                      |
| `workout/ExerciseActionsRow.tsx`, `workout/AllExercisesSheet.tsx`, `workout/StepChip.tsx` | Design §9.4–§9.6. The step chip opens the native action sheet.                                                                                                                                                                                                  |
| `workout/SummaryScreen.tsx`                                                               | The restyled header (§9.8).                                                                                                                                                                                                                                     |

**Fingerprint:** JS only. The change ships by OTA on development build 0.1.0 (4).

### 10. Tests

- **Shared:** `workout-shared.test.ts` (steps per equipment, stepping bounds and decimals, reps start, states, ring, Up next order, hints, Log set words).
- **Integration:** `equipmentType` on the workout card (`mobile-workout-loop.int.test.ts`).
- **Web unit:** the card, runner and Wing-It tests updated for the new layout; new cases for the steppers, the step chip, Up next, All exercises, the action rules and the summary's Free/Pro split.
- **iPhone:** the workout tests updated; new `workout-a3.test.tsx` (editor steppers and chip, pinned Log set, actions rules, Up next, All exercises jump and finish, VoiceOver actions, summary header).

## A3 Spotlight — the Progress Spotlight and goal rings (OVE-349)

Design: `design.md` §10. Preview: `preview.spotlight.tsx` (11 frames; it matches the `preview.*` exclusion like every preview). References: `p3t-todayScroll-*`, `p3e-freeToday-*` and `p3w-dToday-*`.

### 11. API and shared contracts (additive, optional)

- **`TodayDto.spotlight?: SpotlightDto | null`.**
  - Absent when an older server answers; null when the account has no finished workout with a logged set.
  - Computed only for the full Today read. `?fields=core` leaves it out, as it does the calls.
- **`SpotlightDto`** in `packages/shared/src/contracts/views.ts`:

```ts
export type SpotlightDto = {
  exerciseId: string;
  exerciseName: string;
  historyHref: string; // the web path; the app maps it to its own route
  rule: 1 | 2 | 3 | 4;
  /** "today" for rules 1 and 3, "last_workout" for 2, "recent" for 4. */
  source: { kind: "today" | "last_workout" | "recent"; dateIso: IsoDate | null; dateLabel: string | null };
  state: "progress" | "hold_flat" | "deload" | "new_best" | "insufficient" | "free";
  bodyweight: boolean;
  /** Free fields: always present when the lift has a loaded or reps record. */
  bestSet: { weightLbs: number | null; reps: number; dateIso: IsoDate; dateLabel: string } | null;
  previousBest: { weightLbs: number | null; reps: number; dateIso: IsoDate; dateLabel: string } | null; // rule 2 only
  /** Pro fields (progression_insights). Null on a Free account, with `locked` set. */
  value: { amount: number; unit: "lb" | "reps"; caption: string } | null; // e1RM, or most reps
  change: { amount: number; sinceDateIso: IsoDate; sinceLabel: string } | null;
  sparkline: { value: number; scheduledDeload: boolean }[] | null; // at most 8, oldest first
  call: { tag: ProgressionTag | null; recommendation: RecommendationDto | null } | null;
  locked: Capability | null;
  /** One sentence for VoiceOver and screen readers, built on the server from the gated fields. */
  accessibilityLabel: string;
};
```

### 12. Shared logic: `packages/shared/src/progression/spotlight.ts` (pure)

- `chooseSpotlight(input, { insights: boolean })` returns `{ exerciseId, rule } | null`, following design §10.2.
  - Input: today's planned exercises with their (gated) tags, in order; the last finished workout's performed exercises with `newBest` flags, in order; and the most recent lift.
  - With `insights: false`, rules 1 and 3 are skipped **before** any tag is read, so a Free result can't depend on a call. The tags passed for a Free account are null anyway.
- `isNewBest(lastBest, priorBest)`: true when the last workout's best working set (`bestWorkingSet`, the one best-set rule) has a strictly higher e1RM than every earlier finished performance. The first performance is never a new best, because there is nothing to beat.
- `newBestOf({ last, prior })` judges it on Exercise history's own terms: the same rows (`strengthFactsOf`, the mapping `gatherRows` and `gatherOpenEndedRows` use), population (`recordPopulation`) and best-set rule (`bestRecordSet`), so the Spotlight and the records never disagree (review of #483).
  - Bodyweight: strictly more reps than the earlier best.
- `spotlightChange(points)`: latest minus the first of the last 8 points outside scheduled-deload weeks, and neutral within ±1 lb (or 0 reps).
- `spotlightSentence(dto)`: the accessible sentence (design §10.5).
- No stored value and no new formula: e1RM comes from `estimateOneRepMax` through the existing trend.

### 13. Server: `apps/web/src/lib/progression/spotlight.ts`

`getSpotlight(account, today, plannedProgression, entitlement)` is called from `getTodayView` after the calls are computed:

1. **Last finished workout:** one scoped read of the latest `complete` `LoggedSession` with a logged set, with its exercises that have sets, in position order.
2. **Best-set flags:** for those exercises only, one scoped read of their finished working sets before that workout, plus the workout's own sets. `isNewBest` per exercise.
3. **Choose:** `chooseSpotlight`, with today's calls from the already-gated `plannedProgression`.
4. **Fill:** `getExerciseHistory(account, exerciseId)`, the gated read, for the chosen lift. Every field comes from it:
   - `bestSet` from records;
   - `value` from `trend.e1rm.latest` (or `trend.reps` for bodyweight);
   - `sparkline` and `change` from the e1RM (or reps) trend points;
   - `call` from `plannedProgression` (rules 1 and 3) or from `history.next`.
   - On a Free account the gated read returns these as null with `locked`, so the Spotlight copies nulls and sets `state: "free"`.

**Guards:**

- It calls no ungated builder (`gatherRows`, `describeScope`, `getExerciseProgression`), and the existing guard test is extended to this module.
- A read failure is caught and returns `spotlight: null` with a logged error (no personal data), so Today never fails because of it. The clients render the failed state only when the field is absent from a full read.
- **Cost:** at most three scoped reads plus one history read per Today load; the data per account is small (CLAUDE.md).

### 14. Web

- **`components/today/spotlight.tsx`** (server component):
  - the card from design §10.3, as one `Link` to `historyHref`, with the `aria-label` from `accessibilityLabel`;
  - the sparkline is a small client island using Recharts (`LineChart`, no axes, no tooltip, `isAnimationActive={false}`).
- **Placement:** on the Today page under the workout card, inside a `Suspense` boundary with a skeleton. On desktop, the top of the right column.
- **Free:** the existing quiet upgrade note's words ("The e1RM trend and today's call are part of Pro."); for a bodyweight lift, "The trend and today's call are part of Pro." (`spotlightLockedLine`, shared by both clients).
- **Rings:** the web ring already keeps "86%" on one line. Add a test that pins it.

### 15. iPhone

- **`src/today/Spotlight.tsx`:**
  - a `Pressable` wrapping a `Surface`, with `accessibilityRole="link"` and the server's `accessibilityLabel`;
  - it navigates to the Exercise history route for `exerciseId`;
  - a sparkline drawn with `react-native-svg` (a `Polyline`, no axes), reusing `TrendChart`'s scaling helper.
- **Placement:** `TodaySections` places it under the workout card.
- **`Ring`:** a goal ring (`growWithText`, Today's goal card) grows with `useWindowDimensions().fontScale`; every other ring (the workout card, the exercise card, the summary) grows at most 1.35×. The labels grow by the same factor as the box and no more (`maxFontSizeMultiplier`), so the centre label fits on one line at every text size; `numberOfLines={1}` stays. The goal card stacks the ring above its text when `fontScale >= 1.35`.

### 16. Tests

- **Unit, shared:**
  - `chooseSpotlight` for every rule and tie, and Free skipping rules 1 and 3 even when tags are supplied;
  - `isNewBest`: equal isn't new, a first performance isn't new, bodyweight;
  - `spotlightChange`, neutral band and deload points excluded;
  - `spotlightSentence`.
- **Integration (embedded Postgres):**
  - **Pro:** a deload lift today beats a new best set; a new best set beats a progress lift; a rest day falls to rule 2 or 4; Wing-It and added exercises can win rule 2 or 4.
  - **Free:** the same fixtures give rule 2 or 4, and every Pro field is null with `locked` set, through `getTodayView` and through the mobile `GET /today` (a direct API call gets no Pro value).
  - **Scheduled deload week:** the call is the engine's, so rule 1 never fires from a reactive deload that the week suppresses.
- **Isolation:** a second account's Spotlight never names, counts or reflects the first account's exercises. Its workouts don't affect the first's best-set detection.
- **Web:** the card renders each state; the link points to the history; the Free card has no value, pill, sparkline or call.
- **iPhone:** the same, plus a goal ring and a workout ring at font scales 1, 1.35 and 3.1 keep their labels whole (no ellipsis), and the goal card stacks.
- **Visual:** the `overload-visual-review` comparison against the references above, in both themes.

## Resolved Decisions

| #        | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Rationale and authority                                                                                                                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RD-A3-1  | Goals show on Today in every state except a missed day. This supersedes Goals R42/R43, which showed them only on rest and complete days. **Upstream PRD amendment needed.**                                                                                                                                                                                                                                                                                                                     | The owner's brief sets the Today order with Goals after the workout (authority 1); a missed day keeps the lifter's focus on settling it                                                                           |
| RD-A3-2  | Wing-It is the third quiet action while nothing Wing-It is open, blocked or finished today. Otherwise the shipped Wing-It section shows.                                                                                                                                                                                                                                                                                                                                                        | Brief: "Wing-It discoverable"; S3 study; keeps Pitch 25's states intact                                                                                                                                           |
| RD-A3-3  | On phones, Today shows each call (tag and action) without its evidence. Desktop shows the evidence.                                                                                                                                                                                                                                                                                                                                                                                             | `r3c-today-*` (phone) versus `p3w-dToday-*` (desktop); the workout's recommendation panel keeps the evidence                                                                                                      |
| RD-A3-4  | The desktop table has no "Last …" column.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | That value is not on Today's read, and adding it would add a per-exercise query for no approved need                                                                                                              |
| RD-A3-5  | The gym line falls back to where the session was last trained.                                                                                                                                                                                                                                                                                                                                                                                                                                  | The workout's gym is unknown until it starts; the reference always shows a gym                                                                                                                                    |
| RD-A3-6  | A3 ships as three pull requests: Today, the workout, and the Spotlight.                                                                                                                                                                                                                                                                                                                                                                                                                         | Reviewable diffs; the brief requires a review gate per slice                                                                                                                                                      |
| RD-A3-7  | iPhone Goals on Today reuse `GET /goals` rather than adding goals to `/today?fields=core`.                                                                                                                                                                                                                                                                                                                                                                                                      | No API change, and the cache is shared with the Goals tab; Today's first read stays as fast                                                                                                                       |
| RD-A3-8  | Goal-reached cards show on web Today, as before. On iPhone they stay on the Goals tab.                                                                                                                                                                                                                                                                                                                                                                                                          | The shipped iPhone acknowledgement flow lives there                                                                                                                                                               |
| RD-A3-9  | In-progress meta reads "N of M exercises logged" (the shipped wording).                                                                                                                                                                                                                                                                                                                                                                                                                         | Continuity and the shipped tests                                                                                                                                                                                  |
| RD-A3-10 | Add exercise shows in the actions row on a Wing-It workout. On a planned workout it arrives with A3b, the approved domain change (OD-7), so this pull request writes nothing new.                                                                                                                                                                                                                                                                                                               | OD-7 makes planned adding its own pitch with its own write path                                                                                                                                                   |
| RD-A3-11 | Reps are never pre-filled (Faster Logging UX R7 stands). The board's "8" is sample data. + on empty reps starts at the bottom of the planned range (1 with no plan), because the lifter tapped for it.                                                                                                                                                                                                                                                                                          | An unasked reps value could be logged unread; R7 is an approved decision                                                                                                                                          |
| RD-A3-12 | **Steps (OD-13):** barbell, EZ bar, cable 2.5/5/10 (5); dumbbell 2.5/5/10 (5); kettlebell 5/10 (5); machine 5/10/15/20 (10); plate-loaded 5/10/25 (10); band, balls, foam roller, other 1/2.5/5/10 (5). Unknown equipment (an older server) uses the barbell steps.                                                                                                                                                                                                                             | Common plate, stack and dumbbell jumps; typing always works                                                                                                                                                       |
| RD-A3-13 | The chosen step lasts while the workout screen is open, per exercise; it is never stored.                                                                                                                                                                                                                                                                                                                                                                                                       | No new data for a display preference                                                                                                                                                                              |
| RD-A3-14 | The header subtitle is "gym · date", not the start time on the board.                                                                                                                                                                                                                                                                                                                                                                                                                           | The workout read carries no start time, and adding one is not needed for logging                                                                                                                                  |
| RD-A3-15 | The four actions keep their positions; one that doesn't apply is disabled with its reason spoken. Swap before the first set (planned); Correct after one; Didn't do before the first set ("Remove" on Wing-It); Add exercise per RD-A3-10. The iPhone More sheet keeps About this exercise and "I meant to do fewer sets".                                                                                                                                                                      | The shipped server rules (OVE-319, Pitch 21f); a row that never jumps                                                                                                                                             |
| RD-A3-16 | The RIR chips stay under the steppers.                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A shipped optional feature (RIR Logging); the board predates it                                                                                                                                                   |
| RD-A3-17 | Finish on the web goes to a new summary page. The new-best-set card arrives with the Spotlight pull request.                                                                                                                                                                                                                                                                                                                                                                                    | Brief: "a web workout summary"; best-set detection is OD-6 rule 2, built once in the Spotlight slice                                                                                                              |
| RD-A3-18 | Swipe uses React Native's `PanResponder` and web pointer events: no new dependency.                                                                                                                                                                                                                                                                                                                                                                                                             | RD-4 (avoid dependencies); OTA-safe                                                                                                                                                                               |
| RD-A3-19 | The dark card gradient stays, drawn in a layer inset to the card's edges and clipped to its inner radius, in a unit viewBox with no percentage sizes (OVE-339).                                                                                                                                                                                                                                                                                                                                 | The device patch came from percentage sizing, not from the gradient itself; a solid card would drop an approved material (design.md §5.1) without cause                                                           |
| RD-A3-20 | The workout screen has no swipe-back, edge or full-screen; Back is the header's back button (OVE-339).                                                                                                                                                                                                                                                                                                                                                                                          | iOS 26's full-screen swipe-back claims every rightward swipe; the card swipe owns horizontal gestures there, as the summary and Edit workout already do                                                           |
| RD-A3-21 | Pull to refresh shows only the lifter's own pull, never a background refetch (`PullRefresh`); no query freshness changes (OVE-339).                                                                                                                                                                                                                                                                                                                                                             | A refresh control turned on from code moves the content, which read as a full-page refresh on every tab switch; the independent review showed a longer default freshness would delay Plan Library and social data |
| RD-A3-22 | Up next looks only ahead and never wraps. Once nothing ahead is left to log (on the last card, or on an earlier one whose later exercises are done), an end-of-workout note takes its place. It names the other exercises still to log, counted by the finish confirmation's own rule (shared `unfinishedExercises`), and offers a way back through All exercises. Reaching the end never finishes the workout (OVE-340).                                                                       | Owner's device acceptance; the independent review (the note and the confirmation must agree); Finish keeps its OVE-318 confirmation                                                                               |
| RD-A3-23 | The step chip and the reps stepper show numbers only ("± 5", "± 1"); their spoken names keep the units ("Weight step, 5 pounds", "One rep more") (OVE-340).                                                                                                                                                                                                                                                                                                                                     | Owner's device acceptance: the fields already name the units, and "± 5 lb ⌄" truncated on the phone                                                                                                               |
| RD-A3-24 | Plan reads, on both clients: the heading, the active block card (with Share block inside it), This week, Sessions, Training resources, then the Plan Library. On the web the top half reads the phone's plan overview (`getPlanOverview`) only when a block is active, and only when it names the same block as the Library read; both clients show the same dated week, states and wording. The Library keeps its drafts, archived blocks, New mesocycle, Clone previous and Import (OVE-341). | Owner's device acceptance; one overview read keeps the clients from disagreeing                                                                                                                                   |
| RD-A3-25 | The icon map gains `share` (Lucide `share-2`, SF `square.and.arrow.up`) for sharing a block or workout outward, distinct from `send` (paper plane) for sending to a friend (OVE-341).                                                                                                                                                                                                                                                                                                           | The share buttons already draw `share-2`; the iPhone needed its SF pair                                                                                                                                           |
| RD-A3-26 | The Spotlight is one optional `TodayDto` field, computed in `getTodayView`; no new endpoint. | Today is one read on both clients; additive and backward compatible (CLAUDE.md mobile rules) |
| RD-A3-27 | Every Pro number comes from the gated `getExerciseHistory` / `plannedProgression`; Free ranking skips rules 1 and 3 before reading any tag. | CLAUDE.md: a Free account never receives a Pro result, even by calling the API; OD-6 / design.md §5 Free |
| RD-A3-28 | No page dots, swipe or rotation. | OD-6 option A; the boards' dots belong to option B |
| RD-A3-29 | The falling state is shown by the Deload call plus a negative change pill; no new engine value is exposed. | phase-3-architecture §10 allows exposing the stall value, but the pill and call already say it, and nothing new crosses the API (judgment) |
| RD-A3-30 | "New best set" means a strictly higher best-working-set e1RM (or reps, bodyweight) than every earlier finished performance, using `bestWorkingSet`. | One best-set rule (Exercise history records; CLAUDE.md "never write a second formula") |
| RD-A3-31 | A Spotlight read failure yields `spotlight: null` and never fails Today. | Today must load; the clients show the failed line only when the field is absent from a full read |
| RD-A3-32 | The iPhone goal ring scales with `fontScale` (`growWithText`), other rings grow at most 1.35× with their labels capped to the same factor, and the goal card stacks at ≥ 1.35. | The owner's "86% on a single line"; phase-3-architecture §10; review of #483 (an unbounded workout ring crowded the workout header at AX5) |
| RD-A3-33 | The New best set card keeps the lift's next call line (Pro), and its pill says what it measures: "e1RM +7 lb since Oct 22", because the big number there is a set, not an e1RM. | The preview's question; one unambiguous number per pill (judgment) |
| RD-A3-34 | Free's source line is "From your last workout" or "Last trained …", never "In today's workout". | Free uses rules 2 and 4 only (RD-A3-27); the Free board's line was illustrative |
| RD-A3-35 | The sparkline keeps a flat `accentSoft` area under the line, and the latest point is a plain filled dot with no halo. | The boards, with OD-15 |
| RD-A3-36 | The failed state is a small card with the line and a 44-point Retry. | Visible and reachable (judgment) |
| RD-A3-37 | Hold — trend flat uses the shipped stalled-call tag (deload pair with the minus icon). Desktop Goals use rings, and the footer says "Exercise history ›", where the desktop board differs. | Shipped `CallTag`; design §4 and §10.3 over a stale board detail |

## Visual acceptance

- **References:** `r3c-today-*`, `p3t-today-*`, `p3t-todayScroll-*`, `p3w-mwToday-*`, `p3w-dToday-*`.
- **Reviewed** on a disposable overload-dev account at 390, 820 and 1440 px, in light and dark.
- **iPhone:** unverified on a device (runbook).
- **A3 workout references:** `r3c-workout*`, `r3x-logging`, `p3t-summary`.
- **A3 workout review:** on a disposable overload-dev account (Upper B at a machine gym) at 390, 820 and 1440 px, light and dark. Captured: the workout, the step chip, All exercises, the page scrolled to the end, and the summary after Finish.
- **iPhone (A3 workout):** swipe feel, Reduce Motion, the keyboard with the pinned bar, and the page sheet are unverified on a device (runbook §4).

## Independent review (A3a)

A separate reviewer agent read the A3a diff. It found no blocking, security, or privacy problem:

- the new reads use `account.db`;
- Free gets no call on either client (`gatePlanned` on the server, and `locked` on iPhone);
- every new field is optional in both directions.

Its findings and the fixes:

| Finding                                                                               | Fix                                                                       |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Should fix: a lift marked "didn't do" kept its planned sets, so the ring never filled | A skipped lift's `plannedSets` is what was logged; integration test added |
| Recent counted every saved set, and the complete card counted working sets            | Recent counts working sets (`workingSetCount`)                            |
| Empty grid rows (no banner, no note) still took their gap                             | Rows are spaced by their own margins                                      |
| The iPhone said "Deload week" three times; the web never put it in the meta line      | One wording on both clients: the banner and the block card tag            |
| Section names included the link text ("Goals All goals")                              | `aria-label` "Goals" and "Recent"                                         |
| The web Wing-It quiet link was announced as "Wing-It"                                 | Spoken "Start Wing-It workout", as on iPhone                              |
| An empty side landmark on a missed day with no Recent                                 | The aside renders only with content                                       |
| VoiceOver could skip the iPhone mark                                                  | `accessible` with the image role                                          |
| `TodayChanges` was unused; the iPhone's All goals had no count                        | Removed; the count is shown when more than three goals                    |

Accepted as decided:

- "last trained" follows this block's session only (spec §1);
- `splitGreeting` splits at the first sentence end, so a name with periods colours part of the name;
- goal completions reconcile on a full Today read in more states, as they already did on rest and complete days. This is idempotent.

## Independent review (A3 workout)

A separate reviewer agent read the A3 workout diff. It found no problem in the write paths, account isolation or gating:

- every save goes through the shipped web action and iPhone API call, with the values in the boxes and the active set number;
- no server write path changed;
- reps are never pre-filled;
- the summary takes the account from the session, uses the gated progression summary (Free gets the note, no call), returns not-found for another account's workout, and redirects an open one;
- `equipmentType` is optional, so older app versions are unaffected.

Its findings and the fixes:

| Finding                                                                                                 | Fix                                                                                                                  |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| iPhone: Finish from All exercises raised its alert while the page sheet was closing, so it could vanish | The alert is shown over the open sheet, and the sheet closes only once Finish is confirmed; test added               |
| Typed values were lost when the lifter moved to another card (swipe, Up next, ← →)                      | Both clients keep each exercise's typed values for as long as the workout screen is open (never stored); tests added |
| Web: a swipe focused a field on the new card, raising the phone keyboard                                | Only the buttons and ← → move focus                                                                                  |
| Web opened on the first card when everything was logged; iPhone on the last                             | Web opens on the last card, as iPhone does                                                                           |
| Web step chip was 36 px tall                                                                            | Its tap area is 44 px                                                                                                |
| Web disabled actions left the tab order, so their reasons were unreachable                              | `aria-disabled`, still focusable, reason in `aria-describedby`; test added                                           |
| Web: a comma weight showed in the label, then was refused                                               | The save reads the weight as the label does; test added                                                              |
| iPhone: the old card could flash back for a frame after a swipe                                         | The outgoing card is parked off screen; the next slides in once rendered                                             |

Not verified on a device or simulator: the iPhone fixes above, as with the rest of the iPhone screen (runbook §4).

## Device acceptance (owner's iPhone, 2026-12-07)

The owner tested A3 on a physical iPhone (development build 0.1.0 (4), staging) and sent screenshots. Each defect was traced to its cause before anything changed.

| Defect (owner)                                                     | Root cause                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Fix                                                                                                                | Ticket  |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------- |
| Dark cards on Today and Plan show a lighter patch with a hard seam | `Surface` gave the gradient's `Svg` `width="100%" height="100%"`. react-native-svg turns those into explicit percentage sizes that override `absoluteFill`'s stretch, and Yoga resolved them against the card's content box. On a padded card (16 pt) the gradient stopped 32 pt short of the right and bottom edges and was anchored top-left. The screenshots measure exactly the content box (327 pt on a 361 pt card); unpadded cards (Recent, This Week) were clean. | RD-A3-19                                                                                                           | OVE-339 |
| Swiping right in the workout returns to Today                      | On iOS 26, react-native-screens leaves UIKit's full-screen content swipe-back (`interactiveContentPopGestureRecognizer`) on by default. It claims any rightward pan and cancels React Native's touches, so the card's `PanResponder` never saw the swipe to the previous exercise. Leftward swipes don't trigger it, which is why one direction worked.                                                                                                                   | RD-A3-20                                                                                                           | OVE-339 |
| Switching tabs drops the content and floats it back up             | Every scroll view bound `RefreshControl` `refreshing` to `query.isRefetching`, which is true for any background refetch. A tab coming into view refetches its stale query (`useRefetchWhenFocused`), as does returning to the app or an invalidation after a write. A `refreshing` turned on from code makes UIKit push the content down to show the spinner (`RCTPullToRefreshViewComponentView`), then float it back up when the fetch ends.                            | RD-A3-21: `PullRefresh` (`src/ui/PullRefresh.tsx`) everywhere; a guard test refuses `refreshing={…}` anywhere else | OVE-339 |

| Up next wraps to exercise 1 at the end of the workout | `upNextIndex` searched after the card, then wrapped to the start (the original §9.5 rule) | RD-A3-22: `upNextIndex` looks ahead only; `endOfWorkout` (shared) gives the last card's note on both clients | OVE-340 |
| The step chips repeat the units ("± 5 lb", "± 1 rep"), and "± 5 lb ⌄" truncated | The chip label carried the unit | RD-A3-23: `stepChipLabel` and `REPS_STEP_LABEL` (shared) | OVE-340 |
| Plan's order buried This week under a full-width Share block button, with the Plan Library first | The 27C Plan Library row came first, and Share block was its own row | RD-A3-24: block card (Share inside, iPhone and web), This week, Sessions, Training resources, Plan Library | OVE-341 |

Regression coverage: `layered-primitives.test.tsx` (the gradient layer is inset, clipped and never percentage-sized); `device-acceptance.test.tsx` (the pull's spinner, a failed refresh, the guard over every screen, the workout's gesture options); `workout-shared.test.ts` (Up next never wraps, the end-of-workout words, the unitless labels); `workout-runner-finish.test.tsx` and `workout-a3.test.tsx` (the last card's note on each client, its way back, and that nothing finishes or writes); `plan.test.tsx` and `plan-hierarchy.test.tsx` (Plan's order and Share in the block card on each client).

Not verified on a device or simulator: how the fixes look and feel on the iPhone. This Mac's simulator can't sign in (no tap or type), so the owner checks them (runbook §5).

## Independent review (device acceptance, OVE-339)

A separate reviewer checked each root cause against the library sources (react-native-svg `Svg.tsx`, react-native-screens `RNSScreenStack.mm` and `RNSScreen.mm`, React Native's `ScrollView` and refresh control) and confirmed all three, and confirmed the new tests fail on the old code. Findings:

| Finding                                                                                                                                                                                 | Resolution                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| A 30 s default `staleTime` (first draft) delayed Plan Library after adding a shared block (that write doesn't invalidate the library) and delayed social data changed by other accounts | Removed; it wasn't needed, because every query behind a tab sets its own freshness, and `PullRefresh` alone fixes the jump |
| You's pull to refresh refetched only the profile, not the social fields or the friends counts                                                                                           | The pull refetches all three                                                                                               |
| VoiceOver's two-finger escape on the workout should still go back, but is unverified                                                                                                    | Added to runbook §5                                                                                                        |

## Independent review (OVE-340)

A separate reviewer confirmed that nothing new logs a set or finishes the workout, and that every new test fails on the old code. Findings:

| Finding                                                                                                                      | Resolution                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| The note listed the card on screen, so a lifter reaching the last exercise in order was offered a way back to it             | Only the other exercises are named. The card on screen reads "This is the last one to log." |
| A middle card whose later exercises were done switched to Finish workout with no explanation                                 | The note shows whenever nothing ahead is left, not only on the last card                    |
| The note and the finish confirmation counted unfinished exercises differently (archived and open-ended exercises)            | One shared rule, `unfinishedExercises`, used by both clients' confirmations and the note    |
| The web note's name was announced twice; on iPhone the button left the keyboard up; the iPhone group used the `summary` role | Labelled by its heading; the keyboard is dismissed first; a plain grouped element           |
| Comments and the runbook still showed "± 5 lb"                                                                               | Updated                                                                                     |

## Independent review (OVE-341)

A separate reviewer confirmed the order on both clients, that every earlier function and state is still reachable, that the new web read is scoped to the acting account, and that the new tests fail on the old code. Findings:

| Finding                                                                                                                                                            | Resolution                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Web touch targets under 44 px (This week's session links, the Share block button)                                                                                  | Each session line is a 44 px link; the share button takes a size                                                                                                                     |
| The web page read the active block twice, also for accounts with no active block, and the two reads could name different blocks after an activation in another tab | The overview is read only with an active block and used only when it names the same block                                                                                            |
| The card's wording differed from the phone's ("Deload every 1 weeks", no length before the block starts)                                                           | The phone's shared wording (`cadenceLine`)                                                                                                                                           |
| The date column parsed the display label; "Week N" was repeated outside the running week                                                                           | The column is built from the ISO date; the heading reads "Week" there                                                                                                                |
| The icon-map addition wasn't in the design-system doc                                                                                                              | RD-A3-25 and the design-system icon table (o2-00 design.md §6); the gallery screenshot baselines (already behind since A3's increase/decrease) are regenerated at the A3 visual pass |
| Doc table row and runbook numbering                                                                                                                                | Fixed                                                                                                                                                                                |

## Open Questions

None.
