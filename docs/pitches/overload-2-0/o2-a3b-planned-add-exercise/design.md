# Overload 2.0 · A3b — Add an exercise to a planned workout (design)

Builds on the A3 workout design ([../o2-a3-today-workout/design.md](../o2-a3-today-workout/design.md)) and its approved references (`p3w-workout-*`, `p3w-all-exercises-*`). It adds no new screen: it reuses the Wing-It Add exercise picker and the open-ended exercise card that already ship on both clients.

## 1. Where Add exercise appears

| Place | Planned workout, in progress | Planned workout, finished | Wing-It |
|---|---|---|---|
| Action row (Swap · Correct · Didn't do · **Add exercise**) | Enabled. It opens the picker. | Not shown. A finished workout has no action row. | Unchanged |
| All exercises sheet, under the list | An **Add exercise** row (circle-plus) | Not shown | Unchanged |
| Edit workout (History → workout → Edit) | — | An **Add exercise** row under the exercises, as on Wing-It (OVE-320) | Unchanged |

Add exercise is the fourth action in the row on every workout, so the row never jumps (RD-A3-15). While a set is saving, it is disabled like the others.

## 2. The picker

It is the shipped Add exercise picker (web `/log/{id}/add`, iPhone `workout/{id}/add`):
- the muscle-group filter, defaulting to All;
- favorites first;
- search.

An exercise already in the workout reads "In this workout". Choosing it goes to its card, and nothing is added. Choosing a new one adds it at the end and opens its card.

The title is "Add exercise". The subtitle on a planned workout is: "Added to this workout only. Your plan stays the same."

## 3. The added exercise's card

It is the open-ended card that Wing-It uses:
- set rows numbered 1, 2, 3… with **+ Add set**;
- no target line, no recommendation, no progression tag (there is no plan to measure against);
- "Last time" when there is history.

Above the exercise name sits an **Added** tag (neutral tone, words, never color alone). Its VoiceOver name is "Added to this workout".

Actions on an added card:
- **Swap** is disabled, with the reason "Remove it and add the one you're doing instead" (the shipped Wing-It rule).
- **Correct** works after the first set, as everywhere.
- **Didn't do** reads **Remove** before the first set (as on Wing-It), and takes the card out of the workout.
- **Add exercise** works as above.

## 4. Up next, end of workout, and finishing

- An added exercise is part of the workout's list. Up next and the end-of-workout note (RD-A3-22) count it like any other card.
- Finish keeps its confirmation.
- An added card left with no sets is marked not done when the workout finishes, and it doesn't appear in the summary or History.

## 5. Summary and History

The summary and the History workout show an added exercise in its place, with the **Added** tag and its sets. The day's state ("Complete") is unchanged. The History week row is unchanged. The Edit workout list shows the tag too.

## 6. States

| State | What the lifter sees |
|---|---|
| Adding | The picker row shows a spinner. A second tap does nothing; the server answers a repeat with the same card. |
| Offline or failed | An inline error on the picker ("Couldn't add it. Check your connection and try again."). Nothing is added. |
| Workout finished elsewhere | "This workout is finished. Change it from History." The picker closes. |
| Exercise archived meanwhile | "That exercise isn't available." |

## 7. Accessibility and motion

- Every target is at least 44 pt (iPhone) or 44 px (web).
- The tag is a word.
- After an add, focus moves to the new card's name.
- With Reduce Motion, the card appears without the slide.

## 8. Words

- Action: "Add exercise".
- Picker subtitle (planned): "Added to this workout only. Your plan stays the same."
- Tag: "Added". Spoken: "Added to this workout".
- Remove confirmation: none. Before any set, Remove is undoable by adding the exercise again.
