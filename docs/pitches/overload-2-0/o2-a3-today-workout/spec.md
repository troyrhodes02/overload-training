# Overload 2.0 · A3 — Spec: Today and the workout

**Inputs:**
- [pitch.md](pitch.md);
- [design.md](design.md);
- [preview.tsx](preview.tsx);
- the program [contract](../o2-00-design-governance/design.md) §5.2 and §6;
- the [README](../README.md) decisions OD-2 and OD-6.

**Linear:** milestone "Overload 2.0 — A3 Today & Workout". A3a: OVE-335 (implementation) and OVE-336 (review and staging delivery).

**Client scope:** both. **Capability:** Free. Calls stay behind `progression_insights`, unchanged. **Migrations:** none.

## A3a — Today

### 1. API and shared contracts (additive, all optional)

Old app versions ignore the new fields, and a new app reading an older server hides what is missing.

| Contract | Field | Source |
|---|---|---|
| `DashboardExercisePreview` | `plannedSets`, `setsDone` | `plannedPreview` / `loggedPreview` in `lib/logging/queries.ts`: the planned set count, and the logged sets of that `LoggedExercise` |
| `DashboardTodayDto` | `lastTrained {on, gymName}` | The latest complete `LoggedSession` of this `Session`, through the account's scoped client |
| `ThisWeekDto` | `blockName`, `deloadWeeks`, `nextDeload {week, startsOn}` | `lib/logging/this-week.ts`, computed on read from `deloadEveryWeeks` with `isScheduledDeloadWeek` (the one rule) |
| `TodayDto` | `recent: RecentWorkoutDto[]` | `listRecentWorkouts(account, 4)`: complete sessions by `performedOn` then `completedAt`, with the set count from `_count` |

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

| File | Contract |
|---|---|
| `components/today/today-header.tsx` | `data-brand-row`: the phone-only mark and the long date. The h1 greeting carries the tour anchor `today-heading`. |
| `components/logging/this-week-strip.tsx` | The block card (design §2). The day cells stay the tablist. `TodayScheduleActions` gives the quiet actions through `WeekActionsContext`; the old above-card actions are removed. |
| `components/today/workout-card.tsx` | The hero card on a CSS grid, with phone and lg areas. `CallTag`. The lg column header and evidence. Start is xl with Play (`today-start`). |
| `components/layered/ring.tsx` | Optional `sublabel` for a two-line centre. |
| `components/today/today-goals.tsx`, `today-recent.tsx` | Design §4 and §5. |
| `app/(app)/page.tsx` | The order. The lg two-column grid (`data-wide-page`). `wingItQuiet` moves Wing-It into the quiet actions. |
| `components/shell/app-shell.tsx` | The phone header hides when `[data-brand-row]` is on the page. |

### 4. iPhone

