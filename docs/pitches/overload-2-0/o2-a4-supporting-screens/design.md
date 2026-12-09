# Overload 2.0 · A4 — Supporting screens (design)

**Version:** 0.1 (draft, 2026-12-09)
**Pitch source:** [pitch.md](pitch.md) (the owner's brief, Phase A4).
**Focus:** History (with Exercises), Plan, Goals, Settings, progress cards and sharing, restyled in Layered on the web and the iPhone, with History → Exercises as the home of every lift's records.

**Inputs:**

- the program contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md) (§2 tokens, §5 components, §6 icons, §7 navigation, §9 accessibility);
- the README decisions OD-2, OD-3, OD-5, OD-11 and OD-15;
- [../phase-3-architecture.md](../phase-3-architecture.md) §3.5 (desktop layouts), §4 (where every feature lives), §7.4 (privacy rules), §9 (Free and Pro);
- the done slices it builds on: A2 (navigation), A3 (Today, the workout, the summary, the Spotlight; RD-A3-24 Plan order), A3b (Added exercises), A4b (the iPhone plan builder) and the A4c draft (the Units row);
- the screens as they ship on `staging` today (§3 of this document), so the design restyles real content.

All styling inherits from Overload's Tailwind and shadcn/ui theme and the Layered design system. This design doc only defines feature-specific usage, variants, and states.

## 1. Vision

The lifter opens History to answer "what have I done, and how is this lift moving?", Plan to answer "what is my week?", Goals to answer "how close am I?", and Settings to change one thing and leave. Every one of those answers is one tap from the tab, in the same Layered look as Today.

**North star:** *every lift has one home, and every screen answers one question.*

## 2. Design principles

1. **One home per lift.** History → Exercises lists every lift the lifter has logged. The Spotlight, the workout record, the summary, Goals and the Exercises library all open the same exercise page.
2. **Restyle, never reinvent.** Every row, number and action on these screens already ships. The redesign changes hierarchy, surfaces and placement, not what the app knows or does. Where a board draws something the app does not have, this document says so (§16).
3. **Hold is still a non-event.** No tag and no colour for a plain hold, anywhere in History or on the exercise page.
4. **The server decides Pro.** Free sees the quiet note and locked tiles where Pro would be. A locked tile never hints at the hidden number.
5. **Sharing shows only the snapshot.** A shared workout is exercise names, order and set counts (and rep ranges for templates). Nothing a board draws widens that.

## 3. What ships today (restyle baseline)

Recorded from the code on `staging` (6c3efe3), so every screen below restyles real content.

