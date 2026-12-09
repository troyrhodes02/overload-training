# Overload 2.0 A4b — Native Plan Builder — Design Document

> **Status (2026-12-08): approved by the owner (OVE-345).** The upstream amendments are made (CLAUDE.md, the PRD, the pitch and mobile roadmaps, the architecture docs and the `overload-cross-platform` skill). Implementation waits only for the UI preview (`preview.tsx`) and the spec reconciled with it.

**Version:** 0.1 (draft)
**Pitch source:** Overload 2.0 A4b — Native Plan Builder (`pitch.md`); the builder it brings to iPhone is the Split & Mesocycle Builder (`docs/pitches/mvp-1-core-training/03-split-mesocycle-builder/`).
**Focus:** Building, editing and activating a training block on iPhone, in the Layered design, with the web's plan rules.

## 1. Vision

At the gym, the lifter notices that Leg Day's hack squat should be 4 × 8–10, not 3 × 10. They change it in the time it takes to rest, and the next workout uses it. A new lifter with only a phone goes from an empty Plan tab to an active block without opening a browser.

**North star:** *the plan is the lifter's own document; the phone edits it and never authors it.*

## 2. Design principles

1. **The lifter writes every number.** Adding an exercise opens empty sets and reps. Presets are named empty sessions. Nothing is suggested, pre-filled or adjusted by the engine.
2. **Active means fixed in time.** On the active block, the start date and the days of the sessions are locked, and the screen says why in one line. Everything else stays editable.
3. **Nothing disappears silently.** Replacing a day moves the old session to "Not on the schedule". A trained session can't be removed. An archived exercise stays in its slot until the lifter replaces or removes it.
4. **One rule set, two clients.** Every refusal the phone shows is the server's own words, which are the web's. The checklist is the server's readiness.
5. **Thumb first, form second.** Lists and rows lead. Forms are short modals with Cancel and Save in the header, where the keyboard can never cover them (21f RD-13).

## 3. Visual language

All styling inherits from Overload's Layered design system (`overload-design-system`, `apps/mobile/src/ui/theme.ts`). This document defines only how the feature uses it.

| Token | Use |
|---|---|
| `canvas`, `surface`, `surfaceRaised` | Screen, block and session cards, rows and form fields |
| `accent` / `onAccent` | The primary action on each screen: Create, Save, Add exercise, Activate |
| `accentText` | Text buttons (Reorder, Done, Use those days) |
| `textSecondary` | Meta lines, the state note, the lock line |
| `attention` | Readiness items only (they are scheduling problems) |
| `deloadText` / `deloadFill` | Not used: the builder shows no progression state |
| `destructive` | Only "Archive draft" (unchanged from 27C). Removing a session or an exercise is authoring, so it's styled as a plain action, as on the web (`session-controls.tsx`: "outline, never destructive red") |

**Icons (design.md §6):** `edit` (square.and.pencil), `addExercise` (plus.circle), `planLibrary` (books.vertical), `private` (lock) for the active-block lock line, and `ellipsis.circle` for row menus (already used by `ExerciseCard`). **Add to the map first** (A1 rule): `moreActions` (Lucide `ellipsis` / `ellipsis.circle`), `moveUp` (`chevron-up` / `chevron.up`), `moveDown` (`chevron-down` / `chevron.down`) and `add` (`plus` / `plus`). These are JavaScript only and travel by OTA.

**Type:** Geist. Session and exercise names are `bodyStrong`. Prescriptions use `formatPrescription` ("3 sets · 6–8 reps") with tabular figures. Section labels are 12 pt uppercase.

**Light and dark:** every screen through tokens; reviewed in both.

## 4. Information architecture

