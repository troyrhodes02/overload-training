# Overload 2.0 · A6 — Entitlement & Accessibility (spec)

**Version:** 0.1 (draft, 2026-12-09)
**Status:** Design, preview and spec in review. No implementation yet. Production promotion is part of Overload 2.0 and needs separate owner approval.
**Linear:** OVE-368 (these documents). Implementation issues are created from §16 when the slice is scheduled.
**Pitch:** [pitch.md](pitch.md). **Design:** [design.md](design.md). **UI preview:** [preview.tsx](preview.tsx) (the visual contract; read it before any UI ticket).
**Program:**

- [../README.md](../README.md) (OD-2, OD-6, OD-11, OD-15, RD-5, RD-8);
- [../phase-3-architecture.md](../phase-3-architecture.md) §9 and §13;
- the A1 contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md) §2.4, §4, §5, §8.2, §9 and §11.

**Client scope:** both (web phone, tablet and desktop; the feature lists on public `/pricing` and `/welcome`; iPhone).
**Capabilities:** none new. A6 presents the existing gates:

- `progression_insights`, `e1rm_trends`, `exercise_history_intelligence` and `plan_import` are unchanged.
- Every accessibility change is Free.

**Migrations:** none. **Billing:** no change to Stripe, prices, the free-Pro period, checkout, the portal, the webhook, `isCheckoutEnabled` or any environment variable. **Server rules:** none of these change:

- `computeEntitlement`;
- `PLAN_CAPABILITIES`;
- the `gate*` functions;
- `requireCapability`;
- `entitlementFor`.

**Mobile API:** unchanged (no field added, removed or renamed). **Native build:** none. Every iPhone change is JavaScript and ships by staging OTA; the Expo fingerprint is unchanged.

## 1. Summary

A6 makes Free and Pro read and look the same everywhere, and makes "we couldn't check your plan" a real state.

- **One source of words.**
  - `packages/shared/src/entitlements/copy.ts` holds every Pro note, lock line and plan-check line.
  - `packages/shared/src/billing/features.ts` holds the Free and Pro lists, in the approved boards' words.
  - Both clients and the public pricing pages read them.
- **One Pro note and one lock line.**
  - The note is tinted, with sparkles, explains, and can be dismissed.
  - The lock line is quiet and withholds.
- **Fail-closed by construction.**
  - When the web cannot resolve the plan, a page renders through the same Free-content path it already has (the "core" or "skip progression" reads). It shows one neutral line instead of falling to the error page.
  - When an iPhone insight read fails, the app shows no cached Pro value.
  - Unknown never reads as Free.
- **Accessibility to the A1 contract** on both clients: keyboard, focus, Reduce Motion, Reduce Transparency, Increase Contrast, announcements, Dynamic Type and targets.
- **Tests** render every entitlement state on every affected surface. They prove a Free account never sees a Pro value and unknown never shows a plan word.

## 2. Problem

See [pitch.md](pitch.md) §1. In short:

- the same lock looks and reads differently across surfaces and clients;
- six feature lists disagree;
- a failed plan check on the web takes Today, the workout (and with it Free logging), the summary, History → Exercises, the exercise page, Plan and Plan & Billing to the generic error page;
- the iPhone hides a failed calls read in silence and keeps cached Pro values after a failed refresh;
- the web's focus ring is below 3:1 and disappears in forced colors;
- motion, transparency, contrast, announcements and Dynamic Type are incomplete on both clients.

## 3. Scope and non-scope

**In scope:**

- design.md §5 to §13 on both clients;
- the shared modules in §7;
- the web mechanics in §8 and the iPhone mechanics in §9;
- the accessibility fixes in §10;
- the tests and baselines in §15;
- `dev-test-account --access trial` (§14).

**Not in scope** (pitch §4):

- any server entitlement rule, capability, price, Stripe object or billing configuration;
- the iPhone trial notice (deferred by 21j);
- restyling `/pricing`, `/welcome` or the landing page (D);
- token value changes;
- B, C and D.

## 4. Inventory

### 4.1 Free and Pro surfaces

Capability abbreviations:

- `PI` = `progression_insights`
- `E1` = `e1rm_trends`
- `EH` = `exercise_history_intelligence`
- `IM` = `plan_import`

| # | Surface | Client | Capability | Free state today | Failure / loading today | Gap |
|---|---|---|---|---|---|---|
| 1 | Today workout card | web | PI | `UpgradeNote` inline `today-plan` (`components/today/workout-card.tsx:174`): divider and muted text, no icon, no tint | `getTodayView` awaits the entitlement in `Promise.all` (`lib/views/today.ts:107`). A throw fails all of Today to `app/(app)/error.tsx` | Form; fail-closed |
| 2 | Today calls | iPhone | PI | `ProNote` `today-plan` (`TODAY_PRO_NOTE`, `today/today-calls.ts:44`) | `todayCalls` returns null on error or paused (`today-calls.ts:23`). No calls, and nothing said | Silent failure; words local |
| 3 | Progress Spotlight | web | PI, E1 | Locked line with **Sparkles** on `surfaceRaised` (`components/today/spotlight.tsx:125`) | Own read failure: "Progress isn't available right now." with Retry. Plan check failure: Today fails (row 1) | Icon (boards draw a lock) |
| 4 | Progress Spotlight | iPhone | PI, E1 | Locked line with sparkles (`today/Spotlight.tsx:336`) | `SpotlightFailed` with Retry | Icon |
| 5 | Today finished / summary | web | PI | `UpgradeNote` inline `day-complete` (`app/(app)/page.tsx:104`, `log/[loggedSessionId]/summary/page.tsx:129`) | Summary awaits the entitlement. A throw fails the page | Form; fail-closed |
| 6 | Summary | iPhone | PI | `ProNote` `SUMMARY_PRO_NOTE` (`workout/insight-model.ts:173`) | "Couldn't load next-time calls." with Retry (`workout/summary-model.ts:71`) | Words local |
| 7 | Workout exercise card | web | PI | `UpgradeNote` inline `exercise-card` (`components/logging/exercise-card.tsx:608`) | `getWorkoutView` resolves the entitlement before the calls (`lib/views/workout.ts:45`). A throw fails the workout, **blocking Free logging** | Fail-closed (critical); form |
| 8 | Workout exercise card | iPhone | PI | `ProNote` `CARD_PRO_NOTE` (`insight-model.ts:169`) | `InsightBlock`: skeleton while loading. "Couldn't load the call for this lift." with Retry on error or paused, even with a cached answer (21g RD-6). Logging is unaffected (core and full split) | Words local |
| 9 | History → Exercises | web | PI | Block `UpgradeNote` with `LOGGED_EXERCISES_COPY` title and body (`components/history/logged-exercise-list.tsx`) | `listLoggedExercises` awaits the entitlement (`app/(app)/history/exercises/page.tsx:25`). A throw fails the page | Fail-closed |
| 10 | History → Exercises | iPhone | PI | `ProNote` with the shared words (`history/HistoryExercisesView.tsx:283`) | Load error state | None (words already shared) |
| 11 | Exercise page note | web | PI, E1, EH | Block note, title "Strength insights are part of Pro". Message: "…smarter progression recommendations…" (`components/exercises/history/exercise-history-page.tsx:266`) | Exercise history read awaits the entitlement. A throw fails the page | Words differ from iPhone and the board |
| 12 | Exercise page note | iPhone | PI, E1, EH | `ProNote` `HISTORY_PRO_NOTE` (`exercise-history/ExerciseHistoryScreen.tsx:55`) | `keepPreviousData` with a stale banner ("Can't reach Overload. Showing what was last loaded.", `:328`). **Cached Pro records, trends and calls stay visible** | Stale Pro after a failure |
| 13 | Record tiles | both | E1, EH | Lock and "Part of Pro" (`components/layered/record-tile.tsx`, `ui/RecordTile.tsx`). Locked is inferred from `bestE1rm === null` / `repRecords === null` (`exercise-records.tsx:80`, `exercise-history/history-model.ts`) | — | Correct only from a resolved read; unpinned |
| 14 | Trend segments | both | E1 | Locked segment. Web words "{tab} trends are part of Pro." (`exercise-trend.tsx:164`); iPhone "The e1RM and weight trends are part of Pro." (`history-model.ts:346`) | — | Words differ |
| 15 | Plan → import entry | web | IM | Plain line with a lock: "Importing a written plan is part of Pro. Explore Pro" (`components/plan/import-entry.tsx:36`) | `ImportEntry` is async and resolves the entitlement. A throw fails Plan | Form; fail-closed |
| 16 | `/plan/import` | web | IM | Gate card "Importing a plan is part of Pro" (`app/(app)/plan/import/page.tsx:51`) | Throw fails the page | Words; fail-closed |
| 17 | Plan & Billing | web | — | Plan cards with local FREE and PRO bullets (`components/billing/plan-billing.tsx`). PRO says "recommendations" and omits import | `getBillingScreen` has no catch (`app/(app)/settings/billing/page.tsx`). Error page | Lists; fail-closed |
| 18 | Plan & access | iPhone | — | `planSections` from `proHighlights({client:"app"})` and the local `FREE_ALWAYS` (`account/plan-model.ts`) | `LoadErrorState` with no data. **With cached data after a failed refetch, the cached label stays** (`account/PlanAccessScreen.tsx:29`) | Lists; stale label |
| 19 | Settings plan row | web | — | Short label | `getBillingScreen(account).catch(() => null)`: the row shows no value | None |
| 20 | Settings plan row | iPhone | — | `billingCopy(...).shortLabel` from `me` | "—" (`app/(tabs)/more/settings.tsx:47`) | Minor |
| 21 | `/pricing`, `/welcome` | public web | — | `FREE_FEATURES` (8) and `PRO_FEATURES` (4) (`lib/marketing/copy.ts`) | Static | A seventh list source |
| 22 | Trial notice | web | — | `proHighlights` lines (`lib/billing/trial-notice.ts`) | `getTrialNotice` catches | List source |
| 23 | Help `free-and-pro`, `check-your-plan` | both | — | Prose lists (`packages/shared/src/help/articles/account.ts`) | Static | Unchecked against the lists |

