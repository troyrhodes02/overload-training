# Workout Corrections & Recovery — Design Document

> Inputs: `pitch.md`, the OVE-316 investigation, the owner's approved direction and final decision (2026-12-06), `overload-ui-design`, `overload-mobile-ui`, and the Pitch 25 and 21f designs this extends. Client scope: web and iPhone. Plan placement: Free.

## 1. Vision

A lifter can always get back into a workout that is still going, and can put a finished workout right without risking anything already logged.

## 2. Design principles

- **The record is protected.** No screen offers to delete a set or an exercise. Every correction says plainly what stays the same: values, times, date, gym.
- **Deliberate, not fragile.** Finishing asks first. Moving logged sets to another exercise asks first, and names both exercises and the set count. A change that moves no sets stays fast.
- **Editing a finished workout looks like editing.** A marked mode with its own title, a clear "nothing changes until you save" line, and Save changes / Cancel. It never looks like a live workout: no rest flow, no Next or Finish, no progression calls.
- **One rule set, two clients.** The same edits, refusals, and words on the web and the iPhone. The shared copy lives in `@overload/shared/logging/corrections`.

## 3. Visual language

Overload's quiet-instrument system is unchanged. No new colors, no new component kit.

- The edit mode is marked by a header block in `bg-muted` with a pencil icon (lucide `PencilLine`; SF Symbol `pencil` on the iPhone), not by color.
- Destructive styling is used only for "Discard changes".

## 4. Information architecture

