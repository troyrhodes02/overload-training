# Overload 2.0 · A3 — Runbook (owner)

Nothing here touches Production.

## A3a Today

### 1. Staging web

On an account with an active block, check these at phone width and on desktop, in both appearances.

**Order.** The mark and the date, the greeting, the Strength Block card, the workout card, then (on desktop, at the right) Goals and Recent.

**Block card:**

- the block's name and "Week N of M";
- seven days, with today solid blue;
- tap a day to preview it;
- the week segments, with deload weeks in amber;
- the Deload tag with the next deload week and its date.

**Workout card:**

- the gym;
- the session name;
- the set ring ("4 of 12");
- each lift's call (Pro), or the plain list (Free);
- Start or Resume;
- under it, Swap day · Skip workout · Wing-It. Each still asks before it changes anything.

**Goals.** Up to three goals with their rings, or "No active goals. Set one ›".

**Recent.** The last four finished workouts. Each opens its workout.

### 2. iPhone (staging OTA on the A1 development build 0.1.0 (4))

Check the same order and pieces. Then:

- **Swap day:** opens the day picker.
- **Skip workout:** asks first.
- **Wing-It:** starts as it did before.
- **Goals:** tap a goal; it opens on the Goals tab.
- **Recent:** tap a row; it opens the workout in History.

This has not been checked on a real device.

## A3 workout — the workout screen and the web summary

### 3. Staging web

Start a planned workout on an account with an active block. Check at phone width and on desktop, in both appearances.

**Header:** Back, the session name, "gym · date", and Finish. Finish asks first, then opens the summary.

**Pager:**

- the dots and "Exercise 1 of N";
- All exercises (each exercise's target and state; tap to jump);
- from tablet width, the ‹ › buttons;
- ← → move between exercises when the cursor is not in a box;
- on a phone, swipe the card sideways. A swipe never starts in the set editor.

**Card:**

- the set ring ("1 of 3");
- the next-time call (Pro);
- "Last time";
- the saved sets (tap one to edit it);
- the current set ("SET 2 · NOW") and the later sets.

**Editor:**

- The weight starts from the offer, and the reps box is empty.
- − and + move the weight by the step. The chip (for example "± 10" on a machine) changes the step and never the value.
- - on empty reps starts at the bottom of the range.
- RIR is unchanged.

**Log set:**

- pinned at the bottom;
- reads "Log set 2 | 130 × 10";
- saves exactly that. History shows the same values.
- After the last planned set, it becomes "Next: …" or "Finish workout".

**Actions:**

- Swap / Correct / Didn't do (and Add exercise on Wing-It), always in that order.
- One that doesn't apply is greyed. Hover or the screen reader gives the reason.

**Summary:**

- the ring;
- "gym · date · N sets";
- Next time: the calls on Pro, or one Pro note on Free;
- goals;
- Make a progress card, Edit workout, Share, View in History, Done.

### 4. iPhone (staging OTA on the A1 development build 0.1.0 (4))

Check the same pieces. Then:

- **Swipe:** swipe between exercises, and check that it feels and settles right. With Reduce Motion on, it fades.
- **VoiceOver:** Previous and Next are actions on the exercise title.
- **Step chip:** opens the action sheet.
- **Log set:** the bar stays above the keyboard.
- **All exercises:** opens as a page sheet.
- **Summary:** the ring and the meta line.

None of this has been checked on a real device or a simulator.

## Device acceptance fixes (owner's iPhone, 2026-12-07)

### 5. iPhone (staging OTA on development build 0.1.0 (4))

Open Overload Dev on the staging channel (or Metro on this Mac), in dark appearance.

1. **Cards:** Today's block card, the missed-workout card, the Wing-It card and Plan's block card are one continuous surface: lighter at the top, darker at the bottom, with no patch, seam or square corner. Switch to light appearance: flat white cards.
2. **Workout swipe:** in a workout with three or more exercises, swipe left and right on the card body from the first exercise, a middle one and the last one. Each swipe moves one exercise; nothing leaves the workout. The header's back button returns to Today, and so does VoiceOver's two-finger scrub (escape). Typed weight and reps are still there when you come back to an exercise, and no swipe logs a set.
3. **Tabs:** switch between Today, History, Plan, Goals and You several times, also after leaving the app for a minute. The content stays put: no drop and float-up, no spinner. Pulling down on a tab still shows the spinner until it finishes; on You, a pull also brings in a new friend request.
4. **End of workout:** on the last exercise of a planned workout with sets still to log, Up next is gone and an "End of workout" card says which exercises are left. "Go back to an exercise" opens All exercises. Nothing finishes until you tap Finish workout and confirm. On the web (staging), the same card shows on the last exercise.
5. **Step labels:** the weight stepper's chip reads "± 5 ⌄" (or ± 10, ± 2.5) and the reps stepper "± 1", with nothing cut off. With VoiceOver, the chip says "Weight step, 5 pounds". Changing the step leaves the typed weight as it is.
6. **Plan:** Plan reads the block card, This week directly under it, Sessions, Training resources, then Plan Library near the bottom. The block card has a small "Share" action at its bottom right (VoiceOver: "Share block") that opens the share screen; there is no separate Share block row and no gap under the card. On the web (staging), /plan reads in the same order, with Share block inside the block card.