| File | Contract |
|---|---|
| `ui/TabScreen.tsx` | An optional `header` replaces the title block. |
| `today/TodayHeader.tsx` | The mark (`assets/splash-icon.png`, bundled and OTA-safe), the long date, and the greeting as the header, with tour anchor `today-header`. |
| `today/WeekSchedule.tsx` | `WeekStrip` becomes the block card. `todayQuietActions(week, changes)` gives Swap day and Skip workout, which open the same sheet and alert as before. |
| `today/quiet-actions.tsx` | `QuietActionsContext` and `QuietActions` (44 pt, haptic selection). Wing-It is labelled "Wing-It" and spoken "Start Wing-It workout". |
| `today/TodayView.tsx` | The workout card (design §3) and the order. Wing-It moves into the quiet actions when nothing Wing-It is pending and the start is idle or busy. The Wing-It section returns for a gym choice or an error. |
| `today/TodaySections.tsx` | `TodayGoals` reads `useGoals()` (`GET /goals`, the Goals tab's query and cache). `TodayRecent` reads `today.recent`. |
| `ui/Ring.tsx` | Optional `sublabel`. |

**Fingerprint:** JS and a bundled image only, so the change ships by OTA on development build 0.1.0 (4).

### 5. Tests

- **Shared:** `today-shared.test.ts`, and `goal-dashboard.test.ts` rewritten for RD-A3-1.
- **Integration:** `views.int.test.ts` covers the ring counts, last trained, Recent, and Recent's isolation. `mobile-schedule.int.test.ts` covers `blockName`, `deloadWeeks` and `nextDeload`.
- **iPhone:**
  - new: `today-a3.test.tsx` (order, block card, deload tag, ring, quiet actions ask first, Goals, Recent, older server);
  - updated: `today`, `today-calls`, `week-schedule`, `deload-week`, `wing-it`.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-A3-1 | Goals show on Today in every state except a missed day. This supersedes Goals R42/R43, which showed them only on rest and complete days. **Upstream PRD amendment needed.** | The owner's brief sets the Today order with Goals after the workout (authority 1); a missed day keeps the lifter's focus on settling it |
| RD-A3-2 | Wing-It is the third quiet action while nothing Wing-It is open, blocked or finished today. Otherwise the shipped Wing-It section shows. | Brief: "Wing-It discoverable"; S3 study; keeps Pitch 25's states intact |
| RD-A3-3 | On phones, Today shows each call (tag and action) without its evidence. Desktop shows the evidence. | `r3c-today-*` (phone) versus `p3w-dToday-*` (desktop); the workout's recommendation panel keeps the evidence |
| RD-A3-4 | The desktop table has no "Last …" column. | That value is not on Today's read, and adding it would add a per-exercise query for no approved need |
| RD-A3-5 | The gym line falls back to where the session was last trained. | The workout's gym is unknown until it starts; the reference always shows a gym |
| RD-A3-6 | A3 ships as three pull requests: Today, the workout, and the Spotlight. | Reviewable diffs; the brief requires a review gate per slice |
| RD-A3-7 | iPhone Goals on Today reuse `GET /goals` rather than adding goals to `/today?fields=core`. | No API change, and the cache is shared with the Goals tab; Today's first read stays as fast |
| RD-A3-8 | Goal-reached cards show on web Today, as before. On iPhone they stay on the Goals tab. | The shipped iPhone acknowledgement flow lives there |
| RD-A3-9 | In-progress meta reads "N of M exercises logged" (the shipped wording). | Continuity and the shipped tests |

## Visual acceptance

- **References:** `r3c-today-*`, `p3t-today-*`, `p3t-todayScroll-*`, `p3w-mwToday-*`, `p3w-dToday-*`.
- **Reviewed** on a disposable overload-dev account at 390, 820 and 1440 px, in light and dark.
- **iPhone:** unverified on a device (runbook).

## Independent review (A3a)

A separate reviewer agent read the A3a diff. It found no blocking, security, or privacy problem:
- the new reads use `account.db`;
- Free gets no call on either client (`gatePlanned` on the server, and `locked` on iPhone);
- every new field is optional in both directions.

Its findings and the fixes:

| Finding | Fix |
|---|---|
| Should fix: a lift marked "didn't do" kept its planned sets, so the ring never filled | A skipped lift's `plannedSets` is what was logged; integration test added |
| Recent counted every saved set, and the complete card counted working sets | Recent counts working sets (`workingSetCount`) |
| Empty grid rows (no banner, no note) still took their gap | Rows are spaced by their own margins |
| The iPhone said "Deload week" three times; the web never put it in the meta line | One wording on both clients: the banner and the block card tag |
| Section names included the link text ("Goals All goals") | `aria-label` "Goals" and "Recent" |
| The web Wing-It quiet link was announced as "Wing-It" | Spoken "Start Wing-It workout", as on iPhone |
| An empty side landmark on a missed day with no Recent | The aside renders only with content |
| VoiceOver could skip the iPhone mark | `accessible` with the image role |
| `TodayChanges` was unused; the iPhone's All goals had no count | Removed; the count is shown when more than three goals |

Accepted as decided:
- "last trained" follows this block's session only (spec §1);
- `splitGreeting` splits at the first sentence end, so a name with periods colours part of the name;
- goal completions reconcile on a full Today read in more states, as they already did on rest and complete days. This is idempotent.

## Open Questions

None.