**Production today** (architecture §9): the free-Pro period is on, billing is off and plan import is off. Every Production account shows "Pro — included for everyone", and no lock appears. A6's Free states are therefore checked on staging with a Free test account (§14).

### 4.2 Contrast (computed from `packages/shared/src/design/tokens.ts` with `design/contrast.ts`)

| Pair | Light | Dark | Rule | Result |
|---|---|---|---|---|
| `text` on `accentSoft` over `surface` / `canvas` | 16.63 / 14.75 | 14.02 / 15.84 | 4.5 | Pass, untested today |
| `textSecondary` on `accentSoft` over `surface` / `canvas` / `surfaceRaised` | 5.62 / 4.99 / 5.22 | 6.07 / 6.86 / 5.32 | 4.5 | Pass, untested today |
| `accentText` on `accentSoft` over `surface` / `canvas` / `surfaceRaised` | 5.79 / 5.14 / 5.38 | 5.69 / 6.43 / 4.99 | 4.5 | Pass ("Explore Pro" in the note), untested |
| `accentText` on `surfaceInset` | 5.65 | 5.17 | 4.5 | Pass, untested |
| `attention` on `canvas` | 4.58 | — | 4.5 | Pass (marginal), untested |
| `ring` at 50% (shipped focus) on `canvas` / `surface` / `surfaceRaised` | 2.17 / 2.27 / 2.22 | 1.82 / 1.83 / 1.75 | 3 | **Fail** |
| `ring` at full on `canvas` / `surface` / `surfaceRaised` | 4.82 / 5.46 / 5.04 | 4.14 / 3.75 / 3.29 | 3 | Pass |
| `ring` at full on `surfaceInset` | 4.73 | 2.93 | 3 | Dark below. The 2 px offset places the outline on the parent, never on an inset field |
| `accentEdge` (current set, selected row, note ring, focused field) on `surface` / `canvas` / `surfaceRaised` | 2.27 / 2.17 / 2.22 | 2.85 / 2.91 / 2.73 | 3 where it carries meaning alone | **Fail** where it is the only cue |
| `inputEdge` on `surface` / `surfaceRaised` | 3.53 / 3.26 | 4.09 / 3.59 | 3 | Pass |
| `edge`, `edgeStrong`, `cardRing` on surfaces | ≈1.2–1.5 | ≈1.2–1.5 | decorative | Exempt (never the only cue) |
| `deloadSegment` on `surfaceRaised` | 2.25 | — | 3 | Exempt (contract §2.4: the week segments are also said in text) |
| Increase Contrast `textSecondary` on `surfaceRaised` | 6.59 (from 5.84) | 6.81 (from 6.19) | 4.5 | Pass |

### 4.3 Accessibility gaps

**Web** (paths under `apps/web/src/`):

| Gap | Where | Fix (§10) |
|---|---|---|
| No skip link; `main` has no id or tabIndex | `components/shell/app-shell.tsx:72`; the public frame `components/marketing/marketing-frame.tsx` | Skip link, `main#main` |
| Nested `main` | `components/plan/import/source-intake.tsx:224` | `div` |
| No global focus rule; `outline-ring/50` only | `app/globals.css` (`@layer base`) | One `:focus-visible` outline |
| Shadcn focus is `ring-[3px] ring-ring/50` with no offset (fails 3:1, lost in forced colors) | `components/ui/{sheet,switch,radio-group,select,textarea,toggle,tabs,badge,button,input}.tsx`; dialog close uses `focus:` | Use the base rule |
| 69 places use `outline-none` with a shadow ring | across `components/` | Remove `outline-none` where the base rule applies |
| About 70 raw links with no focus style | including `components/shell/app-nav.tsx`, `components/shell/tab-bar.tsx` | Base rule covers them |
| Set-editor inputs show focus only with a 1 px border | `components/logging/exercise-card.tsx` (the inline set editor) | Base rule |
| Overlay animations ignore Reduce Motion | `components/ui/{dialog,sheet,alert-dialog,popover,dropdown-menu,select}.tsx` | `motion-reduce:` fade |
| Skeleton pulse ignores Reduce Motion (46 users) | `components/ui/skeleton.tsx` | `motion-reduce:animate-none` |
| Card paging animation | `components/logging/workout-runner.tsx:378` | Crossfade under Reduce Motion |
| Seven hand-rolled blur bars | `app/(app)/exercises/page.tsx:51`, `app/(app)/gyms/page.tsx:75`, `components/plan/plan-bits.tsx:31`, `components/plan/import/source-intake.tsx:400`, `components/plan/import/import-flow.tsx:539`, `components/history/workout-editor.tsx:521`, `components/marketing/marketing-frame.tsx:18` | `glass` utility |
| No `prefers-contrast` or forced-colors handling | `app/globals.css` | Increase Contrast block; outline focus |
| Unlabelled plan-import inputs | `components/plan/import/import-flow.tsx:739`, `:745`, `:1117`, `:1196`, `:1202` | Labels |
| Targets under 44 | `Button size="sm"` (≈55 uses); sidebar sub-links `min-h-9`; `layered/segmented-control.tsx` `min-h-9`; help chips `h-10`; `history/workout-editor.tsx:368,413`; `plan/imported-banner.tsx:30`; `cards/card-adjust.tsx:254`; the dialog ×; `sm:h-9` dialog buttons | 44 hit areas |
| Pages with no `h1` | `/log/start`, `/log/wing-it`, `logging/swap-picker.tsx:86`, `logging/change-exercise-picker.tsx:116`, the workout editor | Headings |
| `aria-current` inconsistent | `shell/app-nav.tsx:95-97` and `shell/tab-bar.tsx` | One helper |
| The workout title truncates | `logging/workout-runner.tsx:307` (and 13 other `truncate` uses) | Two lines before truncation |
| Error page is not Layered and has no heading | `app/(app)/error.tsx` | Restyle |
| No automated accessibility check | `e2e/` | axe (RD-A6-33) |

**iPhone** (paths under `apps/mobile/src/`):

| Gap | Where | Fix (§10) |
|---|---|---|
| Modals slide under Reduce Motion | `today/WeekSchedule.tsx:610-613`, `account/WhatsNewSheet.tsx:57-59`, `workout/EditWorkoutScreen.tsx:715-718`, `workout/AllExercisesSheet.tsx:42-45` (`help/HelpSheet.tsx:231` already fades) | Fade |
| `useReduceMotion` lives in the tour | `tour/TourOverlay.tsx:81` | Move to `ui/` |
| Swipe snap-back slides | `workout/card-swipe.ts:86-92` | Fade |
| Stack and modal transitions | `app-state/RootNavigator.tsx:51` | System behaviour; device check |
| Increase Contrast not read | `ui/ThemeProvider.tsx:34,53` | `isDarkerSystemColorsEnabled` |
| Bold Text not honoured | `ui/Text.tsx:60-63` | Optional: `isBoldTextEnabled` raises weights by one step (cut first) |
| Banner and field errors never announced on iOS | `ui/Banner.tsx:23-24`, `ui/TextField.tsx:100`, `today/WeekSchedule.tsx:708`, `plan/NewBlockScreen.tsx:189`, `exercise-history/TrendChart.tsx:228` | `announceForAccessibility` |
| A logged set is not announced | `workout/WorkoutScreen.tsx:606-625` | Announce |
| Group labels not read | `ui/SegmentedControl.tsx:31`, `ui/ChipGroup.tsx:79,88` | `tablist` / `tab`; chip group label |
| Ring may read its value twice | `ui/Ring.tsx:86-91` | One label |
| Dynamic Type truncation and overlap | `today/WeekSchedule.tsx:154-167` (day cells), `workout/ExerciseCard.tsx:1277-1288` (set numerals), `exercise-history/ExerciseHistoryScreen.tsx:592-608` (tiles two across), `workout/StepChip.tsx:84` (`numberOfLines`), `exercise-history/TrendChart.tsx` (axes) | Reflow |
| Targets | `account/DeleteAccountScreen.tsx:223-240` (≈20 pt links), `ui/SectionLabel.tsx:29-32` (≈40 pt), `today/WeekSchedule.tsx:102` (2 px gaps), `workout/ExerciseActionsRow.tsx:52` (4 px gap), `TrendChart` points overlap | 44 and 8 |

Already correct and kept:

- labels on controls;
- rings, the Spotlight's single link, day cells' spoken labels;
- locked tiles' spoken "part of Pro";
- `ProNote`'s 44 pt ×;
- the Previous and Next accessibility actions;
- `glassSolid` for app surfaces.

