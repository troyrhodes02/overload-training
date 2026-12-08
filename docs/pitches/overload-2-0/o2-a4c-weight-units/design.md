# Weight Units (lb/kg) — Design Document

> **Status (2026-12-07): draft for owner review (OVE-346).** Implementation waits for the upstream amendments named in the spec and for the UI preview (`preview.tsx`), which CLAUDE.md requires before a spec is final.

**Version:** 0.1 (draft)
**Pitch Source:** Overload — Pitch: Weight Units (lb/kg) (`pitch.md`)
**Focus:** Choosing pounds or kilograms once, then typing, stepping and reading every weight in that unit, on the web and the iPhone.

## 1. Vision

The lifter answers "what did I lift?" in the unit on the plates in front of them. They choose that unit once in Settings, and from then on every box, step, suggestion, record and goal speaks it. Nothing they logged before changes.

**North star:** *the unit is the gym's, the history is the lifter's.*

## 2. Design principles

1. **One choice, everywhere.** One preference per account, set in Settings and followed by both clients. There is no per-screen toggle and no per-exercise unit.
2. **What you typed is what you see.** A weight shown in the unit it was typed in always reads back exactly as typed. A weight typed in the other unit is shown converted, to two decimals at most, with no fake rounding.
3. **Switching is a view change.** Changing the preference never edits a set, a goal or a baseline, and never changes a call, a tag, a goal percentage or a record. The design says so where the lifter chooses.
4. **Plates, not arithmetic.** Steppers, the step chip and suggestions move in the unit's own plates: 1.25, 2.5 and 5 kg on a bar, not 2.27 kg.
5. **Quiet about mixed history.** A list shows one unit. Only a single set's edit form says "Logged as 225 lb" when it was typed in the other unit.

## 3. Visual language

> All styling inherits from Overload's Tailwind and shadcn/ui theme and design system. This design doc only defines feature-specific usage, variants, and states.

It uses the Layered system (`overload-design-system`) only.

| Token | Usage |
|---|---|
| `surface`, `surfaceRaised`, `edge` | Settings group and rows, the units picker, the editor fields (unchanged) |
| `text`, `textSecondary` | Values; unit suffixes and the "Logged as …" line |
| `accent` / `accentText`, `accentSoft`, `accentEdge` | The selected unit (check or segment), the step chip's selected step |
| `destructive` | Field errors (unchanged) |

- **Unit suffix:** the same `textSecondary` suffix the editor already uses for "lb", now "lb" or "kg". It is 13 px, tabular, and baseline-aligned with the value.
- **Unit words:** "lb" and "kg" everywhere on screen. The shipped "lbs" spellings become "lb". Spoken words are "pounds"/"kilograms", or "pound"/"kilogram" for exactly 1.
- **No new colour, no new component kind.** There is one new icon concept, added to the icon map first: `weightUnit` → Lucide `weight`, SF Symbol `scalemass`.

## 4. Information architecture

```text
You ── gear → Settings
          ACCOUNT  Account details · Profile & privacy · Time zone
          PLAN     Plan & access
          APP      Appearance · Units (new) · What's New · Take a tour
                         └─ Units → Pounds (lb) | Kilograms (kg)
          HELP / YOUR DATA … (unchanged)

Every weight surface reads the preference:
  Today (planned list suggestions, goals, Spotlight) · Workout (inline editor,
  call panel, Last time, Up next) · Summary · History (week, calendar day,
  workout detail, Edit workout, edit set) · Exercise history (sets, records,
  trend chart) · Goals (list, detail, new goal) · Progress cards
```

The Units row sits in the APP group directly under Appearance (reference `p3s-settings-*`). On the web it sits in the same place in the Settings page's APP group.

## 5. Screen specifications

### Screen 1: Settings → Units (web)

**Purpose:** choose the unit every weight is typed and shown in.
**URL:** `/settings`, APP group (the Units section), under Appearance.
**Trigger:** You → gear, or the desktop account row.
**Reference:** `p3s-settings-*` (group and row treatment). The control matches the shipped Appearance tiles' behaviour.

```text
┌ APP ─────────────────────────────────────────────┐
│ Appearance        [ Light ][ Dark ][●System ]    │
│ ──────────────────────────────────────────────── │
│ ⚖ Units                                          │
│   [ ● Pounds (lb) ]   [   Kilograms (kg) ]       │
│   Weights show and are typed in this unit.       │
│   Your logged sets don't change.                 │
└──────────────────────────────────────────────────┘
```

