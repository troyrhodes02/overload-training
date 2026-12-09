# Overload 2.0 · A4 — Supporting screens (spec)

**Version:** 0.1 (draft, 2026-12-09)
**Status:** In review (docs only; nothing is built).
**Pitch:** [pitch.md](pitch.md). **Design:** [design.md](design.md). **UI preview:** [preview.tsx](preview.tsx) (the visual contract; read it before any UI ticket).
**Program:** [../README.md](../README.md) (OD-2, OD-3, OD-5, OD-11, OD-15), [../phase-3-architecture.md](../phase-3-architecture.md) §3 to §9 and §13, the A1 contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md).
**Client scope:** both (web phone, tablet and desktop; iPhone).
**Capabilities:** unchanged. Everything new is Free; the Pro parts of the exercise page keep their gates (`progression_insights`, `e1rm_trends`, `exercise_history_intelligence`); plan import stays `plan_import`.
**Migrations:** none. **Native build:** none (every iPhone change ships by staging OTA).

## 1. Summary

A4 brings the remaining destinations into the Layered design on both clients and adds the one missing home in the architecture: **History → Exercises**, every lift the lifter has logged, opening the same exercise page from History, the Spotlight, the workout record, the summary, Goals and Plan → Exercises. It also adds the architecture's remaining entries (Change this week and Open a shared workout on Plan; a progress card from a new best set; the iPhone summary's Make a progress card), groups Settings, and moves the iPhone's account rows from You into Settings.

The server gains one owner-only read (the logged-exercise list) and three optional fields on existing reads. No table, column, stored value or engine output is added. Every Pro value still comes from the gated `getExerciseHistory`.

## 2. Problem

See [pitch.md](pitch.md) §1 and the shipped inventory in [design.md](design.md) §3. In short: History has no Exercises segment, and the iPhone History tab cannot open an exercise page at all; the desktop History is a single column; Goals draws flat bars; Settings is a long page on the web and split between You and Settings on iPhone; the iPhone summary has no progress-card entry; and RD-A3-17's summary New best set card was not built by the Spotlight pull request (#483).

## 3. Scope and non-scope

**In scope:** design.md §6 to §11 on both clients, the API additions in §6 here, the guidance in §12, and the tests and baselines in §13.

**Not in scope** (pitch §4): A5 help (articles, the "?" capsules, search), A6 (Free/Pro audit, unified lists), Phase B (You as a profile, Friends), C (visibility), D (landing), A4b (builder, already Layered), A4c (the Units row; A4 leaves its slot under Appearance), A3 (Today, the workout, the Spotlight card itself), and any change to the engine, entitlements, billing, sharing rules or the data model.

## 4. Core concepts

- **Logged exercise list.** One row per exercise the acting account has at least one `LoggedSet` for, in any workout (planned, Wing-It, added), archived exercises included. It is a presentation of the account's own logged history, computed on read.
- **Best set.** The records' best set (`recordPopulation` then `bestRecordSet`, RD-A3-30): working sets of finished workouts outside scheduled-deload weeks; loaded lifts by highest e1RM (earliest on a tie), bodyweight lifts by most reps. A machine or cable is judged per gym, as on the exercise page.
- **New best set.** A finished performance whose best set beats every earlier finished performance's best set under the same rule (`isNewBest`, shared; strictly higher e1RM, or more reps for bodyweight), in the same scope (the gym for a machine). A first performance is never a new best. Free (A3 Spotlight rule 2).
- **Machine working weight.** The `GymExerciseBaseline` value for the gym the machine was last trained at; shown as stored, never recomputed.

## 5. Data model

No change. Reads only: `LoggedExercise`, `LoggedSet`, `LoggedSession`, `Mesocycle`, `Exercise`, `Gym`, `GymExerciseBaseline`, through `account.db`. No new owned model, so the isolation coverage registry gains read-path entries, not a model.

## 6. Server and API

### 6.1 New: `listLoggedExercises(account)` (`apps/web/src/lib/progression/logged-exercise-list.ts`)

```ts
export async function listLoggedExercises(
  account: Account,
): Promise<LoggedExerciseListDto>;
```

- **One scoped query** on `account.db.loggedExercise.findMany` for rows with at least one set, selecting the exercise (id, name, `deletedAt`, the fields `requiresExternalWeight` and `isGymVariable` read), the gym id and name, the planned set count, the sets, and the workout's `scheduledFor`, `status` and mesocycle (start date, deload cadence). Then one scoped `gymExerciseBaseline.findMany` for the (gym, exercise) pairs of machines' last gyms. Grouped in memory (CLAUDE.md: the data per account is small).
- Each logged exercise maps through **`strengthFactsOf`** (`strength-rows.ts`) into `HistoryRow`s, so the list reads sets exactly as the exercise page and the Spotlight do. It never imports `gatherRows`, `describeScope` or `getExerciseProgression`, never computes a call, and returns no e1RM, rep record or trend (Free only).
- **Library and custom exercises:** a custom exercise appears only because the acting account logged it; another account's custom exercise is never reachable (the query is scoped). No library exercise appears unless logged.
- **Order:** most recent first (by the latest `scheduledFor`, then the exercise name). Search and A–Z sorting happen on the client (RD-A4-5).

### 6.2 Contract (`packages/shared/src/contracts/exercise-history.ts`, appended)