## 5. Core concepts

- **Resolved and unknown.**
  - The plan is *resolved* when the server computed the account's entitlement for this request.
  - It is *unknown* when that computation threw (web), or when the gated read that carries it failed or is paused (iPhone).
  - Unknown is not a `DisplayState` and never becomes one. No code maps unknown to `free`.
- **Withheld.** The server's `locked: Capability | null` on a gated DTO, set only when a Pro value was actually withheld (`lib/entitlements/gate.ts`). A note or lock is drawn only from it, or, for record tiles and segments, from a null Pro field inside a resolved read (RD-A6-6).
- **Sparkles explain; a lock withholds** (RD-A6-4).
  - The *Pro note* sits beside Free content and says what Pro adds there.
  - The *lock line*, locked tile and locked segment mark one withheld value.
- **One line per page.** A page in the unknown state shows one plan-check line, where its Pro part would be. The iPhone workout keeps its shipped per-card line, because each card's call is its own read.
- **Free content never waits on Pro.** Logging, history and every Free value render whether the plan is resolved, unknown, or the calls read failed.

## 6. The fail-closed definition

### 6.1 Rules

1. **Server enforcement is unchanged.** Every gated reader still calls `entitlementFor` and still throws if resolution throws. No reader catches and returns an ungated result. A6 adds catches only in the *view* layer (web pages and view builders). There, unknown leads to a path that computes no Pro value for display, or to the shipped gate with an empty capability set (RD-A6-9).
2. **Unknown shows:**
   - every Free part;
   - one plan-check line;
   - nothing else about the plan.
3. **Unknown never shows:**
   - a plan label ("Free", "Pro — …");
   - "You're on Free";
   - a lock, "part of Pro", the Pro note or "Explore Pro";
   - checkout, Subscribe, Manage billing or the trial notice;
   - a call, evidence, weight to try, e1RM, e1RM or weight trend, rep record or per-session call, whether from the server or from a client cache.
4. **A failed refresh on iPhone is unknown.** A cached Pro value is hidden once the latest read of it failed or is paused (RD-A6-12). The shipped 21g rule already does this for calls; A6 extends it to the exercise page and Plan & access.
5. **Retry re-runs the page's reads:**
   - web: `router.refresh()`;
   - iPhone: `refetch()`.
   It never changes anything on the server.

### 6.2 Words (`PLAN_CHECK_COPY`, RD-A6-8)

| Key | Words | Used |
|---|---|---|
| `title` | Couldn't check your plan. | Every page-level unknown state, both clients |
| `body` | Logging and your history work as usual. | Under the title |
| `retry` / `retrying` | Retry / Retrying… | The button |
| `workoutCalls` | Couldn't load the calls for this workout. | Web workout, Today and summary when the plan resolved but the calls read failed (RD-A6-10) |
| `todayCalls` | Couldn't load today's calls. | iPhone Today (RD-A6-13) |
| `insights` | Couldn't load your strength insights. | iPhone exercise page after a failed refresh |
| `card` | Couldn't load the call for this lift. | iPhone exercise card (shipped `CARD_INSIGHT_ERROR`, moved here) |
| `summary` | Couldn't load next-time calls. | iPhone summary (shipped `SUMMARY_CALLS_ERROR`, moved here) |

A test pins that no `PLAN_CHECK_COPY` value contains "Free", "Pro" or "locked".

### 6.3 Per surface

The full table is in design.md §7. The mechanics:

| Surface | Unknown detected by | Renders |
|---|---|---|
| Today (web) | `checkPlan` → unknown | `getTodayView(account, { core: true })`. No Spotlight read. `PlanCheckFailed` in the Spotlight's slot |
| Workout (web) | `checkPlan` → unknown | `getWorkoutView(..., { skipProgression: true })`. `PlanCheckFailed` under the header |
| Summary (web) | `checkPlan` → unknown | Sets and time. No gated summary read. `PlanCheckFailed` in the calls' slot |
| History → Exercises (web) | `checkPlan` → unknown | `listLoggedExercises(account, { calls: false })` (new option: skips the call computation, returns no `calls` and `locked: null`). `PlanCheckFailed` in the note's slot. The ≥1024 detail pane follows the exercise page |
| Exercise page (web) | `checkPlan` → unknown | The history DTO gated with `WITHHOLD_ALL` (RD-A6-9), `locked` forced to null. No Best e1RM or Rep records tile, no e1RM or Weight segment. `PlanCheckFailed` in the note's slot |
| Plan (web) | `ImportEntry` catches | Nothing |
| `/plan/import` (web) | `checkPlan` → unknown | `PlanCheckFailed` instead of the gate card or the form |
| Plan & Billing (web) | `getBillingScreen` throws | `PlanCheckFailed` in the plan card. No purchase, portal or trial actions. Lists and Questions stay |
| Settings row (web) | shipped catch | No value |
| Today (iPhone) | `todayCalls` read error or paused | Calls hidden (shipped) and `todayCalls` line with Retry under the workout card |
| Workout, summary (iPhone) | shipped | Shipped per-card and summary errors |
| Exercise page (iPhone) | `useExerciseHistory` `isError` or `isPaused` with data | `withoutProParts(dto)` (new, pure, `history-model.ts`), the shipped stale banner, and the `insights` line with Retry in the note's slot |
| Plan & access (iPhone) | `usePlanAccess` `isError` with data | `PlanCheckFailed` in place of the label and explanation. Lists headed "Pro includes" and "Free always includes". Footer unchanged |
| Settings row (iPhone) | `me` not loaded | No value (was "—") |

## 7. Shared package

### 7.1 `packages/shared/src/entitlements/copy.ts` (new)

```ts
export type ProNoteSurface =
  | "todayPlan" | "exerciseCard" | "dayComplete" | "historyExercises" | "exerciseHistory";

/** One sentence per lock, the same on both clients (RD-A6-3). */
export const PRO_NOTE: Record<ProNoteSurface, { title?: string; message: string }> = {
  todayPlan: { message: "Progress, hold, and deload calls, with the weight to try, are part of Pro." },
  exerciseCard: { message: "Progress, hold, and deload calls for this lift are part of Pro." },
  dayComplete: { message: "What to do next time on each lift, and why, is part of Pro." },
  historyExercises: { title: LOGGED_EXERCISES_COPY.proNoteTitle, message: LOGGED_EXERCISES_COPY.proNoteBody },
  exerciseHistory: {
    message:
      "Strength insights are part of Pro: estimated strength trends, personal-record insights, and progression calls from your history.",
  },
};

export const LOCK_COPY = {
  spotlight: SPOTLIGHT_COPY.locked,
  spotlightBodyweight: SPOTLIGHT_COPY.lockedBodyweight,
  planImport: "Importing a written plan is part of Pro.",
  trend: "The e1RM and weight trends are part of Pro.",
  tile: "Part of Pro",
  spokenSuffix: ", part of Pro",
} as const;

export const EXPLORE_PRO = "Explore Pro"; // web only; never rendered on iPhone (guard §9.3)
export const PLAN_CHECK_COPY = { /* §6.2 */ } as const;
```

- `SPOTLIGHT_COPY` and `LOGGED_EXERCISES_COPY` stay where they are and are referenced, not copied.
- The web dismissal keys stay `overload.upgradeNote.dismissed.${key}` with the shipped keys `today-plan`, `exercise-card` and `day-complete`, so a lifter's earlier dismissals carry over. A map from `ProNoteSurface` to the storage key keeps them.

### 7.2 `packages/shared/src/billing/features.ts` (new)

```ts
export type FeatureLine = { id: string; web: string; app: string; helpTerm: string };

/** Pro, in the words of p3e-dBilling-* and p3e-access-* (RD-A6-2). */
export const PRO_FEATURES: readonly FeatureLine[] = [
  { id: "calls", web: "Progress, hold, and deload calls, with the weight to try and the reason",
    app: "Progress, hold, and deload calls, with the weight to try and the reason", helpTerm: "deload" },
  { id: "trend", web: "e1RM trend and stall detection", app: "e1RM trend and stall detection", helpTerm: "e1RM" },
  { id: "records", web: "Rep records and the call each past session led to",
    app: "Rep records and the call each past session led to", helpTerm: "rep record" },
];
/** Shown only while plan import is switched on (RD-A5-69, RD-A6-16). */
export const PRO_IMPORT_FEATURE: FeatureLine = {
  id: "import", web: "Import a written plan", app: "Import a written plan, on the web", helpTerm: "import",
};
export function proFeatures(opts: { client: "web" | "app"; planImport: boolean }): string[];

/** "Free always includes" (RD-A6-15): three rows on iPhone, four on the web. */
export const FREE_ALWAYS = ["Logging every set", "Your full history", "Your data export"] as const;
export const FREE_ALWAYS_WEB_ONLY = ["No ads, ever"] as const;

/** The long Free list for /pricing and /welcome (the shipped marketing words). */
export const FREE_FEATURES = [
  "Plans, mesocycles, and sessions", "Guided logging, with RIR and bodyweight sets", "Full history, editable",
  "Goals and their progress", "Gyms, with machine weights per gym", "Cardio log",
  "Export and account deletion", "No ads, ever",
] as const;
export const EVERYTHING_IN_FREE = "Everything in Free";
```