```text
Plan tab (P1)
 ├─ Active block card ── [Edit] ──────────────► Block (B1, editable)
 ├─ This week · Sessions (read)    row ───────► Session (S1, editable)
 ├─ Training resources (Exercises, Gyms)
 └─ Plan Library row ──► Plan Library (L1) ── [+ New block] ──► New block (N1, modal)
                                │                                   │ creates a draft
                                └─ row ──► Block (B1) ◄─────────────┘
Block (B1)
 ├─ Details row ──────────────► Details (D1, modal)
 ├─ To finish (draft) rows ───► the fix (D1, S1, or the slot)
 ├─ Week: day rows ─ session ─► Session (S1)
 │            └─ rest day ────► Add session (A1, modal) ──► Choose a day (C1)
 │            └─ cardio line ─► Planned cardio (PC1, modal)
 ├─ Not on the schedule
 └─ Activate · Duplicate · Share · Archive draft   (27C, kept)
Session (S1)
 ├─ ⋯ Rename (R1) · Change day (C1) · Duplicate to… (C1) · Remove
 ├─ exercise row ──► Sets & reps (E1, modal) ──► Replace (X1 picker) / Remove
 ├─ [Reorder] mode
 └─ [Add exercise] ─► Exercise picker (X1, modal) ──► Sets & reps (E1)
```

Routes stay in the Plan stack (`/plan/block/[mesocycleId]`, `/plan/session/[sessionId]`). The new modals sit on the root stack beside `exercise-new` and `gym-new`, with `modalHeader` options.

## 5. Native screens

Every screen has these states, built from the shared composition:

- **loading:** a skeleton in the content's shape;
- **failed load:** `LoadErrorState` with Retry;
- **not found:** "This block isn't available." with a way back to the Plan Library;
- **unreachable:** the app's existing offline treatment. A form keeps what was typed.

### P1 Plan tab (changes only)

- The active block card gets an `edit` header capsule labelled "Edit block". It opens B1 for the active block.
- The "No active plan" state (`NoPlan` in `PlanScreen.tsx`) keeps "Open Plan Library" when drafts exist. Otherwise its action becomes **New block** (N1), replacing "Open Plan on the web".
- Remove "Edit this plan on the web" and the "Open Plan on the web" button under the active plan.

### L1 Plan Library (changes only)

- A header capsule `add` "New block" opens N1.
- Draft rows read "N items to finish" (drop "on the web").
- The shared copy changes `PLAN_LIBRARY_COPY.empty` to "No blocks yet. Build one, or add one a friend shares with you." The "No blocks yet" state gains the action **New block**.

### N1 New block (modal)

```text
┌ Cancel        New block        Create ┐
│ NAME                                 │
│ [ Upper / Lower                     ]│
│ STRUCTURE                            │
│ ┌──────────────────────────────────┐ │
│ │ ◉ Custom                         │ │
│ │   Start empty                    │ │
│ ├──────────────────────────────────┤ │
│ │ ○ Push / Pull / Legs             │ │
│ │   Mon Push Day 1 · Tue Pull …    │ │
│ ├──────────────────────────────────┤ │
│ │ ○ Arnold Split  ○ Bro Split      │ │
│ └──────────────────────────────────┘ │
│ Presets add named, empty sessions.   │
│ LENGTH            DELOAD EVERY       │
│ [ 5 ] weeks       [ 5 ] weeks        │
│ ⚠ A deload every 6 weeks never …     │
└──────────────────────────────────────┘
```

- **Fields:**
  - name, required, at most 80 characters;
  - structure, required, one of four rows (radio group) showing the preset's days and names from `PRESET_STRUCTURES`;
  - length, 1 to 52, number pad;
  - deload every, 1 to 52, number pad.

  Length and deload pre-fill 5 and 5, the web's editable defaults (spec D6, D7). No structure is pre-chosen; Create stays disabled until one is chosen. This matches the web.
- **No start date here.** It is chosen when activating (27C RD-8), or later in Details.
- **Validation:**
  - `parseMesocycleDetails` and `parseSplitType` run on Create, with an inline error under each field;
  - the deload warning (`deloadCadenceMessage`) is non-blocking;
  - server details map to the same fields.
- **On success:** the modal closes, B1 opens for the new draft, a success haptic plays, and VoiceOver announces "Draft created".

### B1 Block (`/plan/block/{id}`), editable for a draft or the active block

