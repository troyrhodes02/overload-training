# Overload 2.0 · A6 — Entitlement & Accessibility (design)

**Version:** 0.2 (draft, 2026-12-09; revised after an independent review, see spec RD-A6-41 to RD-A6-52)
**Pitch source:** [pitch.md](pitch.md) (the owner's brief §9 and Phase A6).
**Focus:**

- one Pro note and one lock line on both clients, with one source of words;
- unified Free and Pro feature lists;
- a neutral, fail-closed "Couldn't check your plan." state that never reads as Free;
- every entitlement state on every affected surface;
- web and iPhone accessibility brought to the A1 contract: keyboard, focus, Reduce Motion, Reduce Transparency, Increase Contrast, targets, announcements and Dynamic Type.

**Inputs:**

- the program contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md) (§2.4 contrast, §4 space and targets, §5 components, §6 icons, §8.2 Reduce Motion, Reduce Transparency and Increase Contrast, §9 accessibility, §11 visual regression);
- the README decisions OD-2, OD-6, OD-11, OD-15 and RD-8 (OD-11 is the owner's answer to architecture §12 question 13, "Plan-check failure on the web: approve the fail-closed fallback?");
- [../phase-3-architecture.md](../phase-3-architecture.md) §9 (the Free and Pro matrix, the "Proposed fix" and the "Copy mismatch") and §13 (A6);
- the boards:
  - `p3e-entStates-*` (every plan label, the web and iPhone notes, plan import locked and switched off, billing not on sale, call loading and failed, plan check failed, trial ending);
  - `p3e-access-*` (iPhone Plan & access);
  - `p3e-dBilling-*` (web Plan & Billing);
  - `p3e-freeExercise-*` and `p3e-freeToday-*` (iPhone on Free);
  - `p3x-spotlight-*` (the Spotlight's locked line);
- earlier decisions it builds on:
  - A4 RD-A4-28 (the Pro note is tinted `accentSoft` with `accentEdge`);
  - A4 RD-A4-42 (Plan & Billing kept its cards; the unified lists were deferred to A6);
  - A5 RD-A5-43, RD-A5-70 and RD-A5-81 (iPhone billing words and the guard);
  - 21g RD-5 and RD-6 (insight reads are never shown from an older answer);
  - 21j RD-15 (Plans and billing are managed on the website).

## 1. Vision

A lifter on Free sees what they have, and one quiet sentence where Pro would add something. A lifter on Pro, a trial, complimentary access or the included-for-everyone period sees their calls. A lifter whose plan cannot be checked right now is not told they are on Free and is not shown an old answer. They see their training, unchanged, and one line that says the plan check failed, with Retry. Logging never waits on a plan check.

Everyone, on every client, can reach every control with a keyboard or VoiceOver. They can see where focus is, read every word at their text size, turn motion and transparency down, and turn contrast up.

## 2. Design principles

1. **The server decides; the client shows what came back.** A6 changes no gate. A note appears only where the server withheld something (`locked`). A value appears only where the server returned it.
2. **Unknown is not Free.** A failed plan check shows neither a lock nor a note, never the word Free, and no cached Pro value. It shows one neutral line.
3. **One sentence per lock, the same on both clients.** The words live in `packages/shared`. A surface never types its own.
4. **Sparkles explain; a lock withholds.**
   - The Pro note (sparkles, tinted) says what Pro would add beside Free content.
   - The lock line and the locked tile or segment (a lock icon, quiet) mark a specific value that was withheld.
5. **Free logging is never blocked.** No plan check, and no Pro read, sits in front of logging a set.
6. **Quiet, never pushy.** One dismissible note per surface. No banners, countdowns or repeated prompts. The iPhone has no price and no purchase link (OD-11).
7. **The contract, not a new style.** Every accessibility fix applies the A1 contract as written. No token value changes.

## 3. What ships today

| Area | Today | A6 |
|---|---|---|
| Web inline Pro note (`UpgradeNote` inline) | Divider plus `text-muted-foreground` text, no icon, no tint | The Pro note (§5) |
| Web block Pro note | Tinted with sparkles; the exercise page's words differ from iPhone | The Pro note with shared words |
| iPhone `ProNote` | Tinted with sparkles, 44 pt ×, in-memory dismissal | Unchanged in form; words from shared |
| Spotlight locked line | Sparkles in `accentText`, inside a raised, ringed box (both clients) | Lock icon in `textSecondary`, in the same box (`p3e-freeToday-*`, `p3x-spotlight-*`) |
| Plan import entry on Free (web) | Plain line with a lock | The lock line (§6) with Explore Pro |
| Record tiles and trend segments | Lock plus "Part of Pro"; the trend's words differ by client | Same treatment, shared words, shown only from a resolved read |
| Feature lists | Six sources, different words | Two shared lists (§9) |
| Web plan check fails | The generic error page on Today, the workout, the summary, History → Exercises, the exercise page (from History and from the library), Plan and Plan & Billing; the exercise page's desktop list pane says "Couldn't load your exercises." | The page without Pro parts, plus the plan-check line (§7); Today keeps its goals |
| iPhone Today's calls fail | Nothing shown, nothing said | "Couldn't load today's calls." with Retry |
| iPhone cached Pro after a failed refresh | The Spotlight keeps its cached card; History → Exercises keeps cached tags and the note; the exercise page keeps cached records, trends and calls under a stale banner; Plan & access and the Settings plan row keep the cached label | Pro parts and plan words hidden; a neutral line |
| Web keyboard and focus | No skip link; a half-opacity box-shadow ring on eight primitives (below 3:1); a full ring on Button, Input and NativeSelect that passes 3:1 but, as a box-shadow, vanishes in forced colors; many links unstyled | Skip link; one 2 px outline with 2 px offset |
| Reduce Motion, Reduce Transparency, Increase Contrast | Partial on both clients | Complete to contract §8.2 |

The full inventory, with files, is in spec §4.

## 4. Visual language

| Element | Token use |
|---|---|
| Pro note | `accentSoft` fill, 1 px `accentEdge` ring, radius `md` (14), padding 14/16. `proNote` icon (sparkles, 18) in `accentText`. Optional `bodyStrong` title in `text`. Message `callout` in `text` (web and iPhone). "Explore Pro" `callout` semibold in `accentText` (web only). Dismiss: a 44 × 44 icon button with the `close` icon in `textSecondary`. |
| Lock line | `locked` icon (lock, 16) in `textSecondary`. `callout` in `textSecondary`. On the web, an optional trailing "Explore Pro" link in `accentText`. Not dismissible. Two forms: plain, with no fill (plan import, trend; as `p3e-entStates-*` draws the plan-import line), and **boxed** for the Spotlight: the shipped box, `surfaceRaised` with a 1 px `edge` ring, radius 12 (web `rounded-xl`, iPhone `radius.lg`) and the shipped padding, as `p3x-spotlight-*` and `p3e-freeToday-*` draw it. |
| Locked record tile | The A4 `RecordTile` locked state: label `caption` in `textSecondary`, a 16 px lock, "Part of Pro" `callout` in `textSecondary`, `surfaceRaised`. |
| Locked segment | The A4 `SegmentedControl` locked state: lock 12 px before the label, label in `textSecondary`, still focusable, spoken ", part of Pro". |
| Plan-check line | `surfaceRaised` with a 1 px `edgeStrong` ring (the contract's `Note`), radius `md`. No icon: neither a lock nor sparkles, because nothing is known to be locked. Title "Couldn't check your plan." `bodyStrong` in `text`. Body `callout` in `textSecondary`. A secondary `Button` "Retry", size md (44). |
| Calls-failed line | The shipped iPhone `InsightBlock` error: `callout` in `textSecondary` plus a 44 Retry text button. |
| Focus outline (web) | 2 px solid `ring` (= `accent`), 2 px offset, `outline` (not `box-shadow`), so forced-colors mode keeps it. |
| Increase Contrast (both) | Derived at runtime from the shared tokens: `edge` and `edgeStrong` at double alpha, `textSecondary` mixed 10% toward `text`, state outlines from `accentEdge` to `accent`. |

No glow (OD-15). No literal colours. Every icon is mapped (`proNote`, `locked`, `close`).

## 5. N1 The Pro note

```
┌──────────────────────────────────────────────────────────┐
│ ✦  Progress, hold, and deload calls for this lift are   ✕ │
│    part of Pro.  Explore Pro                             │
└──────────────────────────────────────────────────────────┘
   web: "Explore Pro" → /settings/billing      iPhone: no link
```

- **Where:** wherever a Pro result was withheld beside Free content (the server's `locked`):
  - Today's workout card (`todayPlan`);
  - the workout's exercise card (`exerciseCard`);
  - Today's finished state and the summary (`dayComplete`);
  - History → Exercises (`historyExercises`, with its title);
  - the exercise page (`exerciseHistory`).
- **Words** (shared, spec §7.1; unchanged where both clients already agree):

  | Surface | Title | Message |
  |---|---|---|
  | `todayPlan` | none | Progress, hold, and deload calls, with the weight to try, are part of Pro. |
  | `exerciseCard` | none | Progress, hold, and deload calls for this lift are part of Pro. |
  | `dayComplete` | none | What to do next time on each lift, and why, is part of Pro. |
  | `historyExercises` | Calls are part of Pro. | See whether to progress, hold, or deload each lift, based on your training history. |
  | `exerciseHistory` | none | Strength insights are part of Pro: estimated strength trends, personal-record insights, and progression calls from your history. |

- **Web.** "Explore Pro" is the last words of the message and links to Plan & Billing. Dismissal persists per surface in `localStorage`, as shipped. Today's finished state and the summary share `dayComplete`, so dismissing one dismisses both. It is the same sentence.
- **iPhone.** No link and no price. Dismissal lasts until the app restarts, as shipped (21g).
- **Never shown** while the plan is unknown (§7), or while the read that would carry `locked` is loading.
- **Responsive.** Full width of its column. Text wraps; the × stays top-right. At ≥1024 on the exercise page it sits in the main column above the records.

## 6. L1 The lock line, locked tiles and segments

```
 🔒  The e1RM trend and today's call are part of Pro.            (Spotlight)
 🔒  Importing a written plan is part of Pro.  Explore Pro        (Plan, web)
 ┌ Best e1RM · estimate ┐  ┌ Rep records ─────┐
 │ 🔒 Part of Pro        │  │ 🔒 Part of Pro    │                 (tiles)
 └──────────────────────┘  └──────────────────┘
 [ 🔒 e1RM ][ 🔒 Weight ][ Reps ]   The e1RM and weight trends are part of Pro.
```

- **Spotlight locked line:** words from `SPOTLIGHT_COPY.locked` and `lockedBodyweight` (shipped, shared). The icon changes from sparkles in `accentText` to the lock in `textSecondary`. The raised, ringed box stays, as both boards draw the lock inside it (`p3e-freeToday-*`, `p3x-spotlight-*` "Free account").
- **Plan import entry (web):** the lock line with "Explore Pro". The page `/plan/import` on Free keeps its gate card. Its title becomes "Importing a written plan is part of Pro." so the entry and the page agree.
- **Plan import switched off:**
  - On Pro: "Plan import is temporarily unavailable." (shipped, `p3e-entStates-*`).
  - On Free: nothing (shipped). There is nothing to sell while it is off.
- **Tiles and segments:** words "Part of Pro". The trend's line is "The e1RM and weight trends are part of Pro." on both clients (the iPhone's shipped words; the web's "{tab} trends are part of Pro." retires).
- **When a tile or segment is locked:** only on a read whose entitlement was resolved. A loaded record on Pro always has its best e1RM and rep records (pinned by a test, spec §15), so within a resolved read a null value means withheld. While the plan is unknown, neither Pro tile and neither Pro segment is drawn (§7), so nothing reads "Part of Pro". This ships with the web fail-closed states, not after them (spec RD-A6-48).

## 7. F1 When the plan can't be checked

**Definition.** The plan is *unknown* when the server could not resolve the account's entitlement for this request (`resolveEntitlement` threw), or, on iPhone, when the latest gated read failed or is waiting for a connection. Unknown is a third state beside "has the capability" and "lacks it". It never becomes either.

**What unknown shows:**

```
┌──────────────────────────────────────────────────────────┐
│ Couldn't check your plan.                                │
│ Logging and your history work as usual.                  │
│ ( Retry )                                                │
└──────────────────────────────────────────────────────────┘
```

- **Shows:** everything Free shows (the workout, logging, sets, history, best set, heaviest, reps trend, goals, the plan), plus one plan-check line per page.
- **Never:**
  - "You're on Free", "Free" or any plan label;
  - a lock, "part of Pro", the Pro note or "Explore Pro";
  - a call, evidence, a weight to try, an e1RM, a trend, a rep record or a per-session call, from the server or from a cache;
  - checkout, Manage billing, or the trial notice.
- **Retry** reloads the page's data: `router.refresh()` on the web, `refetch()` on iPhone. While it runs, the button reads "Retrying…" and is disabled.
- **Spoken:** the line is a `status` region on the web and is announced once on iPhone.

**Per surface:**

| Surface | Unknown |
|---|---|
| Today (web) | Block card, workout card (no calls), goals (completion reconciled first, as always) and the day-complete goal rows. The plan-check line takes the Spotlight's place. |
| Today (iPhone) | Shipped: the workout card shows no calls. New: "Couldn't load today's calls." with Retry under the workout card. New: the Spotlight shows its shipped failed line, "Progress isn't available right now." with Retry, and never the cached card, value, call or lock line. |
| Workout (web) | Every card, logging and the inline set editor work. One plan-check line under the header. No call and no note on any card. |
| Workout (iPhone) | Shipped: each card's "Couldn't load the call for this lift." with Retry. Logging unaffected. |
| Summary (web) | Sets and time. The plan-check line in the next-time calls' place. |
| Summary (iPhone) | Shipped: "Couldn't load next-time calls." with Retry. |
| History → Exercises (web) | The list with last-done facts, no tags. The plan-check line in the note's place. At ≥1024 the detail pane beside it follows the exercise page, without a second line. |
| History → Exercises (iPhone) | After a failed refresh: the cached list stays (names, last-done facts, New best), with no tags and no note. "Couldn't load the calls for your exercises." with Retry in the note's place. |
| Exercise page (web, from History and from the library) | Best set, heaviest, the reps trend, sessions without calls, goals. No Best e1RM or Rep records tiles, no e1RM or Weight segments (not drawn, so nothing reads "Part of Pro"). The plan-check line in the note's place. The desktop list pane beside it loads the list without tags, with no line of its own. |
| Exercise page (iPhone) | After a failed refresh: the shipped stale banner, and the Pro parts are hidden (records' Best e1RM and Rep records, e1RM and Weight segments, calls). "Couldn't load your strength insights." with Retry in the note's place. |
| Plan (web) | The plan, unchanged. The import entry is not shown. |
| `/plan/import` (web) | The plan-check line in place of the gate card or the form. |
| Plan & Billing (web) | The plan card shows the plan-check line in place of the label and explanation. No checkout, Manage billing or trial actions. "Pro adds", "Free always includes" and Questions stay. |
| Plan & access (iPhone) | With no cached data: the shipped load error ("Your plan couldn't load…"). With cached data after a failed or paused refresh: the plan-check line in place of the label, the explanation and any payment-problem banner. The lists read "Pro includes" and "Free always includes". |
| Settings plan row | Web: no value (shipped). iPhone: no value, instead of "—", and no value when a cached plan's refresh failed or is paused. |
| Trial notice (web) | Not shown (shipped: `getTrialNotice` already catches). |

**Calls that fail on their own.** On the web workout, Today and the summary, when the plan check succeeds but the gated calls read fails, the page also renders without calls. It shows "Couldn't load the calls for this workout." with Retry, so logging is never blocked by a Pro read. On iPhone the shipped per-card and summary errors stay.

## 8. Entitlement states on each surface

| State | Plan label (both) | Calls, trends, records | Notes and locks | Plan & Billing (web) | Plan & access (iPhone) |
|---|---|---|---|---|---|
| Free | Free | Withheld | Pro note and lock lines | Free card, "Pro adds", Subscribe when billing is on, "Pro subscriptions aren't available yet…" when off | "Free", "Pro adds", "Free always includes", footer |
| Pro monthly or annual | Pro — Monthly / Pro — Annual | Shown | None | Renewal line, Manage billing | Label and explanation, "Included in your plan", footer |
| Trial | Pro — trial · N days left | Shown | None | Trial card, Monthly and Annual when billing is on, disclosure | Label, explanation, "Included in your plan" |
| Comp | Pro — complimentary | Shown | None | "There's nothing to pay or cancel." | Same words |
| Included for everyone | Pro — included for everyone | Shown | None | The free-Pro note, no purchase | The free-Pro note (drawn on `p3e-access-*`) |
| Canceling | Pro — cancellation scheduled | Shown until the period ends | None | End date, Manage billing | Explanation with the end date, no link |
| Past-due grace | Payment problem | Shown during grace | None | Problem banner, Manage billing | Problem banner and explanation, no link |
| Temporarily unavailable | The state's own label | As the state | Plan import off: on Pro, "Plan import is temporarily unavailable."; on Free, nothing (nothing to sell) | Billing not on sale: "Pro subscriptions aren't available yet…", no Subscribe | The free-Pro note "Paid subscriptions are temporarily unavailable." where it applies; no import line while import is off |
| Loading | None until the read lands | Skeleton | None | Skeleton | Skeleton |
| Unknown | none | Hidden | None | §7 | §7 |

Loading never shows a note, a lock or a plan label: each appears only once the read that carries it has answered. The labels and explanations are the shipped `billingCopy`. A6 does not change them. On iPhone they pass the plan-state guard (spec §9.3).

## 9. FL Feature lists

One shared source (spec §7.2), in the boards' words:

- **Pro adds** (web, `p3e-dBilling-*`) and **Included in your plan** (iPhone, `p3e-access-*`):
  1. Progress, hold, and deload calls, with the weight to try and the reason
  2. e1RM trend and stall detection
  3. Rep records and the call each past session led to
  4. Import a written plan (web) / Import a written plan, on the web (iPhone). Shown only while plan import is switched on (shipped rule, A5 RD-A5-69).
- **Free always includes:**
  - Logging every set
  - Your full history
  - Your data export
  - No ads, ever (web only, as on `p3e-dBilling-*`; `p3e-access-*` draws three rows)
- **`/pricing` and `/welcome`:**
  - The long Free list, with the shipped eight marketing lines: Plans, mesocycles, and sessions; Guided logging, with RIR and bodyweight sets; Full history, editable; Goals and their progress; Gyms, with machine weights per gym; Cardio log; Export and account deletion; No ads, ever.
  - The Pro list as above, led by "Everything in Free". The public pages never list import, which stays off in Production.
  - Their layout is unchanged; D restyles them.
- **Web Plan & Billing.** The cards keep their structure and buttons (RD-A4-42). Their bullet lists are replaced by the "Pro adds" and "Free always includes" blocks drawn on `p3e-dBilling-*`, each line led by the `included` check.
- **Help.** `free-and-pro` and `check-your-plan` keep their A5 prose. A parity test checks that each list line's key term appears in them. The PR that changes the list words (spec §16 PR 4) fixes any article word that contradicts a list in the same change.
- **Words that change.** The in-app Pro lines today come from `proHighlights`, whose words differ from the boards ("…with the weight to try and why, using your RIR", "Estimated one-rep max trends and stall detection", "Importing a plan you've already written"). They become the board lines above in spec §16 PR 4, deliberately and in one place. Because iPhone Plan & access shows the server's lines, every installed build shows the new words; the web trial notice changes with them. `/pricing` and `/welcome` already use the board lines.

## 10. Web accessibility

- **Skip link.**
  - The first focusable element in the signed-in shell and the public frame: "Skip to content".
  - Visually hidden until focused. Then it shows as a `surfaceRaised` pill, top-left, 44 high, with the focus outline.
  - It targets `<main id="main" tabIndex={-1}>`. The nested `main` in plan import becomes a `div`.
- **Focus.**
  - One base rule: `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }`.
  - The half-opacity `ring-[3px] ring-ring/50` (badge, radio group, sheet, textarea, tabs, select, switch, toggle), the full box-shadow ring on Button, Input and NativeSelect, and the dialog close's `focus:` ring are removed in favour of it. Button, Input and NativeSelect look the same in normal colors; the change keeps their focus visible in forced colors.
  - Inputs keep their 1 px `inputEdge` border and gain the outline.
  - In forced-colors mode the outline uses the system highlight.
- **Navigation.** `aria-current="page"` on the active destination and sub-page in the sidebar, the rail and the tab bar, computed by one helper.
- **Headings.** One `h1` per page. On `/log/start`, `/log/wing-it`, the swap and change-exercise pickers (a `DialogTitle`) and the workout editor, the visible title becomes the heading. The error page has one too.
- **Targets.** Contract §4 says "sm 36 (sm only with a 44 hit area)". Small buttons and links keep their look and gain an invisible hit extension to 44. Help chips, segmented options and sidebar sub-links reach 44 high. Neighbouring hit areas stay 8 px apart.
- **Labels.** Every plan-import field has a label. The set editor's fields keep theirs.
- **Reduce Motion.**
  - Dialogs, sheets, alert dialogs, popovers, dropdowns and selects open with a 100 ms fade, and do not slide or zoom.
  - The skeleton pulse stops (a static `surfaceInset`).
  - The workout's position dots stop animating their width. Card paging already honours Reduce Motion (its fade is motion-safe and it does not slide), and stays as it is.
  - Spinners keep turning: they report progress, and the system's activity indicator does the same.
- **Reduce Transparency.** The seven hand-rolled `bg-canvas/95 backdrop-blur` bars move to the shared `glass` utility, which already falls back to `glassSolid`. The landing page's decorative product mock (an eighth blur) is left to D, which restyles that page.
- **Increase Contrast.** `@media (prefers-contrast: more)` sets the derived values in §4.
- **Error page.** "Something went wrong." as an `h1` (`title2`), "That wasn't supposed to happen. Try again." in `textSecondary`, and a primary "Try again" button, on the Layered card.
- **Long titles.** The workout title wraps to two lines before truncating, and its full name is the heading's accessible name.

## 11. iPhone accessibility

- **Reduce Motion.**
  - One `useReduceMotion` hook in `ui/`.
  - The week schedule, What's New, Edit workout and All exercises modals fade instead of sliding when it is on.
  - The card swipe snaps back with a fade.
  - Native stack transitions follow the system.
- **Reduce Transparency.** Unchanged: the app draws `glassSolid` for its own surfaces and the system handles native glass. A test keeps `colors.glass` out of app components.
- **Increase Contrast.** `AccessibilityInfo.isDarkerSystemColorsEnabled()` and its change event select the derived palette in `ThemeProvider`.
- **Announcements.**
  - A `Banner` and a field error are announced with `announceForAccessibility` when they appear.
  - A logged set announces "Set 2 logged, 185 pounds for 8." (the weight in the account's unit once A4c ships).
  - The plan-check and calls-failed lines are announced once.
- **Groups.** `SegmentedControl` is a `tablist` of `tab`s with the group label. Chip groups read their label once, then each chip with its selected state.
- **Rings** read their value once.
- **Dynamic Type** at accessibility sizes:
  - record tiles stack one per row;
  - the set number grows with the text;
  - week-schedule day cells show the weekday letter and the date on two lines, and the session name moves into the cell's spoken label;
  - the step chip shows its full step;
  - trend axes keep three labels.
- **Targets.**
  - Delete-account links reach 44.
  - The section-label action reaches 44.
  - Week cells keep 8 pt between hit areas.
  - The exercise actions row keeps 8 pt gaps.
  - Trend points are chosen by nearest point within a 44 pt column, not by an overlapping tap target.

## 12. Responsive behaviour

- **Notes and lines.** Full width of their column at every width. At 390 the Pro note wraps to three lines at most at the default size.
- **Plan & Billing.**
  - At ≥1024 the two list cards sit in the right column beside the plan card, stacked, "Pro adds" above "Free always includes" (`p3e-dBilling-*`, and the shipped 360 column).
  - From 768 to 1023 they sit two across under the plan card and Questions.
  - Below 768 they stack in one column.
- **The plan-check line** takes the place of what it replaces, so the layout does not jump when Retry succeeds.

## 13. Component inventory

| Component | Web | iPhone | New or changed |
|---|---|---|---|
| `ProNote` | `components/billing/upgrade-note.tsx` (both variants become the Pro note) | `insights/ProNote.tsx` | Changed (web form, shared words) |
| `LockLine` | `components/layered/lock-line.tsx` | `ui/LockLine.tsx` | New: plain (plan import, trend) and `boxed` (Spotlight) |
| `PlanCheckFailed` | `components/billing/plan-check-failed.tsx` (client island with Retry) | `ui/PlanCheckFailed.tsx` | New |
| `RecordTile`, `SegmentedControl` | Unchanged in form | Unchanged in form; `tablist` semantics | Changed (semantics) |
| `SkipLink` | `components/shell/skip-link.tsx` | — | New |
| Feature lists | `components/billing/feature-lists.tsx` | `account/FeatureLists.tsx` | New, read the shared lists |
| Error page | `app/(app)/error.tsx` | — | Restyled |

The A1 gallery (`/dev/design-system`) gains the Pro note, the lock line, the plan-check line and the skip link in both themes.

## 14. Visual acceptance and deviations from the boards

| Board | What A6 matches |
|---|---|
| `p3e-entStates-*` | Every plan label; the web inline Pro note (tinted, sparkles, Explore Pro, ×); the iPhone note (no link); plan import locked and switched off; billing not on sale; call loading and failed; plan check failed |
| `p3e-access-*` | Plan & access: label, explanation, "Included in your plan" or "Pro adds", "Free always includes" (three rows), footer |
| `p3e-dBilling-*` | Plan & Billing: "Pro adds" and "Free always includes" (four rows) |
| `p3e-freeExercise-*` | iPhone exercise page on Free: the note, locked tiles, locked segments |
| `p3e-freeToday-*`, `p3x-spotlight-*` | Today on Free: the note, the Spotlight lock line with a lock inside its raised, ringed box |

**Deviations (recorded):**

1. **Plan check failed.** `p3e-entStates-*` does not draw this line. It describes it, in a dashed card marked "Proposed": "Show the page without Pro parts and say "Couldn't check your plan. Retry." instead of the generic error page. Fails closed: never shows a Pro result." A6 draws it for the first time: the approved words, a secondary 44 px Retry button (contract §4), and no icon. The nearest drawn state, "Call failed (iPhone, today)", has a warning-triangle icon and an outlined Retry. A6 does not carry the icon: the shipped iPhone calls-failed lines have none, and nothing is known to be wrong with the plan.
2. **The plan-check line's body.** "Logging and your history work as usual." is added under the approved title. The described sentence's "Couldn't check your plan." is kept as the title.
3. **Plan import's gate card title** gains "written" to match the entry ("Importing a written plan is part of Pro.").

None changes an OD-2 detail.

## 15. Accessibility, motion, transparency and privacy of the new parts

- **The Pro note.**
  - A `note` region on the web, with an accessibility label on iPhone.
  - The × is "Dismiss" plus the surface name, e.g. "Dismiss the Pro note".
  - "Explore Pro" is a real link.
- **The lock line.** Plain text. The icon is hidden from assistive technology, because the words carry the meaning.
- **The plan-check line.**
  - A `role="status"` on the web, announced once on iPhone.
  - Retry is a button.
  - Focus is not moved to the line, so logging is not interrupted.
- **Motion and transparency.** None of the new parts animates beyond the contract's fade. None uses glass.
- **Privacy.** A6 reads nothing new. The lines show no plan detail while the plan is unknown.

## 16. Out of scope

- server gating, capabilities, prices, Stripe and the free-Pro period;
- the iPhone trial notice;
- restyling `/pricing`, `/welcome` and the landing page (D);
- token value changes;
- a new capability.

## 17. User guidance

- **Release note** (`overload-onboarding`): "Clearer Free and Pro, and easier to use".
  - "Pro notes and locks now look and read the same on the web and iPhone."
  - "If Overload can't check your plan, you'll see that clearly, and logging keeps working."
  - "Better keyboard focus, a Skip to content link, and support for Reduce Motion and Increase Contrast."
  - Significant: no (no tour, no dialog).
- **Help** (`overload-help-content`):
  - `free-and-pro` and `check-your-plan` are checked against the shared lists.
  - `check-your-plan` gains one sentence: "If Overload can't check your plan, it says so and shows your training without Pro parts. Try again in a moment."
  - On iPhone, the billing words stay the 21j sentence.
- **Tour:** no change. No step targets a note.

## 18. Plan placement and client scope

| Part | Capability | Client |
|---|---|---|
| Shared words and lists | Free (presentation) | Both |
| Pro note, lock line, tiles, segments | Shows withheld `progression_insights`, `e1rm_trends`, `exercise_history_intelligence`, `plan_import` | Both (plan import: web) |
| Plan-check line | Free | Both |
| Feature lists | Free | Both, plus `/pricing` and `/welcome` |
| Accessibility | Free | Both |

## 19. Mobile design

| Web | iPhone |
|---|---|
| Pro note with "Explore Pro" | `ProNote` with no link, no price |
| Lock line with "Explore Pro" (plan import) | No plan import on iPhone. The Spotlight and trend lock lines have no link |
| Plan-check line, `router.refresh()` | `PlanCheckFailed`, `refetch()`, announced |
| Plan & Billing list cards in the right column, stacked, at ≥1024 | Plan & access sections, one per card, as on `p3e-access-*` |
| `:focus-visible` outline | VoiceOver focus (system) |
| `prefers-reduced-motion` | `AccessibilityInfo.isReduceMotionEnabled` |
| `prefers-reduced-transparency` | `isReduceTransparencyEnabled` (already `glassSolid`) |
| `prefers-contrast: more` | `isDarkerSystemColorsEnabled` |
| `role="status"` | `announceForAccessibility` |

Every iPhone change is JavaScript. The Expo fingerprint is unchanged, and it ships by staging OTA.