Consumers:

- **`apps/web/src/lib/billing/pro-highlights.ts`.** `proHighlights({ client })` returns `proFeatures({ client, planImport: isPlanImportEnabled() })`. Its signature is unchanged, so `readPlanAccess` (`MePlanDto.proIncludes`) and `trial-notice.ts` read the shared lines.
- **`apps/web/src/components/billing/plan-billing.tsx`.** The local `FREE` and `PRO` constants are removed. The cards render "Pro adds" (`proHighlights({ client: "web" })`) and "Free always includes" (`[...FREE_ALWAYS, ...FREE_ALWAYS_WEB_ONLY]`) through `components/billing/feature-lists.tsx` (RD-A6-17).
- **`apps/web/src/lib/marketing/copy.ts`.**
  - It re-exports `FREE_FEATURES`.
  - Its `PRO_FEATURES` becomes `[EVERYTHING_IN_FREE, ...PRO_FEATURES.map((f) => f.web)]` (unchanged words).
  - The public pages never pass `planImport: true` (RD-A6-16).
- **`apps/mobile/src/account/plan-model.ts`.** The local `FREE_ALWAYS` is removed in favour of the shared one. `proIncludes` still comes from the server's `MePlanDto`.

### 7.3 `packages/shared/src/billing/iphone-words.ts` (new; RD-A6-14)

