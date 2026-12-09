# Overload 2.0 · A3 — Today and the workout (design)

**Inputs:**

- [pitch.md](pitch.md);
- the program contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md): §5.2 BlockCard, WorkoutCard and GoalCard, and §6 Today;
- the README decisions OD-2 and OD-6;
- the visual references `r3c-today-*` (iPhone and web Today, Layered), `p3t-today-*`, `p3t-todayScroll-*`, `p3w-mwToday-*` and `p3w-dToday-*` in `../o2-00-design-governance/assets/reference/`.

This document covers **A3a (Today)** in §1–§8 and **the A3 workout** in §9 (references `r3c-workout-*`, `r3c-workoutKb-*`, `r3x-logging-*` and `p3t-summary-*`). The Spotlight adds its own section when its pull request lands.

## 1. Order (OD-2, the brief)

1. **Brand row:** the compact mark and the account's long date ("Monday, December 7"). The phone-web header hides on Today, because this row replaces it.
2. **Greeting:** the server's greeting in the `greeting` type role. Its second sentence ("Upper A is up.") is in the secondary text color. It is the page's h1 (web) and the header (VoiceOver).
3. **Strength Block card:** one card (detail in §2).
4. **Workout card:** the hero (detail in §3).
5. **Progress Spotlight:** the A3 Spotlight pull request.
6. **Goals:** up to three active goals.
7. **Recent:** the last four finished workouts.

**Desktop (lg and up):** two columns. Items 1–5 are on the left; Goals and Recent are in a 22–24 rem column on the right. The page widens (`data-wide-page`). **Phone and tablet:** one column in the order above.

## 2. Strength Block card (Round 1 Soft Glass structure)

**Header row:**

- the block's own name, uppercase, in `label`;
- "Week 4 of 6" in accent text.

**Seven day cells:** weekday, date, and session name (or Rest).

- Today is solid primary (no glow, OD-15).
- A selected non-today cell has the accent edge ring.
- A finished workout has a check.
- A day with only a skip is struck through.
- The cells are still the week's tabs: tapping one previews that day below, and writes nothing, as shipped.

**Dashed divider.**

**Week segments:**

- one per block week;
- past weeks in a lighter blue, the current week in primary, future weeks inset;
- a scheduled deload week is amber (`deloadSegment`) whatever its position.

**Deload tag:**

- in a deload week, "This week";
- otherwise, the next deload week and its date ("Week 6 · Mon, Dec 21");
- no tag when the block has no deload week.

A block with no active week (no active block) shows no card, as before.

## 3. Workout card

**Gym line:** the map pin and the gym in accent text. It shows the workout's gym, or else the gym where this session was last trained. It is omitted when neither is known.

**Session name and meta:** the session name in `title1`. The meta line is "4 exercises · last trained Mon, Nov 30". In progress it reads "1 of 4 exercises logged", and done reads "4 of 4 exercises logged". A deload week is shown by the deload banner and the block card's tag, not in this line.

**Set ring:** the done count over "of 12" (`Ring` with a sublabel). It is spoken as "4 of 12 sets logged". When done, a Done chip replaces it.

**Exercise list:**

