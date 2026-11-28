---
version: 1.0.0
status: approved
author: Claude (autonomous run, 2026-11-28)
last_updated: 2026-11-28
pitch_reference: docs/pitches/mvp-5c-native-and-sharing/26-history-calendar/pitch.md
design_reference: docs/pitches/mvp-5c-native-and-sharing/26-history-calendar/design.md
preview_reference: docs/pitches/mvp-5c-native-and-sharing/26-history-calendar/preview.tsx
prd_reference: docs/planning/prd.md
architecture_reference: docs/planning/architecture.md
linear_issue: Pitch 26 — History Calendar milestone (tickets listed in runbook §1)
---

# History Calendar — Technical Specification

## 1. Summary

History Calendar adds a month view to History on the web and the iPhone. It is a **projection of the existing History weeks**: for a month, the server builds every History week that touches the month with the same builders `getHistoryWeek` uses, flattens each week into per-date entries, and keeps the dates inside the month. A date therefore holds exactly the rows the History list shows for it, with the same names, states, and logged-workout ids, by construction.

Nothing is stored and nothing is written. There is no migration, no new table, and no new rule for skips, missed days, or schedules. The month read loads the active block's schedule context once, ranges every other query to the month's weeks, and never reads the account's whole history.

"Working" means: a lifter opens History → Calendar on either client, sees this month, pages to any month back to their first logged day, selects a date, sees that date's planned, Wing-It, skipped, and cardio entries, and opens any logged workout in the existing detail — and the same date in the list shows the same entries.

## 2. Problem

- The app cannot yet show a month of training at a glance: History pages one week at a time.
- The app cannot yet put "planned", "done", "Wing-It", and "skipped" side by side on a date without implying the plan was fulfilled.
- The iPhone app has no month view and no endpoint for one.

## 3. Scope and non-scope

**In scope.** A month read (`getHistoryMonth`) and its shared contract; shared pure month helpers (month math, grid, day marks, spoken labels, state words); one additive mobile endpoint `GET /api/mobile/v1/history/calendar?month=YYYY-MM`; the web List/Calendar switch, calendar view, and the detail page's back link from the calendar; the native List/Calendar switch and calendar view; cache invalidation on the phone; tests (parity, timezone, isolation, read-only, compatibility); a dev test-account profile for the owner checks; a release note.

**Out of scope.** Everything in pitch §8. Specifically: no write from the calendar (no logging, editing, or moving workouts or cardio), no change to `getWeekSchedule` states, missed-day detection, skip or shift rules, or OVE-239's wording; no counts, streaks, or adherence; no year view; no tour step.

## 4. Core concepts