- **`IPHONE_PURCHASE_FORBIDDEN`** is the shipped A5 set, moved here from `help/catalog.ts` (which re-exports it as `IPHONE_BILLING_FORBIDDEN`, so A5's tests keep passing). It refuses:
  - a price or `$`, `/mo`, `/yr`;
  - `check\s?out`, `subscri(b|p)`;
  - words starting `upgrad`, `purchas`, `pric` or `buy`.
- **`IPHONE_PLAN_STATE_FORBIDDEN`** is the same set except that the nouns `subscription` and `subscriptions` are allowed. The verb (`subscribe`, `subscribing`, `subscribed`) is still refused. It applies only to the plan-state words `billingCopy` returns for display on iPhone (labels and explanations), because the approved `p3e-access-*` board draws "Paid subscriptions are temporarily unavailable." and the canceling explanation names "Your subscription".
- **`assertIphoneWords(text, set)`** is used by the unit tests on both sides, replacing the ad-hoc regexes in:
  - `apps/mobile/tests/screens.test.tsx:238`;
  - `account-settings.test.tsx:194` and `:557`;
  - `insights.test.tsx:381`.

### 7.4 `packages/shared/src/design/contrast-mode.ts` (new; RD-A6-23)

`increasedContrast(colors: LayeredColors): LayeredColors` returns a palette derived from the token values with nothing new typed:

- `edge`, `edgeStrong` and `cardRing` at double alpha (capped at `ff`);
- `textSecondary` mixed 10% toward `text`;
- `accentEdge` set to `accent`.

The web emits it as a `@media (prefers-contrast: more)` block. The iPhone `ThemeProvider` selects it while `isDarkerSystemColorsEnabled` is true. A test pins the derived values against `contrast.ts` and checks every §4.2 text pair still passes on the derived palette.

## 8. Web

### 8.1 `apps/web/src/lib/entitlements/plan-check.ts` (new, server-only)

```ts
export type PlanCheck =
  | { status: "resolved"; entitlement: RequestEntitlement }
  | { status: "unknown" };

/** The view layer's plan check. Never maps a failure to a plan (RD-A6-7, RD-A6-9). */
export async function checkPlan(account: Account, now?: Date): Promise<PlanCheck> {
  try {
    return { status: "resolved", entitlement: await resolveRequestEntitlement(account, now) };
  } catch (error) {
    logPlanCheckFailure(error); // error name and route only (RD-A6-38)
    return { status: "unknown" };
  }
}
```

- **`WITHHOLD_ALL`** (`lib/entitlements/unknown.ts`, server-only) is a frozen `ResolvedEntitlement` with an empty capability set. Only the exercise-history view builder passes it, to the shipped `gateHistory`, so unknown strips exactly what Free strips. Then `locked` is set to null.
- A guard test pins its importers to `lib/progression/history-queries.ts`. It never reaches `billingCopy`, `getBillingScreen`, `toEntitlementDto` or any API route.
- `checkPlan` is the only new catch. `resolveEntitlement`, `entitlementFor` and the gated readers keep throwing.

### 8.2 Pages and builders

| File | Change |
|---|---|
| `app/(app)/page.tsx` | `checkPlan` first. Unknown → `getTodayView(account, { now, core: true, spotlight: false })`, no `getTodaySpotlight`, `PlanCheckFailed` in the Spotlight slot. Resolved → as today, but a throw from the calls part falls back to core with `workoutCalls` (RD-A6-10) |
| `lib/views/today.ts` | No signature change (`core` exists). A pure `todayFallback` helper is tested |
| `app/(app)/log/[loggedSessionId]/page.tsx`, `lib/views/workout.ts` | Unknown → `skipProgression: true` and `PlanCheckFailed` under the header. Resolved with a calls throw → `skipProgression: true` and `workoutCalls` |
| `app/(app)/log/[loggedSessionId]/summary/page.tsx` | Unknown → no gated summary read, `PlanCheckFailed` |
| `app/(app)/history/exercises/page.tsx`, `lib/progression/logged-exercise-list.ts` | `listLoggedExercises(account, { calls: false })` on unknown |
| `app/(app)/history/exercises/load.ts`, `lib/progression/history-queries.ts` | `planUnknown` option, gated with `WITHHOLD_ALL`, `locked: null`. The page passes `planUnknown` to the components, which skip the locked tiles and segments |
| `components/plan/import-entry.tsx` | `checkPlan`. Unknown → render nothing |
| `app/(app)/plan/import/page.tsx` | Unknown → `PlanCheckFailed`. Gate card title "Importing a written plan is part of Pro." |
| `app/(app)/settings/billing/page.tsx` | `getBillingScreen(...)` in try. A throw → `PlanBilling` in its `unknown` mode (plan card shows `PlanCheckFailed`; lists and Questions stay; no actions) |
| `app/(app)/error.tsx` | Layered restyle with an `h1` (RD-A6-27) |

### 8.3 Components

| File | Change |
|---|---|
| `components/billing/upgrade-note.tsx` | Both variants render the Pro note (tinted `accent-soft`, `ring-1 ring-accent-edge`, `Sparkles`, the × at 44). Props become `{ surface: ProNoteSurface }`; the words come from `PRO_NOTE`. "Explore Pro" stays a link to `UPGRADE_HREF` |
| `components/layered/lock-line.tsx` (new) | `{ children, explore?: boolean }`. `Lock` 16 in `text-text-secondary`, callout. An optional "Explore Pro" link |
| `components/billing/plan-check-failed.tsx` (new, client) | Title, body, secondary Button "Retry" calling `router.refresh()` inside `useTransition` ("Retrying…", disabled). `role="status"` |
| `components/today/spotlight.tsx` | Locked line becomes `LockLine` (lock icon) |
| `components/plan/import-entry.tsx` | Free and on → `LockLine explore` with `LOCK_COPY.planImport` |
| `components/exercises/history/exercise-trend.tsx` | Locked line `LOCK_COPY.trend` |
| `components/exercises/history/exercise-records.tsx` | `locked` only when `!planUnknown`. Tiles not drawn when `planUnknown` |
| `components/exercises/history/exercise-history-page.tsx` | `ProNote surface="exerciseHistory"` (one sentence, no title) |
| `components/billing/plan-billing.tsx`, `components/billing/feature-lists.tsx` (new) | §7.2. "Pro adds" and "Free always includes" side by side at ≥1024. `unknown` mode |
| `app/(marketing)/pricing/page.tsx`, `app/(marketing)/welcome/page.tsx` | Read the shared lists via `lib/marketing/copy.ts` (no visual change) |

## 9. iPhone

### 9.1 Screens and models (paths under `apps/mobile/src/`)

| File | Change |
|---|---|
| `insights/ProNote.tsx` | Takes `surface: ProNoteSurface`; words from `PRO_NOTE`. Form unchanged |
| `ui/LockLine.tsx` (new) | `locked` icon (SF `lock`) 16, callout, `textSecondary`; icon hidden from VoiceOver |
| `ui/PlanCheckFailed.tsx` (new) | Title, body, secondary 44 Retry. `announceForAccessibility(title)` once on mount |
| `today/today-calls.ts`, `today/TodayView.tsx` | `todayCallsState(read)` returns `"failed"` on error or paused. TodayView renders the `todayCalls` line with Retry under the workout card |
| `today/Spotlight.tsx` | Locked line becomes `LockLine` |
| `workout/insight-model.ts`, `workout/summary-model.ts` | `CARD_PRO_NOTE`, `SUMMARY_PRO_NOTE`, `CARD_INSIGHT_ERROR` and `SUMMARY_CALLS_ERROR` re-export the shared words (names kept for the tests) |
| `exercise-history/history-model.ts` | `withoutProParts(dto)`: returns the DTO with `next`, `nextByWorkout`, `records.bestE1rm`, `records.repRecords`, `trend.e1rm` and `trend.weight` removed, session calls `none` and `locked: null`. `TREND_LOCKED_COPY` re-exports `LOCK_COPY.trend` |
| `exercise-history/ExerciseHistoryScreen.tsx` | When `stale`: render `withoutProParts`, no note, the `insights` line. `HISTORY_PRO_NOTE` from shared |
| `account/plan-model.ts`, `account/PlanAccessScreen.tsx` | `planSections(plan, { unknown })`. With cached data and `isError`: `PlanCheckFailed`, "Pro includes". `FREE_ALWAYS` from shared |
| `app/(tabs)/more/settings.tsx` | Plan row value `undefined` (not "—") when `me` has not loaded |

### 9.2 Behaviour kept

- The core and full split;
- `INSIGHT_READ` (never fresh from cache);
- in-memory `ProNote` dismissal;
- no link and no price;
- the 21j footer sentence, unlinked.

### 9.3 Purchase words

- **The purchase guard** (§7.3) runs in a unit test over every iPhone-visible string A6 owns:
  - `PRO_NOTE`, `LOCK_COPY` and `PLAN_CHECK_COPY`;
  - `proFeatures({ client: "app", planImport: true | false })`;
  - `FREE_ALWAYS` and `BILLING_FOOTNOTE`.
- `EXPLORE_PRO` is pinned as web-only: a scan of `apps/mobile/src` finds no import of it.
- **The plan-state guard** runs over `billingCopy(state, …)` for every `DisplayState`, with and without `endsOn` and `trialDaysLeft`.
  - Pinned failing forms: "Subscribe to Pro", "Upgrade to Pro", "$4.99", "per month", "Buy Pro".
  - Pinned passing forms: "Paid subscriptions are temporarily unavailable." and "Your subscription ends on Jan 7.".
- **The integration test** for `GET /me/plan` runs the plan-state guard over `label` and `explanation`, and the purchase guard over `proIncludes`, for Free, trial, comp and included.

## 10. Accessibility plan

### 10.1 Web

1. **Skip link** (`components/shell/skip-link.tsx`).
   - `<a href="#main" className="sr-only focus:not-sr-only …">Skip to content</a>`, the first child of the `(app)` shell and the marketing frame.
   - `components/shell/app-shell.tsx` gives `<main id="main" tabIndex={-1} className="outline-none focus-visible:…">`. The programmatic focus target shows no ring on click.
   - `source-intake.tsx:224` becomes a `div`.
2. **Focus** (`app/globals.css`):

   ```css
   @layer base {
     :focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
     @media (forced-colors: active) { :focus-visible { outline-color: Highlight; } }
   }
   ```

   - `outline-ring/50` is removed from `*`.
   - In `components/ui/*`, `focus-visible:ring-[3px] focus-visible:ring-ring/50` and `focus-visible:border-ring` give way to the base rule.
   - `outline-none` is removed except on `main#main`.
   - Inputs keep `border-input-edge`.
   - A guard test fails on `ring-ring/50` or a bare `focus:` ring class in `components/`.
3. **`aria-current`.** One helper, `isCurrentNav(pathname, href)`, in `lib/navigation/current.ts`. The sidebar, the rail and the tab bar set `aria-current="page"` from it.
4. **Headings.**
   - `/log/start` and `/log/wing-it` render their visible title as `h1`.
   - The swap and change-exercise pickers use `DialogTitle`.
   - The workout editor's header title is the `h1`.
   - A component test renders each and counts one `h1`.
5. **Targets.**
   - `Button` `size="sm"` gains `relative after:absolute after:-inset-1 after:content-['']` (36 + 8 = 44 hit, unchanged look).
   - Sidebar sub-links, `SegmentedControl` options and help chips become `min-h-11`.
   - The listed one-offs move to 44 or gain the same extension.
   - Dialog close is `size-11`.
   - `sm:h-9` dialog buttons become `sm:h-11`.
6. **Labels.** Plan-import fields get `<Label htmlFor>` or `aria-label`s that name the field and the row ("Sets for Bench Press").
7. **Reduce Motion.**
   - `components/ui/{dialog,sheet,alert-dialog,popover,dropdown-menu,select}.tsx` add `motion-reduce:animate-none motion-reduce:transition-opacity motion-reduce:duration-100` to their content and overlay, so they fade in 100 ms.
   - `skeleton.tsx` adds `motion-reduce:animate-none`.
   - `workout-runner.tsx:378` crossfades.
   - Spinners keep turning (RD-A6-21).
8. **Reduce Transparency.** The seven bars replace `bg-canvas/95 backdrop-blur` with the `glass` utility (which already falls back to `glassSolid`).
9. **Increase Contrast.** A `@media (prefers-contrast: more)` block in `globals.css` sets the derived variables from §7.4 (generated by the token build script that already writes the layered variables).
10. **Second cue for `accentEdge`** (RD-A6-24).
    - The current set row adds `font-semibold` to its number.
    - The selected sidebar item and segmented option already carry `font-semibold`.
    - Focused fields use the focus outline. `accentEdge` is no longer the focus cue.
11. **Long titles.** `workout-runner.tsx:307` uses `line-clamp-2`.
12. **Error page.** `app/(app)/error.tsx`:
    - `layered-card` with `h1` "Something went wrong." (`title2`);
    - `textSecondary` body;
    - a primary "Try again" calling `reset()`.

### 10.2 iPhone

1. **Reduce Motion.**
   - `ui/useReduceMotion.ts` (moved from `tour/TourOverlay.tsx`, which imports it).
   - `WeekSchedule`, `WhatsNewSheet`, `EditWorkoutScreen` and `AllExercisesSheet` modals use `animationType={reduce ? "fade" : "slide"}`.
   - `card-swipe.ts` snaps back with an opacity fade when reduced.
2. **Reduce Transparency.** A guard test fails on `colors.glass` used outside `ui/` chrome components that already switch to `glassSolid`.
3. **Increase Contrast.** `ThemeProvider` subscribes to `AccessibilityInfo.isDarkerSystemColorsEnabled()` and `darkerSystemColorsChanged`, and passes `increasedContrast(colors)` when on.
4. **Announcements** (`ui/announce.ts`, a thin wrapper over `AccessibilityInfo.announceForAccessibility`):
   - `Banner` on mount and message change;
   - `TextField` and the listed inline errors when an error appears;
   - `WorkoutScreen` after a set is saved: "Set {n} logged, {weight} pounds for {reps}." (bodyweight: "Set {n} logged, {reps} reps."; A4c's unit word once it ships);
   - `PlanCheckFailed` and the calls-failed lines once.
5. **Groups.**
   - `SegmentedControl` is `accessibilityRole="tablist"` with `accessibilityLabel`, and each option is `tab` with `selected`.
   - `ChipGroup` is a `radiogroup` with its label, and each chip is `radio` with `checked` (single choice) or `checkbox` (multi).
   - `Ring` exposes one label and hides its inner text.
6. **Dynamic Type** at `fontScale >= 1.35`:
   - record tiles one per row;
   - `ExerciseCard` set numerals in a flexible width;
   - `WeekSchedule` day cells two-line (letter, date), with the session name in the accessibility label;
   - `StepChip` without `numberOfLines`;
   - `TrendChart` three axis labels.
7. **Targets.**
   - `DeleteAccountScreen` links get `hitSlop` to 44.
   - The `SectionLabel` action reaches `minHeight: 44`.
   - `WeekSchedule` cells keep 8 pt between hit areas (`gap: 8` on the hit layer, visual gap unchanged).
   - `ExerciseActionsRow` `gap: 8`.
   - `TrendChart` picks the nearest point within the touched 44 pt column.
8. **Bold Text** (optional, cut first). `isBoldTextEnabled` raises `Text` weights one step.

## 11. Server, API and data model

- **No migration, no new table, no new column, no new stored state.**
- **No mobile API change.** `GET /me`, `GET /me/plan` and every gated route keep their shapes. Unknown on iPhone is read state, not a field (RD-A6-11).
- **One new server module** (`plan-check.ts`) and one server-only constant (`WITHHOLD_ALL`), both view-layer.
- **No new write.** `dev-test-account --access trial` (§14) is operator tooling for `overload-dev` only.

## 12. Backward compatibility, OTA and build impact

- **API:** unchanged. Installed builds keep working. Older bundles keep their own words and states until they take the OTA.
- **OTA:**
  - all iPhone changes are JavaScript;
  - no native module, font, permission or `app.config.ts` change;
  - `AccessibilityInfo.isDarkerSystemColorsEnabled` and `announceForAccessibility` are React Native core;
  - no token value changes, and `tokens.ts` is a fingerprint input (21e), so it is not edited. The derived palette lives in a new file.
- **Web:**
  - the shipped `localStorage` dismissal keys are kept, so earlier dismissals carry over;
  - `/pricing` and `/welcome` words are unchanged.
- **Production:** nothing to migrate. At promotion, the release note is re-dated with the other 2.0 entries.

## 13. Authorization and privacy

- **The Free/Pro boundary is untouched.**
  - Every Pro value still comes only from a gated reader that resolved the entitlement.
  - Unknown takes either a path that never computes a Pro value for display (core and skip reads) or the shipped gate with no capabilities, so a Free account and an unknown state receive the same withheld DTO.
  - No new path returns a Pro value.
- **No account id from input.** `checkPlan` takes the `Account` from `requireAccount()`. `WITHHOLD_ALL` carries no account.
- **Logging.** A plan-check failure logs the error's `name` and the route segment, never the account, email or error message (RD-A6-38).
- **The isolation suite** is unchanged in scope (no new owned read or route). `fail-closed.int.test.ts` adds one adversarial case: account B's billing mirror and entitlement rows never change account A's `checkPlan` result.
- **The iPhone shows no purchase words** (§9.3).

## 14. Development test accounts

| Need | How |
|---|---|
| Free | `npm run dev:test-account -- --email … --profile free --confirm-ref … --execute`, or `--access free` on an `entitlement` profile account (shipped) |
| Pro (comp) | `--access pro` (shipped) |
| Trial (new) | `--access trial [--trial-days N]` on a **new** account created by the tool (RD-A6-34). It revokes the tool's comp row and adds one `source: "trial"` `Entitlement` row ending in N days (default 9), so the label reads "Pro — trial · 9 days left". Refused for an existing account that holds a subscription mirror row or another trial. Dev only, with every shipped guard |
| Monthly, annual, canceling, grace | Not seeded. The `BillingAccount` mirror is written only by verified Stripe webhooks (CLAUDE.md), so these states are proved by component fixtures and the shipped `computeEntitlement` tests. A Stripe test-mode subscription on staging is an owner step |
| Included for everyone | An environment switch (`OVERLOAD_FREE_PRO_PERIOD`), not account data. Proved by fixtures; seen on staging only if it is on for Preview (owner) |
| Unknown | Not inducible from data. Proved by tests with a throwing resolver. No fault switch is added to application code |

## 15. Testing

**Shared unit** (`apps/web/tests/unit/`):

- `entitlement-copy.test.ts`:
  - `PRO_NOTE`, `LOCK_COPY` and `PLAN_CHECK_COPY` pinned to design §5 to §7;
  - `historyExercises` and the Spotlight lines are the same strings as `LOGGED_EXERCISES_COPY` and `SPOTLIGHT_COPY`;
  - no `PLAN_CHECK_COPY` value contains "Free", "Pro" or "locked";
  - the purchase guard over every value.
- `billing-features.test.ts`:
  - the lines pinned to the boards;
  - `proFeatures` adds import only with `planImport: true`, with the app's ", on the web";
  - `FREE_ALWAYS` has three rows and the web adds "No ads, ever";
  - marketing `PRO_FEATURES` and `FREE_FEATURES` equal the shared ones;
  - `proHighlights` equals `proFeatures`;
  - **help parity:** each line's `helpTerm` appears in `free-and-pro`, and no Pro line appears in `free-and-pro`'s Free paragraph.
- `iphone-words.test.ts`: the purchase and plan-state guards with their pinned failing and passing forms; every `DisplayState`; A5's `IPHONE_BILLING_FORBIDDEN` is the same object.
- `contrast-mode.test.ts`: derived values; every text pair passes on the derived palette in both themes.
- `layered-design-system.test.ts` (extended): the §4.2 rows added to `TEXT_PAIRS` and `UI_PAIRS`, including the full `ring` on `canvas`, `surface` and `surfaceRaised`. The exemptions (`accentEdge` as a non-sole cue, `ring` on `surfaceInset` behind an offset, decorative edges, `deloadSegment`) are listed with reasons in the test, so a new use is a deliberate edit.

**Web server and views:**

- `plan-check.test.ts`:
  - `checkPlan` returns resolved, or unknown on a throw;
  - it logs no account data (a spy on the logger);
  - `WITHHOLD_ALL` has no capabilities and is imported only by `history-queries.ts` (guard).
- `fail-closed.int.test.ts` (against `overload-dev`, `resolveEntitlement` mocked to throw), for a Pro-shaped account:
  - Today view, workout view, summary, History → Exercises and exercise page each return no Pro field and `locked: null`;
  - a set logs successfully through the workout's action while unknown;
  - `getBillingScreen` throwing renders no label.
- `entitlement-gating` (extended): a Free account through each page builder above receives no Pro field (A6 adds the summary and the list's `calls: false` path to the shipped suite).

**Web components** (`apps/web/tests/unit/*.test.tsx`):

- **The state matrix.** For each surface (workout card, exercise card, summary, History → Exercises, exercise page, Spotlight, import entry, Plan & Billing, Settings row), render it with fixtures for Free, monthly, annual, trial, comp, included, canceling, grace and unknown:
  - Free shows the note or lock and no Pro value;
  - each Pro-access state shows the value and no note;
  - unknown shows `PlanCheckFailed`, no label, no note, no lock, no "Free" and no Pro value;
  - Plan & Billing shows each state's shipped label and explanation, purchase buttons only when `isCheckoutEnabled` and never while unknown.
- **Locked rendering.** `UpgradeNote` renders tinted with sparkles in both variants, dismisses per surface with the shipped keys, and links Explore Pro. `LockLine` has no dismiss. `RecordTile` is locked only when not `planUnknown`.
- **Keyboard.**
  - The skip link is the first tab stop and moves focus to `main#main`.
  - The nav sets `aria-current` from the helper.
  - Each listed page has one `h1`.
  - Plan-import fields have accessible names.
  - Guard tests: no `ring-ring/50` in `components/`, every overlay primitive has a `motion-reduce:` variant, and no `backdrop-blur` outside the `glass` utility.

**Web e2e** (`apps/web/e2e/`):

- `a11y.spec.ts`: axe (`@axe-core/playwright`, RD-A6-33) on the A1 gallery, `/help`, `/pricing` and the sign-in page, light and dark, `wcag2a` and `wcag2aa` rules. App pages are run locally against a dev account and reported, not committed (A3 to A5 precedent).
- `keyboard.spec.ts`: tab order on the gallery shell (skip link, then nav, then main); the focus outline screenshot; `emulateMedia({ reducedMotion: "reduce" })` opens a dialog with no transform; `forcedColors: "active"` keeps the outline.

**iPhone** (`apps/mobile/tests/`):

- **Models:**
  - `todayCallsState` (error and paused mean failed);
  - `withoutProParts` removes every Pro field and keeps every Free one;
  - `planSections(plan, { unknown: true })`;
  - the Settings row value.
- **Screens:**
  - Today shows the failed line with Retry;
  - the exercise page with `stale` shows no Best e1RM or Rep records tile, no e1RM or Weight segment, no call and no note;
  - Plan & access with cached data and an error shows `PlanCheckFailed` and no label;
  - the Spotlight's locked line has the lock;
  - `ProNote` words come from shared.
- **Accessibility:**
  - each modal's `animationType` follows `useReduceMotion`;
  - `announce` is called for Banner, field errors and a logged set;
  - `SegmentedControl` roles and selected state;
  - `ThemeProvider` switches to the derived palette on the event;
  - record tiles stack at `fontScale` 1.35.
- **The purchase guard** replaces the ad-hoc regexes.

**Visual** (`overload-visual-review` on every UI ticket):

- The A1 gallery baselines (`apps/web/e2e/visual/__screenshots__/design-system.spec.ts/gallery-{390,768,1024,1440}-{light,dark}.png`) are regenerated in the same PR with the Pro note, lock line, plan-check line, skip link (focused) and focus outline added to the gallery.
- App screens are compared against §17 with dev test accounts (Free, Pro, trial) and reviewed, not committed.
- iPhone simulator checks the run cannot perform (VoiceOver, Dynamic Type, Reduce Motion, Increase Contrast) are reported as unverified.

## 16. Slicing (reviewable PRs into a feature branch, then `staging`)

1. **Shared words, lists and guards.**
   - `entitlements/copy.ts`, `billing/features.ts`, `billing/iphone-words.ts` and `design/contrast-mode.ts`, with their unit tests;
   - the contrast test extension;
   - `proHighlights` and marketing re-exports (words unchanged);
   - no UI.
2. **Web fail-closed.**
   - `checkPlan` and `WITHHOLD_ALL`;
   - the page and builder changes in §8.2;
   - `PlanCheckFailed` and the error page;
   - `fail-closed.int.test.ts` and the gating extension.
3. **iPhone fail-closed.**
   - Today calls line, `withoutProParts`, Plan & access unknown and the Settings row;
   - model and screen tests;
   - staging OTA.
4. **Unified notes, locks and lists, both clients.**
   - `UpgradeNote` restyle, `LockLine`, the Spotlight icon, plan import, trend words, record and segment rules;
   - Plan & Billing and Plan & access lists, `/pricing` and `/welcome`;
   - the state matrix tests;
   - gallery primitives and baselines;
   - staging OTA.
5. **Web accessibility.** §10.1, with the keyboard and guard tests and the gallery baselines.
6. **iPhone accessibility.** §10.2, with tests and a staging OTA.
7. **Checks and guidance.**
   - `@axe-core/playwright` and `a11y.spec.ts`;
   - `dev-test-account --access trial`;
   - the release note;
   - `check-your-plan`'s sentence and the help parity fixes;
   - the final visual review against §17.

Each PR runs lint, typecheck, format, unit, the integration suite where it touches the server, the build, and `overload-visual-review`. iPhone changes are published to the staging OTA channel for the owner's device check.

## 17. Visual acceptance references

From `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/`, plus `preview.tsx` here:

- `p3e-entStates-*`;
- `p3e-access-*`;
- `p3e-dBilling-*`;
- `p3e-freeExercise-*`;
- `p3e-freeToday-*`;
- `p3x-spotlight-*`.

The deviations in design §14 are the only accepted differences. Screens A6 touches only for accessibility are checked against the boards they were built from (A3 `p3t-*`, A4 `p3p-*`, `p3s-*`, `p3w-*`), unchanged in look apart from the focus outline and the Increase Contrast palette.

## 18. Acceptance criteria

1. **Words.** On both clients, every Pro note uses the `PRO_NOTE` words for its surface, the Spotlight, plan import and trend lock lines use `LOCK_COPY`, and no surface types its own.
2. **Note form.**
   - The web Pro note is tinted with sparkles in every variant and has "Explore Pro".
   - The iPhone note has no link or price.
   - The Spotlight's locked line shows a lock on both clients.
3. **Lists.**
   - Plan & Billing shows "Pro adds" and "Free always includes" (four rows) from the shared lists.
   - Plan & access shows "Pro adds" or "Included in your plan" and "Free always includes" (three rows).
   - `/pricing`, `/welcome` and the trial notice read the same lines.
   - Import appears only while plan import is on, and never on the public pages.
4. **Free.** A Free account never receives a Pro value on any page or API route (gating suite green). It sees the note or lock wherever the server withheld something.
5. **Every other state.** Pro monthly, annual, trial, comp, included, canceling and grace accounts see their values, no note, and their shipped label and explanation.
6. **Unknown on the web.** When the plan check fails:
   - Today, the workout, the summary, History → Exercises, the exercise page, Plan, plan import and Plan & Billing render with their Free parts and one "Couldn't check your plan." line with Retry;
   - a set can be logged;
   - nothing says Free, shows a lock or note, or offers a purchase;
   - no page falls to the error page.
7. **Unknown on iPhone.**
   - A failed or paused calls read on Today shows "Couldn't load today's calls." with Retry.
   - A failed refresh on the exercise page hides every Pro part.
   - Plan & access hides a cached label after a failed refresh.
   - The Settings row shows no value.
8. **iPhone words.** No iPhone-visible text A6 owns contains a price, purchase link, "checkout", "subscribe", "upgrade", "purchase", "pricing" or "buy". Plan-state explanations may name "subscription" as drawn on the board.
9. **Contrast.** Every §4.2 pair is tested, and every failing pair is either fixed or listed as an exemption with its second cue.
10. **Web keyboard.**
    - Skip to content is the first tab stop.
    - Every interactive element shows the 2 px outline with a 2 px offset on keyboard focus, including in forced-colors mode.
    - Each page has one `h1`.
    - Every listed target reaches a 44 hit area.
11. **Motion, transparency and contrast.**
    - With Reduce Motion, overlays fade, the skeleton is static and paging crossfades, on the web and on iPhone's four modals and swipe snap-back.
    - With Reduce Transparency, every web bar is solid.
    - With Increase Contrast, both clients use the derived palette.
12. **iPhone announcements, groups and Dynamic Type.**
    - Banners, field errors, a logged set and the failure lines are announced.
    - Segmented controls and chip groups read their group.
    - The listed layouts reflow at accessibility sizes.
13. **Visual review.** Every screen passes `overload-visual-review` in light and dark at the listed widths, with no glow (OD-15), token-only styling and mapped icons.
14. **No new stored state.** No migration, no API change, no server rule or billing change, and no new stored value.

## 19. Explicit non-goals

- a new capability, or a change to what Free or Pro includes;
- any Stripe, price, checkout, portal, webhook or free-Pro change;
- an iPhone purchase flow or trial notice;
- a stored or cached entitlement;
- a fault-injection switch in application code;
- token value changes;
- restyling the public pages;
- an AI or generated explanation of a plan.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-A6-1 | A6 adds no capability, migration, API field or server rule. It changes how existing gates are presented and how view-layer failures are handled. | OD-11 ("server-authoritative rules are unchanged"); architecture §9 ("Nothing in this proposal changes prices, gating, billing configuration…"); brief §9. |
| RD-A6-2 | The Free and Pro feature lists live once in `packages/shared/src/billing/features.ts`, in the approved boards' words. They replace `plan-billing.tsx`'s local lists, `marketing/copy.ts`'s lists, `pro-highlights.ts`'s lines and the iPhone `FREE_ALWAYS`. | Brief §9 ("accurate, shared feature descriptions"); architecture §9 "Copy mismatch"; RD-A4-42 deferred the unified lists here; boards `p3e-dBilling-*`, `p3e-access-*`. |
| RD-A6-3 | Note and lock words live once in `packages/shared/src/entitlements/copy.ts`. The already-shared `SPOTLIGHT_COPY` and `LOGGED_EXERCISES_COPY` are referenced, not copied. The exercise page uses the iPhone and board sentence on both clients ("…progression calls from your history."), retiring the web's "smarter progression recommendations". | OD-2 one system; `p3e-freeExercise-*`; CLAUDE.md shared-package rules. |
| RD-A6-4 | Sparkles mark the Pro note (beside Free content, dismissible). A lock marks a withheld value (Spotlight line, plan import entry, tiles, segments, trend line), not dismissible. The Spotlight's locked line changes from sparkles to the lock on both clients. | Contract §5 ("The Pro note uses the same with a lock or sparkles icon"); icon map `proNote` and `locked`; boards `p3e-freeToday-*`, `p3x-spotlight-*`, `p3e-entStates-*`. |
| RD-A6-5 | The web inline `UpgradeNote` takes the tinted treatment (`accentSoft`, `accentEdge`, sparkles, 44 ×) in every variant. Shipped dismissal keys are kept. | RD-A4-28; `p3e-entStates-*` web inline note. |
| RD-A6-6 | A record tile or trend segment shows locked only from a resolved read. Within one, a null `bestE1rm` or `repRecords` means withheld: `gateHistory` nulls them only when the capability is missing, and a loaded Pro record always has both. A test pins that. While the plan is unknown neither tile nor segment is drawn. | `lib/entitlements/gate.ts` (the `locked` contract); architecture §9 ("the client only shows what came back"). |
| RD-A6-7 | **Fail-closed definition** (§6.1). Unknown is a third state that never becomes a `DisplayState`. It shows Free parts and one neutral line. It never shows a plan label, "You're on Free", a lock, a Pro note, Explore Pro, a purchase action or any Pro value, live or cached. | OD-11 ("The UI fails closed when entitlement status can't be confirmed"); architecture §9 "Proposed fix"; brief §9. |
| RD-A6-8 | Words: "Couldn't check your plan." with "Logging and your history work as usual." and Retry. Calls-specific failures keep or extend the shipped "Couldn't load…" lines (§6.2). | Architecture §9 ("Couldn't check your plan. Retry."); `p3e-entStates-*`; contract §13 voice (say what happened and what still works). |
| RD-A6-9 | Web mechanism: one view-layer `checkPlan(account)` returns resolved or unknown. On unknown, pages take their shipped core or skip paths (Today `core`, workout `skipProgression`), skip the gated read (summary, list `calls: false`), or, for the exercise page, apply the shipped `gateHistory` with the server-only `WITHHOLD_ALL` (no capabilities) and set `locked` to null. Gated readers, `entitlementFor` and `resolveEntitlement` keep throwing. `WITHHOLD_ALL` is pinned to one importer. | CLAUDE.md "Enforcement is on the server"; the shipped gate is the proven way to strip Pro fields; reusing it avoids a second stripping rule. |
| RD-A6-10 | On the web workout, Today and summary, a calls read that throws after the plan resolved also falls back to the Free path, with "Couldn't load the calls for this workout." and Retry. Logging is never blocked by a Pro read. | Architecture §9 matrix ("Off or error" column: "Couldn't load the call…" Retry); principle "Free content never waits on Pro" (design §2); the iPhone core and full split already guarantees it (21g). |
| RD-A6-11 | The mobile API is unchanged. On iPhone, unknown is the read state (`isError` or `isPaused`), not a new field. | CLAUDE.md "Changes within an API version are backward compatible"; the iPhone already separates core and full reads (21e, 21g). |
| RD-A6-12 | On iPhone, a cached Pro value is hidden once its latest read failed or is paused: the exercise page renders `withoutProParts` under the shipped stale banner, and Plan & access replaces a cached label with the plan-check line. This supersedes 21i's stale display for the Pro parts only; Free parts keep the stale banner behaviour. | OD-11; 21g RD-5 and RD-6 ("a read that couldn't happen never shows a stale conclusion as current"). |
| RD-A6-13 | iPhone Today shows "Couldn't load today's calls." with Retry when its calls read fails or is paused, instead of nothing. | Architecture §9 matrix (Today workout card: "Call fails … Retry (iPhone today)"); `p3e-entStates-*` call failed. |
| RD-A6-14 | The iPhone purchase guard moves to `packages/shared/src/billing/iphone-words.ts` (A5's name re-exported). A narrower plan-state guard allows the nouns "subscription" and "subscriptions" only in `billingCopy` plan-state words. Price, `$`, `/mo`, `/yr`, checkout, the verb subscribe, and words starting upgrad, purchas, pric or buy stay forbidden everywhere. The mobile tests' ad-hoc regexes use it. | OD-11; CLAUDE.md "No purchase flow in the app"; `p3e-access-*` draws "Paid subscriptions are temporarily unavailable."; 21j RD-15; A5 RD-A5-70. |
| RD-A6-15 | "Free always includes" is three rows on iPhone and four on the web ("No ads, ever" is web-only), exactly as the two boards draw them. | OD-2 (approved details are requirements); `p3e-access-*` (three), `p3e-dBilling-*` (four). Avoids a board deviation. |
| RD-A6-16 | The import line appears in the in-app Pro lists only while `PLAN_IMPORT_ENABLED` is on, and never on `/pricing` or `/welcome`. | RD-A5-69 (shipped `proHighlights` rule); architecture §9 (import off in Production); OD-12 ("Nothing unshipped is advertised"). |
| RD-A6-17 | Web Plan & Billing keeps its cards and buttons. Their bullet lists become the "Pro adds" and "Free always includes" blocks, side by side at ≥1024. | RD-A4-42; `p3e-dBilling-*`. |
| RD-A6-18 | Dismissal is unchanged: per surface in `localStorage` on the web, in memory until restart on iPhone. Today's finished state and the summary keep sharing `day-complete` (one sentence). | 21g; CLAUDE.md "Upgrade prompts are one quiet, dismissible note"; no reason to reset lifters' choices. |
| RD-A6-19 | Web focus is one `:focus-visible` outline: 2 px `ring`, 2 px offset, `Highlight` in forced colors. It replaces the shadcn `ring-[3px] ring-ring/50` (1.75–2.27:1) and `outline-ring/50`. | Contract §9 ("2 px accent with 2 px offset") and §2.4 (focus rings 3:1); computed §4.2. |
| RD-A6-20 | A "Skip to content" link and `main#main` (tabIndex −1) in the signed-in shell and the public frame. The nested `main` in plan import becomes a `div`. | Contract §9 ("every control is reachable"); WCAG 2.4.1; one landmark per page. |
| RD-A6-21 | Web Reduce Motion: overlays fade in 100 ms, the skeleton pulse stops, workout paging crossfades. Spinners keep turning, because they report progress and iOS keeps its activity indicator under Reduce Motion. | Contract §8.2 ("0 to 100 ms crossfades … The shimmer stops"). |
| RD-A6-22 | Web Reduce Transparency: the seven hand-rolled blur bars use the shared `glass` utility, which already falls back to `glassSolid`. | Contract §8.2; RD-3 single source. |
| RD-A6-23 | Increase Contrast on both clients uses a palette derived at runtime in `design/contrast-mode.ts`: edges at double alpha, `textSecondary` 10% toward `text`, and, as an extension recorded here, `accentEdge` raised to `accent`. No token value changes and `tokens.ts` is not edited (fingerprint input). | Contract §8.2; README RD-5 (token changes change the fingerprint); the 21e release (`tokens.ts` is a fingerprint input). |
| RD-A6-24 | `accentEdge` (2.17–2.91:1) stays a token, but is never the only cue for a state. The current set adds weight, and selected rows and segments already have weight and elevation. Focused fields use the focus outline instead of `accentEdge`. The test lists it as an exemption with that rule. | Contract §2.4 (parts whose meaning is also given otherwise are exempt; input outlines 3:1). |
| RD-A6-25 | Web `Button size="sm"` keeps its 36 px look with an invisible 44 px hit area. Chips, segmented options and sidebar sub-links reach 44. The listed one-offs are fixed. | Contract §5 ("sm 36 (sm only with a 44 hit area)"), §4 and §9 (44 and 8 px apart). |
| RD-A6-26 | One `h1` per page; `DialogTitle` on pickers; labelled plan-import fields; one `aria-current` helper. | Contract §9 (labels on every control, sidebar works with the keyboard). |
| RD-A6-27 | The web error page is restyled in Layered with an `h1`. Its words are unchanged. | Contract §5.3 page templates; it remains the fallback for non-plan failures. |
| RD-A6-28 | iPhone Reduce Motion: one `useReduceMotion` in `ui/`. The four sliding modals fade, the swipe snap-back fades, and native stack transitions follow the system. | Contract §8.2 and §8.3 ("settles with a fade"). |
| RD-A6-29 | iPhone announcements use `AccessibilityInfo.announceForAccessibility`, because iOS ignores `accessibilityLiveRegion`. They cover banners, field errors, a logged set and the failure lines. | Contract §9; React Native platform behaviour. |
| RD-A6-30 | iPhone `SegmentedControl` is a `tablist` of `tab`s and chip groups are radio or checkbox groups, each with a group label. `Ring` reads once. | Contract §9 (labels on every control; rings read once). |
| RD-A6-31 | iPhone Dynamic Type: at `fontScale >= 1.35` the listed layouts reflow (tiles one per row, two-line day cells, untruncated step chip, flexible set numerals, three axis labels). | Contract §3 and §9 ("Layouts reflow, not truncate"; "Numbers never truncate"). |
| RD-A6-32 | iPhone targets reach 44 with 8 pt between hit areas, using `hitSlop` where the look must not change. | Contract §9. |
| RD-A6-33 | **Flagged dependency:** `@axe-core/playwright` as a web **dev** dependency, used only in `e2e/a11y.spec.ts`. It is not shipped to any client. If the owner declines, PR 7 drops it and keeps the hand-written keyboard, heading and guard tests. | CLAUDE.md "Do not add libraries … without flagging it first" (flagged here and in the owner notes); README RD-4 precedent. |
| RD-A6-34 | `dev-test-account --access trial [--trial-days N]` creates a trial state on a new tool-made `overload-dev` account (revoke the tool's comp, add one trial `Entitlement` row). Paid, canceling and grace are not seeded, because the mirror is written only by verified webhooks. Included is an environment switch. Unknown is proved in tests, not by a fault switch. | CLAUDE.md (the mirror is never written outside webhooks and the refetch; no fault paths in app code); 21g RD-16 (the access switch); brief §9 (entitlement-state tests). |
| RD-A6-35 | Visual baselines: the committed A1 gallery at 390, 768, 1024 and 1440 in light and dark gains the new parts. App screens are compared against §17 with dev accounts and reviewed, not committed. | README RD-8; A3 to A5 precedent. |
| RD-A6-36 | Guidance: a non-significant release note. `check-your-plan` gains one sentence about the unknown state. Help parity fixes go only where an article contradicts a list. No tour change. | CLAUDE.md user guidance; `overload-onboarding`; `overload-help-content`; A5 content stays authoritative otherwise. |
| RD-A6-37 | Board deviations: the plan-check Retry is a 44 secondary button (the board draws a text link); the body line is added under the approved title; the import gate title gains "written". None is an OD-2 detail. | Contract §4 targets; design §14. |
| RD-A6-38 | A plan-check failure logs only the error's `name` and the route segment. | CLAUDE.md personal data ("Never log them"). |
| RD-A6-39 | Web Today with the plan unknown shows the plan-check line in the Spotlight's slot and does not read the Spotlight, so the page shows one failure line. The web workout shows one line under the header, not one per card. | Design §5 "One line per page"; the web resolves the plan once per page; the iPhone keeps per-card lines because each card is its own read. |
| RD-A6-40 | The iPhone trial notice stays out of A6. | 21j spec §19 deferral; brief §9 asks for states on affected UI, and the iPhone has no trial notice surface. |

## Open Questions

None. The owner's gate is the Production promotion of Overload 2.0.

**Owner notes:**

- **Flagged dependency (RD-A6-33):** `@axe-core/playwright`, dev-only, e2e only. Say so if you would rather not add it; PR 7 then drops it.
- **Upstream amendments (not edited here):**
  - `phase-3-architecture.md` §9: mark the "Proposed fix" as adopted by A6 (RD-A6-7 to RD-A6-10). Its matrix's Spotlight "Off or error" cell ("Hidden when nothing to show") should read "Failed line with Retry; with the plan unknown, the plan-check line in its place" (RD-A6-39).
  - The A1 contract §8.2 Increase Contrast row gains "state outlines use `accent`" (RD-A6-23). Its §2.4 exemption list gains `accentEdge` as a non-sole cue and the offset focus ring on `surfaceInset` (RD-A6-24).
  - 21i spec: the exercise page's stale display now hides Pro parts (RD-A6-12).
  - `docs/planning/pitch-roadmap.md`: the Overload 2.0 row (README RD-1) is unchanged by A6. Nothing in `docs/planning/` is edited.
- **For the store billing pitch:** the iPhone shows the shipped plan-state explanations, including "Update it to keep Pro" (grace), "Manage or cancel anytime" (paid) and "Your subscription ends on…" (canceling), with no link. The plan-state guard allows the noun "subscription" there only. Revisit these words when the store path is decided.
- **Production state:** the free-Pro period is on in Production, so no Free lock appears there. Free states are verified on staging with `dev-test-account --profile free` or `--access free`. Whether the free-Pro period is on for Vercel Preview (staging) is an owner setting. A6 does not change it.
- **Unverified by any run:** VoiceOver, Dynamic Type, Reduce Motion, Reduce Transparency, Increase Contrast and Bold Text on a device. Monthly, annual, canceling and grace on a real Stripe test-mode subscription (owner step). Each is reported as unverified in the PRs.

## Future considerations

- A native trial notice, once the store billing path is decided.
- Android: `isDarkerSystemColorsEnabled` has no Android equivalent (`isHighTextContrastEnabled`), to be decided with Android.
- Move the remaining `truncate` uses to line clamps after a wider audit.