```text
┌ ‹ Plan Library    Upper / Lower    ⋯ ┐
│ ┌ Upper / Lower           [Draft] ─┐ │
│ │ No start date · 5 weeks ·         │ │
│ │ deload every 5 · Custom           │ │
│ │ Draft · not on your schedule …    │ │
│ │ Details                         › │ │
│ └───────────────────────────────────┘ │
│ TO FINISH                       2     │
│ ! Upper A (Mon) has no exercises.   › │
│ ! Lat Pulldown in Upper B is        › │
│   archived. Replace or remove it.     │
│ WEEK                                  │
│ MON  Upper A · no exercises      ⋯  › │
│ TUE  Rest                 [+ Session] │
│      Cardio · Bike 20 min          ›  │
│ …                                     │
│ [ + Add cardio ]                      │
│ NOT ON THE SCHEDULE                   │
│      Arms (extra) · 3 exercises  ⋯  › │
│ ───────────────────────────────────── │
│ Starts  [Today] [Tomorrow] [Thu 10] … │
│ [        Activate        ]            │
│ [ Duplicate ]  [ Share block ]        │
│ Archive draft                         │
└───────────────────────────────────────┘
```

- **Header card:**
  - name, status chip, the meta lines (`blockMetaLines`) and the state note (`PLAN_LIBRARY_COPY.stateNote`);
  - a **Details** row opening D1 (hidden when archived).
  - On the active block, one `private`-icon line: "Active · the start date and training days are fixed. Make those changes in a new block."
- **To finish (drafts only):**
  - the server's readiness issues, minus `start_date_missing` (`activationBlockers`), worded by `readinessIssueMessage`;
  - each row opens its fix:
    - details issues → D1;
    - `nothing_scheduled` → scrolls to Week;
    - `session_empty` → S1;
    - `exercise_archived` and `exercise_plan_invalid` → S1, scrolled to the slot, with the slot's E1 open.
  - The section is absent when nothing is left. The count sits in the label.
- **Week:**
  - seven day rows, Monday first;
  - a session row shows its name, "N exercises", an "N archived" tag when any, a row menu (`ellipsis.circle`, 44 pt) and a chevron to S1;
  - a rest day shows "Rest" and a quiet **+ Session** (A1, day preset);
  - the day's planned cardio sits under it as its own row (tap → PC1);
  - **+ Add cardio** follows the week.
- **Row menu:** Rename · Change day · Duplicate to… · Remove (an action sheet, `ActionSheetIOS`).
  - On the active block **Change day is not offered**. Duplicate and Add offer only free days and "Not on the schedule".
- **Not on the schedule:** the same rows, when any exist.
- **Named weekdays (drafts only, from imported plans):** when `weekdaysFromNames` finds days, a Note reads "Your sessions are named for Monday, Wednesday. Put them on those days?" with **Use those days**. It sets each day in turn and stops at the first refusal, showing it.
- **Actions:** the 27C actions, unchanged in behaviour (Activate with start-date chips and the replace alert, Duplicate, Share block, Archive draft, Use again for archived).
  - "Edit on the web" is removed.
  - The disabled-Activate line becomes "Finish N items first."
- **Archived:** no Details row, no menus, no add controls; rows still open S1 read-only.
- **Empty week (no sessions):** "No sessions yet. Add one to a day." The rest-day rows carry the action, so nothing else is needed.

### D1 Details (modal)

- **Fields:** name; start date; length; deload every.
- **Start date** is a list row opening an action sheet:
  - "No start date" (drafts only);
  - the current date (even if past, labelled with its date);
  - Today, Tomorrow and the next five dates (`startDateOptions`).
  - On the active block the row is read-only with the lock line. The value is sent unchanged.