```ts
/** A4: one lift in History → Exercises. Free values only. */
export type LoggedExerciseListItemDto = {
  exerciseId: string;
  name: string;
  isArchived: boolean;
  /** Chooses the meta line (RD-A4-3). */
  kind: "loaded" | "machine" | "bodyweight";
  /** The latest workout date with a logged set of it (any status). */
  lastIso: string;
  /** The records' best set; for a machine, at `machine.gymId`. Null: none yet. */
  bestSet: { weightLbs: number | null; reps: number; dateIso: string } | null;
  /** Machines and cables only: the gym it was last trained at. */
  machine: {
    gymId: string | null;
    gymName: string | null;
    /** The stored GymExerciseBaseline value there; null when none. */
    workingWeightLbs: number | null;
  } | null;
  /** Its latest finished performance set a new best set (§4). */
  newBest: boolean;
  /** The exercise page in History, with `?gym=` for a machine. */
  historyHref: string;
};

export type LoggedExerciseListDto = {
  exercises: LoggedExerciseListItemDto[];
  /**
   * Pro only (RD-A4-4): the call tag per exercise id, the call of each
   * lift's most recent finished performance with a full prescription
   * (planned sets and target reps). A lift last trained in Wing-It, or added
   * to a planned workout, shows its latest planned performance's call.
   * Absent entirely on a Free account (no nulls, no per-row lock). No entry
   * for a lift with no planned performance, fewer finished planned
   * performances than MIN_QUALIFYING_SESSIONS, too little qualifying history
   * for the engine, or whose latest planned performance fell in a
   * scheduled-deload week. A plain hold is `"hold"` and renders no tag.
   */
  calls?: Record<string, "progress" | "hold" | "hold_flat" | "deload">;
  /**
   * Free only: set when at least one lift has MIN_QUALIFYING_SESSIONS
   * finished planned performances (Free data alone); one Pro note then ends
   * the list. Absent on Pro and when no lift could have a call.
   */
  locked?: Capability | null;
};
```

`calls` is built by `getExerciseListCalls(account, targets)` in `apps/web/src/lib/progression/` behind `progression_insights`: `listLoggedExercises` picks, per lift, its most recent finished performance with a full prescription (`planSnapshot`: planned sets and target reps) as the target, and only for lifts with at least `MIN_QUALIFYING_SESSIONS` finished planned performances (Free data; fewer can never yield a call). Each target is read through the gated occurrence reader (`getOccurrenceProgression`, two scoped queries), never an ungated builder (`gatherRows`, `describeScope`, `getExerciseProgression`); the gating guard test covers it. Tests: a Free account's list and `GET /history/exercises` raw body contain no `calls`; a scheduled deload week suppresses reactive deload tags exactly as the engine does; isolation.

`GET /api/mobile/v1/history/exercises` returns `LoggedExerciseListDto` through the standard pipeline (bearer token, version header, 401, 403 suspended, error shape). The static `history/exercises` segment takes precedence over `history/[loggedSessionId]` in both the route handlers and the web pages.

### 6.3 Shared helpers (`packages/shared/src/progression/logged-exercise-list.ts`)

Pure, tested in the web unit project:

- `loggedExerciseMeta(item, today)`: the row's meta line in the design's words ("Best 180 × 8 · last Dec 3", "130 lb at Northside · last Nov 30", "Best 140 × 10 at Northside · last Nov 30", "Most reps 12 · last Nov 28", "Last Dec 9").
- `filterLoggedExercises(items, query)`: case- and accent-insensitive substring match on the name; an empty query returns all.
- `sortLoggedExercises(items, "recent" | "az")`: stable; `az` uses `localeCompare` with `sensitivity: "base"`.
- `LOGGED_EXERCISES_COPY`: the empty, no-match, count line ("14 exercises · most recent first" / "· A to Z") and sort labels.

### 6.4 Optional fields on existing reads (additive within v1)

| Read | Field | Built by | Meaning |
|---|---|---|---|
| `HistoryWeekDto` (`GET /history`, web `getHistoryWeek`) | `rowFacts?: Record<string, HistoryRowFactsDto>` keyed by `loggedSessionId` | `getHistoryWeek` | `{ gymName: string \| null; workingSetCount: number; newBest: boolean }` for each workout in the week (planned, Wing-It, logged weeks). Today's `WeekDayDto` is not changed. |
| `LoggedWorkoutDetailDto.exercises[]` (`GET /history/{id}`, web `getLoggedWorkoutDetail`, both summaries) | `newBestSet?: { loggedSetId: string; weightLbs: number \| null; reps: number; previousBest: { weightLbs: number \| null; reps: number; dateIso: string } }` | `getLoggedWorkoutDetail` | Present only on a finished workout's exercise that set a new best set; `loggedSetId` is the set the composer opens. |
| `SessionSummaryDto` (`GET /plan`, web plan overview) | `plannedSetCount?: number` | the plan view builder | The sum of the session's planned sets, for "Mon · 4 exercises · 12 sets". |

- `workingSetCount` counts working sets (`splitWorkingSets`), never extras, so it matches the summary's count.
- `newBest` and `newBestSet` share one helper, `newBestSetsFor(account, loggedSessionIds, tx?)` in `logged-exercise-list.ts`: one scoped read of the earlier finished performances of the exercises involved (bounded by the week or the workout), then `strengthFactsOf`, `recordPopulation`, `bestRecordSet` and `isNewBest`. A scheduled-deload week's workout never sets a new best (it holds no record sets).
- An older app ignores the new fields. A newer app on an older server reads their absence as "unknown" and shows the row without them (§9).

### 6.5 Changed: `exerciseHistoryHref` (`apps/web/src/lib/progression/history-href.ts`)

Returns `/history/exercises/{id}` (with `?gym=` for a machine). The Plan library's exercise detail keeps linking `/exercises/{id}`. Both routes render one page component (§7.2). The iPhone parses only `?gym=` from `historyHref` (`spotlightScope`), so the path change is compatible with every installed app. A3's Spotlight footer and every goal link follow automatically.

### 6.6 Unchanged reads used in new places

- `GET /this-week` and web `getThisWeek` feed the Plan → Change this week sheet (the shipped `ScheduleMove` / skip writes, unchanged).
- `GET /me/social` gives the Profile & privacy row its subtitle; `GET /me/plan` and `billingCopy` the Plan row's label.
- `GET /exercises/{id}/history` (gated, unchanged) feeds the exercise page on iPhone, including the Weight and Reps trend points it already returns.

