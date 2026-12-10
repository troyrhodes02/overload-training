# Overload 2.0 · A6 — Entitlement & Accessibility (spec)

**Version:** 0.2 (draft, 2026-12-09; revised after an independent review: RD-A6-41 to RD-A6-52, and amendments to RD-A6-2, -4, -7, -9, -10, -12, -14, -17, -18, -19, -21, -22, -33, -37 and -38)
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
- the `gate*` functions (their behaviour; `gateHistory`'s parameter type narrows to the `capabilities` it already reads, RD-A6-46);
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
  - When the web cannot resolve the plan, a page renders every Free part through a path that computes no Pro value: the shipped "skip progression" read on the workout, a new `withoutPro` mode of the Today view that keeps goals and their reconciliation (RD-A6-44), or the shipped gate with no capabilities on the exercise page. It shows one neutral line instead of falling to the error page.
  - When an iPhone gated read fails or is paused, the app shows no cached Pro value on any surface: the workout, the summary, Today's calls and Spotlight, History → Exercises, the exercise page, Plan & access and the Settings plan row (RD-A6-12).
  - Unknown never reads as Free.
- **Accessibility to the A1 contract** on both clients: keyboard, focus, Reduce Motion, Reduce Transparency, Increase Contrast, announcements, Dynamic Type and targets.
- **Tests** render every entitlement state on every affected surface. They prove a Free account never sees a Pro value and unknown never shows a plan word.

## 2. Problem

See [pitch.md](pitch.md) §1. In short:

- the same lock looks and reads differently across surfaces and clients;
- six feature lists disagree;
- a failed plan check on the web takes Today, the workout (and with it Free logging), the summary, History → Exercises, the exercise page (from History and from the library), Plan and Plan & Billing to the generic error page;
- the iPhone hides a failed calls read in silence and keeps cached Pro values after a failed refresh (the Spotlight, History → Exercises, the exercise page, Plan & access and the Settings plan row);
- the web's half-opacity focus ring on eight primitives is below 3:1, and every box-shadow ring disappears in forced colors;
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
| 2 | Today calls | iPhone | PI | `ProNote` `today-plan` (`TODAY_PRO_NOTE`, `today/today-calls.ts:44`) | `plannedCalls` returns null on error, paused or invalidated (`today-calls.ts:23`), so no call and no note is shown. Nothing is said | Silent failure; words local |
| 3 | Progress Spotlight | web | PI, E1 | Locked line with **Sparkles** in `accentText`, inside a raised, ringed box (`bg-surface-raised ring-1 ring-edge ring-inset rounded-xl`, `components/today/spotlight.tsx:125-136`) | Own read failure: "Progress isn't available right now." with Retry. Plan check failure: Today fails (row 1) | Icon (boards draw a lock in the same box) |
| 4 | Progress Spotlight | iPhone | PI, E1 | Locked line with sparkles in a raised, bordered box (`today/Spotlight.tsx:336-350`) | `TodayProgress` (`today/Spotlight.tsx:459-464`) renders `SpotlightCard` whenever `full.data` holds a spotlight, and shows `SpotlightFailed` only with no data. It ignores `isError` once data exists, and never reads `isPaused`. **After a failed or paused refetch the cached card stays: the e1RM value, the trend, the call, or the lock line** | Icon; stale Pro after a failure |
| 5 | Today finished / summary | web | PI | `UpgradeNote` inline `day-complete` (`app/(app)/page.tsx:104`, `log/[loggedSessionId]/summary/page.tsx:129`) | Summary awaits the entitlement. A throw fails the page | Form; fail-closed |
| 6 | Summary | iPhone | PI | `ProNote` `SUMMARY_PRO_NOTE` (`workout/insight-model.ts:173`) | "Couldn't load next-time calls." with Retry (`workout/summary-model.ts:71`) | Words local |
| 7 | Workout exercise card | web | PI | `UpgradeNote` inline `exercise-card` (`components/logging/exercise-card.tsx:608`) | `getWorkoutView` resolves the entitlement before the calls (`lib/views/workout.ts:45`). A throw fails the workout, **blocking Free logging** | Fail-closed (critical); form |
| 8 | Workout exercise card | iPhone | PI | `ProNote` `CARD_PRO_NOTE` (`insight-model.ts:169`) | `InsightBlock`: skeleton while loading. "Couldn't load the call for this lift." with Retry on error or paused, even with a cached answer (21g RD-6). Logging is unaffected (core and full split) | Words local |
| 9 | History → Exercises | web | PI | Block `UpgradeNote` with `LOGGED_EXERCISES_COPY` title and body (`components/history/logged-exercise-list.tsx`) | `listLoggedExercises` awaits the entitlement (`app/(app)/history/exercises/page.tsx:25`). A throw fails the page | Fail-closed |
| 9b | Exercise page's desktop list pane | web | PI | The list's tags and note, read by `loadLoggedExercisesAction` (`app/(app)/history/actions.ts:47`) from `components/history/logged-exercise-list-pane.tsx` | The action resolves the entitlement inside `listLoggedExercises`. A throw returns "Couldn't load your exercises.", so the Free list is lost | Fail-closed (found in the review sweep) |
| 10 | History → Exercises | iPhone | PI | `ProNote` with the shared words (`history/HistoryExercisesView.tsx:283`) | Load error state only with no data (`:116-140`). `useLoggedExercises` (`api/training.ts:320`) is an overview read (`staleTime: OVERVIEW_STALE_MS`), not an insight read. **After a failed or paused refetch the cached `calls` tags (`:275`) and the Pro note (`:283`) stay, with nothing said** | Stale Pro after a failure |
| 11 | Exercise page note | web | PI, E1, EH | Block note, title "Strength insights are part of Pro". Message: "…smarter progression recommendations…" (`components/exercises/history/exercise-history-page.tsx:266`) | Two routes render the page. `/history/exercises/[exerciseId]` reads through `loadExercisePage` (`app/(app)/history/exercises/load.ts`). **The library route `/exercises/[id]` calls `getExerciseHistory` directly** (`app/(app)/exercises/[id]/page.tsx:57`). Each awaits the entitlement, and a throw fails the page | Words differ from iPhone and the board; fail-closed on both routes |
| 12 | Exercise page note | iPhone | PI, E1, EH | `ProNote` `HISTORY_PRO_NOTE` (`exercise-history/ExerciseHistoryScreen.tsx:55`) | `keepPreviousData` with a stale banner ("Can't reach Overload. Showing what was last loaded.", `:328`). **Cached Pro records, trends and calls stay visible** | Stale Pro after a failure |
| 13 | Record tiles | both | E1, EH | Lock and "Part of Pro" (`components/layered/record-tile.tsx`, `ui/RecordTile.tsx`). Locked is inferred from `bestE1rm === null` / `repRecords === null` (`exercise-records.tsx:80`, `exercise-history/history-model.ts`) | — | Correct only from a resolved read; unpinned |
| 14 | Trend segments | both | E1 | Locked segment, inferred from `trend === null` (web `exercise-trend.tsx:152`). Web words "{tab} trends are part of Pro." (`exercise-trend.tsx:164`); iPhone "The e1RM and weight trends are part of Pro." (`history-model.ts:346`) | — | Words differ; a withheld-by-unknown trend would read as locked |
| 15 | Plan → import entry | web | IM | Plain line with a lock: "Importing a written plan is part of Pro. Explore Pro" (`components/plan/import-entry.tsx:36`) | `ImportEntry` is async and resolves the entitlement. A throw fails Plan | Form; fail-closed |
| 16 | `/plan/import` | web | IM | Gate card "Importing a plan is part of Pro" (`app/(app)/plan/import/page.tsx:51`) | Throw fails the page | Words; fail-closed |
| 17 | Plan & Billing | web | — | Free and Pro plan cards with local `FREE` and `PRO` bullets (`components/billing/plan-billing.tsx:56-69`), under "Compare plans" in the right column (`lg:grid-cols-[minmax(0,1fr)_360px]`, `:222`; stacked from 1024, two across at 768–1023, `:425`). PRO says "recommendations" and omits import | `getBillingScreen` has no catch (`app/(app)/settings/billing/page.tsx`). Error page | Lists; fail-closed |
| 18 | Plan & access | iPhone | — | `planSections` from `proHighlights({client:"app"})` and the local `FREE_ALWAYS` (`account/plan-model.ts`) | `LoadErrorState` with no data. **With cached data after a failed refetch, the cached label stays** (`account/PlanAccessScreen.tsx:29`) | Lists; stale label |
| 19 | Settings plan row | web | — | Short label | `getBillingScreen(account).catch(() => null)`: the row shows no value | None |
| 20 | Settings plan row | iPhone | — | `billingCopy(...).shortLabel` from `me` | "—" with no `me` (`app/(tabs)/more/settings.tsx:45-50`). **With a cached `me` after a failed or paused refetch, the cached label stays** (`useMe`, `api/queries.ts:98`, `staleTime: 30_000`) | Stale label |
| 21 | `/pricing`, `/welcome` | public web | — | `FREE_FEATURES` (8) and `PRO_FEATURES` (4) (`lib/marketing/copy.ts`) | Static | A seventh list source |
| 22 | Trial notice | web | — | `proHighlights()` lines (`lib/billing/trial-notice.ts:57`). The same lines reach iPhone Plan & access as `MePlanDto.proIncludes` (`lib/api/mobile/account-settings.ts:85`). Their words differ from the boards: "…with the weight to try and why, using your RIR", "Estimated one-rep max trends and stall detection", "Importing a plan you've already written" (`lib/billing/pro-highlights.ts:14-21`) | `getTrialNotice` catches | List source; words differ from the boards |
| 23 | Help `free-and-pro`, `check-your-plan` | both | — | Prose lists (`packages/shared/src/help/articles/account.ts`) | Static | Unchecked against the lists |

**The iPhone sweep** (every hook in `apps/mobile/src/api/` whose answer carries a gated value or a plan state, and every consumer of `locked`):

| Read | Consumers | After a failed or paused refetch with cached data | A6 |
|---|---|---|---|
| `useWorkoutInsights` | `InsightBlock` via `insightFor` | Error line; the cached call is hidden (21g RD-6) | Kept |
| `useHistoryInsights` | `SummaryScreen` | Error line; cached calls hidden. During a Retry the read is invalidated (TanStack marks a failed read invalidated), so loading shows, not the cached calls | Kept |
| `useTodayInsights` | `plannedCalls` (Today's list and note) | No calls and no note, nothing said | RD-A6-13 line |
| `useTodayInsights` | `TodayProgress` (the Spotlight) | **The cached card stays** | RD-A6-41 |
| `useLoggedExercises` | `HistoryExercisesView` | **Cached tags and the note stay** | RD-A6-42 |
| `useExerciseHistory` | `ExerciseHistoryScreen` | **Cached records, trends and calls stay** under the stale banner | RD-A6-12 |
| `usePlanAccess` | `PlanAccessScreen` | **The cached label, explanation and problem banner stay** | RD-A6-12 |
| `useMe` | Settings plan row | **The cached label stays** | RD-A6-43 |
| `useMe` | More, Profile, the tour, What's New, the invitation | No plan word or Pro value is shown from it | None |
| `useGoal*`, `useGoalCardSource`, `useSetCardSource`, `useWorkoutCardSets`, `usePlan*`, `useExercise*`, social and library reads | Goals, progress cards, Plan, library, You | No gated field (`contracts/goals.ts`, `cards.ts`, `plan.ts`, `exercises.ts` carry no `locked`, call or trend) | None |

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
| No global focus rule; `outline-ring/50` only | `app/globals.css` (`@layer base`, `:338`) | One `:focus-visible` outline |
| Half-opacity focus: `ring-[3px] ring-ring/50` with no offset (1.75–2.27:1, fails 3:1; lost in forced colors) | `components/ui/{badge,radio-group,sheet,textarea,tabs,select,switch,toggle}.tsx` (badge's destructive variant uses `ring-destructive/20` and `/40`) | Use the base rule |
| Full ring, but a box-shadow: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` (passes 3:1 at 3.29–5.46, see §4.2; lost in forced colors) | `components/ui/button.tsx:20`, `ui/input.tsx:10`, `ui/native-select.tsx:17`; the dialog close (`ui/dialog.tsx:73`) uses the same ring on `focus:`, so it also shows on a mouse click | Use the base rule (forced colors only) |
| 96 uses of `outline-none` in `components/`, 82 with a ring utility on the same line (another 4 in `app/`) | across `components/` | Remove `outline-none` where the base rule applies |
| About 70 raw links with no focus style | including `components/shell/app-nav.tsx`, `components/shell/tab-bar.tsx` | Base rule covers them |
| Set-editor inputs show focus only with a 1 px border | `components/logging/exercise-card.tsx` (the inline set editor) | Base rule |
| Overlay animations ignore Reduce Motion | `components/ui/{dialog,sheet,alert-dialog,popover,dropdown-menu,select}.tsx` | `motion-reduce:` fade |
| Skeleton pulse ignores Reduce Motion (46 users) | `components/ui/skeleton.tsx` | `motion-reduce:animate-none` |
| The position dots' width transition ignores Reduce Motion. Card paging already honours it (`motion-safe:` fade and `motion-reduce:transition-none`, `:431-435`) | `components/logging/workout-runner.tsx:378` | `motion-reduce:transition-none` on the dots |
| Seven hand-rolled blur bars | `app/(app)/exercises/page.tsx:51`, `app/(app)/gyms/page.tsx:75`, `components/plan/plan-bits.tsx:31`, `components/plan/import/source-intake.tsx:400`, `components/plan/import/import-flow.tsx:539`, `components/history/workout-editor.tsx:521`, `components/marketing/marketing-frame.tsx:18` | `glass` utility |
| An eighth `backdrop-blur-md`, on a decorative product mock on the landing page | `components/landing/product-bits.tsx:60` | Not changed: D restyles the landing page. Exempt from the guard by path, with that reason (RD-A6-22) |
| No `prefers-contrast` or forced-colors handling | `app/globals.css` | Increase Contrast block; outline focus |
| Unlabelled plan-import inputs | `components/plan/import/import-flow.tsx:739`, `:745`, `:1117`, `:1196`, `:1202` | Labels |
| Targets under 44 | `Button size="sm"` (≈55 uses); sidebar sub-links `min-h-9`; `layered/segmented-control.tsx` `min-h-9`; help chips `h-10`; `history/workout-editor.tsx:368,413`; `plan/imported-banner.tsx:30`; `cards/card-adjust.tsx:254`; the dialog ×; `sm:h-9` dialog buttons | 44 hit areas |
| Pages with no `h1` | `/log/start`, `/log/wing-it`, `logging/swap-picker.tsx:86`, `logging/change-exercise-picker.tsx:116`, the workout editor | Headings |
| `aria-current` inconsistent | `shell/app-nav.tsx:95-97` and `shell/tab-bar.tsx` | One helper |
| The workout title truncates | `logging/workout-runner.tsx:307` (and 13 other `truncate` uses) | Two lines before truncation |
| Error page is not Layered and has no heading | `app/(app)/error.tsx` | Restyle |
| No automated accessibility check | `e2e/` | Hand-written keyboard, heading and guard tests; axe only if the owner approves its dev dependency (RD-A6-33) |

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

1. **Server enforcement is unchanged.** Every gated reader still calls `entitlementFor` and still throws if resolution throws. No reader catches and returns an ungated result. A6 adds catches only in the *view* layer (web pages, view builders and one read-only server action), and §8.1 lists every one (RD-A6-51). There, unknown leads to a path that computes no Pro value for display, or to the shipped gate with an empty capability set (RD-A6-9, RD-A6-46).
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
4. **A failed refresh on iPhone is unknown.** A cached Pro value or plan label is hidden once the latest read of it failed (`isError`) or is paused (`isPaused`) (RD-A6-12). The shipped 21g rule already does this for the workout's and the summary's calls and Today's planned list. A6 extends it to every other gated read (§4.1, the iPhone sweep): the Spotlight, History → Exercises, the exercise page, Plan & access and the Settings plan row.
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
| `listCalls` | Couldn't load the calls for your exercises. | iPhone History → Exercises after a failed refresh (RD-A6-42) |
| `card` | Couldn't load the call for this lift. | iPhone exercise card (shipped `CARD_INSIGHT_ERROR`, moved here) |
| `summary` | Couldn't load next-time calls. | iPhone summary (shipped `SUMMARY_CALLS_ERROR`, moved here) |

A test pins that no `PLAN_CHECK_COPY` value contains "Free", "Pro" or "locked".

### 6.3 Per surface

The full table is in design.md §7. The mechanics:

| Surface | Unknown detected by | Renders |
|---|---|---|
| Today (web) | `checkPlan` → unknown | `getTodayView(account, { now, withoutPro: true, spotlight: false })` (new mode, RD-A6-44): the block card, the workout card without calls, goals (reconciled first, as today) and the day-complete goal rows. No Spotlight read. `PlanCheckFailed` in the Spotlight's slot. **Not** `core: true`, which returns `goals: null` and `sessionGoals: []` and skips reconciliation (`lib/views/today.ts:139-151`) |
| Workout (web) | `checkPlan` → unknown | `getWorkoutView(..., { skipProgression: true })`. `PlanCheckFailed` under the header |
| Summary (web) | `checkPlan` → unknown | Sets, time, new-best-set cards and goal rows (`getSessionGoalSummary`). No gated summary read. `PlanCheckFailed` in the calls' slot |
| History → Exercises (web) | `checkPlan` → unknown | `listLoggedExercises(account, { calls: false })` (new option: skips the call computation, returns no `calls` and `locked: null`). `PlanCheckFailed` in the note's slot. The ≥1024 detail pane renders the exercise page with `planUnknown` and without a second line (one line per page) |
| Exercise page (web), both routes | `checkPlan` → unknown | `/history/exercises/[exerciseId]` and the library route `/exercises/[id]` both read through `loadExercisePage(account, id, sp, { planUnknown: true })` (RD-A6-45). The history DTO is gated with `WITHHOLD_ALL` (RD-A6-9, RD-A6-46), `locked` forced to null. No Best e1RM or Rep records tile, no e1RM or Weight segment (not drawn, never locked). `PlanCheckFailed` in the note's slot |
| Exercise page's list pane (web) | `checkPlan` → unknown inside `loadLoggedExercisesAction` | The list with `calls: false`. No tags, no note and no second line (the page already shows one) (RD-A6-45) |
| Plan (web) | `ImportEntry` catches | Nothing |
| `/plan/import` (web) | `checkPlan` → unknown | `PlanCheckFailed` instead of the gate card or the form |
| Plan & Billing (web) | `getBillingScreen` throws | `PlanCheckFailed` in the plan card. No purchase, portal or trial actions, no "Current" marker on either list card, and no annual-price sentence. Lists and Questions stay |
| Settings row (web) | shipped catch | No value |
| Today calls (iPhone) | `useTodayInsights` `isError` or `isPaused` | Calls and the note hidden (shipped) and the `todayCalls` line with Retry under the workout card |
| Spotlight (iPhone) | `useTodayInsights` `isError` or `isPaused`, with or without data | `spotlightView(read, data)` (new, pure, `today/spotlight-model.ts`, the same order as `insightFor`): paused or failed → the shipped `SpotlightFailed` ("Progress isn't available right now." with Retry); fetching with no data or invalidated → the skeleton. Never the cached card, value, call or lock line (RD-A6-41) |
| Workout, summary (iPhone) | shipped | Shipped per-card and summary errors |
| History → Exercises (iPhone) | `useLoggedExercises` `isError` or `isPaused` with data | The cached list (names, last-done facts, New best) stays. `withoutCalls(data)` (new, pure, `history/logged-exercises-model.ts`) removes `calls` and sets `locked: null`, so no tag and no note. The `listCalls` line with Retry in the note's slot (RD-A6-42) |
| Exercise page (iPhone) | `useExerciseHistory` `isError` or `isPaused` with data | `withoutProParts(dto)` (new, pure, `history-model.ts`), the shipped stale banner, and the `insights` line with Retry in the note's slot |
| Plan & access (iPhone) | `usePlanAccess` `isError` or `isPaused` with data | `PlanCheckFailed` in place of the label, the explanation and the payment-problem banner. Lists headed "Pro includes" and "Free always includes". Footer unchanged |
| Settings row (iPhone) | `me` not loaded, or `useMe` `isError` or `isPaused` with data | No value (was "—" with no data, and the cached label after a failed refetch) (RD-A6-43) |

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

/** The shipped dismissal keys, unchanged (RD-A6-18). */
export const PRO_NOTE_DISMISS_KEY: Record<ProNoteSurface, string> = {
  todayPlan: "today-plan",
  exerciseCard: "exercise-card",
  dayComplete: "day-complete",
  historyExercises: "history-exercises",
  exerciseHistory: "exercise-page",
};
```

- `SPOTLIGHT_COPY` and `LOGGED_EXERCISES_COPY` stay where they are and are referenced, not copied.
- **Dismissal keys.** The web stores `overload.upgradeNote.dismissed.${PRO_NOTE_DISMISS_KEY[surface]}` (`components/billing/upgrade-note.tsx:46`). The map holds every key shipped today, all five of them: `today-plan` (`components/today/workout-card.tsx:173`), `exercise-card` (`components/logging/exercise-card.tsx:607`), `day-complete` (Today's finished state `app/(app)/page.tsx:103` and the summary `log/[loggedSessionId]/summary/page.tsx:128`), `exercise-page` (`components/exercises/history/exercise-history-page.tsx:264`) and `history-exercises` (`components/history/logged-exercise-list.tsx:197`). No other dismissal key exists (`overload.upgradeNote.dismissed.` appears only in `upgrade-note.tsx`). A test pins the map to these five strings, so earlier dismissals never reset.
- The iPhone's in-memory store (`insights/pro-note-store.ts`) keys by the same map. Its shipped keys (`summary`, `exercise-history`) only lived until the app restarted, and an OTA restarts the app, so nothing a lifter chose is lost. The iPhone's local `ProNoteSurface` type is replaced by the shared one.

### 7.2 `packages/shared/src/billing/features.ts` (new)

```ts
import { PLAN_CAPABILITIES, type Capability } from "./plans";

export type FeatureLine = { web: string; app: string; helpTerm: string };

/**
 * Pro, in the words of p3e-dBilling-* and p3e-access-* (RD-A6-2, RD-A6-49).
 * Keyed by capability: a new Pro capability is a type error until it has a line.
 */
export const PRO_FEATURES: Record<Capability, FeatureLine> = {
  progression_insights: {
    web: "Progress, hold, and deload calls, with the weight to try and the reason",
    app: "Progress, hold, and deload calls, with the weight to try and the reason",
    helpTerm: "deload",
  },
  e1rm_trends: { web: "e1RM trend and stall detection", app: "e1RM trend and stall detection", helpTerm: "e1RM" },
  exercise_history_intelligence: {
    web: "Rep records and the call each past session led to",
    app: "Rep records and the call each past session led to",
    helpTerm: "rep record",
  },
  // Shown only while plan import is switched on (RD-A5-69, RD-A6-16).
  plan_import: { web: "Import a written plan", app: "Import a written plan, on the web", helpTerm: "import" },
};

/** The lines in PLAN_CAPABILITIES.pro order; import only when `planImport`. */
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

Consumers, and when each changes (RD-A6-49):

- **`apps/web/src/lib/marketing/copy.ts`** (PR 1, words unchanged).
  - It re-exports `FREE_FEATURES` (the same eight strings it holds today).
  - Its `PRO_FEATURES` becomes `[EVERYTHING_IN_FREE, ...proFeatures({ client: "web", planImport: false })]`. Those are the same four strings it holds today (`copy.ts:234-239`), which already match the board.
  - The public pages never pass `planImport: true` (RD-A6-16).
- **`apps/mobile/src/account/plan-model.ts`** (PR 1, words unchanged). The local `FREE_ALWAYS` is removed in favour of the shared one (the same three strings). `proIncludes` still comes from the server's `MePlanDto`.
- **`apps/web/src/lib/billing/pro-highlights.ts`** (PR 4, **words change**). Today its own `Record<Capability, string>` holds words that differ from the boards (§4.1 row 22). In PR 4, `proHighlights(opts)` keeps its signature (`{ planImportEnabled?, client? }`) and returns `proFeatures({ client: opts.client ?? "web", planImport: opts.planImportEnabled ?? isPlanImportEnabled() })`. The change reaches two places:
  - **iPhone Plan & access**, through `GET /me/plan` `proIncludes` (`lib/api/mobile/account-settings.ts:85`). Installed builds show the server's strings as they are, so every build shows the new words with no app update. The API shape is unchanged.
  - **The web trial notice** (`lib/billing/trial-notice.ts:57`).

  | Capability | Shipped line | New line (web; the app adds ", on the web" to import) |
  |---|---|---|
  | `progression_insights` | Progress, hold, and deload calls, with the weight to try and why, using your RIR | Progress, hold, and deload calls, with the weight to try and the reason |
  | `e1rm_trends` | Estimated one-rep max trends and stall detection | e1RM trend and stall detection |
  | `exercise_history_intelligence` | Rep records and the call each past session led to | (unchanged) |
  | `plan_import` | Importing a plan you've already written | Import a written plan |

  The same PR updates the help articles' list words (help parity, §15) and the shared-content tests that pin the old strings (`apps/mobile/tests/account-settings.test.tsx:508` and `:552` are fixtures of the server's words and change with it).
- **`apps/web/src/components/billing/plan-billing.tsx`** (PR 4, words change). The local `FREE` and `PRO` constants (`:56-69`) are removed. The two list cards render "Pro adds" (`proHighlights({ client: "web" })`) and "Free always includes" (`[...FREE_ALWAYS, ...FREE_ALWAYS_WEB_ONLY]`) through `components/billing/feature-lists.tsx` (RD-A6-17).

### 7.3 `packages/shared/src/billing/iphone-words.ts` (new; RD-A6-14)

- **`IPHONE_PURCHASE_FORBIDDEN`** is the shipped A5 set, moved here from `help/catalog.ts` (which re-exports it as `IPHONE_BILLING_FORBIDDEN`, so A5's tests keep passing). It refuses:
  - a price or `$`, `/mo`, `/yr`;
  - `check\s?out`, `subscri(b|p)`;
  - words starting `upgrad`, `purchas`, `pric` or `buy`.
- **`IPHONE_PLAN_STATE_FORBIDDEN`** is the same set except that the nouns `subscription` and `subscriptions` are allowed. The verb (`subscribe`, `subscribing`, `subscribed`) is still refused. It applies only to the plan-state words `billingCopy` returns for display on iPhone (labels and explanations), because the approved `p3e-access-*` board draws "Paid subscriptions are temporarily unavailable." and the canceling explanation names "Your subscription".
- **`assertIphoneWords(text, set)`** is used by the unit tests on both sides. It replaces the ad-hoc regexes in four mobile screen tests, and in each of them it still scans **the rendered screen text**, not only the constants A6 owns (RD-A6-14):
  - `apps/mobile/tests/screens.test.tsx:238` (More, then Settings): the text of every rendered `Text` node, against `IPHONE_PURCHASE_FORBIDDEN`;
  - `account-settings.test.tsx:194` (More) against `IPHONE_PURCHASE_FORBIDDEN`, and `:557` (Plan & access) against `IPHONE_PLAN_STATE_FORBIDDEN`, because that screen shows the plan-state explanation;
  - `insights.test.tsx:381` (the workout on Free) against `IPHONE_PURCHASE_FORBIDDEN`.
- **The screen checks never get weaker.** The replaced regexes are `/upgrade|subscribe|buy|price|\$/i`, `/subscribe|upgrade|\$/i`, `/\$|price|checkout|subscribe/i` and `/Explore Pro|Upgrade|Subscribe|\$/`. Every word they were written for ("upgrade", "subscribe", "buy", "price", "checkout", "$") is refused by the set that replaces each one, in every form (the sets match by stem), and a unit test pins those words against both sets. The sets add more (`purchas`, `/mo`, `/yr`, "subscription" outside plan-state words). The assertions beside them stay as they are: no button and no link on Plan & access (`:558-559`), no link on the workout (`:382`), and "Explore Pro" absent (`:381`, kept as its own assertion because "Explore Pro" is not a purchase word). A helper `renderedText(screen)` (`apps/mobile/tests/support/`) joins every `Text` node's children, so text inside a row, a banner or a list header is scanned too. A unit test pins that each set refuses every string the old regex refused.

### 7.4 `packages/shared/src/design/contrast-mode.ts` (new; RD-A6-23)

`increasedContrast(colors: LayeredColors): LayeredColors` returns a palette derived from the token values with nothing new typed:

- `edge`, `edgeStrong` and `cardRing` at double alpha (capped at `ff`);
- `textSecondary` mixed 10% toward `text`;
- `accentEdge` set to `accent`.

The iPhone `ThemeProvider` selects it at runtime while `isDarkerSystemColorsEnabled` is true. The web has no token build step: `globals.css` is hand-maintained and `tests/unit/design-tokens.test.ts` keeps it equal to the shared tokens. So the web's `prefers-contrast: more` values are hand-written in `globals.css` from `increasedContrast(colors)` and pinned by that test (§10.1 item 9, RD-A6-50). A test pins the derived values against `contrast.ts` and checks every §4.2 text pair still passes on the derived palette.

## 8. Web

### 8.1 `apps/web/src/lib/entitlements/plan-check.ts` (new, server-only)

```ts
/** A fixed route segment for the log line; never a URL, id or account value. */
export type PlanCheckRoute =
  | "today" | "workout" | "summary" | "history-exercises" | "exercise"
  | "exercise-list-pane" | "plan" | "plan-import" | "billing";

export type PlanCheck =
  | { status: "resolved"; entitlement: RequestEntitlement }
  | { status: "unknown" };

/** The view layer's plan check. Never maps a failure to a plan (RD-A6-7, RD-A6-9). */
export async function checkPlan(
  account: Account,
  opts: { route: PlanCheckRoute; now?: Date },
): Promise<PlanCheck> {
  try {
    return { status: "resolved", entitlement: await resolveRequestEntitlement(account, opts.now) };
  } catch (error) {
    logViewFailure("plan_check", opts.route, error); // error name and route only (RD-A6-38)
    return { status: "unknown" };
  }
}

/** One log line for every view-layer catch A6 adds: `[a6] <kind> <route> <error.name>`. */
export function logViewFailure(kind: "plan_check" | "calls" | "billing", route: PlanCheckRoute, error: unknown): void;
```

- **`WITHHOLD_ALL`** (`lib/entitlements/unknown.ts`, server-only) is typed `Pick<ResolvedEntitlement, "capabilities">`: a frozen object whose only key is an empty capability set (RD-A6-46). It has no `plan`, `displayState`, `sources` or `trialDaysLeft`, so passing it to `billingCopy` (which takes a `DisplayState`), `toEntitlementDto` (`lib/views/me.ts:31`) or anything else that reads a plan is a type error, not a convention.
  - `gateHistory` is the only gate that takes an entitlement object (`gatePlanned`, `gateOccurrence` and `gateSessionSummary` take a boolean), and it reads only `resolved.capabilities` (`lib/entitlements/gate.ts:129-135`). Its second parameter's type narrows from `ResolvedEntitlement` to `Pick<ResolvedEntitlement, "capabilities">`. Every existing caller still type-checks, and no behaviour changes.
  - Only the exercise-history view builder passes it, to `gateHistory`, so unknown strips exactly what Free strips. Then `locked` is set to null.
  - A guard test pins its importers to `lib/progression/history-queries.ts`. A second guard fails on a `"free"` literal (`plan: "free"`, `displayState: "free"`, `capabilitiesFor("free")`) in `plan-check.ts`, `unknown.ts` or any A6 view-layer catch, so no code maps unknown to Free.
- **The view-layer catches A6 adds** are exactly these, and a guard test pins the list (RD-A6-51):
  1. `checkPlan` (every page in §8.2, `ImportEntry` and `loadLoggedExercisesAction`);
  2. the calls fallbacks on Today, the workout and the summary, after the plan resolved (RD-A6-10);
  3. Plan & Billing's `getBillingScreen` call (`app/(app)/settings/billing/page.tsx`).

  Each logs through `logViewFailure`. `resolveEntitlement`, `entitlementFor` and the gated readers keep throwing.

### 8.2 Pages and builders

| File | Change |
|---|---|
| `app/(app)/page.tsx` | `checkPlan(account, { route: "today", now })` first, alongside `getThisWeek` and the invitation read. Unknown → `getTodayView(account, { now, withoutPro: true, spotlight: false })`, no `getTodaySpotlight`, `PlanCheckFailed` in the Spotlight slot. Resolved → as today with the resolved entitlement, but a throw from `getTodayView` falls back once to the `withoutPro` read with the `workoutCalls` line (RD-A6-10). A throw from the fallback (a Free read failed) still reaches the error page |
| `lib/views/today.ts` | **A new option, `withoutPro?: boolean`** (RD-A6-44). The earlier "no signature change, `core` exists" was wrong: `core` returns `goals: null` and `sessionGoals: []` and skips `reconcileGoalCompletionsSafely` (`:139-151`), which would drop Free goals. With `withoutPro`: the entitlement is never resolved and `opts.entitlement` is ignored; the dashboard, greeting, unfinished workouts, Wing-It and Recent are read as today; goal completion is reconciled and goals and session goal rows are read exactly as on the full path; `plannedProgression` is `[]`, `sessionSummary` is `null`, and `spotlight` is absent; no gated reader (`getPlannedProgression`, `getSessionProgressionSummary`, `getSpotlight`) is called. `core` keeps its meaning (the mobile `?fields=core`). Setting both is a programming error and throws. The mobile `/today` route never sets `withoutPro` (a guard test scans `app/api/mobile/`), so the API is unchanged |
| `app/(app)/log/[loggedSessionId]/page.tsx`, `lib/views/workout.ts` | Unknown → `skipProgression: true` and `PlanCheckFailed` under the header. Resolved with a calls throw → `skipProgression: true` and `workoutCalls` |
| `app/(app)/log/[loggedSessionId]/summary/page.tsx` | Unknown → no gated summary read; the detail, new-best-set cards and `getSessionGoalSummary` as today; `PlanCheckFailed` in the calls' slot |
| `app/(app)/history/exercises/page.tsx`, `lib/progression/logged-exercise-list.ts` | `listLoggedExercises(account, { calls: false })` on unknown. The ≥1024 detail pane gets `planUnknown` and no second line |
| `app/(app)/history/exercises/load.ts`, `lib/progression/history-queries.ts` | `loadExercisePage(account, id, sp, { planUnknown })`: with `planUnknown`, `getExerciseHistory` skips `entitlementFor` and gates with `WITHHOLD_ALL`, then sets `locked: null`. The page passes `planUnknown` to the components, which skip the Pro tiles and segments (§8.3) |
| `app/(app)/history/exercises/[exerciseId]/page.tsx` | `checkPlan(account, { route: "exercise" })`, then `loadExercisePage` with `planUnknown` on unknown, and `PlanCheckFailed` in the note's slot |
| `app/(app)/exercises/[id]/page.tsx` (the library route) | **Added by the review.** It calls `getExerciseHistory` directly today (`:57`). It moves to `loadExercisePage` (the same reads: `getExercise`, the gated history, `getExerciseGoals`; `notFound()` when it returns null), so both exercise routes share one fail-closed path. `checkPlan(account, { route: "exercise" })` first; unknown → `planUnknown` and `PlanCheckFailed` (RD-A6-45) |
| `app/(app)/history/actions.ts` `loadLoggedExercisesAction` | **Found in the sweep.** `checkPlan(account, { route: "exercise-list-pane" })`; unknown → `listLoggedExercises(account, { calls: false })` instead of an error. The pane renders the list with no tags, no note and no line of its own (RD-A6-45) |
| `components/plan/import-entry.tsx` | `checkPlan(account, { route: "plan" })`. Unknown → render nothing |
| `app/(app)/plan/import/page.tsx` | `checkPlan(account, { route: "plan-import" })`. Unknown → `PlanCheckFailed`. Gate card title "Importing a written plan is part of Pro." |
| `app/(app)/settings/billing/page.tsx` | `getBillingScreen(...)` in try; a throw logs `logViewFailure("billing", "billing", error)` → `PlanBilling` in its `unknown` mode (plan card shows `PlanCheckFailed`; the list cards and Questions stay, with no "Current" marker and no annual-price sentence; no actions) |
| `app/(app)/error.tsx` | Layered restyle with an `h1` (RD-A6-27) |

### 8.3 Components

| File | Change |
|---|---|
| `components/billing/upgrade-note.tsx` | Both variants render the Pro note (tinted `accent-soft`, `ring-1 ring-accent-edge`, `Sparkles`, the × at 44). Props become `{ surface: ProNoteSurface }`; the words come from `PRO_NOTE`. "Explore Pro" stays a link to `UPGRADE_HREF` |
| `components/layered/lock-line.tsx` (new) | `{ children, explore?: boolean, boxed?: boolean }`. `Lock` 16 in `text-text-secondary`, callout in `text-text-secondary`. An optional "Explore Pro" link. `boxed` draws the shipped Spotlight box: `rounded-xl bg-surface-raised px-3 py-2.5 ring-1 ring-edge ring-inset` (`components/today/spotlight.tsx:127`), as `p3x-spotlight-*` and `p3e-freeToday-*` draw it (RD-A6-47). Unboxed (plan import, trend) it has no fill, as `p3e-entStates-*` draws the plan-import line |
| `components/billing/plan-check-failed.tsx` (new, client) | Title, body, secondary Button "Retry" calling `router.refresh()` inside `useTransition` ("Retrying…", disabled). `role="status"` |
| `components/today/spotlight.tsx` | The locked line becomes `<LockLine boxed>`: the same box, with the lock in `text-text-secondary` in place of `Sparkles` in `text-accent-text` |
| `components/plan/import-entry.tsx` | Free and on → `LockLine explore` with `LOCK_COPY.planImport` |
| `components/exercises/history/exercise-trend.tsx` | **PR 2:** a `planUnknown` prop. With it, the e1RM and Weight views are not built, so no segment is drawn and none reads as locked; today a segment is locked whenever `trend === null` (`:152`), which would mark a plan-unknown trend "part of Pro". Only the Reps view shows, with no segmented control when it is the only view. **PR 4:** the locked line reads `LOCK_COPY.trend` |
| `components/exercises/history/exercise-records.tsx` | **PR 2:** a `planUnknown` prop. With it, the Best e1RM and Rep records tiles are not drawn (Best set and Heaviest weight stay). Without it, `locked` stays inferred from a null value inside a resolved read (RD-A6-6) |
| `components/exercises/history/exercise-history-page.tsx` | **PR 2:** `planUnknown` and `planCheckLine` props, passed to the records and trend, and `PlanCheckFailed` in the note's slot when both are set. **PR 4:** `ProNote surface="exerciseHistory"` (one sentence, no title) |
| `components/billing/plan-billing.tsx`, `components/billing/feature-lists.tsx` (new) | §7.2. The two list cards stay in the shipped right column, "Compare plans" (`lg:grid-cols-[minmax(0,1fr)_360px]`): stacked from 1024 as `p3e-dBilling-*` draws them, two across at 768–1023, one column below 768 (RD-A6-17). "Pro adds" first, then "Free always includes". `unknown` mode |
| `app/(marketing)/pricing/page.tsx`, `app/(marketing)/welcome/page.tsx` | Read the shared lists via `lib/marketing/copy.ts` (no visual change) |

## 9. iPhone

### 9.1 Screens and models (paths under `apps/mobile/src/`)

| File | Change |
|---|---|
| `insights/ProNote.tsx` | Takes `surface: ProNoteSurface`; words from `PRO_NOTE`. Form unchanged |
| `ui/LockLine.tsx` (new) | `locked` icon (SF `lock`) 16 in `textSecondary`, callout in `textSecondary`; icon hidden from VoiceOver. `boxed` draws the shipped Spotlight box (`surfaceRaised`, 1 px `edge` border, radius `lg`, padding `md`/`sm`, `today/Spotlight.tsx:336-350`) (RD-A6-47) |
| `ui/PlanCheckFailed.tsx` (new) | Title, body, secondary 44 Retry. `announceForAccessibility(title)` once on mount |
| `today/today-calls.ts`, `today/TodayView.tsx` | `todayCallsState(read)` returns `"failed"` on error or paused. TodayView renders the `todayCalls` line with Retry under the workout card |
| `today/spotlight-model.ts` (new), `today/Spotlight.tsx`, `today/TodayView.tsx` | **Added by the review** (RD-A6-41). `spotlightView(read, data)` is pure and follows `insightFor`'s order: paused → `failed`; fetching with no data or invalidated → `loading`; error → `failed`; invalidated → `loading`; no data → `loading`; `spotlight === null` → `none`; otherwise `card`. `TodayProgress` takes the `InsightReadState` that TodayView already builds for the same query (`insightRead`, `TodayView.tsx:89-92`) and renders from `spotlightView`, so a failed or paused refresh shows `SpotlightFailed` and never the cached card, value, call or lock line. The failure check runs before the `spotlight === null` check, so a cached "nothing to feature" never hides a failure |
| `today/Spotlight.tsx` | Locked line becomes `<LockLine boxed>` (the lock replaces the sparkles; the box stays) |
| `history/logged-exercises-model.ts` (new), `history/HistoryExercisesView.tsx` | **Added by the review** (RD-A6-42). `ExercisesBody` takes `isPaused` and `isError` with the data. With data and either flag: it renders `withoutCalls(data)` (pure: `calls` removed, `locked: null`), so no row has a tag and no Pro note shows, and the `listCalls` line with Retry stands in the note's slot. The list itself (names, last-done facts, New best, search and sort) stays, because it is Free. With no data the shipped load error stays |
| `workout/insight-model.ts`, `workout/summary-model.ts` | `CARD_PRO_NOTE`, `SUMMARY_PRO_NOTE`, `CARD_INSIGHT_ERROR` and `SUMMARY_CALLS_ERROR` re-export the shared words (names kept for the tests) |
| `exercise-history/history-model.ts` | `withoutProParts(dto)`: returns the DTO with `next`, `nextByWorkout`, `records.bestE1rm`, `records.repRecords`, `trend.e1rm` and `trend.weight` removed, session calls `none` and `locked: null`. `TREND_LOCKED_COPY` re-exports `LOCK_COPY.trend` |
| `exercise-history/ExerciseHistoryScreen.tsx` | `stale` becomes `query.isError \|\| query.isPaused` (today `query.isError` only, `:115`). When `stale`: render `withoutProParts`, no note, the `insights` line. `HISTORY_PRO_NOTE` from shared |
| `account/plan-model.ts`, `account/PlanAccessScreen.tsx` | `planSections(plan, { unknown })`. With cached data and `isError` or `isPaused`: `PlanCheckFailed` in place of the label, the explanation and the problem banner; "Pro includes". `FREE_ALWAYS` from shared |
| `app/(tabs)/more/settings.tsx` | Plan row value `undefined` (not "—") when `me` has not loaded, **and when `me.isError` or `me.isPaused` with cached data** (RD-A6-43). A pure `planRowValue(me)` is tested |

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
- **The screen scans** (§7.3) keep running over the rendered text of More, Settings, Plan & access and the workout on Free.

## 10. Accessibility plan

### 10.1 Web

1. **Skip link** (`components/shell/skip-link.tsx`).
   - `<a href="#main" className="sr-only focus:not-sr-only …">Skip to content</a>`, the first child of the `(app)` shell and the marketing frame.
   - `components/shell/app-shell.tsx` gives `<main id="main" tabIndex={-1} className="outline-none focus-visible:…">`. The programmatic focus target shows no ring on click.
   - `source-intake.tsx:224` becomes a `div`.
2. **Focus** (`app/globals.css`). The inventory (§4.3) has three groups, and all three end on the same rule:
   - eight primitives with the half-opacity ring (badge, radio-group, sheet, textarea, tabs, select, switch, toggle) fail 3:1 and vanish in forced colors;
   - `Button`, `Input` and `NativeSelect` already draw a full `ring-2 ring-ring ring-offset-2`, which passes 3:1 (§4.2). They fail only in forced colors, because the ring is a box-shadow. Their move to the outline is for forced colors, and their look in normal colors is the same 2 px ring at a 2 px offset;
   - the dialog close uses the full ring on `focus:`, so it also shows on a mouse click. It moves to `:focus-visible`.

   ```css
   @layer base {
     :focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
     @media (forced-colors: active) { :focus-visible { outline-color: Highlight; } }
   }
   ```

   - `outline-ring/50` is removed from `*`.
   - In `components/ui/*`, `focus-visible:ring-[3px] focus-visible:ring-ring/50`, `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` and `focus-visible:border-ring` give way to the base rule.
   - `outline-none` (96 uses in `components/`, 82 with a ring on the same line, and 4 in `app/`) is removed where the base rule applies, and kept only on `main#main` and on elements whose focus is drawn by a wrapper that carries the outline (each listed in the guard with its reason).
   - Inputs keep `border-input-edge`.
   - A guard test fails on `ring-ring/50`, on `focus-visible:ring-` used as a focus indicator, or on a `focus:ring` class in `components/`.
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
   - The workout's position dots (`workout-runner.tsx:378`, a `transition-[width]`) add `motion-reduce:transition-none`. Card paging already honours Reduce Motion (`:431-435`: the entry fade is `motion-safe:` and the snap-back has `motion-reduce:transition-none`), so it is kept and a test pins it.
   - Spinners keep turning (RD-A6-21).
8. **Reduce Transparency.** The seven bars replace `bg-canvas/95 backdrop-blur` (or `bg-background/9x`) with the `glass` utility (which already falls back to `glassSolid`). The guard fails on `backdrop-blur` outside the `glass` utility and exempts one path, `components/landing/` (`product-bits.tsx:60`, a decorative product mock that D restyles), with that reason written in the test (RD-A6-22).
9. **Increase Contrast.** There is no token build script: `globals.css` is hand-maintained, and `tests/unit/design-tokens.test.ts` keeps its blocks equal to the shared tokens. So the derived values from §7.4 are **hand-written** in three blocks, each inside `@media (prefers-contrast: more)`: light (`:root`), the explicit dark appearance (`.dark`), and System on a dark device (`@media (prefers-color-scheme: dark) { :root:not(.light) { … } }`, the same selector the shipped system-dark block uses, `globals.css:155`). They sit after the shipped theme blocks and in the same order, so the cascade resolves as theirs does. `design-tokens.test.ts` gains a case that parses the three blocks and checks each declared value equals `increasedContrast(colors)[theme]`, so a token change that is not carried into them fails the test (RD-A6-50).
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
- **One new server module** (`plan-check.ts`, with `checkPlan` and `logViewFailure`) and one server-only constant (`WITHHOLD_ALL`), both view-layer. `getTodayView` gains the `withoutPro` option, which the mobile API never sets. `gateHistory`'s parameter type narrows to what it reads (no behaviour change).
- **No new write.** `dev-test-account --access trial` (§14) is operator tooling for `overload-dev` only.

## 12. Backward compatibility, OTA and build impact

- **API:** unchanged in shape. Installed builds keep working. Older bundles keep their own words and states until they take the OTA. One server string changes in PR 4: `GET /me/plan` `proIncludes` carries the shared lines (RD-A6-49), and every installed build shows the server's strings as they arrive, so builds that never take the OTA show the new words too. Each new line passes the purchase guard.
- **OTA:**
  - all iPhone changes are JavaScript;
  - no native module, font, permission or `app.config.ts` change;
  - `AccessibilityInfo.isDarkerSystemColorsEnabled` and `announceForAccessibility` are React Native core;
  - no token value changes, and `tokens.ts` is a fingerprint input (21e), so it is not edited. The derived palette lives in a new file.
- **Web:**
  - the five shipped `localStorage` dismissal keys are kept (`PRO_NOTE_DISMISS_KEY`), so earlier dismissals carry over;
  - `/pricing` and `/welcome` words are unchanged.
- **Production:** nothing to migrate. At promotion, the release note is re-dated with the other 2.0 entries.

## 13. Authorization and privacy

- **The Free/Pro boundary is untouched.**
  - Every Pro value still comes only from a gated reader that resolved the entitlement.
  - Unknown takes either a path that never computes a Pro value for display (core and skip reads) or the shipped gate with no capabilities, so a Free account and an unknown state receive the same withheld DTO.
  - No new path returns a Pro value.
- **No account id from input.** `checkPlan` takes the `Account` from `requireAccount()`. `WITHHOLD_ALL` carries no account.
- **Logging.** Every A6 view-layer catch logs through `logViewFailure`: the kind, the fixed route segment (`PlanCheckRoute`) and the error's `name`, never the account, email, URL, id or error message (RD-A6-38, RD-A6-51).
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
  - `PRO_NOTE_DISMISS_KEY` equals the five shipped keys (`today-plan`, `exercise-card`, `day-complete`, `history-exercises`, `exercise-page`), and a scan finds no other `overload.upgradeNote.dismissed.` key in `apps/web/src`;
  - the purchase guard over every value.
- `billing-features.test.ts`:
  - the lines pinned to the boards;
  - `PRO_FEATURES` has a line for every `Capability` (also a type error), and `proFeatures` follows `PLAN_CAPABILITIES.pro` order;
  - `proFeatures` adds import only with `planImport: true`, with the app's ", on the web";
  - `FREE_ALWAYS` has three rows and the web adds "No ads, ever";
  - marketing `PRO_FEATURES` and `FREE_FEATURES` equal the shared ones and the strings shipped today (PR 1);
  - `proHighlights` equals `proFeatures` (PR 4, when its words change);
  - **help parity** (PR 4): each line's `helpTerm` appears in `free-and-pro`, and no Pro line appears in `free-and-pro`'s Free paragraph.
- `iphone-words.test.ts`: the purchase and plan-state guards with their pinned failing and passing forms; every word the four replaced screen regexes refused is refused by its replacement; every `DisplayState`; A5's `IPHONE_BILLING_FORBIDDEN` is the same object.
- `contrast-mode.test.ts`: derived values; every text pair passes on the derived palette in both themes.
- `design-tokens.test.ts` (extended): the three hand-written `prefers-contrast: more` blocks in `globals.css` (light, `.dark`, system dark) equal `increasedContrast(colors)` for their theme.
- `layered-design-system.test.ts` (extended): the §4.2 rows added to `TEXT_PAIRS` and `UI_PAIRS`, including the full `ring` on `canvas`, `surface` and `surfaceRaised`. The exemptions (`accentEdge` as a non-sole cue, `ring` on `surfaceInset` behind an offset, decorative edges, `deloadSegment`) are listed with reasons in the test, so a new use is a deliberate edit.

**Web server and views:**

- `plan-check.test.ts`:
  - `checkPlan` returns resolved, or unknown on a throw;
  - `logViewFailure` writes only the kind, the route and the error's `name` (a spy on the logger, with an error whose message holds an email);
  - `WITHHOLD_ALL`'s only key is `capabilities`, and it is empty;
  - guards: `WITHHOLD_ALL` is imported only by `history-queries.ts`; no `"free"` plan or display-state literal in `plan-check.ts`, `unknown.ts` or the A6 catches; the view-layer catches are exactly the three kinds in §8.1; `withoutPro` is never set under `app/api/mobile/`.
- `today-view-without-pro.test.ts` (new): `getTodayView(account, { withoutPro: true })`, with the entitlement resolver and every gated reader mocked to throw, still returns the dashboard, goals and session goal rows, runs `reconcileGoalCompletionsSafely` exactly when the full path would, and returns `plannedProgression: []`, `sessionSummary: null` and no `spotlight`. `withoutPro` with `core` throws.
- `fail-closed.int.test.ts` (against `overload-dev`, `resolveEntitlement` mocked to throw), for a Pro-shaped account with an active goal:
  - the Today view (`withoutPro`), workout view, summary, History → Exercises, the exercise page through `loadExercisePage` (the History route and the library route), and `loadLoggedExercisesAction` each return no Pro field and `locked: null`;
  - the Today view still returns the goal, and a goal the history already met is reconciled;
  - a set logs successfully through the workout's action while unknown;
  - `getBillingScreen` throwing renders no label.
- `billing-gating.int.test.ts` (extended): a Free account through each page builder above receives no Pro field (A6 adds the summary, the library exercise route and the list's `calls: false` path to the shipped suite).

**Web components** (`apps/web/tests/unit/*.test.tsx`):

- **The web state matrix.** Each surface below is rendered with a fixture for every column. "Unavailable" means the feature is switched off in that deployment: plan import off (the import entry and `/plan/import`), and billing not on sale (Plan & Billing; `isCheckoutEnabled` false).

  | Surface | Free | Monthly, annual | Trial | Comp | Included | Canceling | Grace | Unavailable | Loading | Unknown |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Today workout card | Note | Calls | Calls | Calls | Calls | Calls | Calls | — | Route skeleton (`loading.tsx`); no note, lock or label | Plan-check line; goals shown |
  | Spotlight | Boxed lock line | Value and call | Same | Same | Same | Same | Same | — | Section skeleton | Not drawn; the line in its slot |
  | Workout exercise card | Note | Call | Call | Call | Call | Call | Call | — | Skeleton | No call, no note; one line under the header |
  | Summary and day complete | Note | Calls | Calls | Calls | Calls | Calls | Calls | — | Skeleton | Sets, goals; the line |
  | History → Exercises and the list pane | Note | Tags | Tags | Tags | Tags | Tags | Tags | — | Skeleton | No tags, no note; the line (list page only) |
  | Exercise page (both routes) | Note, locked tiles and segments | Values | Values | Values | Values | Values | Values | — | Skeleton | No Pro tiles or segments; the line |
  | Import entry, `/plan/import` | Lock line, gate card | Entry, form | Same | Same | Same | Same | Same | Pro: "Plan import is temporarily unavailable."; Free: nothing | Skeleton | Nothing; the line on `/plan/import` |
  | Plan & Billing | Free card, "Pro adds", Subscribe | Renewal, Manage billing | Trial card | "There's nothing to pay or cancel." | The free-Pro note | End date | Problem banner | "Pro subscriptions aren't available yet…", no Subscribe | Skeleton | The line; lists and Questions; no "Current", no action |
  | Settings plan row (`billingCopy(...).shortLabel`) | Free | Pro — Monthly / Pro — Annual | Pro — trial · Nd | Pro — complimentary | Pro — included | Pro — ending | Payment problem | Unchanged label | No value | No value |

  Each cell asserts:
  - Free shows the note or lock and no Pro value;
  - each Pro-access state shows the value and no note;
  - loading shows no note, no lock and no plan label;
  - unknown shows `PlanCheckFailed`, no label, no note, no lock, no "Free" and no Pro value;
  - Plan & Billing shows each state's shipped label and explanation, purchase buttons only when `isCheckoutEnabled` and never while unknown.
- **Locked rendering.** `UpgradeNote` renders tinted with sparkles in both variants, dismisses per surface with the shipped keys, and links Explore Pro. `LockLine` has no dismiss; `boxed` has the Spotlight box classes. `RecordTile` is locked only when not `planUnknown`. `ExerciseTrend` with `planUnknown` renders no e1RM or Weight segment and no locked segment.
- **Keyboard.**
  - The skip link is the first tab stop and moves focus to `main#main`.
  - The nav sets `aria-current` from the helper.
  - Each listed page has one `h1`.
  - Plan-import fields have accessible names.
  - Guard tests: no `ring-ring/50` and no box-shadow focus ring in `components/`; every overlay primitive has a `motion-reduce:` variant; the workout runner's dots and card paging carry their `motion-reduce:` classes; no `backdrop-blur` outside the `glass` utility, except under `components/landing/` (exempt, with its reason).

**Web e2e** (`apps/web/e2e/`):

- `a11y.spec.ts`, **only if the owner approves `@axe-core/playwright`** (RD-A6-33): axe on the A1 gallery, `/help`, `/pricing` and the sign-in page, light and dark, `wcag2a` and `wcag2aa` rules. App pages are run locally against a dev account and reported, not committed (A3 to A5 precedent). Without approval it is not written, and the hand-written tests here and in `keyboard.spec.ts` stand.
- `keyboard.spec.ts`: tab order on the gallery shell (skip link, then nav, then main); the focus outline screenshot; `emulateMedia({ reducedMotion: "reduce" })` opens a dialog with no transform; `forcedColors: "active"` keeps the outline on a `Button`, an `Input` and a half-ring primitive.

**iPhone** (`apps/mobile/tests/`):

- **Models:**
  - `todayCallsState` (error and paused mean failed);
  - `spotlightView`: paused, error with data, error during a Retry (invalidated) and paused with data never return `card`; `spotlight: null` with an error returns `failed`;
  - `withoutCalls` removes `calls` and sets `locked: null`, and keeps every row;
  - `withoutProParts` removes every Pro field and keeps every Free one;
  - `planSections(plan, { unknown: true })`;
  - `planRowValue`: undefined with no data, with an error and with a paused read; the label otherwise.
- **Screens:**
  - Today shows the calls-failed line with Retry;
  - Today with a cached Spotlight answer and an error, then paused, shows `SpotlightFailed` and no value, call or lock line;
  - History → Exercises with cached data holding `calls` and `locked`, then an error, then paused: rows stay, no tag, no Pro note, the `listCalls` line with Retry;
  - the exercise page with `stale` (error, then paused) shows no Best e1RM or Rep records tile, no e1RM or Weight segment, no call and no note;
  - Plan & access with cached data and an error, then paused, shows `PlanCheckFailed`, no label and no problem banner;
  - Settings with a cached `me` and an error shows no plan value;
  - the Spotlight's locked line has the lock inside the box;
  - `ProNote` words come from shared.
- **The iPhone state matrix** (screen tests with served fixtures). "Unavailable" is the server's own words for a switched-off feature: the free-Pro note "Paid subscriptions are temporarily unavailable." on Plan & access, and no import line in `proIncludes` while plan import is off. The iPhone has no plan import and no purchase, so nothing else changes.

  | Surface | Free | Monthly, annual | Trial | Comp | Included | Canceling | Grace | Unavailable | Loading | Unknown (failed or paused) |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Today calls and note | Note | Calls | Calls | Calls | Calls | Calls | Calls | — | No calls, no note | No calls, no note; `todayCalls` line |
  | Spotlight | Boxed lock line | Value and call | Same | Same | Same | Same | Same | — | Skeleton | `SpotlightFailed`; never the cached card |
  | Workout card | Note | Call | Call | Call | Call | Call | Call | — | Skeleton | `card` line; logging works |
  | Summary | Note | Calls | Calls | Calls | Calls | Calls | Calls | — | Loading rows | `summary` line |
  | History → Exercises | Note | Tags | Tags | Tags | Tags | Tags | Tags | — | Skeleton | Cached rows, no tags, no note; `listCalls` line |
  | Exercise page | Note, locked tiles and segments | Values | Values | Values | Values | Values | Values | — | Skeleton | `withoutProParts`; stale banner; `insights` line |
  | Plan & access | "Free", "Pro adds" | Label, explanation, "Included in your plan" | Same | Same | Free-Pro note | End date | Problem banner | No import line while import is off; the free-Pro note | Skeleton | `PlanCheckFailed`; "Pro includes" |
  | Settings plan row (`billingCopy(...).shortLabel`) | Free | Pro — Monthly / Pro — Annual | Pro — trial · Nd | Pro — complimentary | Pro — included | Pro — ending | Payment problem | Unchanged label | No value | No value |

  Every cell also runs the §7.3 screen scan over the rendered text: `IPHONE_PURCHASE_FORBIDDEN`, or `IPHONE_PLAN_STATE_FORBIDDEN` on Plan & access and the Settings row.
- **Accessibility:**
  - each modal's `animationType` follows `useReduceMotion`;
  - `announce` is called for Banner, field errors and a logged set;
  - `SegmentedControl` roles and selected state;
  - `ThemeProvider` switches to the derived palette on the event;
  - record tiles stack at `fontScale` 1.35.
- **The purchase guard** replaces the ad-hoc regexes and keeps scanning the rendered screens (§7.3).

**Visual** (`overload-visual-review` on every UI ticket):

- The A1 gallery baselines (`apps/web/e2e/visual/__screenshots__/design-system.spec.ts/gallery-{390,768,1024,1440}-{light,dark}.png`) are regenerated in the same PR with the Pro note, lock line (plain and boxed), plan-check line, skip link (focused) and focus outline added to the gallery.
- App screens are compared against §17 with dev test accounts (Free, Pro, trial) and reviewed, not committed.
- iPhone simulator checks the run cannot perform (VoiceOver, Dynamic Type, Reduce Motion, Increase Contrast) are reported as unverified.

## 16. Slicing (reviewable PRs into a feature branch, then `staging`)

1. **Shared words, lists and guards** (no visible change).
   - `entitlements/copy.ts`, `billing/features.ts` (`Record<Capability, FeatureLine>`), `billing/iphone-words.ts` and `design/contrast-mode.ts`, with their unit tests;
   - the contrast test extension;
   - marketing re-exports and the iPhone `FREE_ALWAYS`, whose words are the same strings shipped today;
   - the four mobile screen tests move to `assertIphoneWords` over the rendered text (§7.3);
   - `proHighlights` is **not** rewired here: its shipped words stay until PR 4 (RD-A6-49);
   - no UI.
2. **Web fail-closed.**
   - `checkPlan`, `logViewFailure` and `WITHHOLD_ALL`, with `gateHistory`'s parameter narrowed (RD-A6-46);
   - the `withoutPro` Today mode (RD-A6-44);
   - every page and builder in §8.2, including the library exercise route and `loadLoggedExercisesAction` (RD-A6-45);
   - `planUnknown` in `exercise-records.tsx`, `exercise-trend.tsx` and `exercise-history-page.tsx`, so this PR never shows "Part of Pro" or a locked segment while the plan is unknown (RD-A6-48);
   - `PlanCheckFailed` and the error page;
   - `today-view-without-pro.test.ts`, `fail-closed.int.test.ts` and the gating extension.
3. **iPhone fail-closed.**
   - the Today calls line, `spotlightView` (RD-A6-41), `withoutCalls` on History → Exercises (RD-A6-42), `withoutProParts`, Plan & access unknown and the Settings row with a failed refetch (RD-A6-43);
   - model and screen tests;
   - staging OTA.
4. **Unified notes, locks and lists, both clients** (the visible word changes).
   - `UpgradeNote` restyle, `LockLine` (plain and boxed), the Spotlight icon, plan import, the trend words;
   - `proHighlights` switches to the shared lines, which changes the words on iPhone Plan & access (through `/me/plan`) and the web trial notice (RD-A6-49);
   - Plan & Billing and Plan & access lists, `/pricing` and `/welcome`;
   - the help articles' list words and the help parity test, in the same PR as the words they check;
   - the state matrix tests on both clients;
   - gallery primitives and baselines;
   - staging OTA.
5. **Web accessibility.** §10.1, with the keyboard and guard tests and the gallery baselines.
6. **iPhone accessibility.** §10.2, with tests and a staging OTA.
7. **Checks and guidance.**
   - `a11y.spec.ts` with `@axe-core/playwright` **only if the owner approves it**. By default PR 7 proceeds without it, on the hand-written keyboard, heading and guard tests (RD-A6-33);
   - `dev-test-account --access trial`;
   - the release note;
   - `check-your-plan`'s sentence;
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
   - The Spotlight's locked line shows a lock, in `textSecondary`, inside the shipped raised, ringed box, on both clients (`p3x-spotlight-*`, `p3e-freeToday-*`).
3. **Lists.**
   - Plan & Billing shows "Pro adds" and "Free always includes" (four rows) from the shared lists.
   - Plan & access shows "Pro adds" or "Included in your plan" and "Free always includes" (three rows).
   - `/pricing`, `/welcome` and the trial notice read the same lines.
   - Every Pro capability has a line (`Record<Capability, FeatureLine>`).
   - Import appears only while plan import is on, and never on the public pages.
   - The words shown on iPhone Plan & access and in the web trial notice change only in PR 4, with the help articles in the same PR (RD-A6-49).
4. **Free.** A Free account never receives a Pro value on any page or API route (gating suite green). It sees the note or lock wherever the server withheld something.
5. **Every other state.** Pro monthly, annual, trial, comp, included, canceling and grace accounts see their values, no note, and their shipped label and explanation.
6. **Unknown on the web.** When the plan check fails:
   - Today, the workout, the summary, History → Exercises, the exercise page (from History and from the library, `/exercises/[id]`), Plan, plan import and Plan & Billing render with their Free parts and one "Couldn't check your plan." line with Retry;
   - Today keeps its goals and the day-complete goal rows, and goal completion is still reconciled before they are read;
   - the exercise page's desktop list pane loads its list without tags instead of failing;
   - no record tile or trend segment reads "Part of Pro" or locked;
   - a set can be logged;
   - nothing says Free, shows a lock or note, or offers a purchase;
   - no page falls to the error page.
7. **Unknown on iPhone.**
   - A failed or paused calls read on Today shows "Couldn't load today's calls." with Retry.
   - A failed or paused refresh of Today's gated read shows the Spotlight's failed line with Retry, never the cached card, value, call or lock line.
   - A failed or paused refresh of History → Exercises keeps the cached list, hides every tag and the Pro note, and shows "Couldn't load the calls for your exercises." with Retry.
   - A failed or paused refresh on the exercise page hides every Pro part.
   - Plan & access hides a cached label, explanation and problem banner after a failed or paused refresh.
   - The Settings row shows no value when `me` has not loaded or its latest refetch failed or is paused.
   - No other iPhone read shows a cached Pro value after a failed refresh (the sweep in §4.1).
8. **iPhone words.** No iPhone-visible text A6 owns contains a price, purchase link, "checkout", "subscribe", "upgrade", "purchase", "pricing" or "buy". Plan-state explanations may name "subscription" as drawn on the board. The rendered-text scans of More, Settings, Plan & access and the workout on Free stay at least as strict as the regexes they replace.
9. **Contrast.** Every §4.2 pair is tested, and every failing pair is either fixed or listed as an exemption with its second cue.
10. **Web keyboard.**
    - Skip to content is the first tab stop.
    - Every interactive element shows the 2 px outline with a 2 px offset on keyboard focus, including in forced-colors mode.
    - Each page has one `h1`.
    - Every listed target reaches a 44 hit area.
11. **Motion, transparency and contrast.**
    - With Reduce Motion, overlays fade, the skeleton is static, the workout's position dots do not animate and card paging keeps its shipped no-slide behaviour, on the web; iPhone's four modals and swipe snap-back fade.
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
| RD-A6-2 | The Free and Pro feature lists live once in `packages/shared/src/billing/features.ts`, in the approved boards' words. They replace `plan-billing.tsx`'s local lists, `marketing/copy.ts`'s lists, `pro-highlights.ts`'s lines and the iPhone `FREE_ALWAYS`. *Amended by the review:* the Pro lines are keyed by capability and the visible word changes land in PR 4, not PR 1 (RD-A6-49). | Brief §9 ("accurate, shared feature descriptions"); architecture §9 "Copy mismatch"; RD-A4-42 deferred the unified lists here; boards `p3e-dBilling-*`, `p3e-access-*`. |
| RD-A6-3 | Note and lock words live once in `packages/shared/src/entitlements/copy.ts`. The already-shared `SPOTLIGHT_COPY` and `LOGGED_EXERCISES_COPY` are referenced, not copied. The exercise page uses the iPhone and board sentence on both clients ("…progression calls from your history."), retiring the web's "smarter progression recommendations". | OD-2 one system; `p3e-freeExercise-*`; CLAUDE.md shared-package rules. |
| RD-A6-4 | Sparkles mark the Pro note (beside Free content, dismissible). A lock marks a withheld value (Spotlight line, plan import entry, tiles, segments, trend line), not dismissible. The Spotlight's locked line changes from sparkles to the lock on both clients. *Amended by the review:* it keeps its shipped raised, ringed box (RD-A6-47). | Contract §5 ("The Pro note uses the same with a lock or sparkles icon"); icon map `proNote` and `locked`; boards `p3e-freeToday-*`, `p3x-spotlight-*`, `p3e-entStates-*`. |
| RD-A6-5 | The web inline `UpgradeNote` takes the tinted treatment (`accentSoft`, `accentEdge`, sparkles, 44 ×) in every variant. Shipped dismissal keys are kept. | RD-A4-28; `p3e-entStates-*` web inline note. |
| RD-A6-6 | A record tile or trend segment shows locked only from a resolved read. Within one, a null `bestE1rm` or `repRecords` means withheld: `gateHistory` nulls them only when the capability is missing, and a loaded Pro record always has both. A test pins that. While the plan is unknown neither tile nor segment is drawn. | `lib/entitlements/gate.ts` (the `locked` contract); architecture §9 ("the client only shows what came back"). |
| RD-A6-7 | **Fail-closed definition** (§6.1). Unknown is a third state that never becomes a `DisplayState`. It shows Free parts and one neutral line. It never shows a plan label, "You're on Free", a lock, a Pro note, Explore Pro, a purchase action or any Pro value, live or cached. | OD-11 ("The UI fails closed when entitlement status can't be confirmed"), which is the owner's answer to architecture §12 question 13 ("Plan-check failure on the web: approve the fail-closed fallback?"); architecture §9 "Proposed fix"; brief §9. |
| RD-A6-8 | Words: "Couldn't check your plan." with "Logging and your history work as usual." and Retry. Calls-specific failures keep or extend the shipped "Couldn't load…" lines (§6.2). | Architecture §9 ("Couldn't check your plan. Retry."); `p3e-entStates-*`; contract §13 voice (say what happened and what still works). |
| RD-A6-9 | Web mechanism: one view-layer `checkPlan(account, { route })` returns resolved or unknown. On unknown, pages take a path that computes no Pro value (Today `withoutPro`, RD-A6-44; workout `skipProgression`), skip the gated read (summary, list `calls: false`), or, for the exercise page, apply the shipped `gateHistory` with the server-only `WITHHOLD_ALL` (no capabilities, typed `Pick<ResolvedEntitlement, "capabilities">`, RD-A6-46) and set `locked` to null. *Amended by the review:* Today does not use `core`, which drops goals. Gated readers, `entitlementFor` and `resolveEntitlement` keep throwing. `WITHHOLD_ALL` is pinned to one importer. | CLAUDE.md "Enforcement is on the server"; the shipped gate is the proven way to strip Pro fields; reusing it avoids a second stripping rule. |
| RD-A6-10 | On the web workout, Today and summary, a calls read that throws after the plan resolved also falls back to the Free path (Today: `withoutPro`), with "Couldn't load the calls for this workout." and Retry. Logging is never blocked by a Pro read. These fallbacks are view-layer catches beside `checkPlan`, listed in §8.1 and logged by `logViewFailure` (RD-A6-51). | Architecture §9 matrix ("Off or error" column: "Couldn't load the call…" Retry); principle "Free content never waits on Pro" (design §2); the iPhone core and full split already guarantees it (21g). |
| RD-A6-11 | The mobile API is unchanged. On iPhone, unknown is the read state (`isError` or `isPaused`), not a new field. | CLAUDE.md "Changes within an API version are backward compatible"; the iPhone already separates core and full reads (21e, 21g). |
| RD-A6-12 | On iPhone, a cached Pro value or plan label is hidden once its latest read failed (`isError`) or is paused (`isPaused`): the exercise page renders `withoutProParts` under the shipped stale banner; Plan & access replaces a cached label, explanation and problem banner with the plan-check line. *Amended by the review:* the rule covers every iPhone gated read, found by the sweep in §4.1: also the Spotlight (RD-A6-41), History → Exercises (RD-A6-42) and the Settings plan row (RD-A6-43). This supersedes 21i's stale display for the Pro parts only; Free parts keep the stale banner behaviour. | OD-11; 21g RD-5 and RD-6 ("a read that couldn't happen never shows a stale conclusion as current"). |
| RD-A6-13 | iPhone Today shows "Couldn't load today's calls." with Retry when its calls read fails or is paused, instead of nothing. | Architecture §9 matrix (Today workout card: "Call fails … Retry (iPhone today)"); `p3e-entStates-*` call failed. |
| RD-A6-14 | The iPhone purchase guard moves to `packages/shared/src/billing/iphone-words.ts` (A5's name re-exported). A narrower plan-state guard allows the nouns "subscription" and "subscriptions" only in `billingCopy` plan-state words. Price, `$`, `/mo`, `/yr`, checkout, the verb subscribe, and words starting upgrad, purchas, pric or buy stay forbidden everywhere. The mobile tests' ad-hoc regexes use it. *Amended by the review:* the four screen tests keep scanning the rendered screen text, not only A6's constants, and no check gets weaker (§7.3). | OD-11; CLAUDE.md "No purchase flow in the app"; `p3e-access-*` draws "Paid subscriptions are temporarily unavailable."; 21j RD-15; A5 RD-A5-70. |
| RD-A6-15 | "Free always includes" is three rows on iPhone and four on the web ("No ads, ever" is web-only), exactly as the two boards draw them. | OD-2 (approved details are requirements); `p3e-access-*` (three), `p3e-dBilling-*` (four). Avoids a board deviation. |
| RD-A6-16 | The import line appears in the in-app Pro lists only while `PLAN_IMPORT_ENABLED` is on, and never on `/pricing` or `/welcome`. | RD-A5-69 (shipped `proHighlights` rule); architecture §9 (import off in Production); OD-12 ("Nothing unshipped is advertised"). |
| RD-A6-17 | Web Plan & Billing keeps its cards and buttons. Their bullet lists become the "Pro adds" and "Free always includes" blocks. *Amended by the review:* they stay in the shipped right column ("Compare plans", 360 from 1024): stacked from 1024, as the board draws them in its right column; two across at 768–1023; one column below 768. "Pro adds" comes first, as on the board. While the plan is unknown neither card shows "Current". | RD-A4-42; `p3e-dBilling-*`; `plan-billing.tsx:222`, `:425`. |
| RD-A6-18 | Dismissal is unchanged: per surface in `localStorage` on the web, in memory until restart on iPhone. Today's finished state and the summary keep sharing `day-complete` (one sentence). *Amended by the review:* `PRO_NOTE_DISMISS_KEY` holds all five shipped web keys, including `exercise-page` and `history-exercises`, and a test pins them; the iPhone's in-memory store uses the same map. | 21g; CLAUDE.md "Upgrade prompts are one quiet, dismissible note"; no reason to reset lifters' choices. |
| RD-A6-19 | Web focus is one `:focus-visible` outline: 2 px `ring`, 2 px offset, `Highlight` in forced colors. It replaces the half-opacity `ring-[3px] ring-ring/50` (1.75–2.27:1) on eight primitives and `outline-ring/50`. *Amended by the review:* `Button`, `Input` and `NativeSelect` already draw a full `ring-2 ring-ring ring-offset-2`, which passes 3:1; they move to the outline only so forced-colors mode keeps it. The dialog close moves from `focus:` to `:focus-visible`. | Contract §9 ("2 px accent with 2 px offset") and §2.4 (focus rings 3:1); computed §4.2. |
| RD-A6-20 | A "Skip to content" link and `main#main` (tabIndex −1) in the signed-in shell and the public frame. The nested `main` in plan import becomes a `div`. | Contract §9 ("every control is reachable"); WCAG 2.4.1; one landmark per page. |
| RD-A6-21 | Web Reduce Motion: overlays fade in 100 ms, the skeleton pulse stops, and the workout's position dots stop animating their width. *Amended by the review:* card paging already honours Reduce Motion (`workout-runner.tsx:431-435`) and is kept; the earlier "paging crossfades" pointed at the dots' transition (`:378`). Spinners keep turning, because they report progress and iOS keeps its activity indicator under Reduce Motion. | Contract §8.2 ("0 to 100 ms crossfades … The shimmer stops"). |
| RD-A6-22 | Web Reduce Transparency: the seven hand-rolled blur bars use the shared `glass` utility, which already falls back to `glassSolid`. *Amended by the review:* an eighth `backdrop-blur-md` is on a decorative product mock on the landing page (`components/landing/product-bits.tsx:60`). It is not changed, and the guard exempts `components/landing/` with that reason, because D restyles the landing page. | Contract §8.2; RD-3 single source; pitch §4 (landing restyle is D). |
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
| RD-A6-33 | **Flagged dependency, owner decision:** `@axe-core/playwright` as a web **dev** dependency, used only in `e2e/a11y.spec.ts`. It is not shipped to any client. *Amended by the review:* the default is explicit. PR 7 proceeds **without** it, on the hand-written keyboard, heading and guard tests, unless the owner approves it before PR 7 starts. | CLAUDE.md "Do not add libraries … without flagging it first" (flagged here and in the owner notes); README RD-4 precedent. |
| RD-A6-34 | `dev-test-account --access trial [--trial-days N]` creates a trial state on a new tool-made `overload-dev` account (revoke the tool's comp, add one trial `Entitlement` row). Paid, canceling and grace are not seeded, because the mirror is written only by verified webhooks. Included is an environment switch. Unknown is proved in tests, not by a fault switch. | CLAUDE.md (the mirror is never written outside webhooks and the refetch; no fault paths in app code); 21g RD-16 (the access switch); brief §9 (entitlement-state tests). |
| RD-A6-35 | Visual baselines: the committed A1 gallery at 390, 768, 1024 and 1440 in light and dark gains the new parts. App screens are compared against §17 with dev accounts and reviewed, not committed. | README RD-8; A3 to A5 precedent. |
| RD-A6-36 | Guidance: a non-significant release note. `check-your-plan` gains one sentence about the unknown state. Help parity fixes go only where an article contradicts a list. No tour change. | CLAUDE.md user guidance; `overload-onboarding`; `overload-help-content`; A5 content stays authoritative otherwise. |
| RD-A6-37 | Board deviations. *Amended by the review*, which corrected what the board shows. `p3e-entStates-*` does not draw the plan-check line: it describes it in a dashed card marked "Proposed" ("Show the page without Pro parts and say "Couldn't check your plan. Retry." instead of the generic error page…"). A6 draws it: the approved title, a body line under it, a 44 secondary Retry, and no icon. The nearest drawn state, "Call failed (iPhone, today)", has a warning-triangle icon and an outlined Retry. A6 keeps the plan-check line without the icon, as the shipped iPhone calls-failed lines have none, and nothing about the plan is known to be wrong. The import gate title gains "written". None is an OD-2 detail. | Contract §4 targets; design §14; the shipped `InsightBlock` and `SummaryScreen` error lines (no icon). |
| RD-A6-38 | A plan-check failure logs only the error's `name` and the route segment. *Amended by the review:* `checkPlan` takes the route (`{ route: PlanCheckRoute }`, a fixed union), and every A6 view-layer catch logs through one `logViewFailure(kind, route, error)`. | CLAUDE.md personal data ("Never log them"). |
| RD-A6-39 | Web Today with the plan unknown shows the plan-check line in the Spotlight's slot and does not read the Spotlight, so the page shows one failure line. The web workout shows one line under the header, not one per card. | Design §5 "One line per page"; the web resolves the plan once per page; the iPhone keeps per-card lines because each card is its own read. |
| RD-A6-40 | The iPhone trial notice stays out of A6. | 21j spec §19 deferral; brief §9 asks for states on affected UI, and the iPhone has no trial notice surface. |
| RD-A6-41 | iPhone Spotlight fails closed. `TodayProgress` renders from a pure `spotlightView(read, data)` that follows `insightFor`'s order, on the read state TodayView already builds for `useTodayInsights`. A paused or failed read shows the shipped `SpotlightFailed` ("Progress isn't available right now." with Retry), never the cached card, value, call or lock line. The failure check comes before the "nothing to feature" check. | Review finding (`today/Spotlight.tsx:459-464` rendered cached `full.data` and ignored `isError` and `isPaused`); OD-11; 21g RD-6; RD-A6-12. |
| RD-A6-42 | iPhone History → Exercises fails closed. With cached data and a failed or paused read, the Free list stays, `withoutCalls` removes the tags and the Pro note, and "Couldn't load the calls for your exercises." (`PLAN_CHECK_COPY.listCalls`) with Retry stands in the note's slot. The read stays an overview read (`staleTime: OVERVIEW_STALE_MS`): a successful cached answer is still shown, as shipped. | Review finding (`HistoryExercisesView.tsx` with `useLoggedExercises`, `api/training.ts:320`); OD-11; design §5 "Free content never waits on Pro"; contract §13 voice. |
| RD-A6-43 | The iPhone Settings plan row shows no value when `me` has not loaded, and when its latest refetch failed or is paused with a cached `me` (previously "—", and the cached label). | Review nit; RD-A6-7 (no plan label while unknown); 21j Settings row. |
| RD-A6-44 | Web Today with the plan unknown uses a new `getTodayView` option, `withoutPro`: no entitlement is resolved and no gated reader runs, but goals are reconciled and read and the day-complete goal rows are read exactly as on the full path. `core` is not used, because it returns `goals: null` and `sessionGoals: []` and skips reconciliation (`lib/views/today.ts:139-151`). The mobile API never sets `withoutPro`, so `/today` is unchanged. | Review finding; CLAUDE.md "Capture is free" (goals are Free); Goals R54 (reconcile before reading); RD-A6-7 (every Free part shows). |
| RD-A6-45 | Both web exercise-page routes fail closed through one path. The library route `/exercises/[id]` moves from a direct `getExerciseHistory` call to the shared `loadExercisePage`, with the same reads and not-found rule, and takes `planUnknown`. `loadLoggedExercisesAction` (the exercise page's desktop list pane) uses `checkPlan` and returns the list without calls while unknown, instead of an error. | Review finding (`app/(app)/exercises/[id]/page.tsx:57`) and the sweep; RD-A4-11 (one exercise page); RD-A6-7. |
| RD-A6-46 | `WITHHOLD_ALL` is typed `Pick<ResolvedEntitlement, "capabilities">` (an empty set and nothing else), and `gateHistory`'s second parameter narrows to the same type, which is all it reads (`gate.ts:129-135`). No unknown value is ever a `ResolvedEntitlement`, `Plan` or `DisplayState`, and a guard fails on a `"free"` literal in A6's view-layer catches. | Review finding (`packages/shared/src/entitlements/types.ts` requires `plan` and `displayState`, which would force unknown to claim a plan); RD-A6-7. |
| RD-A6-47 | The Spotlight's lock line keeps the shipped raised, ringed box on both clients (web `rounded-xl bg-surface-raised px-3 py-2.5 ring-1 ring-edge ring-inset`; iPhone `surfaceRaised`, 1 px `edge`, radius `lg`). Only the icon changes: a lock in `textSecondary` replaces sparkles in `accentText`. `LockLine` gains `boxed`; the plan-import and trend lines stay unboxed, as `p3e-entStates-*` draws the plan-import line. | Boards `p3x-spotlight-*` ("Free account" state) and `p3e-freeToday-*` draw the lock inside the box; OD-2; RD-A6-4. |
| RD-A6-48 | The exercise page's `planUnknown` handling (records skip the Pro tiles, the trend builds no e1RM or Weight view) ships in PR 2 with the web fail-closed path, not in PR 4. Otherwise PR 2 would show "Part of Pro" tiles and locked segments while the plan is unknown, because both are inferred from a null value (`exercise-records.tsx:80`, `exercise-trend.tsx:152`). | Review finding; RD-A6-6; RD-A6-7 (unknown never shows a lock). |
| RD-A6-49 | The Pro feature lines are keyed `Record<Capability, FeatureLine>`, so every Pro capability has a line by type. PR 1 adds them and rewires only consumers whose words do not change (marketing, the iPhone `FREE_ALWAYS`). PR 4 switches `proHighlights` and Plan & Billing to them, deliberately changing the words that reach iPhone Plan & access through `/me/plan` `proIncludes` (installed builds included) and the web trial notice, with the help articles in the same PR. The before and after lines are in §7.2. | Review finding (the shipped `pro-highlights.ts` words differ from the boards); RD-A6-2; CLAUDE.md user guidance (help updated with the change); the shipped `Record<Capability, string>` pattern in `pro-highlights.ts`. |
| RD-A6-50 | The web's Increase Contrast values are hand-written in `globals.css` in three blocks inside `@media (prefers-contrast: more)` (light `:root`, `.dark`, and system dark `:root:not(.light)`), after the shipped theme blocks, and `design-tokens.test.ts` pins them to `increasedContrast(colors)`. There is no token build script. | Review finding; `globals.css` header comment and `tests/unit/design-tokens.test.ts` (the shipped hand-maintained pattern); RD-A6-23. |
| RD-A6-51 | The view-layer catches A6 adds are exactly three kinds: `checkPlan`, the calls fallbacks after a resolved plan (RD-A6-10), and Plan & Billing's `getBillingScreen`. A guard pins the list, and each logs through `logViewFailure`. This replaces the earlier "`checkPlan` is the only new catch", which contradicted RD-A6-10. | Review nit; CLAUDE.md "Enforcement is on the server" (gated readers keep throwing). |
| RD-A6-52 | Both state matrices (web and iPhone, §15) add a "temporarily unavailable" column (plan import off; billing not on sale) and a loading column, and the iPhone matrix is written out in full. Loading never shows a note, lock or plan label. | Review finding; brief §9 (every entitlement state on every affected surface); `p3e-entStates-*` "Turned off or unavailable" and "Loading and errors". |
| RD-A6-53 | *Added in PR 1 (OVE-369).* `IPHONE_PURCHASE_FORBIDDEN` gains one rule, "a rate": `/mo`, `/yr` (and `/month`, `/year`) and "per month" or "per year" with no number in front. The shipped A5 price rule caught them only after a number ("4.99/mo"), yet §7.3 and RD-A6-14 list `/mo` and `/yr` as refused and §9.3 pins "per month" as a failing form. The set is still one object, re-exported by `help/catalog.ts` as `IPHONE_BILLING_FORBIDDEN`, so the A5 Help guard becomes stricter by the same rule (every iPhone article still passes). | §7.3, §9.3 and RD-A6-14 (the spec's own description of the set); RD-A5-43 (one guard). |
| RD-A6-54 | *Added in PR 1.* `increasedContrast` also moves the shadcn names that mirror a changed Layered token: `mutedForeground` follows `textSecondary` and `border` follows `edgeStrong`, exactly as `withShadcnNames` maps them, so no consumer of either name keeps the old value under Increase Contrast. `accentEdge` is set to `primary`, the Layered accent (the shadcn `accent` name is the hover surface). | `design/tokens.ts` `withShadcnNames` (README RD-3); RD-A6-23. |
| RD-A6-55 | *Added in PR 1.* A contrast pair may name the opaque surface a translucent background sits on (`ContrastPair`'s optional fourth element, default `surface`), so the Pro note's tint is measured over `surface`, `canvas` and `surfaceRaised` as §4.2 lists. `attention` is not a `ColorTokens` key (it lives in `status-colors.ts`), so its text pair is measured in the same test beside `TEXT_PAIRS`, on `canvas` and `surface` in both themes. The exemptions are listed in `layered-design-system.test.ts` with their reasons; each must really fall below its bar in at least one theme and must not also be a tested pair. | §4.2, §15; A1 design §2.4. |
| RD-A6-56 | *Added in PR 1.* The mobile `renderedText()` helper reads every rendered string and also every `accessibilityLabel` and `accessibilityHint`, so the screen scans are stricter than "every `Text` node's children" (§7.3). The marketing-truth file scan (`marketing-pages.test.tsx`) adds `packages/shared/src/billing/features.ts`, so the public lists keep their banned-phrase check after moving out of `lib/marketing/copy.ts`. | §7.3 ("no check may get weaker"); the shipped marketing-truth test (P21-AC8). |
| RD-A6-57 | *Added by PR 1's review.* "upgrad", "purchas" and "buy" match anywhere in a word, as the screen regexes they replace did ("preupgrade", "Rebuy"). "pric" matches at a word start or after "over", "under" or "re" ("overpriced", "Repriced"), because anywhere would refuse "apricot". The checkout rule allows a hyphen or extra space ("Check-out"). The plan-state noun exemption does not cover a hyphenated compound ("subscription-based"). `renderedText()` joins one `Text` node's pieces with nothing between them, so a word split across nested `Text` or interpolations ("Up" + "grade", "per {unit}", "4/{'mo'}") is read as the lifter reads it. Separate nodes still go on separate lines. | §7.3: no check may get weaker than the regexes it replaces. |
| RD-A6-58 | *Added by PR 1's review.* The Plan & access screen test checks the served plan-state words (label and explanation) against the narrower set. It checks the rest of the rendered screen against the full purchase set, so only `billingCopy` words may name a subscription. | RD-A6-14 scopes the noun exemption to the plan-state words. |
| RD-A6-59 | *Added in PR 2 (OVE-370).* Today shows the plan-check line in the Spotlight's slot whenever the plan is unknown, even with no finished workout (no Spotlight to replace), because the workout card's calls are withheld too. The calls-failed line (RD-A6-10) takes the same slot, and in both cases the Spotlight is not read. History → Exercises and the summary likewise show their one line when the list or the workout has nothing (after the empty state; in the calls' place otherwise). | §6.1 rule 2 ("one plan-check line"); RD-A6-39 (one line per page, in the Spotlight's place). |
| RD-A6-60 | *Added in PR 2.* A Wing-It workout shows no plan-check line: it has no calls on any plan (Pitch 25), so nothing on it depends on the plan. | Design §5 "Free content never waits on Pro"; RD-A6-39 (the line stands where a Pro part would be). |
| RD-A6-61 | *Added in PR 2.* The checked entitlement is handed on, so it is resolved once: `getWorkoutView` and `loadExercisePage` gain an optional `entitlement` (used only when it belongs to the same account object, as `entitlementFor` already rules). The workout page checks the plan before reading the workout, so a finished workout's redirect costs one request-cached resolution. The mobile API never passes the option (guard in `plan-check.test.ts`). | Pitch 21c RD-16 (one resolution per request); RD-A6-1 (no API change). |
| RD-A6-62 | *Added in PR 2.* `/plan/import` while unknown shows the line under an "Import a plan" `h1` with "Back to Plan", because the gate card it replaces carried the page's only heading. The §8.2 gate-card title change ships here, read from `LOCK_COPY.planImport`. | §8.2 (`/plan/import` row); contract §9 (one `h1` per page). |
| RD-A6-63 | *Added in PR 2.* Plan & Billing's unknown mode is `PlanBilling` with `screen: null`: the plan card holds the compact line; the shipped list cards stay with their names and the monthly price on the Pro card (they describe the plans, not the account), neither is "Current", the annual sentence is left out, and Questions stays except in an app shell (as shipped). PR 4 replaces the list cards with the shared lists. | §6.3 Plan & Billing row; RD-A6-17. |
| RD-A6-64 | *Added in PR 2.* `PlanCheckFailed` uses the preview's 14 px corners (`rounded-[14px]`): design §4 names "radius md (14)", and the shared `md` token is 10, so the visual contract (`preview.tsx`) decides. The compact form is one row from 640 px and stacks below it, so Retry keeps 44 px on a phone. | `preview.tsx` `PlanCheckFailed`; contract §4 targets. |
| RD-A6-65 | *Added in PR 2.* `logViewFailure` writes the error's name only when it is an identifier (letters, digits, underscore, up to 64), and otherwise "Error", so a thrown string or an odd name can never carry personal data into the log. | RD-A6-38; CLAUDE.md personal data. |
| RD-A6-66 | *Added in PR 2.* The page tests render each server page with its readers mocked and the real `checkPlan` over a throwing resolver; `fail-closed.int.test.ts` makes the account's own entitlement and billing-mirror reads fail (a proxy over the scoped client, in the test only), so `resolveEntitlement` throws as it would in production. No fault switch is added to application code. | §14 ("Unknown … proved by tests with a throwing resolver"); §19. |

## Open Questions

None. The owner's gate is the Production promotion of Overload 2.0.

**Owner notes:**

- **Flagged dependency, your decision (RD-A6-33):** `@axe-core/playwright`, dev-only, e2e only. **The default is no.** PR 7 proceeds without it, on the hand-written keyboard, heading and guard tests, unless you approve it before PR 7 starts.
- **Upstream amendments (not edited here):**
  - `phase-3-architecture.md` §9: mark the "Proposed fix" as adopted by A6 (RD-A6-7 to RD-A6-10). Its matrix's Spotlight "Off or error" cell ("Hidden when nothing to show") should read "Failed line with Retry; with the plan unknown, the plan-check line in its place" (RD-A6-39).
  - The A1 contract §8.2 Increase Contrast row gains "state outlines use `accent`" (RD-A6-23). Its §2.4 exemption list gains `accentEdge` as a non-sole cue and the offset focus ring on `surfaceInset` (RD-A6-24).
  - 21i spec: the exercise page's stale display now hides Pro parts (RD-A6-12).
  - 21j spec, the Settings plan row: it shows no value (not "—") when `me` has not loaded, and no value when its latest refetch failed or is paused (RD-A6-43).
  - 21j spec, Plan & access: with cached data after a failed or paused refresh, the plan-check line replaces the cached label, explanation and problem banner, and the Pro list is headed "Pro includes" (RD-A6-12). Its "Pro includes" lines change words in PR 4 (RD-A6-49).
  - 21g spec: the Spotlight and History → Exercises join the "never show a stale conclusion" rule (RD-A6-41, RD-A6-42).
  - `docs/planning/pitch-roadmap.md`: the Overload 2.0 row (README RD-1) is unchanged by A6. Nothing in `docs/planning/` is edited.
- **App Store review risk, for the store billing pitch.** A6 does not change these, and they are bigger review risks than the noun "subscription". They have shipped on iPhone since 21j, with no link:
  - "Update it to keep Pro — nothing is lost either way." (past-due grace) asks the lifter to act on a payment;
  - "Renews monthly. Manage or cancel anytime." and the yearly form (paid) point at managing a purchase;
  - a Free account's "Pro adds" list on Plan & access sits beside "Plans and billing are managed on the Overload website.", which together read as a pointer to buy elsewhere.

  They belong to the store billing pitch, which decides the iPhone's billing words with the store path. The noun "subscription" stays allowed only in `billingCopy` plan-state words (RD-A6-14), because the approved `p3e-access-*` board draws "Paid subscriptions are temporarily unavailable." and that sentence and "Your subscription ends on…" (canceling) have shipped on iPhone since 21j.
- **Production state:** the free-Pro period is on in Production, so no Free lock appears there. Free states are verified on staging with `dev-test-account --profile free` or `--access free`. Whether the free-Pro period is on for Vercel Preview (staging) is an owner setting. A6 does not change it.
- **Unverified by any run:** VoiceOver, Dynamic Type, Reduce Motion, Reduce Transparency, Increase Contrast and Bold Text on a device. Monthly, annual, canceling and grace on a real Stripe test-mode subscription (owner step). Each is reported as unverified in the PRs.

## Future considerations

- A native trial notice, once the store billing path is decided.
- Android: `isDarkerSystemColorsEnabled` has no Android equivalent (`isHighTextContrastEnabled`), to be decided with Android.
- Move the remaining `truncate` uses to line clamps after a wider audit.