| Concept | Description |
| --- | --- |
| History week | The existing unit: seven days anchored on the active block's start weekday (Monday with no active block). A week inside the active block is the plan's week (`getWeekSchedule` + that week's Wing-It workouts); any other week shows only what was logged. Unchanged. |
| History month | `YYYY-MM` in the account's calendar. Its dates are 1…n of that month (leap years by the calendar). |
| Calendar entry | One row the History list shows for a date: a workout (planned occurrence or logged workout, `kind` planned or wing_it) or a cardio occurrence. Carries the list's name, state, and `loggedSessionId`. Derived on read, never stored. |
| Day mark | A presentation summary of an entry (workout, wing_it, in_progress, planned, skipped, cardio, or none). Pure function of the entry, in the shared package. |
| Month bounds | Earliest month = month of the earliest of (first logged workout's `scheduledFor`, first cardio log's `scheduledFor`, active block start). Latest month = month of the later of (account today, active block's last day). The same sources as the week bounds. |

Invariants:

- A month entry exists **only if** the History week containing that date lists it. Tested as equality (§10).
- A date's entries are ordered as the list orders them: planned occurrences, then Wing-It workouts, then cardio.
- A Wing-It entry never changes a planned entry's state; a planned entry's state comes only from `getWeekSchedule` (RD-7).

## 5. States

No new states. The calendar reads the existing ones.

| Source | Values | Calendar treatment |
| --- | --- | --- |
| Active-block day (`WeekDayState`) | `upcoming`, `in_progress`, `complete`, `skipped`, `shifted` | mark per design §3; word from the shared label map |
| Logged workout outside the active block | `complete`, `in_progress` | same |
| Wing-It workout | `complete`, `in_progress` (a Wing-It workout with no saved set is not listed, as today) | wing_it mark when complete, in_progress ring otherwise |
| Active-block cardio (`CardioState`) | `complete`, `pending`, `upcoming`, `missed` | cardio mark only when `complete` |
| Logged cardio outside the active block | complete | cardio mark |

A past active-block day with nothing logged is `upcoming`, the list's existing state (OVE-239 open). The calendar does not reinterpret it.

## 6. Data model

**No change.** No migration, no new owned model, no stored derived value. The read uses `Mesocycle`, `Session`, `MissedDayResolution`, `ScheduleMove`, `LoggedSession` (incl. `kind`, `gymId`), `LoggedExercise` (gym, set count), `PlannedCardio`, `CardioLog`, all through `account.db`.

| Derived field | Stored? | Computed from |
| --- | --- | --- |
| entry state | no | existing week builders |
| entry `gymName` | no | Wing-It: the session's gym; planned: the first logged exercise's gym (as the detail shows) |
| entry `exerciseCount` | no | logged exercises with at least one set |
| day marks, spoken label | no | shared pure functions of the entries |

## 7. Server modules

### 7.1 Shared, pure (`packages/shared/src/history/`)

- `month.ts`: `parseMonth(raw) → "YYYY-MM" | null`, `monthOf(iso)`, `addMonths(month, n)`, `monthDays(month) → iso[]`, `monthLabel(month) → "November 2026"`, `monthGrid(month) → (iso | null)[][]` (Monday-first, rows of 7), `dateHeading(iso) → "Friday, November 27"`.
- `calendar.ts`: `HISTORY_STATE_LABEL` (the list's words, now shared by both lists and both calendars), `CARDIO_STATE_LABEL`, `entryMark(entry)`, `dayMarks(entries) → { marks: DayMarkKind[] (≤3), more: boolean }`, `dayAccessibilityLabel(iso, entries)`, `defaultSelectedDate(month, days, todayIso)`, `isOpenable(entry)`.
- `calendar-entries.ts`: `weekEntriesByDate(view: HistoryWeekView) → Map<iso, CalendarEntry[]>` — the one flattening of a History week, used by the server's month read and by the parity tests. Mirrors the list grouping (web `groupByDay`, native `historyRows`).

The shared package stays framework-free and reads no environment.

### 7.2 `apps/web/src/lib/logging/history-week.ts` (refactor, behavior-preserving)

- Extract `historyFrame(account)`: today, active block, anchor weekday, this week, min/max week, active last week, earliest date, `hasAnyHistory`. `getHistoryWeek` uses it unchanged.
- Split `loggedWeek` into `loadLoggedRange(account, from, to)` (the same three ranged queries) and a pure `buildLoggedWeek(rows, weekStart, weekEnd)`; split `wingItWeek` the same way. `getHistoryWeek` calls load + build for one week, so its output is byte-identical.

### 7.3 `apps/web/src/lib/logging/queries.ts` and `src/lib/cardio/queries.ts` (refactor, behavior-preserving)

- `getActiveWeeks(account, weeks: number[])`: one `activeContext`, one logged-session index, one cardio load (planned once; logs ranged to the requested weeks' span), then per week the exact body of `getWeekScheduleWithSessions` (pure `effectiveWeekSchedule` + `weekDayState` + `cardioWeekEntries` over that week's logs). `getWeekScheduleWithSessions` becomes `getActiveWeeks(account, [week])`.
- `getCardioWeek` becomes a call into the shared multi-week loader with one week; its query filters are unchanged.

### 7.4 `apps/web/src/lib/logging/history-month.ts` (new, read-only)

```ts
export async function getHistoryMonth(
  account: Account,
  requested?: string | null,
): Promise<HistoryMonthDto>;
```

1. `historyFrame(account)`; resolve `requested` with `parseMonth`, default this month, clamp into [earliest, latest].
2. Weeks: `weekStartFor(firstOfMonth, anchor)` … `weekStartFor(lastOfMonth, anchor)` (4–6 weeks).
3. Active-block weeks → `getActiveWeeks` + that span's Wing-It rows; other weeks → one `loadLoggedRange` over their span, then `buildLoggedWeek` per week on the rows whose `scheduledFor` (cardio `scheduledFor`, move `authoredOn`) falls in that week.
4. `weekEntriesByDate` per week; keep dates in the month.
5. One enrichment query for the month's logged-session ids (`gymName`, `exerciseCount`). It only adds context; ids, names, and states are the week builders'.

Query budget: constant in history size — about 12 queries per month whatever the account's history length, all ranged or aggregated. No per-entry query (no N+1).

### 7.5 Mobile API (`apps/web/src/lib/api/mobile/workouts.ts`, `src/app/api/mobile/v1/history/calendar/route.ts`)

`readHistoryMonth(account, month)` → `getHistoryMonth`. The route is a `mobileRoute` GET (token, version gate, suspension, rate limit, error envelope). The static segment `calendar` takes precedence over `history/[loggedSessionId]`; a non-UUID id was already a 404, so no existing request changes meaning.

## 8. Mobile API contract (additive)

| | |
| --- | --- |
| Method / path | `GET /api/mobile/v1/history/calendar?month=YYYY-MM` |
| Auth | bearer token (account from the token), 401 / 403 `account_suspended` / 426 as every route |
| Capability | Free (none) |
| Query | `month` optional; missing or malformed → this month (as `?week=`); out of range → clamped |
| Retry | read-only, safe |
| Response | `HistoryMonthDto` (below), 200 |

```ts
export type CalendarEntryDto =
  | {
      type: "workout";
      /** The list's logged-workout id; null for a planned day with nothing logged. */
      loggedSessionId: string | null;
      sessionName: string;
      kind: "planned" | "wing_it";
      state: WeekDayState; // a logged workout outside the block: complete | in_progress
      blockName: string | null; // null for Wing-It
      gymName: string | null;
      exerciseCount: number | null; // null when nothing is logged
    }
  | {
      type: "cardio";
      cardioLogId: string | null;
      activity: string;
      durationMin: number;
      state: CardioState; // complete | pending | upcoming | missed
    };

export type HistoryCalendarDayDto = {
  dateIso: string;
  entries: CalendarEntryDto[];
};

export type HistoryMonthDto = {
  month: string; // "2026-11"
  monthLabel: string; // "November 2026"
  todayIso: string; // the account's today
  thisMonth: string;
  isThisMonth: boolean;
  prevMonth: string | null;
  nextMonth: string | null;
  /** Every date of the month, in order. */
  days: HistoryCalendarDayDto[];
  /** False when nothing has ever been logged and there is no active block. */
  hasAnyHistory: boolean;
};
```

**Compatibility.** No existing route, field, or meaning changes. TestFlight 1.0.0 (2) never calls the new route. The refactors in §7.2–7.3 are covered by the existing history, schedule, cardio, and mobile suites plus a byte-equality test of `GET /history` answers before and after (§10). `minimumVersion` is unchanged.

## 9. UI integration

Binding visual contract: `preview.tsx` (web) and design §15 (iPhone).

### Web

| Screen | Data | Actions |
| --- | --- | --- |
| `/history` (List, default) | `getHistoryWeek` (unchanged) | switch to Calendar: `/history?view=calendar&month={monthOf(week.weekStart)}` |
| `/history?view=calendar&month&date` | `getHistoryMonth(account, month)` in the server component | ‹ › links (`month`), This month, select date (client), open a row (`/history/{id}?from=calendar&month=…&date=…`) |
| `/history/{id}` | unchanged | back link: with `from=calendar` and a valid `month`/`date`, `/history?view=calendar&month=…&date=…`; otherwise `/history?week={date}` as today |

`HistoryCalendar` (`src/components/history/history-calendar.tsx`) is a client island: it receives the server-built `HistoryMonthDto` as props and owns only the selected date and keyboard focus (roving tab stop, arrows, Home/End, PageUp/PageDown via `router.push` to the prev/next month link). Selection writes `date` with `window.history.replaceState` (Next keeps `useSearchParams` in sync). It fetches nothing and calls no server action (RD-17).

### iPhone

| Screen | Endpoint |
| --- | --- |
| H1 History, List | `GET /history?week=` (unchanged) |
| H1 History, Calendar | `GET /history/calendar?month=` (`useHistoryMonth`, key `["history-month", month ?? "current"]`, `placeholderData` keeps the shown month while the next loads) |
| H2 logged workout | `GET /history/{id}` (unchanged) |

The view is a module-level store (persists while the app runs). Every place that marks `["history-week"]` stale or refetches it also covers `["history-month"]` (`markTrainingStale`, `invalidateTraining`, `applyConfirmedCompletion` (cancel + invalidate, no shape edit), `refreshWorkout`, the cardio invalidation). `useRefetchWhenFocused` on the month key refetches a stale month when History is shown again, so a workout finished elsewhere appears on return.

### User guidance

Release note `2026-11-28-history-calendar` (provisional date; re-dated at Production release), "History calendar", not significant, internal, placed at the top above the published Wing-It note. No tour step (RD-20).

## 10. Testing strategy

**Integration (`tests/integration/history-calendar.int.test.ts`):**
- Parity: for scenario accounts (active block with completes, an in-progress day, a skip, a shift, a moved day (OVE-240), Wing-It beside a planned day, two Wing-It on one date, cardio done/missed, an archived earlier block, a gap month, a draft block), every date of each month equals `weekEntriesByDate(getHistoryWeek(date).view)` for that date — ids, names, states, order.
- Every completed workout in the list appears on its date in the month, and its id opens `getLoggedWorkoutDetail` with the same date.
- Status: Wing-It complete + planned upcoming on one date; skipped + Wing-It; two complete workouts one date; in-progress; rest day (no entries); future planned days up to the block's last month.
- Navigation: bounds (prev null at the earliest month, next null at the latest), clamping, malformed month → this month, year rollover (Dec → Jan), an earlier block's month, empty gap month, no history (`hasAnyHistory` false).
- Timezone: an account in `Pacific/Kiritimati` (UTC+14) and one in `Pacific/Pago_Pago` (UTC−11) with a server clock near midnight UTC: `todayIso`, the default month, and the month bounds follow the account's day; a workout's date is its stored `scheduledFor` on both clients; a month containing a US DST change; February 2028 (29 days).
- Read-only: a full month read leaves every owned table's rows and `updated_at` unchanged (snapshot before/after).
- Query budget: the number of queries for a month is the same for an account with 1 week and one with 40 weeks of history.
- Refactor equality: `getHistoryWeek` and `getWeekSchedule` answers for the scenario accounts equal those computed by a copy of the pre-refactor algorithm (frozen expected outputs).

**Isolation (`tests/integration/isolation/mobile-api.int.test.ts`, registry):** `GET /history/calendar` in the endpoint registry; the account matrix (401, 403, 426); B's months contain none of A's markers (names, ids, gyms, cardio), on A's own months; A reads its own; B's `hasAnyHistory` false. Isolation of `getHistoryMonth` directly in `tests/integration/isolation/logging.int.test.ts`.

**Mobile API (`tests/integration/mobile-history-calendar.int.test.ts`):** shape, query handling, `days.length` = days in month, compatibility: `GET /history` and `GET /history/{id}` answers unchanged.

**Shared unit (`tests/unit/history-calendar.test.ts`, web unit project):** month math (leap years, rollovers, invalid input), grid (months starting Monday/Sunday, 4/5/6 rows), marks for every state, the "+" overflow, spoken labels, default selection, openable rule.

**Web unit (jsdom):** the switch's `aria-current`; the grid's roles, `aria-selected`, single tab stop; arrow/Home/End/PageUp/PageDown; selection updates the panel and the URL; openable rows link with `from=calendar`; empty date, empty month, nothing selected; detail back link with and without `from`.

**Web accessibility audit:** axe (if available in the repo's toolchain; otherwise Playwright's accessibility snapshot) on the calendar page in the browser check.

**Mobile unit:** `HistoryCalendarView` (marks, labels, selected trait, tap → selection and haptic, open row → `router.push` H2, padding cells not accessible), switch persistence, month header bounds/disabled arrows, loading/moving/error/empty states, the cache keys covered by every invalidation path, and a legacy test that the 1.0.0 (2) list code renders unchanged answers.

**Unverified by the run:** simulator and physical iPhone (owner checks), VoiceOver and Dynamic Type on a device.

## 11. Acceptance criteria

- [ ] History on the web and the iPhone has a List/Calendar switch; the list is unchanged.
- [ ] The calendar shows one month, Monday-first, with prev/next bounded by the first logged month and the later of this month or the active block's last month, and a This month control.
- [ ] Every date's entries equal the History list's entries for that date (ids, names, states, order).
- [ ] A completed Wing-It workout and a planned workout on the same date are separate entries; the planned one keeps its own state.
- [ ] Selecting a date lists every entry; a logged workout opens the existing detail; back returns to the same month and date.
- [ ] Earlier blocks' months are reachable and their workouts open.
- [ ] Dates follow the account's timezone and stored workout dates, identically on both clients.
- [ ] Color is never the only signal: marks have shapes, cells have spoken labels, selection has a trait/attribute.
- [ ] Reading the calendar writes nothing; isolation holds for the new endpoint.
- [ ] Free on every plan; no migration; no native dependency (runtime fingerprint unchanged).

## 12. Explicit non-goals

- ❌ Creating, editing, moving, or deleting workouts or cardio from the calendar. **Deferred / not planned.**
- ❌ Streaks, adherence, consistency scores, heatmaps, monthly stats. **Permanent** (pitch §8, Brief).
- ❌ Calendar sync or feeds, reminders, notifications. **Deferred** (later pitches).
- ❌ New missed-day, skip, or schedule rules; renaming "Upcoming" (OVE-239). **Out of this pitch.**

## Resolved Decisions

Owner pre-resolved (run prompt of 2026-11-28): **RD-1** both clients together; **RD-2** calendar supplements the list; **RD-3** one month at a time with prev/next and This month, full retained history; **RD-4** Free; **RD-5** existing authoritative states only; **RD-6** multiple activities per date stay distinct; **RD-7** Wing-It never completes a planned workout; **RD-8** read-only, nothing stored; **RD-9** the existing detail; **RD-10** account-timezone dates, identical on both clients; **RD-11** accessible status, not color alone; **RD-12** no engagement scoring; **RD-13** no calendar editing; **RD-14** additive versioned API, 1.0.0 (2) compatible; **RD-15** staging only. *Owner.*

Decided in this run:

- **RD-16 The month is a projection of History weeks.** Built by the week builders and flattened by one shared function, so the calendar and the list agree by construction (pitch DoD "the calendar and the list agree"). A separate month query would be a second definition of a History day. *Pitch §4.7; CLAUDE.md "one training model".*
- **RD-17 Web calendar is a client island over server data.** Selection and roving focus need client state; the island receives the server's DTO, fetches nothing, and calls no action, so the server-first rule holds. Month changes are server navigations. *CLAUDE.md data access (islands only), design §8.*
- **RD-18 Monday-first grid on every account.** History's default week starts Monday; the active block's anchor weekday varies and would move the grid's columns between blocks. A date still belongs to its own History week for its entries. *Codebase pattern (`getHistoryWeek` default).*
- **RD-19 Same words as the list.** `HISTORY_STATE_LABEL` moves to the shared package and both lists and both calendars use it; "Upcoming" on a past unlogged day stays until OVE-239 is decided. *Pitch 21h RD-3; OVE-239.*
- **RD-20 No tour step; release note only, not significant.** The History step still describes the screen, and the TestFlight build's tour is untouched. *overload-onboarding; Pitch 25 RD-30 precedent.*
- **RD-21 Upcoming planned days are shown to the active block's last month.** History's forward bound already reaches the block's last week; the calendar uses the same horizon (pitch Q9). *Codebase pattern.*
- **RD-22 Planned-but-unlogged cardio has no mark.** It appears in the day panel with its word; marking it would crowd cells (pitch risk 9.7) and it is not one of the pitch's day states. *Design §3.*
- **RD-23 Cardio in the calendar is read-only.** Correcting or logging cardio stays in the list (RD-13). *Owner RD-13.*
- **RD-24 "Done workout" mark uses `foreground`, not the progress color.** The status colors are reserved for progression tags. *overload-ui-design.*
- **RD-25 Enrichment is context only.** `gymName` and `exerciseCount` come from one extra query over the month's logged ids and never change an entry's identity or state. *Pitch §4.5.*
- **RD-26 Phone cache key `history-month`, separate from `history-week`.** `applyConfirmedCompletion` rewrites `history-week` answers by shape; a month answer must not be rewritten by a week function, so it is cancelled and marked stale instead. *Codebase (mobile `training.ts`).*
- **RD-27 Default selection.** This month → today; another month → its latest date with an entry; none → nothing selected. *Design Screen 2.*

Decided after the independent review of the feature branch (no blocking finding):

- **RD-28 The address is the selected date's truth on the web.** The island starts from `?date=` (`useSearchParams`), then the server's prop, so a restored page keeps the date even if it was rendered before the selection. *Review #1.*
- **RD-29 The date button is the gridcell.** `role="gridcell"` and `aria-selected` sit on the focusable button (allowed by ARIA in HTML), so the selected state is announced on the focused element. *Review #2; design Screen 2.*
- **RD-30 Keyboard month changes keep focus in the grid.** PageUp/PageDown set a one-shot session flag; the next month's grid focuses its tab stop when it mounts. A click also moves the tab stop (Safari does not focus buttons on click). *Review #2, #3.*
- **RD-31 Untrusted query values never crash or echo.** `parseMonth` accepts only a string; a repeated `month`/`date` parameter is treated as absent. *Review #4.*
- **RD-32 A month's entries are appended per date, never overwritten.** A date belongs to one History week today; appending keeps the "no entry silently vanishes" guarantee from resting on that. *Review #5.*
- **RD-33 Instance-unique ids.** `cacheComponents` keeps recently visited routes alive but hidden, so two calendars can share the document; the month and day headings use `useId`. *Found in the browser check.*
- **Not changed (review #6):** with a future-start active block and nothing logged, the earliest month is the block's first month, so "This month" lands there. The week list does the same today ("This week"); the two views keep agreeing, and changing both is outside this pitch.

## Open Questions

None blocking. OVE-239 ("Not logged" for a past unlogged planned day) remains the owner's; the shared label map makes that one change for all four surfaces.

## 13. Future considerations

A year view or week-range jumps could reuse `getHistoryMonth`. If OVE-239 adds a "not logged" state, the calendar picks it up through `WeekDayState` and the shared label map.