## 7. Web

### 7.1 Primitives (`apps/web/src/components/layered/`)

New: `grouped-list.tsx` (`GroupedList`, `Row` with icon tile, subtitle, value, chevron or external mark, `selected`, `tone`), `segmented-control.tsx` (tablist for in-page state, or links for URL segments), `record-tile.tsx` (value, caption, `locked`), `new-best-tag.tsx` (record pair with `trophy`). `GoalCard` is extracted from `components/today/today-goals.tsx` into `components/goals/goal-card.tsx` and reused on Today and Goals. `UpgradeNote` is restyled to the boards' tinted note (RD-A4-28). Each is added to `/design-system` in both themes.

### 7.2 Routes and files

| Route | Change |
|---|---|
| `/history` | Layered header, `SegmentedControl` links (Workouts · Calendar · Exercises), week section label with ‹ › capsules, `DateColumnRow` rows using `rowFacts`, Earlier blocks as a grouped list. At ≥1024 `data-wide-page` and two panes: the week list (380) and the most recent finished workout of the week (`WorkoutRecord`), or the "Choose a workout" placeholder. |
| `/history?view=calendar` | Restyle of `history-calendar.tsx` only. |
| `/history/exercises` (new) | `LoggedExerciseList` client island (search, sort menu) over `listLoggedExercises`. At ≥1024 two panes with the first row's exercise page. |
| `/history/exercises/[exerciseId]` (new) | The exercise page (`ExerciseHistoryPage`, extracted from `/exercises/[id]/page.tsx`) with `?gym=`; at ≥1024 the list pane on the left with the row selected. |
| `/history/[loggedSessionId]` | `WorkoutRecord` (restyled cards, New best set tag, "Make a progress card" to `/cards/set/{loggedSetId}?from=workout`, exercise names to `exerciseHistoryHref`). At ≥1024 the record's week list on the left. |
| `/history/[id]/edit` | Restyle only. |
| `/exercises/[id]` | Renders `ExerciseHistoryPage`, one column (max 960), tiles four across at ≥1024. Back link to the library unchanged. |
| `/exercises`, `/exercises/new`, `/gyms`, `/gyms/new` | Restyle only (design §7 P3, P4). |
| `/plan` | Sessions with icon tiles and `plannedSetCount`; **Change this week** row opening `ChangeThisWeekDialog` (bottom sheet under 768, centred dialog above) that wraps the shipped `ThisWeekStrip` controls with `getThisWeek` data; **Open a shared workout** row in the Plan Library section (the text link above the block card goes); two columns at ≥1024. |
| `/plan/[id]`, sessions, add, details, new, clone, import start | Restyle only; the import review keeps its layout and takes tokens. |
| `/goals`, `/goals/[goalId]`, `/goals/history`, `/goals/new`, `/goals/new/[exerciseId]` | `GoalCard` list (two columns at ≥1024), calm reached card, detail with a 104 ring; forms restyled. |
| `/settings` | The grouped list (design §9 S1) with Appearance inline; Take a tour row keeps `data-tour-anchor="settings-replay"`; Export row keeps the shipped download and its states; Privacy Policy to `/privacy`; Admin group for allowlisted admins only (server-checked, as today). The Profile form, Privacy form, Tour section and the duplicate Shared workouts section leave the page. |
| `/settings/account` (new) | The shipped `ProfileForm` (name, username, email and verify nudge, time zone; one Save) with `id="time-zone"` on the zone field. |
| `/settings/privacy` (new) | The shipped `PrivacyForm`. A client effect on `/settings` replaces `#profile-privacy` with `/settings/privacy`; A2's Edit profile link points at the new route. |
| `/settings/billing` | YOUR PLAN card, the shipped Subscribe and Manage billing controls, lists in a side column at ≥1024. Copy from `billingCopy`, unchanged. |
| `/log/[id]/summary` | New best set card per lift with `newBestSet`, opening `/cards/set/{loggedSetId}`; lift names link to the exercise page. |
| `/cards/*`, `/share`, `/share/[code]`, `/shared`, `/shared/[id]` | Restyle only; `/shared` gains the "Open a link or code" row (to `/share`). |

## 8. iPhone

### 8.1 Primitives (`apps/mobile/src/ui/`)

`GroupedList` gains an `icon` tile prop and an `external` trailing mark; `RecordTile`, `NewBestTag` and `DateColumnRow` are new; `goals/GoalCard.tsx` is extracted from Today's goal card (keeping `growWithText` and the stack at ≥1.35, RD-A3-32). Every screen below moves to the Layered `Text` roles (`variant`), replacing the older `size`/`weight` props, and `SectionHeader` to `SectionLabel`.

### 8.2 Routes and screens