- **Active block:** the server also requires a start date and a deload cadence no longer than the block. Those errors show inline.
- **Draft:** the footnote "A draft can be saved incomplete. It won't activate until its checklist is clear." (the web's words).
- **Save:** the header Save is enabled when something changed. Success closes the modal with a success haptic.

### C1 Choose a day (modal list)

- Rows "MON · Upper A", "TUE · Rest", … and "Not on the schedule".
- The session's current day is marked "Current" and disabled.
- **On a draft,** an occupied day asks with a system alert:
  - **Title:** "Thursday already has Pull Day 1."
  - **Body:** "Replace it? Pull Day 1 stays in this block under Not on the schedule. Nothing is deleted."
  - **Buttons:** Cancel · Replace.
- **On the active block,** occupied days are disabled with "Has Pull Day 1", and the lock line sits at the top.
- Used by Change day, Duplicate to…, and the day field of A1.

### A1 Add session (modal)

- Name (required, at most 80 characters, placeholder "e.g. Upper A") and Day (a row opening C1, preset to the tapped day or "Not on the schedule").
- On success S1 opens for the new session.
- On the active block, a one-line note: "It counts from today. Earlier weeks stay as they were."

### R1 Rename (modal)

One field. Names need not be unique.

### S1 Session (`/plan/session/{id}?block={mesocycleId}`), editable unless archived

```text
┌ ‹ Upper / Lower     Upper A     ⋯   ┐
│ Monday · 4 exercises     [Reorder]   │
│ ┌──────────────────────────────────┐ │
│ │ [img] Barbell Bench Press      › │ │
│ │ Chest · Barbell                  │ │
│ │ 4 sets · 6–8 reps                │ │
│ ├──────────────────────────────────┤ │
│ │ [img] Lat Pulldown  [Archived] › │ │
│ │ Replace or remove it.            │ │
│ └──────────────────────────────────┘ │
│ CARDIO · Bike 20 min               › │
│ [ Share session ]                    │
│ [        + Add exercise         ]    │
└──────────────────────────────────────┘
```

- **Header menu (⋯):** Rename · Change day (draft only) · Duplicate to… · Remove session.
- **Rows:** a tap opens E1 for that slot. An archived slot shows the Archived tag and "Replace or remove it." Its E1 opens with Replace first.
- **Reorder mode:**
  - "Reorder" becomes "Done", and each row shows 44 pt Move up / Move down buttons (`moveUp` / `moveDown`). Each tap sends the whole new order once.
  - The buttons disable while a save is in flight, and the first and last rows disable the impossible direction.
  - If the server says the list changed (409), the latest order loads with the banner "This session changed. Showing the latest."
- **Empty:** "No exercises yet. Add the first one." with **Add exercise**.
- **Cardio:** the weekday's planned cardio, from the existing read. A tap opens PC1.
- **Remove session:** a system alert.
  - **Title:** "Remove Upper A?"
  - **Body:** the web's words: "Its 4 planned exercises go with it. Your exercise library, gyms, and other blocks are not affected."
  - **Buttons:** Cancel · Remove session.
  - A trained session is refused by the server ("This session has logged workouts and can't be removed."). The phone shows that in a banner and changes nothing.

### X1 Exercise picker (modal, add or replace)

- **Layout:** the `ExerciseChoiceList` look:
  - a segmented control **All · Favorites**;
  - muscle chips (All first);
  - a search field;
  - the list: name, muscle · equipment, and a star for favourites.
- **Rows:** exercises already in the session are dimmed, read "In this session", and can't be chosen. Archived exercises are never listed (the library read excludes them).
- **Add mode:** choosing pushes E1 with empty fields.
- **Replace mode** (from E1 or an archived slot):
  - choosing asks "Replace Lat Pulldown with Cable Row? Sets and reps stay 3 × 10–12.", with Cancel · Replace;
  - on success both modals close.
- **Empty search:** "No exercise matches “sissy squat”." with **Add “sissy squat” as a custom exercise**. It opens the existing `exercise-new` modal, then returns here with the new exercise chosen.
- **Favorites empty:** "No favorites yet. Star exercises in the library to keep them here." with **Browse all exercises**.

### E1 Sets & reps (modal)

```text
┌ Cancel     Bench Press      Save ┐
│ Chest · Barbell                   │
│ SETS        [  4  ]               │
│ REPS   ( Range | Fixed )          │
│        [ 6 ] – [ 8 ]              │
│ ─────────────────────────────     │
│ Replace exercise                  │   (edit only)
│ Remove from session               │   (edit only)
└───────────────────────────────────┘
```

- **Fields:**
  - sets, 1 to 20, number pad;
  - reps as a **Range** (min and max, 1 to 100, max ≥ min) or **Fixed** (one target, saved as equal ends), with `repModeFor`, `switchRepMode` and `submittedReps`. Switching never loses what was typed.
- **Keyboard:** the number pad with an accessory bar (Previous · Next · Done). Fields stay above the keyboard.
- **Add:**
  - all fields start empty, and Save reads **Add**;
  - errors are inline from `parsePlannedExercise`;
  - a backwards range is an error and is never swapped (D22).
- **Edit:** Save is enabled only when something changed.
- **Remove from session:** a system alert.
  - **Title:** "Remove Bench Press from Upper A?"
  - **Body:** "Workouts you've logged keep it."
  - **Buttons:** Cancel · Remove.
- **On the active block,** a caption: "Applies from your next workout. A workout already started keeps what it started with." (true: logged exercises snapshot the prescription at start).

### PC1 Planned cardio (modal, add or edit)

- **Day:** a row opening a list of the seven days; days that already have cardio are disabled.
- **Activity:** text, at most 40 characters, with the `CARDIO_TYPE_SUGGESTIONS` chips.
- **Minutes:** 1 to 600, number pad.
- **Edit footnote:** "Changes the plan only. Cardio you've logged stays as recorded."
- **Remove:** a system alert, "It comes off the plan from now on. Cardio you've already logged stays."

## 6. Navigation flows

```text
New lifter:  Plan (empty) → New block → B1 (draft) → + Session (Mon) → S1
             → Add exercise → X1 → E1 → Save → S1 … → back to B1
             → To finish clear → Starts [Today] → Activate → Plan Library → Today
Gym edit:    Plan → Edit block → B1 (active) → Leg Day › S1 → Hack Squat › E1
             → 4 × 8–10 → Save → S1
Repair:      Library → draft (1 item) → "Lat Pulldown … archived" → S1, slot's E1
             → Replace exercise → X1 → Cable Row → Replace → S1 (item cleared)
```

- Back from any modal discards unsaved input after a system alert, "Discard changes?", shown only when something was typed.
- After every successful write the app refreshes the block, the session, the Plan tab, Today and the library (the 27C "refresh all" rule). Editing the active block can change Today.

## 7. Interaction specifications

- **Tap targets:** at least 44 pt, with menus and reorder buttons at 44 × 44.
- **Haptics (shipped categories only):**
  - success: Create, Save, Add, Activate;
  - selection: segmented control, chips, each reorder step;
  - warning: a failed save.
  - Nothing else.
- **Notifications:**
  - there are no toasts;
  - a completed save closes its modal, and VoiceOver announces the result ("Saved", "Session added", "Bench Press added to Upper A");
  - a failed save shows a Banner in the modal: "Couldn't save. Your entries are still here.", with the fields untouched.
- **Conflict (409, day taken):** on a draft, the replace alert; on the active block, the server's lock message in a Banner.
- **Validation (400):** server `details` map onto fields. Any message without a field goes in the Banner.
- **Double submit:** the primary is disabled while pending. Each create or remove carries one intent key (`useIntentKey`), so a retry after a timeout returns the first result.

## 8. Accessibility

- **VoiceOver:**
  - day rows read "Monday, Upper A, 4 exercises" or "Tuesday, rest day";
  - a slot reads "Barbell Bench Press, 4 sets, 6 to 8 reps" (plus "archived, replace or remove it");
  - a readiness row reads its message and "opens the fix";
  - reorder rows carry the actions Move up and Move down, and after a move VoiceOver announces "Bench Press, position 2 of 4";
  - the lock line is read once, after the header card;
  - Activate's disabled state reads "Finish 2 items first."
- **Dynamic Type:** rows wrap and never truncate prescriptions. At accessibility sizes the length and deload fields stack. The structure rows wrap their day list.
- **Reduce Motion:** reordering moves rows without animation, and modals use the system's reduced transitions.
- **Reduce Transparency:** no custom glass is added; system materials handle it.
- **Contrast:** token pairs only. The `attention` text on readiness rows already passes AA (A1 contrast test).
- **Labels:** every field has a visible label, and error text is linked to its field.

## 9. Privacy

No new social surface. Share session and Share block keep their 27/27B behaviour. No gym or location appears in the builder (the plan carries no gyms).

## 10. Component inventory

| Component | Where | New or reused |
|---|---|---|
| `GroupedList`, `ListRow`, `Surface`, `Chip`, `Banner`, `Button`, `TextField`, `SegmentedControl`, `ChipGroup`, `StateView`, `LoadErrorState`, `SkeletonCard` | everywhere | reused (`apps/mobile/src/ui`) |
| `ExerciseChoiceList` | X1 | reused (`apps/mobile/src/workout`) |
| `StructureChoice` (radio rows with preset preview) | N1 | new |
| `DayRow` (session, rest or cardio, with menu) | B1 | new (from 27C's block rows) |
| `ReadinessList` | B1 | new |
| `PlannedExerciseRow` (with reorder controls) | S1 | new (extends 21h's read-only row) |
| `DayChoiceList` | C1, A1, PC1 | new |
| `RepTargetFields` (Range / Fixed) | E1 | new |

## 11. What stays web-only

- **Plan import (AI):** a long model call with uploads (CLAUDE.md; mobile roadmap).
- **Clone forward with its pre-filled next start date:** the phone covers the capability with Duplicate or Use again, then Details, then a start date at activation.
- **Start dates beyond the next seven days, or in the past:** the phone keeps a date already set; it can't pick a new far or past one.
- Admin, billing and checkout (unrelated).

## 12. Out of scope

- **Deferred:** drag-and-drop reordering; a native calendar date picker; editing the active block's start date or days (a rule, not a gap); A3b's "add an exercise to a planned workout" (workout-level, separate pitch).
- **Permanent:** program generation, suggested prescriptions, any AI coach, ads, a rest timer, dated goals, and progression analysis of cardio.

## 13. User guidance

- **Tour:** no new step. Plan is already anchored; building is discoverable from the empty state and the library's "+".
- **Release note** (proposed, significant enough for the modal): "Build your plan on iPhone. Create a block, add sessions and exercises, set sets and reps, and activate it, all from the Plan tab."
- **Help (once A5 exists):** articles "Build a block on iPhone", "Edit your active block (what's fixed and why)" and "Fix the items to finish"; contextual help on the lock line and the To finish label.

## 14. Plan placement and client scope

- **Plan placement:** Free. There is no locked state, because nothing here is Pro.

| Surface | Shared logic | API | Web UI | Mobile UI | Reason |
|---|---|---|---|---|---|
| New block | presets, details parser | new create | none | N1 | parity |
| Details | details parser, start-date options | new details | none | D1 | parity |
| Sessions | name and day parsers, copy | new add, rename, day, duplicate, remove | refusal text only | B1, A1, C1, R1, S1 | parity; active rule |
| Planned exercises | planned-exercise parser, rep target, order helper | new add, edit, replace, remove, order | none | S1, X1, E1 | parity; retry-safe order |
| Planned cardio | cardio parser | new add, edit, remove | none | PC1 | parity |
| Readiness | readiness messages | existing block read | none | B1 | parity |
| Activate, duplicate, archive draft | library copy | existing (27C) | none | B1 (copy only) | exists |

## 15. Visual acceptance

There is no board for a builder. B1 and S1 must match the Plan board's structure and treatment (`p3p-plan-light.jpg`, `p3p-plan-dark.jpg`) and the OVE-341 Plan hierarchy. Forms follow the existing native modal forms (`goal-new`, `gym-new`). **A `preview.tsx` with iPhone frames at 390 × 844 for N1, B1 (draft and active), S1 (normal and reorder), X1 and E1, in light and dark, must be generated with `overload-ui-design` / `overload-mobile-ui` before the spec is approved** (CLAUDE.md artifact order).
