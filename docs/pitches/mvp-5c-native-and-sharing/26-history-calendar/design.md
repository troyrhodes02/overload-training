# History Calendar — Design Document

**Version:** 1.0
**Pitch Source:** Overload — Pitch 26: History Calendar
**Focus:** A month view inside History, on the web and the iPhone, that shows which days held training, planned work, or a skip, and opens any logged workout from its date.

## 1. Vision

The lifter wants to look at a month and answer "which days did I actually train, and what was each one?" without paging back a week at a time. The calendar is a second way to read the same History: every mark on it is something the History list already says, placed on its date, and each logged workout opens the same detail the list opens.

**North star:** *a quiet month of facts — nothing on the page that the list wouldn't also say.*

## 2. Design principles

### 1. Same words as the list

Every entry on a date is an entry the History list shows for that date, with the same name and the same state word (Done, In progress, Upcoming, Skipped, Shifted). The calendar never invents a state, never says "missed" for a lifting day, and never merges two records into one status.

### 2. Actual before intended

A logged workout is a solid mark; a planned workout that was not logged is an outline; a skip is a dash. The eye lands on what happened first. A Wing-It workout has its own solid shape, so a Wing-It day never reads as "the planned workout was done".

### 3. The date is the target

The whole date cell is the control. Marks are small and decorative for sighted users, and every cell's spoken label lists everything on that date. Nobody taps a dot.

### 4. A summary, then the record

Selecting a date shows a short list of that date's entries, each a row with its name, state, and one line of context. The full workout lives only on the existing detail screen.

### 5. Quiet by default

No counts, streaks, percentages, colors for "good" or "bad" months, or empty-month messages that sound like a judgment. An empty date is just a date.

## 3. Visual language

> All styling inherits from Overload's Tailwind and shadcn/ui theme and design system. This design doc only defines feature-specific usage, variants, and states.

### Color tokens used

| Token | Usage | Notes |
| --- | --- | --- |
| `card`, `border` | Calendar surface and the day panel | Same surface as the History list |
| `foreground` | Date numerals, entry names, the Done-workout mark | Tabular numerals |
| `muted-foreground` | Weekday headings, outline and dash marks, cardio mark, secondary lines | |
| `primary`, `primary-foreground` | Selected date (filled circle, inverted numeral); Wing-It mark; in-progress ring | The selected circle is the one strong fill on the grid |
| `ring` | Keyboard focus on the web | |

### Day marks (both clients)

Each mark is about 6 px / 6 pt and pairs a shape with a token, so no state depends on color. The status colors (progress, deload) stay reserved for progression tags: a Done workout is a plain solid dot. A legend under the grid names them.