| Route / screen | Change |
|---|---|
| `history/index` (`HistoryScreen`, `HistoryFrame`) | Title "History" without the eyebrow; header search capsule; `SegmentedControl` Workouts · Calendar · Exercises (view store gains `exercises`; `?view=exercises` selects it); week rows with `DateColumnRow` and `rowFacts`. |
| `HistoryExercisesView` (new, in `history/`) | `useLoggedExercises()` (`GET /history/exercises`, query key `["history","exercises"]`), search field, sort action sheet, rows. Invalidated with the history keys after a set write or Edit workout save. |
| `history/exercise-history/[exerciseId]` (new route) | `ExerciseHistoryScreen` in the History stack. The Spotlight's card and "All exercises ›" use the History stack (`/history/exercise-history/{id}?scope=`, `/history?view=exercises`). Existing Plan, Goals, You and root routes stay. |
| `history/[loggedSessionId]` | Unchanged route; the exercise page's session rows push it within the History stack. |
| `ExerciseHistoryScreen` | Name block (`title2`), gym pill opening an action sheet, Next time panel, `ProNote`, `RecordTile` grid, `TrendCard` with e1RM · Weight · Reps (locked segments for Free; Reps only for bodyweight), Sessions, Goals, ABOUT section; nav title is the exercise name (truncated) instead of "History". |
| `LoggedWorkoutScreen` | Exercise names link to the exercise page; New best set tag and "Make a progress card" (to `/progress-card?kind=set&id={loggedSetId}`). |
| `workout/SummaryScreen` | New best set card(s) and "Make a progress card" (the set picker for the workout, as the web's `/cards/workout/{id}`); lift names link to the exercise page. |
| `plan/index` (`PlanScreen`) | Sessions with icon tiles and `plannedSetCount`; Change this week row; Open a shared workout row under Plan Library. |
| `plan/this-week` (new, form sheet) | `WeekStrip`, `DayPreview` and `useWeekChanges` from `today/WeekSchedule.tsx`, fed by `useThisWeek()`; Swap day and Skip workout keep their shipped confirmations and failures. |
| Library, exercise detail, Gyms | Restyle only. |
| `goals/index`, `[goalId]`, `history`, `new` | `GoalCard` list, calm `GoalReachedCard`, 104 ring on detail; forms restyled. |
| `more/index` (You) | Keeps the profile card, Friends & sharing, the owner note, the Help and gear buttons. Moves out: What's New, Take a tour, Send feedback, Get help, Sign out, About, Diagnostics. The gear button gets the `more-settings` tour anchor. |
| `more/settings` | The grouped list (design §9 S1): Account details, Profile & privacy (`/more/profile-social`), Time zone (pushes Account details), Plan & access, Appearance, What's New, Take a tour, Help & guides (`/more/help`), Send feedback, Export, Privacy Policy, About, Diagnostics (non-production builds), build footer, Sign out (shipped alert), Delete account. |
| `more/plan` (`PlanAccessScreen`) | Layered YOUR PLAN card and lists; no price or link. |
| Progress card, share, send, open share, shared inbox, shared preview | Restyle only; `InvitationsScreen` keeps its two segments and "More ways to share". |

### 8.3 Icon map additions (`packages/shared/src/design/icons.ts`)

`accountDetails` user / person.crop.circle, `profilePrivacy` shield-check / checkmark.shield, `timeZone` clock / clock, `planAccess` badge-check / checkmark.seal, `appearance` palette / paintpalette, `tour` compass / safari, `export` download / square.and.arrow.down, `privacyPolicy` file-text / doc.text, `about` info / info.circle, `diagnostics` activity / waveform.path.ecg, `signOut` log-out / rectangle.portrait.and.arrow.right, `deleteAccount` trash-2 / trash, `sort` arrow-up-down / arrow.up.arrow.down, `openShared` download / square.and.arrow.down.on.square, `external` external-link / arrow.up.right.square. The A1 map test verifies the Lucide names resolve; the SF names are checked on the simulator by the visual review (unverified until then).

## 9. Backward compatibility, OTA and build impact

- Every API change is an optional field or a new endpoint; no response loses or renames a field. Installed builds (1.0.0 (4), (5)) never call `/history/exercises` and ignore the new fields.
- A new app on an older server: `/history/exercises` answering 404 shows the segment's failed state with Retry ("Exercises aren't available yet. Update later or try again."); missing `rowFacts`, `newBestSet` and `plannedSetCount` hide their bits.
- No native module, font, permission or `app.config.ts` change; icons are SF Symbols already in iOS. iPhone ships by staging OTA on the current development build.
- The web keeps every URL; `/exercises/[id]` and `/settings#profile-privacy` still land correctly.

## 10. Authorization and privacy

- Every new read takes the acting `Account` from `requireAccount()` (web) or the verified bearer token (API) and runs on `account.db`. Another account's exercise, workout or set ids are not-found, never forbidden.
- `listLoggedExercises` and `newBestSetsFor` return Free values only; no Pro value can leak through them. Pro values on the exercise page still come only from the gated `getExerciseHistory`; the ungated-builder guard (`progression-gate-guards.test.ts`) covers the new module and route.
- Sharing and cards: no change to `snapshot.ts`, `cardLines` or `social-access.ts`. A shared preview renders only snapshot fields; a card renders only the lines the lifter switched on and never the words best, record or PR.

## 11. Shared words

New and changed words live in `packages/shared` so both clients say the same thing: `LOGGED_EXERCISES_COPY` (§6.3), `HISTORY_SEGMENTS` (`Workouts`, `Calendar`, `Exercises`), `NEW_BEST_COPY` ("New best", "New best set", "Your best was {set} on {date}", "Make a progress card"), `SETTINGS_ROWS` (titles, subtitles and the groups' order), `CHANGE_THIS_WEEK_COPY` ("Change this week", "Swap a day or skip a workout", "This week", "Changes apply to this week only."). Shipped words elsewhere are reused verbatim.

## 12. User guidance

- **Tour** (`packages/shared/src/tour/content.ts`): the `history` body becomes "Every workout you log is kept here, week by week, with a calendar and every lift's records under Exercises. Open a day to see what you lifted or correct a set." The web `page-history` target moves to the History title; `settings-replay` stays on the Take a tour row. The native `settings` step anchors on You's gear button (`more-settings`, "the Settings button"); its `where` stays "You". No step added or removed.
- **What's New** (`packages/shared/src/release-notes/entries.ts`): one entry, "Every lift in History": "History now has an Exercises tab: every lift you've logged, with its best set, records and trend. A new best set shows in History and on your workout summary, with a shortcut to make a progress card."
- **Help:** none here; A5 writes the articles named in design §19.

## 13. Testing

**Shared unit** (`apps/web/tests/unit/`): `loggedExerciseMeta` for each kind and the no-best case; filter (case, accents, empty); sort (recent ties, A–Z); `SETTINGS_ROWS` order with Delete account last; the icon map test with the new entries.

**Integration** (`apps/web/tests/integration/`, against overload-dev):

- `history-exercises.int.test.ts`: archived exercise listed and marked; in-progress-only lift shows "Last" with no best; Wing-It and added exercises included; scheduled-deload sets excluded from best and new best; machine best and working weight per last gym, another gym's baseline untouched and unread; bodyweight most reps; new best true only when strictly better than every earlier finished performance in scope, false for a first performance; editing a past set changes the list on the next read (no stored value).
- `history-row-facts.int.test.ts`: gym name (with the pre-9x fallback), working-set count excluding extras, `newBest` per workout; `newBestSet.loggedSetId` is the best set of that exercise in that workout and `previousBest` the prior best.
- `mobile-history-exercises.int.test.ts`: the endpoint's 200 shape, 401, 403 suspended, 426 below the minimum version; Free and Pro accounts get identical bodies (no Pro value present).
- **Isolation** (`isolation/exercise-history.int.test.ts`, `isolation/logging.int.test.ts`, `isolation/mobile-api.int.test.ts`): a second account's list never contains the first account's lifts, custom exercises, gyms, dates or new-best flags; `rowFacts` and `newBestSet` never mention another account's sets; the new route is in `tests/support/mobile-endpoints.ts`. `coverage.ts` notes the new read paths.
- The ungated-builder guard and the account-isolation guards stay green with the new module.

**Web components** (`apps/web/tests/unit/*.test.tsx`): segments as links with `aria-current`; list search and sort; desktop selection marks `aria-current`; locked record tiles say "Part of Pro" and render no number; Free trend locks e1RM and Weight; Settings groups and Admin hidden for non-admins; Change this week dialog opens the shipped controls.

**iPhone** (`apps/mobile/tests/`): History segments and `?view=exercises`; Exercises list search, sort, empty, failed and 404 states; exercise page segments (Pro, Free locked, bodyweight); Spotlight links into the History stack; workout record exercise link and New best set button; summary card entry; Plan rows and the this-week sheet; Settings rows and their routes; You no longer lists the moved rows; tour flow with the `more-settings` anchor.

**Visual** (`overload-visual-review` on every UI ticket): the A1 gallery baselines (`apps/web/e2e/visual/__screenshots__/design-system.spec.ts/gallery-{390,768,1024,1440}-{light,dark}.png`) are regenerated with the new primitives in the same pull request. App screens are compared, light and dark, at 390, 768 and 1440 on the web and on the iPhone simulator, against the references in §14, using a dev test account (`npm run dev:test-account`, Pro and `--access free`). There is no authenticated screenshot harness, so app-screen baselines are reviewed, not committed (A3 precedent); simulator checks the run cannot perform are reported as unverified.

## 14. Visual acceptance references

From `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/`: `p3p-history-*`, `p3p-historyEx-*`, `p3p-exercise-*`, `p3e-freeExercise-*`, `p3w-dHistory-*`, `p3p-plan-*`, `p3x-rings-*`, `p3t-todayScroll-*`, `p3s-settings-*`, `p3e-access-*`, `p3e-dBilling-*`, `p3e-entStates-*`, `p3t-summary-*`, plus `preview.tsx` here. The deviations recorded in design.md §16 are the only accepted differences.

## 15. Slicing (reviewable PRs into a feature branch, then `staging`)

1. **History and Exercises** (largest): shared helpers and words; `listLoggedExercises`, `newBestSetsFor`, `rowFacts`, `newBestSet`; the endpoint, registry and isolation tests; web primitives (`GroupedList`, `SegmentedControl`, `RecordTile`, `NewBestTag`) and gallery baselines; web `/history*`, `/exercises/[id]` sharing the page; iPhone History segments, Exercises view, History-stack exercise page, trend segments, workout record link and New best; Spotlight links. Can be split into 1a (server, API, shared) and 1b (both clients) if review size demands.
2. **Plan and Training resources:** `plannedSetCount`, Change this week (web dialog, iPhone sheet), Open a shared workout, web block and session pages, Exercises library and Gyms on both clients.
3. **Goals:** `GoalCard` extraction, Goals root, detail, history and forms on both clients.
4. **Settings and Plan & access / Plan & Billing:** web `/settings` split and routes, the iPhone Settings list and the rows moved from You, icon map entries, Plan & access and Plan & Billing.
5. **Progress cards and sharing:** the summary New best set card and the iPhone summary entry, composer and sharing restyles, `/shared` Open a link or code.
6. **Guidance:** tour body and anchors, the What's New entry (with `overload-onboarding`).

Each PR runs lint, typecheck, format, unit, the integration suite where it touches the server, the build, and `overload-visual-review`; iPhone changes are published to the staging OTA channel for the owner's device check.

## 16. Acceptance criteria

1. History shows Workouts · Calendar · Exercises on both clients; Workouts reads one week at a time with gym, working-set count and New best on finished rows, and no tag for a plain Done.
2. History → Exercises lists every logged lift (archived included, marked), most recent first, searchable, sortable A–Z, with the meta lines in design §6 H3; Pro rows carry the call tag (RD-A4-4), Free rows none.
3. Choosing a lift opens the exercise page in the History stack (iPhone) or at `/history/exercises/[id]` (web, two panes at ≥1024 with the row selected).
4. The Spotlight's "All exercises ›" opens History → Exercises and its card opens the exercise page in History on both clients.
5. The exercise page shows Next time, the Pro note, the four record tiles, the trend with e1RM · Weight · Reps (Free: Reps, with e1RM and Weight locked), Sessions, Goals and About; a Free account's responses contain no Pro value (verified by the API test).
6. A finished workout that set a new best set shows the tag in History, on the workout record and on both summaries, with "Make a progress card" opening the composer for that set; the card never says best.
7. The iPhone summary offers Make a progress card.
8. Plan shows Change this week (opening the shipped week controls, changing this week only) and Open a shared workout on both clients; sessions show their planned set count.
9. Goals shows GoalCards with one-line rings on both clients; "No performance recorded yet" shows "—", never 0%; rings grow and the card stacks at accessibility sizes.
10. Settings is the grouped list on both clients, Delete account apart and last; the iPhone rows named in RD-A4-16 live in Settings and no longer on You; the web profile, privacy and time zone forms save as before from their new pages.
11. Plan & access on iPhone shows no price, link or purchase path.
12. Shared previews show exactly the snapshot (no weights, reps, RIR, dates, gyms or records); sharing behaviour is unchanged.
13. Every screen passes `overload-visual-review` in light and dark at the listed widths, with no glow (OD-15), token-only styling and mapped icons.
14. No migration, no stored derived value, and every isolation and gating test is green.

## 17. Explicit non-goals

Help articles and "?" capsules (A5); a global search; new card templates or card fields; any change to share snapshots, social rules, billing, prices or entitlements; a native build.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-A4-1 | History's segments are Workouts · Calendar · Exercises on both clients ("List" becomes Workouts); the web's Exercises segment is its own URL. | Architecture §3.1 History row and §5 item 4; `p3p-history-*`. |
| RD-A4-2 | History → Exercises is backed by a new owner-only scoped read and `GET /history/exercises`; no migration. | Architecture §4 "Exercise records and trend: History → Exercises (New entry)" and its no-migration rule for A4; CLAUDE.md computed on read. |
| RD-A4-3 | List meta lines: best set for loaded lifts, the stored working weight at the last gym for machines (else the best set there), most reps for bodyweight, the last date always. | The board's rows draw best set and machine weight; the records' best-set rule (RD-A3-30); baselines are read, never recomputed (CLAUDE.md). |
| RD-A4-4 | Pro rows in History → Exercises carry the call tag the boards draw: the call of the lift's most recent finished performance with a full prescription (planned sets and target reps), so a lift last trained in Wing-It (or added to a planned workout) shows its latest planned occurrence's call. It is read through a new gated batch read `getExerciseListCalls(account, …)` in `lib/progression` that requires `progression_insights`, reads each target through the gated occurrence reader, and is never an ungated builder. Only lifts with at least `MIN_QUALIFYING_SESSIONS` finished planned performances are targets. Free gets no field (not nulls with a lock per row); one Pro note ends the list only when some lift is a target, judged from Free data alone, so the note never stands in for missing data. Wing-It-only lifts, insufficient history and a latest planned performance in a scheduled-deload week: no tag. | OD-2 (approved board detail `p3p-historyEx-*`, `p3w-dHistory-*`); CLAUDE.md Free/Pro and gated-read rules; the data per account is small (CLAUDE.md derived values). Amended 2026-12-09 at review: the first draft left the tags out, which deviated from an approved board. Refined 2026-12-09 at independent review of #486: the call target needs a full prescription, and the Free note needs a lift with enough planned history. |
| RD-A4-5 | Search and the Recent / A–Z sort run on the client over the whole list. | CLAUDE.md: the data per account is small; no search service. |
| RD-A4-6 | History stacks weeks newest first in one continuous scroll (the boards), loading each earlier week on demand through the existing one-week read (`getHistoryWeek` / `GET /history/week`); no new API. The preview's ‹ › capsules are superseded. | OD-2 (board detail); CLAUDE.md "reads one week at a time" is satisfied per load. Amended 2026-12-09 at review. |
| RD-A4-7 | Week-row facts arrive as an optional `rowFacts` map on `HistoryWeekDto`; `WeekDayDto` (shared with Today) is untouched. | The mobile API additive rule; Today's reads stay as they are. |
| RD-A4-8 | "New best" in History, the workout record and the summaries uses the RD-A3-30 rule per exercise and scope, finished workouts only, and is Free. | RD-A3-30; A3 Spotlight rule 2 is Free; CLAUDE.md "one formula". |
| RD-A4-9 | The exercise page's trend has e1RM · Weight · Reps segments on both clients; Free sees Reps with the others locked; bodyweight lifts show Reps only. | Web parity (shipped tabs); the iPhone read already returns the points; the gates are unchanged (`e1rm_trends`). |
| RD-A4-10 | Records are four tiles (Best set, Best e1RM, Heaviest, Rep records as a count with its load range) and "All rep records ›" for the full table. | `p3p-exercise-*` tiles; a single "rep record" tile would repeat the best set (the best set is always the rep record at its load). |
| RD-A4-11 | The exercise page lives at `/history/exercises/[id]` and stays at `/exercises/[id]`, one component; `exerciseHistoryHref` returns the History URL. | Architecture §4 ("History → Exercises; also Plan → Exercises"); installed apps parse only `?gym=`. |
| RD-A4-12 | Plan gains Change this week (a sheet over the shipped week controls, `GET /this-week` / `getThisWeek`) and Open a shared workout; no title-row share capsule. | Architecture §3.1 Plan row, §4 Swap day row and §5 item 9; A4b RD-19 and RD-A3-24 for the capsule. |
| RD-A4-13 | History's header search capsule opens Exercises with the field focused; there is no global search. | `p3p-history-*` draws the capsule; Help search is A5's; no search service (CLAUDE.md). |
| RD-A4-14 | Goals uses `GoalCard` with one-line rings on the Goals tab on both clients, extracted from Today's goal card. | Contract §5.2, `p3x-rings-*`, RD-A3-32. |
| RD-A4-15 | The Goal reached card is calm (surface, an accent check, no tint). | OD-15 and the boards' cards; the shipped tint predates Layered. |
| RD-A4-16 | iPhone Settings takes What's New, Take a tour, Send feedback, Get help (as Help & guides), Sign out, About and Diagnostics from You; You keeps the profile card, Friends & sharing and the owner note. | Architecture §4 "Moves" (What's New, Sign out to Settings); `p3s-settings-*`; Phase B redesigns You. |
| RD-A4-17 | The web `/settings` becomes the grouped list with `/settings/account` and `/settings/privacy`; Appearance stays inline; the duplicate Shared workouts section is removed (it stays on `/shared`). | `p3s-settings-*`; one place per feature (architecture §4). |
| RD-A4-18 | The Time zone row opens Account details, where the zone is edited and saved with the profile as shipped. | One write path (the shipped profile form and `PUT /me/profile`); no new save behaviour. |
| RD-A4-19 | The web Settings gains a Privacy Policy row (to `/privacy`). | Parity with iPhone Settings (OVE-265). |
| RD-A4-20 | Admin stays a web-only row for allowlisted admins in its own group, server-checked. | CLAUDE.md admin boundary; A2. |
| RD-A4-21 | Plan & access and Plan & Billing are restyled only; no price, link or purchase path on iPhone; the board's Questions block is not built. | OD-11, CLAUDE.md "no purchase flow in the app"; help content is A5. |
| RD-A4-22 | A new best set opens the composer for that set from the workout record and both summaries, and the iPhone summary gains Make a progress card; the card itself never says best. | Architecture §4 "Progress cards: also from the workout summary and a new best set"; RD-A3-17's unbuilt summary card; Pitch 28 card words. |
| RD-A4-23 | The new best set reaches the clients as an optional `newBestSet` on the workout record's exercises, with the set id and the previous best. | Additive API rule; the composer needs a set id; one helper for History and the record. |
| RD-A4-24 | Sharing is restyled only; previews show exactly the snapshot and the sender's display name and username. | CLAUDE.md product boundaries; `overload-design-system` social privacy rules; pitch §6. |
| RD-A4-25 | The desktop list and detail keep one URL per item (`/history/[id]`, `/history/exercises/[id]`), rendering the list pane at ≥1024; the index routes default the detail to the most recent item. | Architecture §3.5; shareable, back-button-safe URLs (design §12). |
| RD-A4-26 | The A1 gallery baselines are regenerated with the new primitives; app screens are reviewed against the boards with `overload-visual-review`, not committed as baselines. | No authenticated screenshot harness exists; A3 precedent. |
| RD-A4-27 | New icon map entries (§8.3) are JavaScript only. | `overload-design-system` native-build implications; OTA-safe. |
| RD-A4-28 | The Pro note takes the boards' tinted treatment (accentSoft and accentEdge) over contract §5.1's `surfaceRaised` note. | OD-2: an approved reference wins on a visual detail; `p3e-entStates-*`, `p3e-freeExercise-*`. |
| RD-A4-29 | The native tour's settings step anchors on You's gear button, the History step's body names Exercises, and no step is added. | `overload-onboarding`; the native tour targets tab roots, and Take a tour leaves the You root. |
| RD-A4-30 | Sessions on Plan show their planned set count through an optional `plannedSetCount`. | `p3p-plan-*`; additive API rule. |
| RD-A4-31 | Calendar, Edit workout, the composer and the share screens change only in styling; their behaviour and words are kept. | Pitch §2 "restyle real content"; their behaviour is owned by Pitches 26, WCR, 28 and 27. |
| RD-A4-32 | Six pull requests as in §15, History first. | Pitch §2 appetite; History carries the server work the others reuse. |
| RD-A4-33 | Change this week's "Train today" moves the workout only. The web then opens the shipped start flow (`/log/start`); the iPhone closes the sheet and opens Today, where Start asks for the gym. Neither starts a workout without the lifter. Resume and View workout close the iPhone sheet before opening, so a workout never opens inside the modal. | No duplicate start flow on iPhone; review of #487 |
| RD-A4-34 | The Change this week row stays visible while a missed day is unanswered, and the sheet gives the reason (as Today does); it hides only when no workout this week can change. It always acts on the current week, whichever week the Plan view shows. | One explanation instead of a vanishing row; the server refuses changes anyway (missed-day rules); review of #487 |
| RD-A4-35 | The GoalCard keeps Today's A3 anatomy on both tabs: the target at `headline` (not design §4's `title2`) and no trailing chevron (the preview draws one); the whole card is one link. | OD-2: `p3x-rings-*` and `p3t-todayScroll-*` draw the target at Today's size with no chevron, and one extracted component serves Today and Goals (RD-A4-14); OVE-356 |
| RD-A4-36 | The calm Goal reached card shows the lift, target, gym and the shipped "Already reached" note, without the preview's "Reached Dec 4" line. | `GoalReachedDto` carries no reached date; adding one is an API change outside slice 3, and design G1 lists the shipped card's contents; OVE-356 |
| RD-A4-37 | The goal detail's 104 ring grows at most 1.35× with the text (its label capped with it, so "86%" stays on one line); only the GoalCard's 56 ring grows with the text and stacks. | A 104 ring at font scale 3.1 would be 322 pt on a 390 pt screen; RD-A3-32 is about the card; OVE-356 |
| RD-A4-38 | Goals gains `goalReached` (circle-check / checkmark.circle) and `archive` (archive / archivebox) in the icon map, the icons the shipped goal screens already drew; Share achievement on the web takes the map's `share` (share-2). | `overload-design-system`: no icon outside the map; JavaScript only (RD-A4-27); OVE-356 |
| RD-A4-39 | iPhone Take a tour (now in Settings) goes back to You's root (`router.dismissTo("/more")`) and starts the tour there, only when Settings sits directly on You's root; the refusal alert says "Then open Take a tour in Settings."; the native tour guard allows exactly that one `dismissTo`. The `settings` step anchors on You's gear (`more-settings`, "the Settings button"), replacing `more-tour`. | RD-A4-29: the native tour runs from tab roots and never pops a stack the lifter left open (21k RD-5); Settings is the screen the lifter chose to leave; OVE-357 |
| RD-A4-40 | Icon map additions for S1 and S2: the §8.3 list, with `deleteAccount` on Lucide `trash` (the installed Lucide keeps `trash-2` only as an alias, and the map test requires canonical names), plus `admin` (shield / shield) for the web Admin row and `included` (check / checkmark) for the plan lists' checks. | `overload-design-system`: no icon outside the map; JavaScript only (RD-A4-27); OVE-357 |
| RD-A4-41 | The web Appearance row keeps the shipped radio group (System · Light · Dark, arrow keys, the choice tracker and its revert) drawn as the segmented control; under 640 px the control wraps under the title. | Behaviour unchanged (RD-A4-17 restyle); one row at 390 px cannot fit the title and three segments; OVE-357 |
| RD-A4-42 | Web Plan & Billing keeps the shipped Subscribe buttons ("Monthly — $4.99/mo", "Annual — $39.99/yr", then the disclosure and Continue to checkout) and the shipped Free and Pro plan cards (name, price, Current, their lines), restyled: "Your plan" inside the card, the verify-email note its own card under it, the plan cards in a 360 side column from 1024 with checks and dividers. The board's "Pro adds" / "Free always includes" wording is not adopted. | RD-A4-21 restyle only; design §9 S2 "unified feature lists (A6)" are out of scope; OVE-357 |
| RD-A4-43 | iPhone Account details reads "Name and email" (the board's subtitle) instead of the address; Time zone shows the zone's city and opens Account details; Profile & privacy shows "Hidden from search · Workouts from friends" (short forms of the shipped choices), with no subtitle when the read fails. Take a tour carries the board's chevron on both clients. | `p3s-settings-*` (OD-2); design §9 S1 States; OVE-357 |
| RD-A4-44 | Web `Row` gains `external`, `tone`, `disabled` and `data` props (additive; existing rows render unchanged), so the A1 gallery baselines are not regenerated in this slice. | No visual change to any gallery state; RD-A4-26; OVE-357 |
| RD-A4-45 | Icon map additions for slice 5, the icons the shipped composer and share screens already drew: `copyLink` (copy / doc.on.doc), `shareLink` (link / link; it replaces the web's `link-2` on the unavailable share), `changeMedia` (refresh-cw / arrow.triangle.2.circlepath), `adjustMedia` (crop / crop), `trimVideo` (scissors / scissors), `video` (film / film), `resetMedia` (rotate-ccw / arrow.counterclockwise). The web composer's Share takes the map's `share` (share-2). The Adjust panel's Flip keeps its shipped icon (its Lucide name is only an alias, so the map test cannot hold it). | `overload-design-system`: no icon outside the map; JavaScript only (RD-A4-27); OVE-358 |
| RD-A4-46 | The composer keeps its template choosers (web: three radio tiles with live mini renders; iPhone: the swipe pager with dots) and its detail chips (switch-role toggles), restyled with the Layered chip (raised pill with an edge; chosen is `accentSoft` with `accentEdge` and `accentText`; disabled turns secondary, never a fade). The preview's Classic · Spotlight · Panel segmented control and switch rows are not adopted. | RD-A4-31: behaviour and words are kept, and the pager and tiles are Pitch 28 behaviour (R4, RD-67); no board draws the composer (design §10); OVE-358 |
| RD-A4-47 | The summary's New best set card (both clients) opens the composer for that set (web `/cards/set/{id}`, whose back link is the set picker as shipped; iPhone `progress-card?kind=set`). The iPhone summary's own Make a progress card opens the set picker for the workout (`kind=workout`), only when the workout has a set, like the web's; its lift names open the exercise page over the workout (`/exercise-history/{id}` with the gym scope). The preview's Share workout button on the iPhone summary is not added (spec §8.2 lists only the card entries). The card's figure uses the Spotlight's figure role (web 44/48 semibold, iPhone `display`) instead of the board's 40 bold, because Geist weights stop at 600. | Spec §8.2 and design §10; one figure role with A3's Spotlight; OVE-358 |
| RD-A4-48 | The web Shared inbox shows Pending and Earlier as two labelled sections (Earlier is no longer collapsed) and gains More ways to share with one row, Open a link or code (`/share`); Links you've shared stays inside Shared by me on the web. Its words ("More ways to share", "Open a link or code", its subtitle, "Links you've shared") move into `SHARE_COPY` for both clients. A link share's preview still names no sender: the snapshot read carries none, and adding one would be a new cross-account read; an invitation keeps its shipped From line. | Design §11; RD-A4-24 (exactly the snapshot); CLAUDE.md product boundaries; OVE-358 |
| RD-A4-49 | The New best set card (web `components/history/new-best-set-card.tsx`, iPhone `history/NewBestSetCard.tsx`) composes gallery primitives already in `/design-system` (`LayeredCard`, `NewBestTag`, the secondary button); it is not added to the gallery in this slice, so the A1 gallery baselines are not regenerated (no screenshot run here). | RD-A4-26 and RD-A4-44 precedent; design §15 names `NewBestTag` / `NewBestCard`; OVE-358 |
| RD-A4-50 | Guidance (§12): the `history` body takes the §12 words on both clients (recorded in design §19 "Tour steps changed", which the web copy test reads); `page-history` already sits on the History title (slice 1), and `settings-replay` (web Take a tour row) and `more-settings` (iPhone gear) stay. The iPhone `settings` words become "Your profile and friends live here in You, and Settings is behind this gear. Open Take a tour in Settings to see this again any time."; `where` stays "You". No step added or removed; the What's New entry is not significant. | `overload-onboarding`: a step says what its control does and is updated in the change that leaves it stale; since RD-A4-39 the step points at the gear and Take a tour is no longer on You, and the words now match the refusal alert ("Then open Take a tour in Settings."); design §19 ("one entry, not the modal"); OVE-359 |

## Open Questions

None. (The first draft's question about call tags in History → Exercises is resolved in RD-A4-4, amended, by following the approved boards.)

## Future considerations

- A History search across workouts (names, gyms, dates) if lifters ask for it.
- A committed authenticated visual harness so app screens can carry Playwright baselines.