| Area | Web today | iPhone today |
|---|---|---|
| History root | `/history`: List / Calendar switch, ‹ range ›, block line, one bordered card of day rows (day · name · Upcoming / In progress / Done / Skipped / Shifted), cardio and Wing-It rows, Earlier blocks. Pre-Layered (`bg-card`, `text-muted-foreground`). One 640 px column. | `HistoryScreen`: eyebrow "Every workout you've logged", title "History", List / Calendar `SegmentedControl` (session memory), week header card, rows with a date column and a status chip, Earlier blocks. Older `size`/`weight` text. |
| Calendar | Month grid, legend, keyboard navigation, day panel beside the grid from `md`. | Month grid with `DayMark`, legend, day panel. |
| Workout record | `/history/[id]`: back link, date · gym, Resume or Edit workout, share menu (Share workout structure, Share a set as a card), one card per exercise (Added tag, name → its history, set rows with a card icon and an edit dialog, planned-sets note), footer. | `LoggedWorkoutScreen`: date · gym, Resume, header Edit and Share (same two choices), one list per exercise, set rows → Edit set, planned-sets note. **No link to the exercise's history.** |
| Edit workout | `/history/[id]/edit`: the draft editor, sticky Cancel / Save. | Full-screen modal, Cancel / Save. |
| Exercise history | `/exercises/[id]` (in Plan's navigation): back to the library, header with thumbnail and star, gym scope, Next time, the Pro note, Records (best set, best e1RM, heaviest, rep-record table), Trend (e1RM / Weight / Reps tabs, Projected toggle, data table), Sessions with calls, Goals, About. One column. | `ExerciseHistoryScreen` in four stacks (Plan, Goals, You, root), title "History": name, About row, gym chips, Next time, ProNote, Records list, Trend (**e1RM or most reps only**, no Weight / Reps choice), Sessions, Goals. **Not reachable from the History tab.** |
| Exercises list in History | None. | None. |
| Spotlight links | "All exercises ›" → `/exercises`; the card → `/exercises/{id}`. | "All exercises ›" → `/plan/exercises`; the card → the Plan stack's exercise history. |
| Plan | `/plan`: Open a shared workout link, the Layered block card (Share inside), This week, Sessions, Training resources (Exercises, Gyms), Plan Library (drafts, archived), sticky New mesocycle / Clone previous, Import entry. Block, session, details, new, clone and import pages pre-Layered. | `PlanScreen` (RD-A3-24 order) with the Edit block capsule (A4b), block card, This week, Sessions, Training resources, Plan Library row; Plan Library; A4b builder screens; Exercises library (`/plan/exercises`), exercise detail, Gyms and gym detail. No "Change this week". |
| Goals | `/goals`: tinted Goal reached cards, rows with a **linear bar** and a big %, Goal history link, New goal (sticky on phones); goal detail with a bar; goal history; new goal picker and target form. | `GoalsScreen`: Goal reached cards, rows with a **flat bar**, Goal history row, New goal; goal detail with a bar; goal history; picker and target form. Rings only on Today, the exercise card and the summary. |
| Settings | `/settings`, one long page: Profile and Timezone form (one Save), Profile & privacy form, Appearance tiles, a links card (Plan & Billing, What's New, Help & guides, Send feedback, Admin, Sign out), Tour, **Shared workouts (a duplicate of `/shared` → Shared by me)**, Your data, Delete account. | `settings.tsx`: Account (Account details, Plan, Appearance), Your data (Export, Privacy Policy), Delete account. What's New, Take a tour, Send feedback, Get help, Sign out, About and Diagnostics sit on **You**; Time zone sits inside Account details. |
| Plan & access / Plan & Billing | `/settings/billing`: status, promo reminder, Subscribe (Monthly / Annual, verify email), Manage billing, Free and Pro plan cards. | `PlanAccessScreen`: label, explanation, "Pro adds" or "Included in your plan", "Free always includes", "Plans and billing are managed on the Overload website." No link. |
| Progress cards | Entries: the workout share menu, a card icon per set, the summary's "Make a progress card", a reached goal's "Share achievement". `/cards/*` composer: templates, background, photo or video with Adjust and Trim, position, detail switches, Share / Download. | Entries: a reached goal's share icon, the workout record's share menu, Edit set → Share as card. **Not on the summary.** `ProgressCardScreen` with the same controls and the iOS share sheet. |
| Sharing | Share dialog (Send in Overload, Copy link, Share via…, Code, Stop sharing); `/share` open a code; `/share/[code]` preview; `/shared` inbox (Shared with me, Shared by me with the links list); `/shared/[id]` invitation. | `ShareWorkoutScreen` modal; `SendInOverloadScreen`; `SharedPreviewContent`; You → Shared with me (`InvitationsScreen`, two segments, More ways to share: Open a link or code, Links you've shared). |

Visual baselines: only the A1 component gallery (`/design-system`, 390 / 768 / 1024 / 1440, light and dark). No app screen has a committed baseline.

## 4. Visual language

| Token | Use in A4 |
|---|---|
| `canvas`, `surface` (with the dark `surfaceTop` gradient), `surfaceRaised`, `surfaceInset` | Screens, cards and grouped lists, row icon tiles and inputs, skeletons and pressed rows |
| `edge`, `edgeStrong` | Row dividers inset to the text; card rings |
| `text`, `textSecondary` | Titles and numbers; meta lines, section labels, inactive segments, locked tiles |
| `accent` / `onAccent` | The one primary action per screen (New goal, Set goal, Save, Share, Activate) |
| `accentText` | Text links ("All rep records", "Goal history ›"), today's planned row, selected list row title on desktop |
| `accentSoft` + `accentEdge` | The selected row in a desktop list; selected chips; the Pro note's fill (boards) |
| `progressText` / `progressFill`, `deloadText` / `deloadFill` | Call tags on the exercise page's Next time and session rows only |
| `recordText` / `recordFill` | The **New best set** tag (blue, never gold) |
| `destructiveText` | Delete account, Archive goal, Stop sharing, Withdraw, Sign out (as shipped) |
| `attention` | Scheduling problems only (a draft's items to finish, as shipped) |

- **Type:** Geist. Tab roots `title1`; the exercise page's name `title2`; record values and goal targets `title2` with tabular figures; row titles `bodyStrong`; meta `caption`; section labels `label` (12 px, uppercase, +0.06em).
- **Numbers:** tabular everywhere; "185 × 8", "lb" in `caption` beside values; "86%" one string on one line.
- **No glow (OD-15):** primary buttons are a solid fill, the selected tab and segment have no halo, the trend's last point has no halo.
- **Light and dark:** every screen through tokens, reviewed in both.

### State treatments

| State | Treatment |
|---|---|
| Progress (computed) | `progressFill` tag with `trending-up` and "Progress" |
| Deload (computed) | `deloadFill` tag with `trending-down` and "Deload" |
| Hold — trend flat | the shipped stalled-call tag (deload pair, `minus`) |
| Hold | nothing |
| Scheduled deload week | the shipped "Deload week" words on rows and points drawn hollow; never a reactive tag that week |
| New best set (computed) | `recordFill` tag with `trophy`, "New best" in lists, "New best set" in cards |
| Locked (Pro) | lock icon and "Part of Pro" in `textSecondary` inside the tile or segment; one Pro note per screen |
| Archived exercise or gym | a neutral "Archived" tag; still listed and readable |

## 5. Information architecture

```text
History (tab)                         [search]
 ├─ [Workouts | Calendar | Exercises]
 │    Workouts ── week rows ──────────► Workout record ── [Edit workout] ► Edit workout
 │                                          ├─ exercise name ─────────────► Exercise page
 │                                          ├─ New best set ─ Make a progress card ► Card composer
 │                                          └─ Share ─ Share workout structure ► Share sheet
 │    Calendar ── day panel ──────────► Workout record
 │    Exercises ─ search, sort ─ row ─► Exercise page (Next time, Records, Trend, Sessions, Goals, About)
 └─ desktop ≥1024: list | detail
Today Spotlight ── "All exercises ›" ─► History → Exercises ;  card ─► Exercise page

Plan (tab)          [Edit block] (iPhone, A4b)
 ├─ Strength Block card (Share block inside)  ├─ This week   ├─ Sessions
 ├─ Change this week ─► sheet (the shipped week controls)
 ├─ Training resources: Exercises ─► library ─► exercise ;  Gyms ─► gyms
 └─ Plan Library (drafts, archived, Open a shared workout, New block, Import on the web)

Goals (tab)
 ├─ Goal reached cards   ├─ GoalCards (rings) ─► Goal detail ─► Exercise page
 ├─ Goal history          └─ [New goal] ─► pick a lift ─► target form

You (tab) ── gear ─► Settings
   ACCOUNT  Account details · Profile & privacy · Time zone
   PLAN     Plan & access (iPhone) / Plan & Billing (web)
   APP      Appearance · (Units, A4c) · What's New · Take a tour
   HELP     Help & guides · Send feedback
   YOUR DATA Export your data · Privacy Policy
   ABOUT    About this app · Diagnostics (non-production)        [Admin: web, allowlisted]
   Sign out
   Delete account                                                (apart and last)
You ── Shared with me ─► Shared with me | Shared by me ; Open a link or code ; Links you've shared
```

Web routes: every existing URL keeps working. New: `/history/exercises`, `/history/exercises/[exerciseId]`, `/settings/account`, `/settings/privacy`. `/exercises/[id]` stays (Plan → Exercises). iPhone: the History stack gains the exercise page and the logged-workout links inside History; `more/*` routes keep working (spec §9).

## 6. History

### H1 History root (Workouts)

**Purpose:** see what was trained, week by week, and open any workout.
**URL / place:** web `/history` (and `?week=`); iPhone History tab root.
**References:** `p3p-history-*` (iPhone and phone web), `p3w-dHistory-*` (desktop structure).

```text
┌──────────────────────────────────────┐
│ History                          (🔍) │  title1 + search capsule
│ [ Workouts | Calendar | Exercises ]  │  SegmentedControl, 36
│ THIS WEEK                     ‹   ›  │  label + 44pt week capsules
│ Strength Block 2 · Week 4 of 6       │  caption
│ ┌──────────────────────────────────┐ │
│ │ Mon  Upper B                   › │ │  today's planned: accentText
│ │  7   Northside Strength · planned│ │
│ │      today                       │ │
│ │──────────────────────────────────│ │
│ │ Fri  Lower A      [🏆 New best] ›│ │
│ │  4   Northside Strength · 9 sets │ │
│ │ Sat  Cardio                    › │ │
│ │ 28   Cycling · 30 min            │ │
│ └──────────────────────────────────┘ │
│ EARLIER BLOCKS                       │
│ ┌ Hypertrophy Base   Sep 7 – Oct 18›┐│
└──────────────────────────────────────┘
```

- **Header:** "History" (`title1`); a search capsule on the right opens Exercises with its search field focused (RD-A4-13). The iPhone eyebrow line goes; the large title stands alone, as on the other tab roots in the boards.
- **Segments:** Workouts · Calendar · Exercises on both clients ("List" is renamed Workouts, architecture §3.1). The choice is remembered for the session, as shipped. Exercises is its own URL on the web.
- **Week section:** the shipped one-week page, now a section label: "THIS WEEK", "LAST WEEK", or the range ("NOV 23 – 29"), stacked newest first as one continuous scroll, as the boards draw them: scrolling near the end loads the previous week below (a quiet skeleton row while it loads; "That's everything." after the earliest week). The block line ("Strength Block 2 · Week 4 of 6", "Between blocks", or past block names) sits under each label in `caption`. Each week is still one read of the shipped one-week API (RD-A4-6, amended). The preview's ‹ › capsules are superseded by this.
- **Rows** (one card, hairline dividers):
  - a date column: weekday (`caption`) over the day number (`title2`, tabular);
  - the session name (`bodyStrong`), or "Cardio" for a cardio line, "Wing-It" workouts by their own name;
  - a meta line: "Gym · N sets" for a finished workout (working sets); "Gym · planned today" for today's planned workout (name in `accentText`); the cardio type and minutes for cardio;
  - a trailing state, in the shipped words: Done shows **nothing** (the meta line says it); In progress, Upcoming, Skipped and Shifted keep their chips;
  - **New best** (`recordFill`, trophy) when the workout set a new best set on any lift (computed on read, §6.7);
  - a chevron when the row opens something (a finished or in-progress workout, or a cardio line on iPhone, as shipped).
- **Earlier blocks:** a grouped list, name and range, as shipped.
- **States:**
  - Loading: a skeleton of the section label and five rows.
  - Never trained: "No workouts yet." / "Finish your first workout and it shows up here, week by week, for as long as you train." (iPhone words, now on both); the web keeps its "Plan →" link under it.
  - Empty week: "Nothing logged this week." (or "No training scheduled this week." in an active block).
  - Failed: `LoadErrorState` / inline error with Retry and "Back to this week"; the stale banner stays ("Couldn't refresh this week. Pull to try again.").
  - Older server (iPhone): rows without gym, set count or New best show the name and state only.
- **Free/Pro:** Free. New best is a record fact (Free), the same as the Spotlight's Free card.
- **Desktop (≥1024):** list and detail. The week list (380 px) on the left; the selected workout's record (H4) on the right, defaulting to the most recent finished workout of the week, or "Choose a workout to see what you lifted." when the week has none. The page widens (`data-wide-page`). The title row carries the segments on the right (`p3w-dHistory-*`).
- **Tablet (768–1023):** one column, the iPhone layout at width.

### H2 Calendar

**Reference:** none of its own; it composes the H1 header, `SegmentedControl` and the A1 day-cell treatment.

- The shipped calendar, restyled: month title `title2` with ‹ › capsules and "This month"; the 7-column grid of day cells on `surfaceRaised` (radius `control`), today with the accent ring; the shipped `DayMark` glyphs in tokens; the legend in `caption`; the day panel as a grouped list under the grid on phones and beside it from 768 px (web, as shipped).
- Rows in the day panel follow H1's row anatomy. States and words unchanged.

### H3 History → Exercises

**Purpose:** find any lift you have logged and open its records and trend.
**URL / place:** web `/history/exercises`; iPhone History root with the Exercises segment (`/history?view=exercises`). It is the Spotlight's "All exercises ›" destination (A3 design §10.1).
**References:** `p3p-historyEx-*`, `p3w-dHistory-*`.

```text
│ [ Workouts | Calendar | Exercises ]  │
│ ┌ 🔍 Search exercises you've logged ┐│
│ 14 exercises · most recent first  ⇅ Recent │
│ ┌──────────────────────────────────┐ │
│ │ Barbell Bench Press            › │ │
│ │ Best 180 × 8 · last Dec 3        │ │
│ │ Romanian Deadlift  [🏆 New best]› │ │
│ │ Best 225 × 8 · last Dec 4        │ │
│ │ Leverage Chest Press           › │ │
│ │ 130 lb at Northside · last Nov 30│ │
│ │ Pull-Up                        › │ │
│ │ Most reps 12 · last Nov 28       │ │
│ │ Hack Squat        [Archived]   › │ │
│ │ Best 270 × 10 · last Sep 30      │ │
│ └──────────────────────────────────┘ │
```

- **What is listed:** every exercise the lifter has at least one logged set for, in any workout (planned, Wing-It or added), including archived exercises (marked "Archived"), because history never hides them.
- **Row:** the name (`bodyStrong`); the meta line in `caption`:
  - a loaded free-weight lift: "Best 180 × 8 · last Dec 3" (the records' best set, same rule as the exercise page);
  - a machine or cable: "130 lb at Northside · last Nov 30" (the working weight kept for the gym it was last trained at), or "Best 130 × 10 at Northside" when that gym has no working weight yet;
  - a bodyweight lift: "Most reps 12 · last Nov 28";
  - a lift with no finished working set yet: "Last Dec 9".
- **New best** tag (record pair, trophy) when the lift's latest finished workout set a new best set. **Pro:** the lift's call tag (Progress, Hold — trend flat, Deload; plain Hold shows nothing), as the boards draw it, from the call for the session it was most recently performed in. **Free:** no call tag and no per-row lock; one quiet Pro note at the end of the list. Wing-It-only lifts and lifts with too little history show no tag (RD-A4-4, amended).
- **Search:** a field at the top ("Search exercises you've logged"), matching the name as you type, on this list only. "No logged exercise matches "rdl"." with Clear.
- **Sort:** a text button "⇅ Recent" opening a menu: Recent (default, most recent first) and A–Z. The count line says "14 exercises · most recent first" or "· A to Z".
- **States:** loading skeleton of six rows; "No lifts logged yet. Log a workout and every lift shows up here." when empty; failed with Retry.
- **Free/Pro:** Free.
- **Desktop:** the list (380 px) left; the exercise page (H5) right, defaulting to the first row (the most recent lift). The selected row is `accentSoft` with `accentEdge`. The URL becomes `/history/exercises/[id]` on selection.

### H4 Workout record

**Purpose:** see exactly what was lifted in one workout, and fix or share it.
**URL / place:** web `/history/[loggedSessionId]` (desktop: the right pane); iPhone pushed in the History stack (and the Goals, Plan and You stacks, as shipped).
**Reference:** none of its own; it composes `p3t-summary-*`'s card structure and H1's rows.

```text
│ ‹  Upper B                  [Edit] ⤴ │  nav: back, title, Edit + Share
│ Thu, Dec 3 · Northside Strength      │  caption
│ ┌──────────────────────────────────┐ │
│ │ Barbell Bench Press  [🏆 New best set]
│ │ Set 1   185 lb × 8             › │ │  tap: edit the set
│ │ Set 2   185 lb × 8             › │ │
│ │ Set 3   180 lb × 8             › │ │
│ │ [▣ Make a progress card]         │ │  only on a New best set exercise
│ └──────────────────────────────────┘ │
│ ┌ Leverage Chest Press  [Added] ───┐ │
│ │ 2 of 3 planned sets — counts …   │ │
│ │ [I meant to do fewer]            │ │
│ └──────────────────────────────────┘ │
│ Edit workout corrects exercises and adds sets. Nothing is deleted.
```

- **Header:** the session name; under it date · gym in `caption`. Actions: Edit (opens Edit workout) and Share (the shipped menu: Share workout structure, Share a set as a card). In progress: "In progress" and Resume workout, as shipped, and no Edit.
- **One card per exercise:** the performed name (a link to the exercise page on **both** clients; new on iPhone), "swapped from …", "Archived", the A3b **Added** tag; set rows "Set 1 · 185 lb × 8" with RIR and "extra" as shipped; on the web each set keeps its card icon (`image`) and edit dialog; on iPhone a set opens Edit set.
- **New best set:** an exercise whose best working set in this workout beat every earlier finished performance shows the **New best set** tag and a quiet "Make a progress card" button that opens the composer for that set. This is the architecture's "progress card from a new best set" entry (§4). The card itself still never says "best" (Pitch 28).
- **Planned-sets note** and "I meant to do fewer": shipped words and confirmation.
- **States:** loading skeleton of three cards; not found "This workout isn't available." with Back to History (another account's id is the same not-found); failed with Retry.
- **Free/Pro:** Free. No call is shown here (the workout record reads core fields only, as shipped).

### H5 Exercise page

**Purpose:** one lift's next call, records and trend, at the gym that matters.
**URL / place:** web `/history/exercises/[id]` (History) and `/exercises/[id]` (Plan → Exercises), the same page in two places; desktop: H3's right pane. iPhone: pushed in the History stack, and in the Plan, Goals, You and root stacks as shipped.
**References:** `p3p-exercise-*` (Pro), `p3e-freeExercise-*` (Free), `p3w-dHistory-*` (desktop).

```text
│ ‹      Barbell Bench Press           │  nav title (truncates)
│ Barbell Bench Press                  │  title2, wraps
│ Chest · Barbell                      │  caption
│ (📍 Northside Strength ⌄)  Records and trend for this gym
│ ┌ NEXT TIME ───────────────────────┐ │  Panel
│ │ [↗ Progress] Try 185 lb today (+5 lb)
│ │ 8 reps on every set, 2 sessions running at Northside Strength
│ └──────────────────────────────────┘ │
│ RECORDS                              │
│ ┌ Best set ──────┐ ┌ Best e1RM ────┐ │  RecordTile 2×2
│ │ 180 × 8        │ │ 228 lb        │ │
│ │ Dec 3          │ │ estimate·Dec 3│ │
│ ┌ Heaviest ──────┐ ┌ Rep records ──┐ │
│ │ 185 lb         │ │ 5             │ │
│ │ for 5 · Nov 9  │ │ 135–195 lb    │
│ All rep records ›                    │
│ TREND                                │
│ ┌ [ e1RM | Weight | Reps ] ────────┐ │
│ │ e1RM            Current 228 lb   │ │
│ │ ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾●           │ │  no halo (OD-15)
│ │ Oct 19            Dec 3          │ │
│ │ 6 sessions at Northside · Epley estimate · □ deload week
│ └──────────────────────────────────┘ │
│ SESSIONS · NORTHSIDE STRENGTH        │
│ GOALS                                │
│ ABOUT                                │
```

- **Header:** the full name in `title2` (wraps), the classification ("Chest · Barbell"), Custom / Archived tags. On the web the favourite star and the thumbnail stay beside the name; on iPhone "About this exercise" moves to the ABOUT section at the end (it stays reachable). The header has no "?" in A4: that is A5's contextual help (§16).
- **Gym scope** (machines and cables with history at more than one gym): one pill "📍 Northside Strength ⌄" opening the gyms (web select, iPhone action sheet), plus "No gym recorded" when it exists, and the note "Records and trend for this gym". With one gym it is a plain label. Free weights have no gym UI.
- **Next time** (`Panel`): the shipped Next time content: the call tag and the engine's action and evidence, one line per recurring workout ("Upper B · 6–8 reps") when there are several, "Calls for machines are made per gym.", or the not-enough-history line. Pro (`progression_insights`).
- **Pro note** (Free, only when something was withheld): the shipped words in the boards' note (sparkles; web adds "Explore Pro"; iPhone no link). One per screen.
- **Records** as tiles: Best set, Best e1RM ("estimate · Dec 3"), Heaviest weight ("for 5 · Nov 9"), Rep records (the number of rep records and their load range, "5 · 135–195 lb"; one tile per rep record would repeat the best set, RD-A4-10). "All rep records ›" opens the shipped full table (web: expands in place; iPhone: pushes a list). Bodyweight lifts show one tile, "Most reps in a set". The footnote stays: "Working sets of finished workouts. Deload weeks don't count." **Free:** Best e1RM and Rep records tiles show a lock and "Part of Pro"; Best set and Heaviest show values.
- **Trend:** a card with the segments e1RM · Weight · Reps on **both** clients (new on iPhone; the read already returns all three). The selected metric's name and "Current 228 lb" / "Last 8" on the right; the chart (Recharts on the web, SVG on iPhone) with the accent line, a soft area, deload points hollow, the last point a plain dot; the footnote; the shipped "Show values" table toggle and the web's "Projected (RIR)" toggle on e1RM. **Free:** e1RM and Weight segments carry a lock; Reps is selected; choosing a locked segment shows "The e1RM and weight trends are part of Pro." in the card instead of a chart. Bodyweight lifts show the Reps trend only, without segments.
- **Sessions, Goals, About:** the shipped sections, restyled as grouped lists with section labels. Session rows keep their call words (Pro) and link to the workout record in the same stack. Goals keeps "Set a goal" (desktop: also a header action "Set a goal" beside the gym pill, `p3w-dHistory-*`).
- **States:** loading skeleton in the page's shape; "No sets logged yet. Log it in a workout and its sessions, records, and trend show up here." (shipped words); not found "This exercise isn't available."; failed with Retry; switching gym dims the content as shipped.
- **Free/Pro:** Next time `progression_insights`; best e1RM, e1RM and weight trends `e1rm_trends`; rep records and session calls `exercise_history_intelligence`. Free keeps best set, heaviest, most reps, the reps trend, sessions without calls, goals and About.
- **Desktop:** in History, the right pane (`p3w-dHistory-*`): the tiles go four across. At `/exercises/[id]` (Plan) the same page is one wide column (max 960) with the tiles four across.

### H6 Edit workout

The shipped editor, restyled only: Layered cards per exercise, "Editing Upper B · Thu, Dec 3" and "Nothing changes until you save." in the header area, the edited / new markers as neutral tags, Add set and Add exercise as quiet buttons, Cancel and Save (web sticky; iPhone modal header). Behaviour, words and the conflict and discard dialogs are unchanged.

## 7. Plan

The Plan order is the owner-accepted OVE-341 order (RD-A3-24), and A4b's builder is not redone. A4 restyles what remains and adds one entry.

### P1 Plan root

**References:** `p3p-plan-*`.

```text
│ Plan                     [✎ Edit block]  (iPhone, A4b RD-19)
│ ┌ STRENGTH BLOCK 2 ── Week 4 of 6 ─┐ │  the approved block card (unchanged)
│ THIS WEEK  …                         │  shipped (OVE-341)
│ SESSIONS                             │
│ ┌ [🏋] Upper B                    › ┐│
│ │      Mon · 4 exercises · 12 sets  ││
│ ┌ [📅] Change this week           › ┐│  new entry
│ │      Swap a day or skip a workout ││
│ TRAINING RESOURCES                   │
│ ┌ [🏋] Exercises › ┐ ┌ [🏢] Gyms › ┐ │
│ PLAN LIBRARY                         │
│ ┌ [📚] Plan Library  1 draft · 2 archived ›┐
│ │ [⇩] Open a shared workout       › │      moved here (web and iPhone)
```

- **Sessions:** a grouped list with the `exercises` icon tile, the name, and "Mon · 4 exercises · 12 sets" (the planned set count is new and optional; without it the row reads as shipped).
- **Change this week** (new entry, architecture §4 and §5 item 9): a row "Change this week" / "Swap a day or skip a workout" (`swapDay` icon). It opens a sheet titled "This week" holding the shipped week controls from Today: the day cells, the chosen day's preview and its actions (Swap day, Skip workout, Train today), each with the shipped confirmation. It changes this week only. The row is hidden when there is no active block or nothing in the week can change.
- **Training resources:** Exercises and Gyms with their icon tiles and the shipped subtitles.
- **Plan Library:** the Plan Library row (iPhone) or section (web), plus a row **"Open a shared workout"** that opens the shipped open-a-code screen. On the web this replaces the text link above the block card; on iPhone it adds a second way to the screen that You → Shared already offers.
- **Web only:** New mesocycle and Clone previous stay (sticky on phones, inline from `md`); the Import entry keeps its three states (Pro dashed card, Free lock line with "Explore Pro", "Plan import is temporarily unavailable.").
- **No title-row share capsule** (the board's): iPhone keeps Edit block (A4b RD-19); the web has no capsule. Share block stays in the block card (RD-A3-24).
- **States:** shipped (no plan, no blocks, loading, failed, stale).
- **Desktop:** two columns at ≥1024: left the block card and This week; right Sessions, Change this week, Training resources and the Plan Library (`data-wide-page`).

### P2 Plan Library, block and session pages (web), builder (iPhone)

- **Web** `/plan/[id]`, session, add exercise, details, new, clone and the import start page: Layered cards, section labels, grouped rows, tags for status; the sticky actions as shipped. The import review keeps its wide two-column layout and only takes tokens. No behaviour or words change.
- **iPhone:** A4b's screens are already Layered and are not changed, except the Plan Library's new "Open a shared workout" row.

### P3 Exercises library and exercise detail (Training resources)

- **Web** `/exercises`: title "Exercises", the search field, a `SegmentedControl` All · Favorites, the Muscle select as a pill, the results line, rows with the thumbnail (or the custom monogram tile), name, "muscle · equipment", Custom tag and star. "Add custom exercise" stays. Every empty state keeps its words. One column (max 720) on desktop.
- **iPhone** `/plan/exercises`: the shipped search, segments and muscle chips, with Layered rows. Exercise detail keeps its image, attribute list, Favorite and Archive, and "History and records" (→ H5 in the Plan stack).
- **Custom exercise form:** Layered fields, unchanged.

### P4 Gyms

Both clients: rows with the `gyms` icon tile, name and address, Archive as shipped (web ⋯ menu; iPhone gym detail with Undo). "No gyms yet. Add the gym you train at." Gym addresses show only here, as before.

## 8. Goals

**References:** `p3x-rings-*` (GoalCard and one-line rings), `p3t-todayScroll-*` (the Goals section's cards).

### G1 Goals root

```text
│ Goals                                │
│ ┌ ✓ Goal reached ──────────────────┐ │  calm full-width card
│ │ Barbell Back Squat · 275 lb × 5  │ │
│ │ [Set a new goal]   Done          │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ (86%)  GOAL · BARBELL BENCH PRESS│ │  GoalCard: Ring 56, % one line
│ │        225 lb × 5                │ │
│ │        e1RM 228 of 263 lb        │ │
│ └──────────────────────────────────┘ │
│ ┌ (75%)  GOAL · LEVERAGE CHEST PRESS ┐
│ │        180 lb × 10               │ │
│ │        e1RM 182 of 240 lb · Northside Strength
│ Goal history (4)                   › │
│ [            New goal             ]  │  primary, thumb reach
```

- **GoalCard** (contract §5.2, `p3x-rings-*`): the ring with the whole percent on one line ("86%"), the label "GOAL · EXERCISE", the target in `title2` ("225 lb × 5"), and "e1RM 228 of 263 lb" with the gym for a machine. "No performance recorded yet" replaces the ring's number with "—" and the line (never 0%). Archived exercise or gym: a neutral tag. The whole card opens the goal. This replaces the flat bars on both clients.
- **Goal reached:** the shipped card, calm (`surface`, a `check` in `accentText`, no tint): exercise, gym, target, "Already reached — your best session meets this target." when it applies, "Set a new goal" and "Done". On iPhone it stays on this tab (RD-A3-8).
- **Goal history** row with its count; **New goal** as the primary (sticky above the tab bar on phone web, inline in the title row from `md`, a bottom `lg` button on iPhone).
- **Empty:** "No goals yet." / "Set a weight × reps target for a lift to track it here." with New goal.
- **Large text:** the ring grows with the text (56 → 66 → 80 → 104) and the card stacks the ring above the text at accessibility sizes (A3 RD-A3-32), on the Goals tab too.
- **Desktop:** reached cards full width; GoalCards in two columns at ≥1024.

### G2 Goal detail

- **Active:** the exercise and gym line ("Northside Strength · set Nov 2"), a large ring (104) with the percent on one line, the target in `title1`, a list with Best ("228 lb e1RM · from 180 × 8 · Dec 3") and Target ("263 lb e1RM"), the scope footnote, "Exercise history ›" (→ H5), and Archive goal (`destructiveText`, asks first).
- **Reached or archived:** the outcome, target, dates, "Exercise history ›", "Set a new goal", and for a reached goal "Share achievement" (→ the card composer).
- **Goal history:** grouped rows "Exercise · target · outcome". **New goal:** the library picker (Layered rows, "Goal set" chip) and the target form (gym chips for machines, weight and reps fields, Set goal). Every blocked state keeps its words.

## 9. Settings

**References:** `p3s-settings-*` (the grouped list), `p3e-access-*` (Plan & access), `p3e-dBilling-*` (Plan & Billing desktop), `p3e-entStates-*` (plan labels and billing states).

### S1 Settings root

```text
│ ‹          Settings                  │
│ ACCOUNT                              │
│ ┌ [👤] Account details             › ┐
│ │      Name and email                │
│ │ [🛡] Profile & privacy            ›│
│ │      Hidden from search · Workouts from friends
│ │ [🕑] Time zone          Chicago  › │
│ PLAN                                 │
│ │ [✓] Plan & access                ›│
│ │      Pro — included for everyone   │
│ APP                                  │
│ │ [🎨] Appearance          System  › │
│ │      (Units — A4c, here)           │
│ │ [✨] What's New                  › │
│ │ [🧭] Take a tour                 › │
│ HELP                                 │
│ │ [?] Help & guides                › │
│ │ [💬] Send feedback               › │
│ YOUR DATA                            │
│ │ [⇩] Export your data             › │
│ │ [📄] Privacy Policy              ↗ │
│ ABOUT                                │
│ │ [i] About this app               › │
│ │ [~] Diagnostics (non-production) › │
│ ┌ Sign out ─────────────────────────┐│
│ ┌ Delete account ───────────────────┐│  apart and last
```

- **Rows** are `Row`s with a 36 px icon tile (map icons, §10), title, optional subtitle or trailing value, and a chevron (or ↗ for the external policy).
- **ACCOUNT:** Account details ("Name and email"; web `/settings/account`, the shipped profile form with the verify-email nudge and the time zone select, one Save; iPhone the shipped Account details screen). Profile & privacy (subtitle from the shipped social settings: "Hidden from search" or "Findable by username", and "Workouts from friends" / "from anyone" / "from nobody"; web `/settings/privacy`, iPhone the shipped screen). Time zone (the zone's city as the value; it opens Account details, where the zone is edited and saved as shipped, RD-A4-18).
- **PLAN:** Plan & access (iPhone) / Plan & Billing (web), with the plan's short label ("Pro — included for everyone", "Free", "Pro — trial · 9d"). Its subtitle is the shared `billingCopy` label.
- **APP:** Appearance (web: the System · Light · Dark segmented control inline in the row, as the only place it lives; iPhone: the value and the shipped screen). The Units row (A4c) sits directly under Appearance when A4c lands. What's New (→ the list). Take a tour (starts the tour; on the web it keeps the replay anchor `settings-replay`).
- **HELP:** Help & guides (→ `/support` and the iPhone help screen until A5) and Send feedback.
- **YOUR DATA:** Export your data (the shipped download on the web, share sheet on iPhone, with "Preparing…" and the error words) and Privacy Policy (the public page; new on the web for parity).
- **ABOUT (iPhone):** About this app, and Diagnostics on development and staging builds only, with the build footer line under the group.
- **Admin (web, allowlisted only):** its own one-row group above Sign out (phone web needs it; the desktop account menu keeps its Admin item too, architecture §4).
- **Sign out:** its own group; web "Sign out" ends this browser only; iPhone asks "Sign out of Overload on this iPhone?" (shipped).
- **Delete account:** apart and last, `destructiveText`, → the shipped flow with the password.
- **Moves (architecture §4, "Moves"):** What's New, Take a tour, Send feedback, Get help (now "Help & guides"), Sign out, About and Diagnostics leave the iPhone You root for Settings. You keeps the profile card, Friends & sharing and the owner note (Phase B redesigns You). On the web, the Settings duplicate of "Shared workouts" is removed (it lives on `/shared` → Shared by me) and the Tour section becomes the Take a tour row.
- **States:** values show "—" until loaded (shipped); a failed social read shows the Profile & privacy row without a subtitle. Nothing here is locked.
- **Desktop:** one centred column (max 720), the same groups; sub-pages use the same width.

### S2 Plan & access (iPhone) and Plan & Billing (web)

```text
iPhone (p3e-access-*)                  Web desktop (p3e-dBilling-*)
┌ YOUR PLAN ───────────────────────┐   ┌ YOUR PLAN ──────────────┐ ┌ Pro adds ─────┐
│ Pro — included for everyone      │   │ Pro — trial · 9 days left│ │ ✓ …           │
│ Pro is currently included …      │   │ explanation              │ ├ Free always   │
└──────────────────────────────────┘   │ [Monthly — $4.99/mo] [Annual …]│ includes ─────┤
INCLUDED IN YOUR PLAN  ✓ ✓ ✓ ✓          │ disclosure line          │ │ ✓ …           │
FREE ALWAYS INCLUDES   ✓ ✓ ✓            └──────────────────────────┘ └───────────────┘
Plans and billing are managed on the   ┌ ✉ Verify your email to subscribe … ┐
Overload website.                      (Manage billing, problem alert, notes: shipped)
```

- **iPhone:** a YOUR PLAN card (label `title2`, explanation `callout`), the shipped "Pro adds" / "Included in your plan" list and "Free always includes" list with `check` marks, then the footnote. A payment problem shows the shipped banner. **No price, link or purchase path** (OD-11).
- **Web:** a YOUR PLAN card holding the label, the explanation and the shipped Subscribe choice (Monthly and Annual pills, the trial disclosure, "Continue to checkout"), the verify-email note as its own Layered note, Manage billing and the shipped notes; the Free and Pro lists move to a side column at ≥1024 (two cards, as on the board) and stack under the plan card below it. The promo reminder stays as shipped (Phase D decides it). Billing off: "Pro subscriptions aren't available yet…" (shipped).
- **Not built here:** the board's "Questions" block (A5 help content), unified feature lists (A6).

## 10. Progress cards

**Reference:** `p3t-summary-*` (the new-best-set card with "Make a progress card"); no board draws the composer, so it composes the Layered primitives.

- **Entry points:** the shipped ones (a reached goal's Share achievement, the workout record's "Share a set as a card", a set's card icon on the web, Edit set → Share as card on iPhone, the web summary's "Make a progress card"), plus:
  1. **the iPhone workout summary:** "Make a progress card" (opens the set picker for the workout), matching the web;
  2. **a new best set:** on the workout record (H4) and on both summaries, a lift that set a new best set gets a "New best set" card ("Barbell Bench Press · 185 × 8", "Your best was 180 × 8 on Dec 3") with "Make a progress card", which opens the composer for that set (`p3t-summary-*`; it delivers the card A3 design §9.8 left for later).
- **Composer:** restyled only. The preview on `canvas` with the card's own fixed design (the card's rendering is unchanged), then grouped sections: Template (Classic · Spotlight · Panel as a segmented control), Background (Dark · Light · Photo or video chips), the media controls (Change, Adjust, Trim, Remove), Position (the 3×3 grid in `surfaceRaised` cells), Details (switch rows: Date, Reached with, Display name, Username), the export note ("Only what's on the card is in the image. Once shared, it can't be taken back."), and the primary Share / Share video (web: Share… and Download). Video progress and Cancel as shipped.
- **Privacy:** the card shows only what the lifter switched on, from `cardLines`; it never shows a gym, RIR, a plan or session name, or words like best, record or PR. Display name and username are off unless switched on.

## 11. Sharing

**References:** none of their own (the social boards are Phase B's); they compose the Layered primitives and follow the social privacy rules in `overload-design-system`.

- **Share sheet** (web dialog: bottom sheet under 768 px, centred above; iPhone modal): the kind tag (Template, Workout structure, Training block), the title, "4 exercises · 12 sets", the shipped explanation card, the code in a monospaced `surfaceRaised` panel, then **Send in Overload** (primary), Copy link, Share via…, and Stop sharing (`destructiveText`, asks first). Limits text as shipped.
- **Share preview** (`/share/[code]`, `/shared/[id]`, iPhone preview): eyebrow "SHARED WORKOUT", title, kind tag, "From Display name (@username)", the kind sentence, then exactly the snapshot: for a template, exercises with "3 × 8–10"; for a structure, exercises with "3 sets" only; for a block, "6 weeks · deload every 6 weeks" and one list per day. The one primary action (Add to my plan, Record my workout, Add block to my plan) and Decline / Block user for invitations, as shipped.
- **Shared inbox** (web `/shared`, iPhone Shared with me): the segments Shared with me · Shared by me; pending first, then "Earlier", with the shipped status words; Withdraw in `destructiveText`. **More ways to share:** "Open a link or code" (now on the web too) and "Links you've shared" (web: the links list stays in Shared by me).
- **Open a link or code:** a Layered field and Open, as shipped.
- **Privacy, unchanged:** no weights, reps, RIR, dates, gyms or records in any shared structure, whatever a board draws; the sender is a display name and username, never a first or last name; not-found states read "This link isn't available." exactly as shipped, with no hint of why.

## 12. Navigation flows

```text
Today ─ Spotlight "All exercises ›" ─► History → Exercises ─ row ─► Exercise page
Today ─ Spotlight card ─────────────────────────────────────────► Exercise page (History stack)
History → Workouts ─ row ─► Workout record ─ exercise ─► Exercise page ─ session ─► Workout record
Workout record ─ New best set ─ Make a progress card ─► Composer ─ Share ─► share sheet / download
Finish ─► Summary ─ New best set / Make a progress card ─► Composer
Plan ─ Change this week ─► sheet ─ Swap day ─► (shipped confirmation) ─► sheet updates
You ─ gear ─► Settings ─ Account details | Profile & privacy | Time zone ─► sub-page ─ Save ─► back
```

- **Web URLs** carry state: `/history?week=`, `/history?view=calendar&month=&date=`, `/history/exercises`, `/history/exercises/[id]?gym=`, `/exercises/[id]?gym=`. The browser back button works everywhere; on desktop, choosing a row replaces the detail and pushes a history entry.
- **iPhone:** each tab keeps its own stack; the exercise page opened from History stays in History. `/history?view=exercises` selects the segment. Old links into `more/*` and `plan/exercise-history/*` keep working (spec §9).
- `/settings#profile-privacy` (A2's Edit profile link) lands on `/settings/privacy`.

## 13. Interaction details

- **Keyboard (web):** the segments are a tablist with ← →; lists are links in order; the desktop list keeps focus on the chosen row while the detail updates (the detail's heading is announced); the sort menu and gym pill are Radix menus; Escape closes sheets and returns focus; the week capsules have labels.
- **Loading:** skeletons in the final shape (rows, tiles, the chart card); nothing jumps. iPhone pull to refresh uses `PullRefresh` (RD-A3-21).
- **Errors:** inline, plain, with Retry; a failed load is never shown as empty; failed saves keep what was typed (Settings sub-pages, goal form, Edit workout).
- **Notifications:** the shipped toasts and notices only ("Settings saved", "Goal set.", "Goal archived.", "Changes saved."). None added.
- **Destructive:** unchanged: Archive goal, Stop sharing, Withdraw, Sign out and Delete account ask first in their shipped words.
- **Haptics (iPhone):** selection on segments, sort and gym choice; success on a completed save; warning on a destructive confirm (the shipped categories).

## 14. Responsive behaviour

| Width | History | Plan | Goals | Settings |
|---|---|---|---|---|
| < 768 | iPhone layout, tab bar | iPhone layout | one column | grouped list |
| 768–1023 (rail) | one column; calendar panel beside the grid | one column | one column | grouped list, centred |
| ≥ 1024 (sidebar) | list (380) and detail | two columns | reached cards, then GoalCards in two columns | one centred column (720); Plan & Billing two columns |

Every action stays available at 390 px. Primary actions sit within thumb reach on phones (New goal, Save, Share).

## 15. Component inventory

| Component | Web | iPhone | New or reused |
|---|---|---|---|
| `GroupedList` / `Row` (icon tile, subtitle, value, chevron, external) | `components/layered/grouped-list.tsx` | `ui/GroupedList.tsx` (`icon` tile prop) | new on web; extended on iPhone |
| `SegmentedControl` | `components/layered/segmented-control.tsx` (tablist or links) | `ui/SegmentedControl.tsx` | new on web; reused |
| `DateColumnRow` (weekday over day number) | history | history | new |
| `RecordTile` (value, caption, locked) | exercise page | exercise page | new |
| `TrendCard` (segments, locked segments, chart) | wraps `trend-chart.tsx` | wraps `TrendChart` | new composition |
| `GoalCard` (ring one line, stacks at AX sizes) | `components/goals/goal-card.tsx` | `goals/GoalCard.tsx` (from Today's) | extracted and reused |
| `NewBestTag` / `NewBestCard` | history, summary | history, summary | new (record pair) |
| `ProNote` / `UpgradeNote` | restyled to the boards | restyled | reused |
| `LayeredCard`, `Panel`, `SectionLabel`, `Tag`, `Ring`, `PlaceholderAvatar` | A1 | A1 | reused |
| Week controls sheet | wraps `this-week-strip` controls | wraps `WeekSchedule` controls | reused in a new place |

Every new primitive is added to the A1 gallery in both themes in the same change.

## 16. Visual acceptance and deviations from the boards

| Screen | Must match | Deviations (and why) |
|---|---|---|
| H1 Workouts | `p3p-history-*`, `p3w-dHistory-*` (title row, segments) | Matches: stacked weeks in one scroll, each loaded with the one-week read (RD-A4-6). No glow on the selected tab (OD-15). |
| H3 Exercises | `p3p-historyEx-*`, `p3w-dHistory-*` | Matches for Pro (call tags, RD-A4-4); Free shows New best only, with no locks per row. |
| H5 Exercise page | `p3p-exercise-*`, `p3e-freeExercise-*`, `p3w-dHistory-*` | No "?" capsule (A5). Nav title is the full name, truncated (no short-name field exists). Trend's last point has no halo (OD-15). |
| P1 Plan | `p3p-plan-*` | Order is OVE-341's (owner-accepted after the board): This week stays, Plan Library is its own section. No share capsule in the title row (A4b RD-19, RD-A3-24). |
| G1, G2 Goals | `p3x-rings-*`, `p3t-todayScroll-*` | None. |
| S1 Settings | `p3s-settings-*` | Adds ABOUT, Sign out and Delete account groups below the cut-off board, from the shipped screens. |
| S2 Plan & access / Billing | `p3e-access-*`, `p3e-dBilling-*`, `p3e-entStates-*` | The web board's "Questions" block is not built (help content; A5). The board's "Shown with billing on (staging)" chip is an annotation, not UI. |
| Summary new best set | `p3t-summary-*` | The board's "Proposed" chip is not shown: the detection was approved (OD-6). |
| Pro notes | `p3e-entStates-*`, `p3e-freeExercise-*` | The boards' tinted note wins over contract §5.1's `surfaceRaised` note (a reference wins on a visual detail). |
| Every screen | — | OD-15: no glow, halo or coloured shadow anywhere. |

## 17. Accessibility and privacy

- **Accessibility:**
  - every control ≥ 44 pt / px with a label; segments, sort, gym pill and week capsules named ("Previous week", "Sort: Recent", "Gym: Northside Strength");
  - rows read as one element: "Lower A, Friday December 4, Northside Strength, 9 sets, new best set";
  - tiles read "Best set, 185 pounds for 8, December 3"; a locked tile reads "Best estimated 1RM, part of Pro";
  - rings read "86 percent of goal"; the chart is hidden behind its spoken summary and the values table;
  - tags never rely on colour; Dynamic Type to accessibility sizes, tiles stack to one column and rings grow;
  - focus visible (2 px accent ring); Reduce Motion: no chart or ring animation; Reduce Transparency: sheets and the tab bar use `glassSolid`.
- **Privacy:**
  - nothing here reads another account, except the shipped share preview, which shows only the snapshot and the sender's display name and username;
  - gym addresses appear only on Gyms; gym names appear on the lifter's own history as shipped;
  - progress cards contain only what the lifter switched on.

## 18. Out of scope

- **Deferred to later slices:** Help articles and contextual "?" (A5); Free/Pro audit, unified lists and the fail-closed plan check (A6); You as a profile with counts, Highlights, Blocks and Workouts, and Friends (B); opt-in visibility (C); landing and BLIZZY (D); the Units row's behaviour (A4c).
- **Permanent:** program generation, an AI coach, a rest timer, dated goals, progression analysis of cardio, a feed, likes, comments or leaderboards, and any admin view of training content.

## 19. User guidance

Decided by `overload-onboarding`; help by `overload-help-content` in A5.

- **Tour:** no new step. Anchors that move:
  - `page-history` from the week navigation to the History title (both clients); the `history` step's body becomes "Every workout you log is kept here, week by week, with a calendar and every lift's records under Exercises. Open a day to see what you lifted or correct a set.";
  - `page-goals`, `page-plan`, `page-exercises`, `page-gyms` and `page-billing` stay on their page titles;
  - `settings-replay` moves to the Take a tour row (web); the iPhone `settings` step anchors on You's gear button (`more-settings`, "the Settings button"; spec RD-A4-29, RD-A4-39).
- **What's New** (one entry, not the modal; the 2.0 invitation in A5 covers the redesign): "Every lift in History" — "History now has an Exercises tab: every lift you've logged, with its best set, records and trend. A new best set shows in History and on your workout summary, with a shortcut to make a progress card."
- **Help (A5):** articles "Find a lift's records and trend", "Where did my settings go?", "Change this week from Plan", "Make a progress card from a new best set"; contextual "?" on the exercise page header and the trend card.

### Tour steps changed

| # | id | Screen | Targets (first visible wins) | Title | Body |
| - | -- | ------ | ---------------------------- | ----- | ---- |
| 6 | `history` | History `/history` | History rail or sidebar item / History title | **History** | Every workout you log is kept here, week by week, with a calendar and every lift's records under Exercises. Open a day to see what you lifted or correct a set. |

The iPhone `settings` step's native words (OVE-359, spec RD-A4-50): "Your profile and friends live here in You, and Settings is behind this gear. Open Take a tour in Settings to see this again any time."

## 20. Plan placement and client scope

**Plan placement:** the screens are Free. Pro stays exactly where it is (pitch §5), enforced on the server; the UI shows only what came back.

| Surface | Shared logic | API | Web UI | iPhone UI | Reason |
|---|---|---|---|---|---|
| History → Exercises | list model (sort, search, meta lines) | new `GET /history/exercises` | `/history/exercises` | Exercises segment | one home per lift |
| New best set | `newBestOf` (A3) | optional fields on the week, workout record and summary reads | rows, record, summary | rows, record, summary | records on read |
| Week rows | meta line words | optional `rowFacts` (gym, working sets, new best) | H1 | H1 | the board's rows |
| Exercise page | trend metric labels | none (existing read) | restyle, two URLs | restyle, History stack, segments | parity |
| Plan | — | optional `plannedSetCount` | restyle, Change this week | Change this week, Open a shared workout | architecture §4 |
| Goals | — | none | GoalCard | GoalCard | rings everywhere |
| Settings | row subtitles | none | grouped list, two sub-pages | grouped list, rows moved from You | architecture §4 |
| Progress cards | — | none (existing routes) | new best set entry | summary and new best set entries | architecture §4 |
| Sharing | — | none | restyle, Open a link or code on `/shared` | restyle | consolidation |

**Mobile notes:** every iPhone change is JavaScript (screens, routes, icon map entries): it ships by staging OTA on the current development build. No native module, font or `app.config.ts` change. No purchase path on iPhone.