| Mark | Shape and token | Meaning (from the list's own state) |
| --- | --- | --- |
| Workout | filled circle, `foreground` | A planned workout, Done |
| Wing-It | filled rounded square, `primary` | A Wing-It workout, Done |
| In progress | ring, 2 px `primary` | A workout started and not finished (planned or Wing-It) |
| Planned | ring, 1 px `muted-foreground` | A planned workout with nothing logged (the list says Upcoming) |
| Skipped | short dash, `muted-foreground` | A planned workout Skipped or Shifted |
| Cardio | small triangle, `muted-foreground` | Cardio logged that day |

Planned cardio that was not logged (the list's Today, Upcoming, Missed) has no mark: it appears in the day panel with its word. A date shows at most three marks in entry order; a fourth entry adds a small "+" after the third. The day panel and the spoken label always list everything.

### Date cell states

| State | Treatment |
| --- | --- |
| Ordinary | numeral `foreground`, marks below |
| Today | numeral semibold, 1 px `border`-strength ring around the numeral |
| Selected | `primary` filled circle behind the numeral, numeral `primary-foreground`; marks unchanged below |
| Outside the month | blank cell, not focusable, not spoken |
| Future, nothing planned | ordinary (no dimming: a date is just a date) |

### Typography

Month title in the section-title style (`text-base font-medium` on the web, `Text weight="semibold"` native). Numerals `text-sm tabular-nums` on the web and `size="md"` native. Weekday headings `text-xs` muted, three letters on the web ("Mon"), one letter on the phone ("M") with the full name spoken.

## 4. Information architecture

```text
History (web /history, iPhone History tab)
├── [ List | Calendar ]          ← view switch at the top
├── List (unchanged)             week at a glance → logged workout
└── Calendar
    ├── Month header  ‹ November 2026 ›  [This month]
    ├── Weekday row   Mon … Sun
    ├── Month grid    date cells with marks
    ├── Legend
    └── Day panel     selected date → entries → logged workout (existing detail)
```

The calendar lives inside History on both clients; nothing is added to the navigation bar or tabs. The logged-workout detail is the existing screen (web `/history/{id}`, native H2).

## 5. Surfaces affected

| Surface | Change |
| --- | --- |
| Web History page | Adds the List/Calendar switch above the existing week navigation; adds the calendar view |
| Web logged-workout detail | Its back link returns to the calendar (same month and date) when opened from it; otherwise unchanged |
| iPhone History (H1) | Adds the switch under the screen header; adds the calendar view |
| iPhone logged workout (H2) | Unchanged; opened from the day panel and popped back to the calendar |

## 6. Screen specifications

### Screen 1: History view switch (web)

**Purpose.** Choose between the week list and the month calendar.
**URL.** `/history` (List, default) · `/history?view=calendar` (Calendar).

```text
┌──────────────────────────────────────────┐
│ ┌──────────┬──────────┐                  │
│ │   List   │ Calendar │                  │
│ └──────────┴──────────┘                  │
│ (List: the existing week navigation…)    │
└──────────────────────────────────────────┘
```

| Element | Component | Behavior |
| --- | --- | --- |
| Switch | two `Link`s in a `nav aria-label="History view"`, styled as a segmented control (`rounded-lg bg-muted p-0.5`, the current one `bg-card shadow-sm`) | `aria-current="page"` on the current view; keyboard Tab + Enter. Switching to List keeps no calendar params; switching to Calendar opens the month of the shown week |

The list keeps everything it has today (week navigation, Earlier blocks). The switch sits above `WeekNav`, so the tour anchor `page-history` stays on the list's navigation as before.

### Screen 2: Calendar (web)

**Purpose.** See one month of History and pick a date.
**URL.** `/history?view=calendar&month=YYYY-MM&date=YYYY-MM-DD` (both optional: no month = this month; no date = the default selection).

```text
base (< 768px)                         md and up
┌────────────────────────────────┐     ┌─────────────────────────────┬─────────────────┐
│ [ List | Calendar ]            │     │ [ List | Calendar ]         │                 │
│ ‹    November 2026    ›        │     │ ‹   November 2026   ›       │ Friday, Nov 27  │
│              This month        │     │ Mon Tue Wed Thu Fri Sat Sun │ ● Upper A  Done │
│ Mon Tue Wed Thu Fri Sat Sun    │     │                       1     │   Block A ·     │
│                           1    │     │  2   3   4 …                │   Downtown · 5  │
│  2   3   4   5   6   7   8     │     │  ●   ○       ■▲             │ ■ Wing-It  Done │
│  ●       ●       ■▲  –         │     │ …                           │   Harbor · 3 ex │
│  …                             │     │ ● Workout ■ Wing-It ◯ In pr…│                 │
│ ● Workout  ■ Wing-It  ◯ In pro │     └─────────────────────────────┴─────────────────┘
│ ○ Planned  – Skipped  ▲ Cardio │
│ ────────────────────────────── │
│ Friday, Nov 27                 │
│ ● Upper A                 Done │
│   Block A · Downtown · 5 ex  › │
│ ■ Wing-It workout         Done │
│   Harbor Barbell · 3 ex      › │
└────────────────────────────────┘
```

| Element | Component | Behavior |
| --- | --- | --- |
| Previous / next month | `Link` with `ChevronLeft` / `ChevronRight`, `aria-label="Previous month"` / `"Next month"`, 44 px target | Absent (a same-size spacer) when the server says there is no earlier or later month. Earliest month = the month of the first logged workout or cardio (or the active block's start); latest = this month or the active block's last month |
| Month title | `h2`-level text, `aria-live="polite"` | "November 2026" |
| This month | text `Link`, shown only when not on this month | Opens this month with today selected |
| Weekday row | `div role="row"` of `role="columnheader"` cells, Mon … Sun | Weeks start Monday on every account |
| Grid | `div role="grid" aria-labelledby={monthTitle}`; one `role="row"` per week; each date a `button role="gridcell"` with `aria-selected` | Roving tab stop: one cell is tabbable (the selected date, else today, else the 1st). Click or Enter/Space selects. Arrow keys move focus and selection by a day/week inside the month; Home/End go to the week's first/last date; PageUp/PageDown open the previous/next month |
| Cell | numeral + marks row (`flex gap-0.5`, `aria-hidden`) | `aria-label` = full date and every entry, e.g. "Friday, November 27: Upper A, Done; Wing-It workout, Done". An empty date: "Friday, November 27: nothing logged" |
| Legend | `ul` of mark + word, `text-xs text-muted-foreground` | Always shown under the grid |
| Day panel | `section aria-labelledby` the date heading | See Screen 3 |

**Selection.** Selecting a date updates the URL's `date` in place (no new history entry), so Back from a workout returns to the same month and date. Default selection: this month → today; another month → the latest date with an entry; a month with none → nothing selected.

**Empty month.** The grid renders with no marks, and the panel reads "Nothing logged or planned in October." There is no "no activity" judgment and no prompt.

**No history at all.** Both views show the existing "No training logged yet." state with the Plan link; the switch stays visible.

**Loading.** First load uses the existing History skeleton, plus a 6×7 grid skeleton for the calendar. Moving months keeps the current month on screen until the next arrives.

**Error.** The app's error boundary, as the list today.

### Screen 3: Day panel (web and iPhone)

**Purpose.** Show what one date holds, and open its logged workouts.

```text
┌──────────────────────────────────────────┐
│ Friday, November 27                      │
├──────────────────────────────────────────┤
│ ● Upper A                          Done ›│
│   Hypertrophy Block · Downtown · 5 ex.   │
├──────────────────────────────────────────┤
│ ■ Wing-It workout                  Done ›│
│   Harbor Barbell · 3 exercises           │
├──────────────────────────────────────────┤
│ ○ Lower A                      Upcoming  │
│   Hypertrophy Block                      │
├──────────────────────────────────────────┤
│ ▲ Cardio · Run · 30 min            Done  │
└──────────────────────────────────────────┘
```

| Element | Behavior |
| --- | --- |
| Heading | The full date ("Friday, November 27") |
| Row: logged workout (Done or In progress) | Mark, name (the list's name: the session name, or "Wing-It workout"), the list's state word, a chevron. Second line: block name (planned), gym, and "n exercises" — whichever exist. Opens the existing detail. An in-progress workout opens it too (the list does the same) |
| Row: planned workout not logged | Mark, name, state word (Upcoming, Skipped, Shifted), block name. Not openable — no chevron, no hover, no link |
| Row: cardio | Mark (logged) or none, "Cardio · {type} · {n} min", state word (Done, Today, Upcoming, Missed). Read-only in the calendar: correcting or logging cardio stays in the list |
| Order | The list's order for that date: planned workouts, then Wing-It workouts, then cardio |
| Empty date | "Nothing logged or planned on this day." |
| Nothing selected | "Choose a date to see what's on it." |

The words are the list's words. A past planned day with nothing logged says **Upcoming** because the list says so today; the open product decision OVE-239 ("Not logged") would change both together.

### Screen 4: iPhone History with the switch (H1)

See §15.

## 7. Navigation flows

```text
Web
/history ──[Calendar]──► /history?view=calendar (month of the shown week)
   ▲                         │ select date → ?date= replaced in place
   └──────[List]─────────────┤ ‹ › → ?month= (new page entry)
                             │ row → /history/{id}?from=calendar&month=…&date=…
                             ▼
                    /history/{id}  ‹ back link → /history?view=calendar&month=…&date=…
                                   (browser Back does the same)

iPhone (History tab stack)
H1 [List|Calendar] ── row in day panel ──push──► H2 logged workout
        ▲                                             │
        └────────── back gesture / ‹ History ─────────┘  (month, date, and view kept)
```

## 8. Interaction specifications

### Keyboard (web)

| Context | Key | Action |
| --- | --- | --- |
| Grid | ← → | Previous / next date in the month (focus and select) |
| Grid | ↑ ↓ | Same weekday, previous / next week, inside the month |
| Grid | Home / End | First / last date of that week row |
| Grid | PageUp / PageDown | Previous / next month (when there is one) |
| Grid | Enter / Space | Select the focused date |
| Day panel | Tab | Through the openable rows |

### Loading, errors, notifications

No toasts: the calendar writes nothing. Loading and error behavior per screen above and in §15.

### Destructive actions

None. The calendar has no write of any kind.

## 9. Responsive behavior

| Breakpoint | Behavior |
| --- | --- |
| base | Single column: switch, month header, grid (cells at least 44 px tall), legend, day panel below |
| `md` | Grid and day panel side by side (panel `w-72`), grid fills the rest |
| `lg` | Same, inside the app's content width; the grid gets no extra elements |

Every action is available at every width.

## 10. Component inventory

| Component | Client | New / reused | Notes |
| --- | --- | --- | --- |
| History view switch | web | new | two links, segmented style |
| `HistoryCalendar` | web | new | client island over server data: selection and keyboard only |
| `DayMark` | web, native | new | variants: workout, wing_it, in_progress, planned, skipped, cardio |
| Day panel rows | web, native | new (native reuses the History row layout) | |
| `SegmentedControl` | native | reused | "History view": List / Calendar |
| Month header | native | new, built like the week header | |
| Logged-workout detail | both | reused | |

## 11. Accessibility, privacy, and data sensitivity

- Every date cell has a spoken label listing every entry with its state word; marks are hidden from assistive technology.
- Selection is announced (`aria-selected`; native `accessibilityState.selected`) and shown by a filled circle, not by color alone.
- Month controls are named "Previous month" and "Next month"; disabled ones say so (native) or are absent (web).
- Day marks pair shape and token; the legend names them in words.
- Contrast: marks use the same tokens as existing chips and text; the selected numeral uses `primary-foreground` on `primary`.
- Reduced motion: the calendar has no animation.
- Privacy: only the signed-in account's own records; no sharing, export, or feed. The gym shown in a row is the gym's name (as History detail already shows), never its address.

## 12. Out of scope

From the pitch: creating, editing, moving, or dragging workouts from the calendar; plan or mesocycle editing; reminders and notifications; streaks, consistency or adherence numbers, monthly dashboards, heatmaps; recommendations; sharing; Apple or Google Calendar sync and feeds; any change to history, schedule, skip, missed-day, or progression rules. Correcting or logging cardio from the calendar (the list keeps it). A year view.

Permanent non-goals stay as they are: no program generation, social features, ads, dated goals, rest timer, or cardio progression.

## 13. User guidance

- **Tour.** No new step. The History step ("History") still describes the screen; the native tour's TestFlight build is unchanged, and the calendar is one obvious switch on that screen.
- **Release note (proposed).** Title "History calendar". Body: "In History, switch to Calendar to see a month of training at a glance. Choose a date to see what you did or had planned, and open any workout from there." Not significant (no dialog). Re-dated at its Production release, and worded for the web only if the iPhone calendar is not distributed in the same release (the Pitch 25 pattern).

## 14. Plan placement and client scope

**Plan placement: Free.** Browsing the calendar and opening logged workouts are capture and history, which are always Free. No capability check, no Pro note, and no dependency on the temporary free-Pro period.

**Client scope: both.**

| Surface | Shared logic | API | Web UI | Mobile UI | Reason |
| --- | --- | --- | --- | --- | --- |
| Month of history | month math, grid layout, day marks, spoken labels, state words | one new read: a month of history | calendar view on the History page | calendar view on the History tab | the same rules on both clients, so a date reads the same on both |
| Logged workout | — | existing | existing detail | existing H2 | one detail system |

## 15. Mobile design (the native visual contract)

### H1 History with the switch

**Place.** History tab root (`TabScreen`, header "History", eyebrow "Every workout you've logged"). Pushes H2.

```text
┌──────────────────────────────────┐
│ EVERY WORKOUT YOU'VE LOGGED      │
│ History                          │
│ ┌──────────────┬───────────────┐ │
│ │     List     │   Calendar    │ │  SegmentedControl
│ └──────────────┴───────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ (‹)    November 2026     (›) │ │  Surface, 44-pt arrows
│ └──────────────────────────────┘ │
│                      This month  │  text button, only off this month
│ ┌──────────────────────────────┐ │
│ │ M  T  W  T  F  S  S          │ │
│ │                         1    │ │  cells ≥ 48 pt tall,
│ │ 2  3  4  5  6  7  8          │ │  width = 1/7 of the card
│ │ ●     ●     ■▲ –             │ │
│ │ …         (27)               │ │  (27) = selected: primary circle
│ │ ● Workout ■ Wing-It ◯ In pr… │ │  legend, wraps, xs muted
│ └──────────────────────────────┘ │
│ FRIDAY, NOVEMBER 27              │  SectionHeader
│ ┌──────────────────────────────┐ │
│ │ ● Upper A          [Done]  › │ │  rows like the week list
│ │   Block A · Downtown · 5 ex. │ │
│ │ ■ Wing-It workout  [Done]  › │ │
│ │   Harbor Barbell · 3 ex.     │ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```

**Patterns and why.**
- `SegmentedControl` (iOS segmented control) for List / Calendar: the established two-way switch (Library's All / Favorites). The chosen view persists while the app runs, so returning from H2, switching tabs, or pulling to refresh never flips it.
- Month header built like the week header: two 44-pt arrow buttons in a `Surface`, the month as a header, a spinner while the next month loads. "This month" is a text `Button` below it, right-aligned, as "This week" is.
- Grid inside one `Surface`: a single-letter weekday row (spoken as the full weekday), then week rows of seven `Pressable` cells. Each cell is the whole target (at least 48 pt tall, one seventh of the card wide, about 46 pt on a 390-pt phone). A tap gives a selection haptic.
- Day panel: `SectionHeader` with the full date, then a `Surface` of rows using the History row layout: mark, title, a second line, the state `Chip` in words, and a chevron on openable rows. Opening a row pushes H2 on the History stack; the back gesture returns with the month, date, and view intact.
- No swipe between months: arrows only, so no action hides behind a gesture.

**Visual hierarchy.** The month title and the selected date lead; marks are small; the day panel's workout names are the largest text below the grid.

**States.**
- Loading (first): `SkeletonCard` shaped like the grid.
- Moving months: the shown month stays, dimmed, with a spinner in the header, until the next arrives.
- Empty month: grid with no marks; panel "Nothing logged or planned in October."
- No history: the existing "No workouts yet." `StateView`; the switch stays.
- Error: `LoadErrorState` (subject "That month" or "History"), with "Back to this month" when another month failed. A failed refresh over a shown month shows the existing banner.
- Unreachable: the shared load-error description says the app needs a connection.
- Locked: none (Free).

**Dynamic Type.** Day-panel text scales fully. Grid numerals scale up to 1.4× so seven columns fit; the cell grows taller, never wider. Large text never clips a numeral.

**Appearance.** Tokens only; the grid `Surface` lifts off the background in both modes, and the selected circle uses `primary` in both.

**VoiceOver.** Each date is a button with a label like "Friday, November 27. Upper A, Done. Wing-It workout, Done." and the selected trait when selected; an empty date says "nothing logged"; padding cells are not spoken. Arrows say "Previous month" / "Next month" and report disabled at the ends. The legend is one spoken group.

**Differences from the web, and why.** One-letter weekday headings (width). The day panel always sits below the grid (one column). No keyboard grid navigation (VoiceOver swipe order is the date order instead). The detail's own back gesture returns to the calendar, so no back-link parameters are needed.