- Each row shows the name and the scheme.
- **Pro:** the call tag (Progress, Deload) followed by the engine's action in its own words. A hold shows its plain words and no tag. A machine shows "Weight set once the gym is chosen".
- **Free:** the plain list and the one quiet Pro note, as shipped.
- **Desktop:** a column header (Exercise · Target · Today's call) and the evidence line under each call.
- **Phone:** the call only. The evidence stays in the workout's recommendation panel.

**Start:** Start workout or Resume workout, a full-width xl primary button with the play icon.

**Quiet actions,** directly under Start: Swap day · Skip workout · Wing-It, as icon + text buttons at least 44 pt tall.

- Swap day and Skip workout appear only when today's workout can still change this week. Each opens the same confirmation as before.
- Wing-It is here only while nothing Wing-It is open, blocked or finished today. Otherwise the Wing-It section shows, as shipped.
- On desktop the three are pills in the card's action area with "Changes this week only; each asks first."

**Missed day:** the missed-day prompt comes first. The day's card is dimmed and inert below it with "opens once … is settled", as before. Goals are hidden while a missed day waits.

## 4. Goals

- **Section label:** "Goals", with "All goals" on the right.
- **Each goal:** a ring with its whole percent, "Goal · Exercise", the target, and "e1RM 215 of 262 lb". Tap it to open the goal.
- **No active goal:** one line, "No active goals. Set one ›".
- **Goal reached:** on the web, the existing reached card shows here. On iPhone it stays on the Goals tab.

## 5. Recent

- **Section label:** "Recent", with "History" on the right.
- **Rows:** up to four, each with the session name, the gym, the date and "N sets". A row opens the logged workout.
- **Empty:** nothing shows before the first finished workout.

## 6. States

- **Loading:** unchanged skeletons.
- **Load failure:** unchanged.
- **Older server (iPhone):** the new fields (`recent`, `blockName`, `deloadWeeks`, `nextDeload`, `plannedSets`, `setsDone`, `lastTrained`) are optional. Missing fields hide their pieces and never break the card.

## 7. Motion and accessibility

**Motion:** none new; the ring animates only when Reduce Motion is off (A1 primitive).

**Accessibility:**

- every action is at least 44 pt;
- the day cells keep the tab role and their spoken labels;
- the block header speaks "This week · Week 4 of 6 · Deload week";
- the segments speak "Block weeks: week 4 of 6".

## 8. User guidance

Decided by `overload-onboarding`. The tour steps keep their anchors:

- `today-heading` (web) and `today-header` (iPhone) are now on the greeting;
- `today-start` is on Start;
- `today-day` is on the workout card.

The iPhone label becomes "the Today greeting". There is no new What's New entry until 2.0 ships as a whole (A5's one-time invitation).

No step's title or body changes, so this slice has no "Tour steps changed" table. Only the iPhone anchor's spoken label changes (`apps/mobile/src/tour/steps.ts`).

## 9. The workout (A3 workout pull request)

**References:** `r3c-workout-*` (the screen), `r3c-workoutKb-*` (typing a weight), `r3x-logging-*` (the editor, the step chip and the four actions on iPhone and desktop) and `p3t-summary-*` (the summary).

### 9.1 Header

- **Back** (to Today) on the left; on iPhone the stack's back button.
- **Centre:** the session name, and under it the gym and the date ("Northside Strength · Thu, Dec 10"; "· a past day" when logging an earlier date). The start time on the board is not on the workout read; the date stands in (RD-A3-14).
- **Finish** on the right, in accent text. It is enabled once any set is saved and always asks first with the shipped confirmation (OVE-318).
- **Change gym** stays under the header until the first set, as shipped.
- The scheduled-deload banner stays above the pager in a deload week.

### 9.2 Pager