| Entry | Web | iPhone |
| --- | --- | --- |
| Resume an in-progress workout | Today (unchanged), History row → detail → **Resume workout** (new) | Today (unchanged), History → detail → Resume workout (exists) |
| Finish | Runner footer → confirmation dialog | Runner footer → system alert |
| Change exercise, sets logged | Runner card: **Change exercise** → `/log/{id}/{leId}/change` picker → confirmation dialog | Card ⋯ action sheet: **Change exercise** → picker modal (Swap's) → system alert |
| Change exercise, no sets | Existing Swap (planned) / Remove + Add (Wing-It), unchanged | Same, unchanged |
| Edit a finished workout | History detail → **Edit workout** → `/history/{id}/edit` | History detail → header **Edit** → full-screen modal `workout/{id}/edit` |

## 5. Surfaces affected

- **Web:**
  - History detail: in-progress state, finished state, and Wing-It labels.
  - Runner: footer, Finish confirmation, and Change exercise.
  - New pages: the change-exercise picker and the edit page.
- **iPhone:**
  - Runner: Finish alert and the Change exercise action.
  - Swap screen in a "change" mode.
  - History detail: the Edit button.
  - New Edit workout screen.
  - Today: the stale Resume after Finish is fixed.

## 6. Screen specifications

### 6.1 Web History detail: in progress (OVE-317)

- **Header:** the back link (session name), then the date and gym line, then a muted "In progress" line.
- **Primary action:** a full-width `Button` "Resume workout" → `/log/{id}`.
- **Body:** set rows as today. The per-set edit links stay available while in progress, as they are now.
- **Not shown:** share icons and Edit workout, because only finished workouts have them.

### 6.2 Web History detail: finished

- **Edit workout:** a secondary `Button` with a `PencilLine` icon, beside the share icon (top right on wide screens, full width below the header on a phone).
- **Unchanged:** the per-set edit links and "I meant to do fewer".
- **Wing-It exercise labels:** no "(as planned)". Only "· archived" when it applies.
- **Planned exercise labels:** "(as planned)" or "(swapped from …)", as today.
- **Footer note:** a muted line, "Edit workout corrects exercises and adds sets. Nothing is deleted."

### 6.3 Finish confirmation (OVE-318), every workout, both clients

- **Title:** "Finish workout?"
- **Body, when nothing is unfinished:** "You can still correct it later from History."
- **Body, with unfinished exercises:** the title becomes "Finish with unfinished exercises?" and the existing list follows ("Seated Cable Row: 1 of 3 sets", "Lat Pulldown: not done — recorded as not done"), then the same History line.
- **Actions:** "Keep logging" (secondary, default focus) and "Finish workout" (primary).
- **Web:** a shadcn `AlertDialog`. **iPhone:** `Alert.alert` with Keep logging as the cancel action.

### 6.4 Web runner footer (Wing-It, OVE-318; matches OVE-275)

- **Row 1:** Previous and Add exercise, side by side, both secondary.
- **Row 2:** "Next: …" or Finish workout, alone and full width, primary.
- **Planned workouts:** unchanged (Previous beside Next/Finish).

### 6.5 Change exercise in a live workout (OVE-319)

- **Where it is offered:** on any card with at least one saved set, planned or Wing-It.
  - **Web:** it replaces the disabled "Swap exercise · locked (sets logged)" with a secondary `Button` "Change exercise".
  - **iPhone:** it is a new action-sheet row. The sheet's message becomes "Sets are logged. Change exercise moves them to the right exercise."
- **Picker:**
  - Titled "Change exercise". Its first line is "Instead of {current}", and the second is "{n} logged sets move with it".
  - Its controls are the muscle chips and search of the swap picker.
  - The list leaves out exercises already in the workout. With sets logged, it also leaves out exercises with a different loading mode (weighted versus bodyweight).
  - The empty state reads "No exercises match." For a mode mismatch the server says "Choose an exercise logged the same way (with weight, or bodyweight)."
- **Confirmation** (owner's final decision; system alert on the iPhone, `AlertDialog` on the web):
  - **Title:** "Change {Original} to {Replacement}?"
  - **Body:** "Your {n} logged {set|sets} move to {Replacement}. Weights, reps, RIR, and times stay exactly as logged."
  - **Actions:** "Cancel" and "Change exercise".
- **After it saves:** the runner reopens on the same card, now named the replacement. A light haptic plays on the iPhone.
- **On failure:** an inline banner with the server's message. Nothing changes.
- **No sets yet:** today's fast paths are unchanged. A planned card swaps with no confirmation; a Wing-It card is removed and the right one added.

### 6.6 Web Edit workout (OVE-320): `/history/{id}/edit`

```
‹ Back to workout
┌─ ✎ Editing Upper A · Thu, Dec 4 · Downtown Gym ──────┐
│ Nothing changes until you save.                      │
└──────────────────────────────────────────────────────┘
Barbell Bench Press                    [Change exercise]
  Set 1  [185] lbs × [8]  RIR [2]
  Set 2  [185] lbs × [8]  RIR [–]
  Set 3  [185] lbs × [7]  RIR [–]
  + Add set
Seated Cable Row · not done             [Change exercise]
  + Add set
(Wing-It only)  + Add exercise
────────────────────────────────────── (sticky bottom)
[ Cancel ]                         [ Save changes ]
```

**Exercise sections**
- Each section shows the name, with "· changed from {X}" when the draft changed it.
- Each section has a "Change exercise" button that opens a `Dialog` picker: muscle `Select`, search `Input`, and the list.
  - Picking an exercise only changes the draft.
  - When the section has sets, the dialog shows the same note as §6.5 ("Your 3 logged sets move to …") under the list, as a preview of what Save will do. The explicit confirmation is the Save itself.

**Set rows**
- Each row has Weight (decimal), Reps (number), and RIR (the `RirPicker` chips 0–4+, or "–" for not recorded).
- A changed value is marked with a small dot and "edited".
- Bodyweight rows have no weight box.

**Add set**
- Appends the next set number with empty boxes. "Remove" is offered on an unsaved draft row only; saved sets have no remove.
- On a planned exercise, the planned rows are 1..planned, then extras in order, following the existing set-number rule.
- Adding a set to an exercise marked not done shows "Logging sets here marks it as done."

**Add exercise** (Wing-It only)
- Opens the add picker in a `Dialog`. The new section starts with one empty set row.
- An added section left with no complete row is not saved.

**Footer** (sticky)
- Cancel and Save changes. Save is disabled until something changed and every new or changed row is valid.
- Invalid fields show the shared field messages inline: weight, reps, and RIR use the existing rules.

**Cancel with changes**
- An `AlertDialog` titled "Discard your changes?", with body "Nothing you changed here will be saved." and actions "Keep editing" and "Discard changes" (destructive).
- Leaving the page by link or browser back with unsaved changes uses `beforeunload`.

**Saving**
- **In flight:** "Saving…". The page is inert until the answer arrives.
- **Success:** return to `/history/{id}`, with a quiet inline "Changes saved." line at the top for that visit.
- **Conflict** (another device changed the workout):
  - An inline destructive `Alert`: "This workout changed somewhere else. Nothing was saved. Reload to see the latest, then make your changes again."
  - A "Reload" button. The draft stays on screen until Reload.
- **Any other failure:** the server's message in the same `Alert`, ending "Nothing was saved."

**Rules**
- An in-progress workout never opens edit mode; `/history/{id}/edit` redirects to `/log/{id}`.
- A missing or foreign id is not found.

### 6.7 Empty, loading, error states

- **Loading:** the edit page and picker load server-side, so the skeleton follows the existing `loading.tsx` pattern.
- **Picker, no candidates for a group:** "No active exercises for {group}."
- **A workout with an archived exercise:** it shows by name with "· archived". It can still be changed away from, but archived exercises are never offered as a replacement.

## 7. Navigation flows

- **History → Edit:** detail → Edit → Save → detail (refreshed).
- **Cancel:** no changes → back immediately. With changes → the discard dialog → back.
- **Runner → Change exercise:** picker → confirm → runner on the same card.

## 8. Interaction specifications

- **Double-submit protection:**
  - Save changes and the confirmation's Change exercise action disable themselves while pending.
  - A retry of the same Save is harmless: the server treats a repeated save as a no-op, and the mobile request carries an Idempotency-Key.
- **iPhone keyboard:** the keypad bar's Done never saves.
- **Focus:** focus moves to the first invalid field after a refused Save.
- **Haptics (iPhone):** a light haptic on a successful save; a warning haptic on a refused one.

## 9. Responsive behavior

- **Phone first:** the edit page is one column, and the footer is sticky within thumb reach.
- **`md:` and up:** a wider column (max `2xl`), nothing more.

## 10. Component inventory

- **Web:**
  - `Button`, `AlertDialog`, `Dialog`, `Select`, `Input`, `Alert`, `Badge` (for "edited").
  - The existing `RirPicker`.
  - New islands: `WorkoutEditor` and `ExerciseChoiceDialog`.
  - New page: `ChangeExercisePicker`.
- **iPhone:** `GroupedList` and `ListRow`, `Button`, `Banner`, `TextInput`, the existing `RirPicker`, the existing `SwapScreen` (adding a "change" mode), and a new `EditWorkoutScreen` with an `ExerciseChoiceSheet` (RN `Modal`, `presentationStyle="pageSheet"`).

## 11. Accessibility

- Every input has a label ("Set 2 weight in pounds", "Set 2 reps", "Set 2 RIR").
- Edited rows announce "edited".
- The discard and confirmation dialogs have default focus on the non-destructive action.
- VoiceOver reads the edit header as "Editing Upper A, Thursday December 4. Nothing changes until you save."
- Touch targets are at least 44 pt.

## 12. Empty states

- **Edit mode on a Wing-It workout whose every exercise was removed:** cannot occur, since a finished workout has at least one set.
- **Change picker with no candidate:** "No exercises match. Try another muscle group."

## 13. User guidance

- **What's New (OVE-322):** "Fix a workout after the fact". Change exercise moves logged sets to the right exercise. Edit workout corrects a finished workout and adds what was missed. Finish now asks first. In-progress workouts resume from History.
- **Tour:** no new step. Edit workout sits on the History record, where corrections already live, and the release note announces it. This is recorded as a Resolved Decision.

## 14. Plan placement and client scope

- **Plan placement:** Free. These are corrections to captured data, which CLAUDE.md keeps free.
- **Client scope:** web and iPhone in one run. The admin area is untouched.

## 15. Mobile design (the native visual contract)

**Finish alert**
- `Alert.alert("Finish workout?", body, [{ text: "Keep logging", style: "cancel" }, { text: "Finish workout" }])`.
- The unfinished variant keeps today's lines and adds the History line.

**Exercise action sheet**
- With saved sets, the rows are "About this exercise", "Change exercise", and "I meant to do fewer sets" (when it applies).
- The message reads "Sets are logged. Change exercise moves them to the right exercise."

**Change picker (`SwapScreen` with `mode="change"`)**
- Modal stack screen titled "Change exercise", with Cancel on the left.
- Intro text: "Instead of {current}" and "{n} logged sets move with it".
- Candidates come from `GET /logged-exercises/{id}/correction-candidates`.
- Choosing a row shows the confirmation alert (§6.5) and saves only on "Change exercise".

```
┌────────────────────────────┐
│ Cancel   Change exercise   │
│ Instead of Barbell Bench…  │
│ 3 logged sets move with it │
│ (Chest)(Back)(Shoulders)…  │
│ [ Search exercises      ]  │
│ ★ Incline Dumbbell Press   │
│   Chest Press Machine      │
└────────────────────────────┘
```

**History detail**
- A finished workout gets a header-right "Edit" text button, beside the share icon.
- The footer line becomes "Edit corrects exercises and adds sets. Nothing is deleted."

**Edit workout screen** (root stack, `presentation: "fullScreenModal"`, gestures off so a swipe can't discard the draft)
- Header: "Cancel" on the left; the title "Edit workout"; "Save" on the right, semibold, disabled until there is a valid change.
- The marked block is a `Surface` in the muted tone: the `pencil` symbol, "Editing Upper A · Thu, Dec 4", and "Nothing changes until you save."
- Each exercise is a `GroupedList`. Its header is the name (plus "· changed from X"), with "Change" as a header action.
- Set rows hold inline weight and reps `TextInput`s (decimal and number pads) and an RIR chip row that opens the `RirPicker`.
- "Add set" is the last row of each group. "Add exercise" (Wing-It) is a full-width secondary button after the groups.
- Pickers are page sheets, so the draft survives.
- Cancel with changes asks "Discard your changes?" with "Keep editing" and "Discard changes" (destructive).
- A refused save shows a `Banner` with the message and "Nothing was saved.", keeps the draft, and plays a warning haptic. A conflict offers "Reload", which re-reads and resets the draft.

```
┌────────────────────────────┐
│ Cancel  Edit workout  Save │
│ ┌✎ Editing Upper A·Thu Dec4┐│
│ │ Nothing changes until…  ││
│ └─────────────────────────┘│
│ BARBELL BENCH PRESS  Change│
│ Set 1  [185] lb [8] RIR 2  │
│ Set 2  [185] lb [8] RIR –  │
│ + Add set                  │
│ SEATED CABLE ROW · NOT DONE│
│ + Add set                  │
└────────────────────────────┘
```

**Today:** after Finish, the cached Today clears its open Wing-It workout, so a cached Resume never shows.

**Appearance:** light and dark come from the theme. No new colors.

**How it differs from the web:** Save sits in the nav bar (the iOS pattern) rather than a sticky footer, and the pickers are page sheets rather than dialogs. The capability is the same.