| Element | Component | Behaviour |
|---|---|---|
| Heading "Units" | `h2` with the `weightUnit` icon | labels the radio group |
| Two tiles | `RadioGroup` with two `RadioGroupItem` tiles, the Appearance tile style | Choosing a tile is the commit. The page re-renders in the new unit, then the choice saves in the background. The last choice wins. |
| Helper | `text-sm text-muted-foreground` | Always visible, the two sentences above |
| Error | inline `Alert` under the tiles | "Couldn't save your units. Try again." The tile returns to the saved value. |

- **States:**
  - Loading: the server renders the saved value, so no skeleton is needed.
  - Saving: no spinner (the Appearance pattern).
  - Error: as above.
  - There is no empty state.
- **Behaviour:**
  - Success is spoken through a polite live region: "Units: Kilograms."
  - The rest of the app follows on its next render. An open workout tab follows when it next loads.
  - There is no toast and no confirmation dialog. Nothing is destroyed, and switching back is one tap.

### Screen 2: Settings → Units (iPhone)

**Place:** the You tab → gear → Settings, APP group, row "Units" with value "lb" or "kg". It pushes the Units screen, exactly like Appearance.

```text
┌ ‹ Settings        Units ─────────────┐
│ ┌──────────────────────────────────┐ │
│ │ Pounds (lb)                    ✓ │ │
│ │──────────────────────────────────│ │
│ │ Kilograms (kg)                   │ │
│ └──────────────────────────────────┘ │
│ Weights show and are typed in this   │
│ unit. Your logged sets don't change. │
└──────────────────────────────────────┘
```