- One dot per exercise; the current one is a wider accent pill, finished ones are accent, the rest `edgeStrong`. Dots are decoration (hidden from VoiceOver).
- "EXERCISE 1 OF 4" in `label`, then **All exercises** (list-ordered icon) on the right.
- **Moving between exercises:**
  - **Swipe** the card body horizontally (design-system §8.3: more than 24 px, more than 20° off vertical, release past 35% or with velocity; vertical scroll wins; never on steppers, the step chip, fields or the actions row). Reduce Motion: the page change is a crossfade.
  - **Up next** (§9.5) and **All exercises** (§9.6).
  - **Previous / Next:** VoiceOver actions on the card on iPhone ("Previous exercise", "Next exercise"); on the web, Previous and Next buttons beside the pager from tablet width up (a phone's row has no room beside "EXERCISE 1 OF 4" and All exercises; phones keep swipe, Up next and All exercises), and ← → while focus is not in a field.
- **The phone-web app header** hides in a workout, which has its own header.
- Moving never auto-advances after a set (Faster Logging UX R16, kept).

### 9.3 Exercise card

- **Title** in `title2`, "Target 3 × 6–8" under it (a Wing-It exercise says what was logged), "bodyweight, reps only" when it takes no weight, and "Swapped from …" when swapped.
- **Ring** "1 of 3" (saved working sets of planned), spoken "1 of 3 sets logged". None for a Wing-It exercise.
- **Call panel** (Pro): the call tag and the engine's action, the evidence under it. Free: the one quiet Pro note. Not enough history: the server's line. Unchanged rules (`progression_insights`).
- **Last time** line with the clock-history icon (the shipped context line), and the reference panel when the server sends one.
- **Set rows:**
  - a saved set: "Set 1 · 185 lb × 8 · ✓ Done"; tap to correct it (the shipped edit sheet);
  - the current set: the inline editor (§9.4);
  - a later set: "Set 3 · 185 lb × –" (the offered weight, muted) and "Next".
- After the last planned set: "All 3 sets logged." and **Add set** (an extra set), as shipped.
- **Not done** and **Needs a substitute** states keep their shipped words and actions, inside the new card.

### 9.4 Inline set editor (OD-2, OD-13)

- A `Panel` with `accentSoft` and the accent edge (no glow, OD-15), inside the card. There is no bottom dock.
- "SET 2 · NOW" in accent `label`; on the right "Pre-filled from set 1" or "Pre-filled from last time" while the weight box holds the offer, and "Type a weight" while the weight field has focus.
- **Weight and reps** side by side in the `display` numerals with their units ("lb", "reps"). Each is a real text field: tapping selects the value so typing replaces it (decimal pad for weight, number pad for reps). A bodyweight exercise shows reps only, full width.
- **Steppers** under each: − · step chip · + for weight, − · "± 1" · + for reps (OVE-340: the fields name the units, so the steppers show numbers only; spoken names keep them). Each button is at least 44 pt and names its step ("Increase weight by 5 pounds").
  - **Step chip** "± 5 ⌄" (spoken "Weight step, 5 pounds") opens the equipment's steps (RD-A3-12) under the title "Step for − and +" and "Barbell: 5 lb suggested". Choosing one changes the chip and the steppers; the value does not change.
  - - on an empty weight starts at one step; − never goes to 0 or below.
  - Reps are never offered (R7). + on empty reps starts at the bottom of the planned range (1 with no plan), because the lifter asked for a number (RD-A3-11).
- **RIR** stays as the shipped optional chips under the steppers, unselected on every set.
- Field errors show under the editor in destructive text, as shipped.

### 9.5 Actions and Up next

- **The four soft actions** under the card, icon over `caption` label, 52 pt tall, no fill until pressed (web desktop: outlined pills):
  - **Swap** (arrow-left-right): before the first set of a planned exercise; opens the shipped picker.
  - **Correct** (pencil): once a set is saved; opens the shipped Change exercise picker and its confirmation, which names both exercises.
  - **Didn't do** (circle-minus): before the first set. On a Wing-It exercise it is the shipped "Remove from workout".
  - **Add exercise** (circle-plus): on a Wing-It workout, opening the shipped picker. On a planned workout it arrives with A3b (RD-A3-10).
  - An action that does not apply right now is shown disabled with its reason spoken ("Swap is for exercises with no logged sets. Use Correct."), so the row never jumps.
- **More** on iPhone (ellipsis) keeps the rarer rows: About this exercise and "I meant to do fewer sets". The web keeps "View history ›".
- **Up next:** a card row "UP NEXT", the exercise, its target and its trusted weight ("3 × 10–12 · 130 lb here"; "185 lb last time" for free weights), and a chevron. It names the next exercise after this one with sets still to log; it never wraps back to earlier ones (OVE-340), and there is none in a Wing-It workout.
- **End of workout (OVE-340):** on the last card of a planned workout a card row "END OF WORKOUT" takes Up next's place. It says "Everything is logged. Finish when you're ready.", or how many exercises still have sets to log and which ("2 exercises still have sets to log: Squat and Leg Curl. You can go back from All exercises, or finish now."), with a "Go back to an exercise" button that opens All exercises. It never finishes the workout; Finish workout keeps its confirmation.

### 9.6 All exercises

A sheet (iPhone page sheet; web bottom sheet on phones and a side sheet on desktop) with:

- a numbered list: the exercise, its target and its state ("2 of 3 sets", "Done", "Not done", "Needs a substitute"), the current one marked; tap to jump and close;
- **Add exercise** on a Wing-It workout;
- **Finish workout** (asks first, as shipped).

### 9.7 Log set

- A full-width primary pill (`lg`, 56 pt) with the check icon: "Log set 2 | 185 × 8" once the editor holds a readable weight and reps, else "Log set 2". It is spoken "Log set 2, 185 pounds for 8 reps".
- **Pinned:** on iPhone it sits at the bottom of the screen above the home indicator, and rises above the keyboard while a field is open (`r3c-workoutKb-*`). On the web it is sticky at the bottom of the viewport while the card is on screen.
- It saves only the current set, through the shipped write; the keypad bar never saves (OVE-274).
- With nothing left to log on the card it is replaced by the forward action: "Next: <Up next>", or on the last one "Finish workout".

### 9.8 Summary

**iPhone:** the shipped summary, with the header restyled: the set ring (all sets), "Upper B complete", and "Northside Strength · Thu, Dec 10 · 12 sets".

**Web (new, `/log/[id]/summary`):** Finish goes here instead of Today. It shows the same header, then:

- **Next time** (Pro): each lift with its next-time call and evidence; a machine shows its gym weight. Free: the one quiet Pro note. A deload week: "Deload week — recovery, not a verdict."
- **Goals** this workout moved ("82% → 85%", "Goal reached").
- **Actions:** Make a progress card, Edit workout, Share workout, and Done (to Today).

The new-best-set card on `p3t-summary-*` arrives with the Spotlight pull request, which adds best-set detection (OD-6 rule 2).

### 9.9 Accessibility and motion

- Every control is at least 44 pt; the steppers, the chip and Log set have spoken names that include their step or value.
- The card is a VoiceOver container with Previous and Next exercise actions; the pager reads "Exercise 1 of 4".
- Swipe follows the finger and settles in 280 ms (`emphasis`); Reduce Motion crossfades. Number changes are instant.
- Haptics: set logged (light), step chip choice and page snap (selection), failed save (warning), finish (success): the shipped categories.

### 9.10 User guidance

Decided by `overload-onboarding`. The workout has no tour step whose words change, and the tour anchors stay. There is no What's New entry until 2.0 ships as a whole (A5).

## 10. Progress Spotlight (A3 Spotlight pull request, OVE-349)

References:

- **Pro:** `p3t-todayScroll-*`.
- **Free:** `p3e-freeToday-*`.
- **Desktop:** `p3w-dToday-*`, the right column.

Binding rules: OD-6, option A (one featured lift, no swipe, no rotation), and phase-3-architecture §10.

**Deviation from the boards:** the boards show page dots under the card. They belong to option B, which the owner didn't choose, so the card has no dots.

### 10.1 Place

- **Phone:** Today has a **PROGRESS** section label with "All exercises ›" on the right. It opens History → Exercises once A4 builds it (phase-3-architecture §4); until then it opens Plan → Training resources → Exercises, where each exercise opens its history. It sits under the workout card (or the rest-day card) and above Goals.
- **Desktop web:** the top of the right column.
- **When the section is absent:** an account with no finished workout that has a logged set has no Progress section at all. That is the thinnest state, and it needs no empty card.

### 10.2 Choosing the lift (computed on the server, on read)

The lift comes from the first rule that has a candidate. Within a rule, ties go to the order in today's workout (rules 1 and 3) or in the last workout (rules 2 and 4).

| Rule | Candidate | Source line |
|---|---|---|
| 1 | A lift in today's planned workout whose call is Deload or Hold — trend flat | "In today's workout" |
| 2 | A lift whose best set was set in the last finished workout, beating an earlier best | "From your last workout" |
| 3 | A lift in today's planned workout whose call is Progress | "In today's workout" |
| 4 | The most recently trained lift (the first exercise with a set in the last finished workout) | "Last trained Dec 3" |

- **Free** uses rules 2 and 4 only. Rules 1 and 3 depend on the Pro call, so ranking by them would reveal it. The server never computes the call for a Free Spotlight.
- **Nothing is stored.** Best-set detection compares the last finished workout's best set with the best before it, using the same best-set rule as Exercise history's records.
- **Wing-It and added exercises** can win rule 2 or 4 (they are performances). They never win rules 1 or 3, because those need a call.

### 10.3 Card anatomy

The card is a `Card` with `topLight`. The whole card is **one link** to the lift's Exercise history.

```
PROGRESS SPOTLIGHT                      In today's workout
Barbell Bench Press
228 lb                                  [+18 lb since Oct 19]
Estimated 1RM
╭──────── sparkline (e1RM trend, last 8 points) ────────●
[↗ Progress]  Try 185 lb today (+5 lb)
8 reps on every set, 2 sessions running at Northside Strength
───────────────────────────────────────────────────────────
                                          Exercise history ›
```

- **Label row:** `label` "PROGRESS SPOTLIGHT" on the left; the source line on the right in `textSecondary`.
- **Lift name:** `title3`, up to two lines.
- **Value:** the estimated 1RM in `display` with a small "lb", over the caption "Estimated 1RM".
- **Change pill:** the latest trend value minus the first point in the window, with that point's date.
  - Up: the progress pair. Down: the deload pair. Within ±1 lb: neutral ("No change since Oct 19").
  - It always carries a sign, so it never depends on colour alone.
- **Sparkline:** the e1RM trend, at most the last 8 points, with no axes. Scheduled-deload points are drawn hollow and the latest point filled.
  - **Web:** Recharts, the one web chart library.
  - **iPhone:** `react-native-svg`, as `TrendChart` does.
- **Call line:** the shipped tag and recommendation exactly as the workout card shows them, with the reason line under it.
- **Footer:** "Exercise history ›" in `accentText`, on the right after a hairline.

### 10.4 States

| State | What changes |
|---|---|
| Progress | As above, with the Progress tag and suggestion. |
| Hold — trend flat | The Hold — trend flat tag. The pill is usually neutral. The call line is the hold sentence. |
| Deload (falling) | The Deload tag. The pill is negative in the deload pair. The call line is "Lower the weight today" with its reason. The falling trend is shown by the pill and the line; no new engine value is exposed. |
| New best set | The New best set tag in the record pair, above the name. The value is the set itself ("205 × 8") in `display`, over "Best set · Dec 3" and "Previous best 200 × 8 · Nov 21". The pill and sparkline are shown for Pro only. |
| Not enough history | The lift has one session. The name, then "Log it in one more session and its trend shows up here." No tag, pill or sparkline. |
| Bodyweight lift | The value is "Most reps 15", and the pill and sparkline use the reps trend. No e1RM. |
| **Free** (`p3e-freeToday-*`) | The name, the best set in `display` ("180 × 8") over "Best set · Dec 3", and one quiet locked line: "The e1RM trend and today's call are part of Pro." No pill, sparkline, e1RM or call. On iPhone there is no price and no link; the web uses its existing quiet Pro note. |
| Loading | A skeleton in the card's shape: the iPhone while it loads; the web streams it in a Suspense boundary. |
| Failed to load | The section shows one line, "Progress isn't available right now.", with Retry. The rest of Today is unaffected, and the card never appears empty. |

### 10.5 Accessibility

- **The card reads as one link with a full sentence**, for example:
  - "Progress spotlight: Barbell Bench Press, estimated 1RM 228 pounds, up 18 since October 19. Progress: try 185 pounds today. Opens exercise history."
  - Free: "Progress spotlight: Barbell Bench Press, best set 180 pounds for 8, December 3. Opens exercise history."
- **The sparkline** is hidden from assistive technology; the sentence carries its meaning.
- **Dynamic Type:** the name wraps, the value and caption stack, and the pill moves under the value at accessibility sizes.
- **Motion:** the latest point appears with no animation under Reduce Motion, and the card has no motion of its own otherwise.

### 10.6 Goal rings: one line at every text size

The owner asked that "86%" never breaks across lines or truncates.

- **The bug:** the iPhone `Ring` had a fixed 56-point box while its text followed Dynamic Type, so at large sizes the label truncated ("8…").
- **The fix:** the ring's size grows with the font scale, so the label always fits on one line.
  - The web ring already sets `whitespace-nowrap` and is sized in `rem`.
  - At accessibility sizes the goal card stacks the ring above its text (phase-3-architecture §10).

### 10.7 Client scope and capability

- **Client scope:** both clients, plus one additive mobile API read.
- **Capability:** the Spotlight itself is Free. The e1RM, the trend, the change and the call are `progression_insights` (Pro), and the server gates them; the client never decides.