- **Components:** `GroupedList` and `ListRow`, with the check on the selected row (the Appearance screen's pattern). The footer is in `textSecondary`.
- **Interaction:**
  - A tap applies at once and saves. Saves run one at a time, and the newest queued choice is sent next.
  - A failed save returns the saved choice and shows a `Banner`: "Couldn't save your units. Try again."
  - Selection haptic only.
- **States:**
  - Unreachable: the shipped offline banner; the row is not changeable while offline.
  - No locked state, because the setting is Free.

### Screen 3: The inline set editor (workout, both clients)

**Purpose:** type or step today's weight in the lifter's unit.
**References:** `r3c-workout-*`, `r3c-workoutKb-*`, `r3x-logging-*`. Only the unit text and the steps change; the layout is the approved one.

```text
┌ Barbell Bench Press ─────────────── ◔ 1/3 ┐
│ Try 102.5 kg today (+2.5 kg)              │
│ Last time  100 × 8 · 8 · 8                │
│                                           │
│ SET 2   [ − ] [ 100   kg ] [ + ]          │
│         [ − ] [   8 reps ] [ + ]          │
│         [ ± 2.5 kg ▾ ]   RIR  [ 2 ]       │
│ ─────────────────────────────────────────  │
│            [  Log set  ]                  │
└───────────────────────────────────────────┘
```

| Element | Behaviour in kg (lb unchanged) |
|---|---|
| Weight field suffix | "kg". Accessible name "Set 2 weight in kilograms". Decimal keypad. |
| Prefill ("same as set 1", "last time") | The offered weight in kg. It is exact when it was typed in kg, and converted to at most two decimals otherwise (225 lb → 102.06). |
| − / + | Move by the chosen kg step. A tap never goes to 0 or below, or above 4,535.92 kg. + on an empty box starts at one step. |
| Step chip | "± 2.5 kg". The sheet title is "Barbell: 2.5 kg suggested", and the options are listed in §5.1. |
| Use chip | "Use 102.5 kg" / "Replace 100 with 102.5 kg" |
| Log set (spoken) | "Log set 2, 100 kilograms for 8 reps" |
| Errors | "Enter a weight above 0." · "Enter a weight of 4,535.92 kg or less." · "Use at most two decimal places." |

- **Mid-workout preference change on another device:** the open card keeps the unit it was rendered in until it reloads. Each typed value is sent with its unit, so nothing is misread. After a reload, every number shows in the new unit, and the step chip resets to the new unit's suggested step (RD-A3-13: steps are never stored).

#### 5.1 Steps by equipment

| Equipment | lb (shipped, unchanged) | kg (new) |
|---|---|---|
| Barbell, EZ bar, cable, bodyweight | 2.5 · 5 · 10, suggest 5 | 1.25 · 2.5 · 5, suggest 2.5 |
| Dumbbell | 2.5 · 5 · 10, suggest 5 | 1 · 2 · 2.5 · 5, suggest 2.5 |
| Kettlebell | 5 · 10, suggest 5 | 2 · 4, suggest 4 |
| Machine (pin-loaded) | 5 · 10 · 15 · 20, suggest 10 | 2.5 · 5 · 7.5 · 10, suggest 5 |
| Plate-loaded | 5 · 10 · 25, suggest 10 | 2.5 · 5 · 10, suggest 5 |
| Band, balls, foam roller, other | 1 · 2.5 · 5 · 10, suggest 5 | 0.5 · 1 · 2.5 · 5, suggest 2.5 |
| Unknown (older server) | barbell | barbell |

Typing any valid value always works (OD-13).

### Screen 4: Edit a set (History, both clients)

Web: `edit-set-dialog.tsx`. iPhone: `EditSetScreen`.

```text
┌ Edit set 2 ─────────────────────────┐
│ Weight (kg)   [ 102.06 ]            │
│ Logged as 225 lb                    │
│ Reps          [ 8 ]    RIR [ — ]    │
│               [Cancel]  [Save]      │
└─────────────────────────────────────┘
```

- The field label is "Weight (kg)" or "Weight (lb)".
- The prefill is the set in the preferred unit.
- **"Logged as 225 lb"** (`textSecondary`, 13 px) appears only when the set was typed in the other unit.
- Saving with the weight untouched never changes how the set is stored: it stays "225 lb". Only reps and RIR change.
- Typing a different weight stores the new value in kg, and the "Logged as" line goes away.

### Screen 5: Edit workout (History, both clients)

The same rules apply per row: the unit suffix, the label "Set 2 weight in kilograms", a prefill in the preferred unit, and untouched weights left as stored. An added set takes the preferred unit. There is no "Logged as" line per row; a list stays quiet (principle 5).

### Screen 6: New goal (Goals, both clients)

- The field label is "Target weight (kg)" or "Target weight (lb)". The spoken label is "Target weight in kilograms".
- Validation is as in Screen 3.
- The goal row reads "100 kg × 5".
- Viewed in lb, the same goal reads "220.46 lb × 5". Its percent is the same number in either unit.

### Screen 7: Reading surfaces (both clients)

There is no layout change on any of these surfaces; only the numbers and unit words change.

| Surface | kg example |
|---|---|
| Call panel and Today's planned list | "Try 102.5 kg today (+2.5 kg)" · "Stay at 100 kg next time" · "Deload week: 90 kg (90%)" · Today's list "Try 102.5 kg (+2.5)" |
| Last time and History lines | "100 × 8 · 8 · 8". The unit is in the card's context, as today. |
| History workout detail | "100 kg × 8" |
| Exercise records | Best set "100 kg × 5" · e1RM "117 kg" · Heaviest "105 kg × 2" · rep records "100 kg × 8" |
| Trend chart | Axis and readout "e1RM 117 kg", spoken "117 kilograms" |
| Goals and Today goals | "e1RM 112 of 117 kg", goal ring % unchanged |
| Spotlight (A3) | Best set and new-best-set figures in kg; the ranking is unchanged |
| Progress cards | "WEIGHT 100 kg" scoreboard, "100 kg × 5", spoken "100 kilograms, 5 reps". A card is drawn in the unit chosen when it is made. |

Derived numbers (e1RM, goal e1RM) are rounded to whole numbers in either unit, as they are today.

## 6. Navigation flows

```text
You → gear → Settings → Units → choose kg
   → (web) Settings re-renders; every page reads kg from the next request
   → (iPhone) Units screen check moves; caches refresh; Today/workout show kg
Web Settings → kg  ──►  iPhone foregrounds → GET /me → kg (and the reverse)
History → workout → edit set (Logged as 225 lb) → Save untouched → still 225 lb
```

## 7. Interaction specifications

| Context | Key | Action |
|---|---|---|
| Units tiles (web) | Arrow keys, Space | Move and choose (radio group) |
| Weight field | Enter | Moves to reps, unchanged |
| Reps field | Enter | Submits the set, unchanged |

- **Notifications:** none new. A units save failure is inline, never a toast.
- **Destructive actions:** none.
- **Loading:** no new loading state. After a change on iPhone, screens may briefly show cached values in the old unit before their refetch. Every number on screen comes from one read, so a screen never mixes units.

## 8. Responsive behaviour

- **Web Settings:** the two tiles sit side by side from 390 px up; the helper wraps below.
- **Editor:** the unit suffix sits inside the field at every width. At 390 px, "4,535.92" plus "kg" fits the shipped field width, which was sized for "9,999.99 lb".
- **iPhone:** at the largest Dynamic Type sizes, a ListRow's value wraps under its title, as the shipped rows do.

## 9. Component inventory

| Component | Location | New or reused | Notes |
|---|---|---|---|
| `UnitsSetting` (web) | Settings APP group | new, Appearance pattern | radio tiles plus helper |
| Units screen (iPhone) | `more/units` | new, Appearance pattern | checked list |
| `SetEditor`, `StepChip`, `SetSteppers` | workout | reused | unit prop; steps by unit |
| Edit-set form, Edit workout rows, goal form | History, Goals | reused | unit label, prefill, "Logged as" (edit set only) |
| Weight text | everywhere | reused | one shared formatter prints value plus "lb"/"kg" |

## 10. Accessibility, privacy, data sensitivity

- Every weight field's accessible name carries the unit word: "Set 2 weight in kilograms" and "Target weight in kilograms".
- The step chip is spoken "Step 2.5 kilograms", and its options likewise.
- Charts and readouts speak the unit word, never "kg" letters.
- Contrast is unchanged, because no new colour pairs are added.
- **Privacy:** the preference is the lifter's own. It never appears on a profile, a friend surface, a share, a card's identity block or an admin page.

## 11. Out of scope

- Stones; per-exercise units; snapping steps to a grid; a unit toggle inside the workout.
- A CSV export.
- Unit choice for plan import, which already preserves units as written.
- Landing-page figures.
- **Permanent non-goals stay as they are:** no program generation, no AI coach, no social feed, no rest timer, no dated goals, no cardio progression.

## 12. User guidance

- **Tour:** no step. Units is a one-time setting, not part of the core loop.
- **Release note (What's New):** "Kilograms are here". "Choose pounds or kilograms in Settings → Units. Every weight you type, step and read follows it, and your logged sets stay exactly as you entered them." Show it in the What's New modal, because it changes every weight on screen for anyone who opts in.
- **Help (once A5 ships):** article "Use kilograms or pounds", covering where the setting is, what changes, what "Logged as" means, and that switching never edits history. Contextual help from the Units screen footer. Until then this is recorded for A5.

## 13. Plan placement and client scope

**Capability:** Free. Calls and suggestions stay Pro (`progression_insights`); a Free lifter sees the same quiet Pro note in either unit.

**Client scope:** both.

| Surface | Shared logic | API | Web UI | Mobile UI | Reason |
|---|---|---|---|---|---|
| Preference | `WEIGHT_UNITS`, default lb | `MeDto.weightUnit`, `PUT /me/weight-unit` | Settings tiles | Settings row and screen | one account-wide choice |
| Set entry | validation, steps, formatters | `weight` on set requests | editor, edit dialog, Edit workout | editor, EditSet, EditWorkout | type in the gym's unit |
| Reading | conversion, formatters | `weight` / `ByUnit` fields, server text in unit | every weight surface | every weight surface | one source, two views |
| Goals | same | `targetWeight` | goal form and rows | NewGoal, Goal | goals typed in either unit |
| Cards | `cardStats` by unit | `weight` on card sources | card page | card screen | image in the chosen unit |

## 14. Mobile design

- **Settings → Units:** a pushed screen (Screen 2), on the You tab's `more` stack beside Appearance.
- **Editor:** the native keypad stays decimal-pad. The step chip opens the native action sheet with kg options; its title is "Barbell: 2.5 kg suggested".
- **Edit set:** a pushed form, with the "Logged as …" line under the weight field.
- **States:**
  - Loading and empty are unchanged.
  - Unreachable: the shipped banner.
  - Locked: the shipped Pro note, which never carries a purchase link.
- **Difference from the web:** a checked list rather than tiles, which is the native settings pattern. The Appearance screen already uses it.
- **Build:** JavaScript only. It ships by staging OTA on the current development build, and no native module is added. A device check is a human step.
