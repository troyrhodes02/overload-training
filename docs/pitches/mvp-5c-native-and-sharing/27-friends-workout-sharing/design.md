# Friends & Workout Sharing — Design Document

**Version:** 1.0
**Pitch Source:** Overload — Pitch 27: Friends & Workout Sharing (`pitch.md`)
**Focus:** Send a workout to a friend as a private link or code. A template becomes the friend's own copy in their plan; a finished workout's structure becomes the friend's own workout to log, with every number left for them to enter.

## 1. Vision

Two friends finish a session together. One taps Share, sends a link, and the other has the same exercises ready to log their own numbers in seconds. Or a lifter sends a leg day they like, and the friend adds it to their own plan. Nothing about either account becomes visible to the other: what travels is a small, frozen description of a workout, nothing more.

**North star:** *a workout travels; a training history never does.*

## 2. Design principles

### 1. Say exactly what is shared

Every share surface names its kind in words: "Workout template" (exercises, sets, and rep ranges) or "Workout structure" (exercises and set counts). The structure share always says the numbers are not included: "Your weights, reps, and RIR aren't shared."

### 2. The recipient decides

Opening a link changes nothing. The recipient sees the workout, then picks one explicit action, **Add to my plan** or **Record my workout**, and confirms where it goes (block and day; date and gym). There is no default destination and no automatic import.

### 3. Nothing pretends to be done

A recorded workout starts in progress with empty rows. It is complete only when the recipient logs their own sets and finishes it. Empty fields are never filled with zeros, placeholders that look like values, or the sender's numbers.

### 4. A copy is a copy

After import, the recipient's session or workout is theirs, editable like anything they built. The sender can stop sharing; that never touches a copy already taken. No screen implies the two are linked.

### 5. Quiet and private

No sender name, avatar, or profile. A share says "Shared workout", not "from Alex". No counts of who opened or imported a link. No feed, no list of other people.

## 3. Visual language

> All styling inherits from Overload's Tailwind and shadcn/ui theme (web) and the native tokens in `packages/shared/src/design/tokens.ts` (iPhone). This design doc only defines feature-specific usage.

| Token | Usage |
| --- | --- |
| `card`, `border` | Share dialog, preview card, import form card |
| `foreground` | Workout title, exercise names |
| `muted-foreground` | Kind line, set-count line, explanations, the code's group separators |
| `primary` | The single primary action on each surface (Copy link, Add to my plan, Record my workout) |
| `destructive` | Stop sharing only |
| font-mono, tabular numerals | The share code (`7K3Q-MZ8D-…`) |

A share-kind chip uses the neutral secondary chip on both clients: "Template" or "Structure". No status colors (those stay reserved for progression).

## 4. Information architecture

```text
Sender
  Plan → Session ──[Share]──────────────┐
  History → Finished workout ─[Share workout structure]─┐
                                        ▼               ▼
                                  Share dialog / sheet (link, code, Copy, Share…, Stop sharing)
  Settings (web) / More (iPhone) → Shared workouts (live links, Stop sharing)

Recipient
  Link /share/<code> (web) · overload-dev://share/<code> (app) · code entry
        ▼
  Sign in (if needed) → back to the share
        ▼
  Share preview ──[Add to my plan]──→ block + day → the new session (plan)
                ──[Record my workout]─→ date + gym → the prepared workout (runner)
```

## 5. Surfaces affected

| Surface | Client | Change |
| --- | --- | --- |
| Plan session page / iPhone session screen | both | adds Share |
| Logged workout detail (finished) | both | adds Share workout structure |
| Share dialog (web) / Share screen (iPhone) | both | new |
| `/share/<code>` page / iPhone share route | both | new: preview, both import forms |
| Open a shared workout (code entry) | both | new: web `/share`, iPhone More row |
| Shared workouts list | both | new: Settings section (web), More screen (iPhone) |
| Login | web | returns to the share after sign-in |
| Workout runner (Wing-It card) | both | shows the prepared number of empty set rows |

## 6. Screen specifications

### Screen 1: Share dialog (web) — S1

**Trigger.** "Share" (outline button, `Share2` icon) in the session page header; "Share workout structure" on a finished workout's detail page, under the summary.

```text
┌─────────────────────────────────────────────┐
│ Share this workout                       ✕  │
│ [Template]  Push Day 1                      │
│ 5 exercises · sets and rep ranges           │
│                                             │
│ Link                                        │
│ ┌─────────────────────────────────┐ [Copy] │
│ │ https://…/share/7K3QMZ8D…       │        │
│ └─────────────────────────────────┘        │
│ Code   7K3Q-MZ8D-XW2P-4RTB-9HJC   [Copy]   │
│                                             │
│ Anyone you send this to can preview the     │
│ workout and add their own copy. They can't  │
│ see your plan, history, or numbers. The     │
│ link works for 30 days.                     │
│                                             │
│ Stop sharing            [Done]              │
└─────────────────────────────────────────────┘
```

- Structure variant: chip "Structure", line "5 exercises · set counts only", and the explanation begins "Your weights, reps, and RIR aren't shared."
- Copy → the button reads "Copied" for 2 s with `aria-live="polite"`. No toast.
- Stop sharing (ghost, destructive text) → confirm inline: "Stop sharing this link? People who already added it keep their copy." [Stop sharing] [Keep]. After: the dialog says "This link no longer works." with Done.
- Sharing the same workout again opens the same link, updated to the workout as it is now, with 30 more days.
- States: creating (button spinner, dialog opens when ready); failure (inline error in the page: "Couldn't create a link. Nothing was shared."); not eligible (a finished workout with no saved set has no Share action; an empty session shows Share disabled with the hint "Add an exercise to share this workout").

### Screen 2: Share preview and import (web) — S2, `/share/<code>`

```text
┌──────────────────────────────────────────────┐
│ SHARED WORKOUT                               │
│ Push Day 1                     [Template]    │
│ Someone shared this workout template.        │
│ ┌──────────────────────────────────────────┐ │
│ │ 1  Barbell Bench Press     3 × 6–8       │ │
│ │ 2  Incline DB Press        3 × 8–12      │ │
│ │ 3  Cable Fly · Custom      2 × 12–15     │ │
│ │ …                                        │ │
│ └──────────────────────────────────────────┘ │
│ ┌ Add to my plan ──────────────────────────┐ │
│ │ Adds an independent copy to a block you  │ │
│ │ choose. Nothing in your plan is replaced.│ │
│ │ Block [ Block B (active)        ▾ ]      │ │
│ │ Day   [ Not on the schedule     ▾ ]      │ │
│ │                [Add to my plan]          │ │
│ └──────────────────────────────────────────┘ │
└──────────────────────────────────────────────┘
```

- **Template:** rows show `sets × min–max` (or `sets × n` when min = max). Custom exercises carry a "Custom" badge and the note "Custom exercises are added to your library." Block options: the account's draft and active blocks, then "A new draft block". Day options: the block's free weekdays plus "Not on the schedule" (the default). Occupied days are listed disabled with the occupant ("Monday — Upper A"). Submit → redirect to the new session's page with the notice "Added to Block B."
- **Structure:** heading line "Someone shared the structure of a workout they did." Rows show "3 sets" (no reps). The card below is **Record my workout**: "Logs a new workout in your account with these exercises. Every weight, rep, and RIR starts empty — you enter your own." Fields: Date (date input, today by default, at most 14 days back, never in the future) and Gym (the account's active gyms; none → "Add a gym first" link to Gyms, submit disabled). Submit → the workout runner for the prepared workout.
- **Own share:** a muted line "You shared this workout." Both actions stay available.
- **States:** invalid code → `EmptyState` "This link isn't valid. Check the link or code." with "Open a shared workout"; revoked or expired → "This shared workout is no longer available."; library exercise no longer available → that row shows "Not available" and import is disabled with the reason; conflict while recording (another workout in progress with saved sets) → inline alert naming it, with "Resume <name>"; the share changed since it was opened → inline alert "This shared workout was updated. Review it and try again." and the page refreshes.
- Signed out → `/login?next=/share/<code>` → after sign-in, back to S2.

### Screen 3: Open a shared workout (web) — S3, `/share`

One card: "Open a shared workout", a text field "Link or code", and Open. Invalid input → field error "Enter a share link or a 20-character code." Linked from the Plan page header ("Open a shared workout", ghost) and from S2 error states.

### Screen 4: Shared workouts (web) — S4, a Settings section

Under "Shared workouts": "Links you've shared. Anyone with a link can add their own copy until it expires or you stop sharing." Rows: title, kind chip, "Expires Dec 28", and Copy link and Stop sharing (with the same inline confirm). Empty: "You haven't shared any workouts." No counts of opens or imports.

### Screen 5: The prepared workout (runner, both clients)

The existing Wing-It runner: title "Wing-It workout", the date line when it isn't today ("Logging for Tue, Nov 25"), and each shared exercise as an open-ended card whose rows show the shared number of empty set rows (Set 1, Set 2, Set 3), the first one active. After the prepared rows are saved, one more open row appears, as in any Wing-It card. Exercises can still be added or removed. Finish works as for Wing-It (at least one saved set); exercises left with no set are recorded as not done.

## 7. Navigation flows

1. Sender, web: session page → Share → S1 → Copy → Done.
2. Recipient, web, signed out: link → login → S2 → Add to my plan → session page.
3. Recipient, iPhone: More → Open a shared workout → paste → M3 → Record my workout → M4 → runner.
4. Deep link on iPhone (Overload Dev): `overload-dev://share/<code>` → M3 (signed out: sign in, then M3).
5. Sender, iPhone: session screen or finished workout → Share → M1 → Share… (system sheet) or Stop sharing.

## 8. Interaction specifications

- Keyboard (web): the dialog traps focus (Radix Dialog), Escape closes it, Copy buttons are real buttons; the forms are native selects and inputs with labels; every action is reachable by Tab.
- Notifications: none beyond inline states; copy feedback is an in-place label change.
- Destructive: Stop sharing only, always confirmed, and it never affects copies.
- Retries: every submit disables while pending; a repeated submit returns the first result (template: the same new session; structure: the same prepared workout).

## 9. Responsive behavior

| Breakpoint | Behavior |
| --- | --- |
| base | S2 single column: header, exercise list, the action card; dialog is full-width with the link field above its Copy button |
| `md`+ | S2 content width `max-w-2xl`; dialog `max-w-lg` with Copy beside the field |

## 10. Component inventory

| Component | Client | New / reused |
| --- | --- | --- |
| `ShareWorkoutButton` + `ShareDialog` | web | new (shadcn Dialog, Button, Input) |
| `SharedWorkoutPreview` (exercise list) | web | new |
| `AddToPlanForm`, `RecordWorkoutForm` | web | new (native `<select>` styled like the app's selects, date input) |
| `SharedWorkoutsSection` | web | new |
| Wing-It card with prepared rows | both | reused, rows from the server |
| `ShareScreen` (M1), `SharedWorkoutScreen` (M3), `RecordSharedScreen` / `AddSharedScreen` (M4) | native | new, from `FormScreen`, `Surface`, `GroupedList`, `Button`, `Banner`, `StateView` |
| System share sheet | native | React Native `Share` (no new dependency) |

## 11. Accessibility, privacy, and data sensitivity

- The kind is always in words (chip text and the heading line), never color or icon alone.
- The code is spoken in groups ("7 K 3 Q, M Z 8 D, …") via an accessible label; it is selectable text on the iPhone.
- Copy and Stop sharing results are announced (`aria-live`; native `AccessibilityInfo.announceForAccessibility`).
- Errors are announced (`role="alert"`; native `accessibilityLiveRegion` / announcement).
- Touch targets ≥ 44 pt; Dynamic Type scales every text; rows wrap rather than truncate exercise names.
- Privacy: a preview shows only the snapshot (title, exercise names, muscle, sets, rep ranges). It never shows the sender's name, date, gym, weights, reps, RIR, records, or recommendations. The sender never sees who opened or imported a link.

## 12. Out of scope

Friends lists, requests, profiles, feeds, comments, reactions, messages, leaderboards, live or shared editing, the sender's numbers in any form, contacts, notifications, progress cards, Universal Links (they need a native entitlement; the app scheme is used instead), and a share dashboard beyond the short list.

## 13. User guidance

- **Tour.** No new step: Share sits on screens the tour already introduces, and the native tour is unchanged.
- **Release note (proposed).** Title "Share a workout with a friend". Body: "Share a session from your plan, or the structure of a workout you finished, as a private link or code. Your friend adds their own copy or logs their own numbers. Your weights, reps, and history are never shared, and you can stop sharing a link at any time." Not significant. Re-dated and worded for its clients at the Production release.

## 14. Plan placement and client scope

**Plan placement: Free.** Sharing and importing are capture-side features; no capability check and no Pro note.

| Surface | Shared logic | API | Web UI | Mobile UI |
| --- | --- | --- | --- | --- |
| Create / list / revoke | code format and parsing, copy, limits | `POST/GET /shares`, `DELETE /shares/{id}` | S1, S4 | M1, M5 |
| Preview | snapshot shape and validation, row text | `GET /shared/{code}` | S2 | M3 |
| Add to my plan | — | `POST /shared/{code}/plan` | S2 form | M4a |
| Record my workout | date window | `POST /shared/{code}/workout` | S2 form → runner | M4b → runner |
| Prepared rows | — | additive card field | runner | runner |

## 15. Mobile design (the native visual contract)

### M1 Share screen (modal)

Pushed as a modal from the session screen header ("Share", `square.and.arrow.up`) or the finished workout's "Share workout structure" row.

```text
┌──────────────────────────────────┐
│ Cancel          Share workout    │
│ [Structure]                      │
│ Wing-It workout                  │
│ 4 exercises · set counts only    │
│ ┌──────────────────────────────┐ │
│ │ Your weights, reps, and RIR  │ │
│ │ aren't shared. Your friend   │ │
│ │ logs their own numbers.      │ │
│ └──────────────────────────────┘ │
│ CODE                             │
│ 7K3Q-MZ8D-XW2P-4RTB-9HJC         │  selectable, mono, large
│ Works for 30 days.               │
│ [   Share link…   ]  primary     │  → system share sheet
│ [ Stop sharing ]     destructive │
└──────────────────────────────────┘
```

- The link is created when the screen opens (spinner, then content). The system share sheet carries the message "Here's a workout from Overload: <url> (code <code>)"; Copy is in the sheet.
- Stop sharing → system alert "Stop sharing this link?" / "People who already added it keep their copy." → the screen shows "This link no longer works."
- Failure → `StateView` "Couldn't create a link." with Retry.

### M3 Shared workout (preview)

Route `share/[code]`, reached from the deep link, the code entry, or a pasted link. Stack screen titled "Shared workout".

- Header: kind chip, the title, and the heading line from S2.
- A `GroupedList` of exercises: name (wraps), a second line "Chest · Custom" when custom, and the trailing value "3 × 6–8" (template) or "3 sets" (structure).
- Bottom: one primary `Button`, **Add to my plan** (template) or **Record my workout** (structure), above the explanation text. Own share: a muted line.
- States: loading skeleton; invalid code and unavailable share as `StateView`s with S2's words and "Open a shared workout"; signed out → the sign-in stack, then back here.

### M4a Add to my plan (form screen)

`FormScreen` titled "Add to my plan": section "Block" (a `GroupedList` with check accessory: each draft and active block, then "A new draft block"), section "Day" (check list: "Not on the schedule" first, then free weekdays; occupied days are shown disabled with the occupant). Primary "Add to my plan". Success → a notice "Added to Block B." and the plan tab's session screen for the new session.

### M4b Record my workout (form screen)

`FormScreen` titled "Record my workout": the explanation line, section "Date" (check list: "Today, Nov 28", "Yesterday, Nov 27", then each earlier day by weekday and date back to 14 days; no date picker, which would need a native module and a new build), section "Gym" (check list of active gyms; none → `Banner` "Add a gym first" with a button to New gym). Primary "Record my workout" → replaces the screen with the workout runner. Conflict → system alert naming the workout with "Resume <name>" first (the Wing-It pattern).

### M5 Shared workouts (More)

More gains a "Sharing" group: "Open a shared workout" (code entry) and "Shared workouts" (list). The list shows each live link: title, kind, "Expires Dec 28"; tapping a row offers "Share link…" (the system sheet) and Stop sharing (alert-confirmed). Empty: "You haven't shared any workouts."

**Patterns.** Modal for creating (a short task with a clear end), push for preview and forms, system share sheet for sending, system alerts for confirmation, check lists for choice (no custom pickers).

**States, Dynamic Type, appearance, VoiceOver.** Every screen has loading, error, and unreachable states from the shared components. Text scales fully; the code wraps at a group boundary. Tokens only, in light and dark. Each exercise row is one VoiceOver element ("Barbell Bench Press, 3 sets of 6 to 8 reps"); the code row reads in groups; check rows announce "selected".

**Differences from the web.** The share sheet replaces separate Copy buttons; the date is a short list rather than a date input; the live-links list lives in More rather than Settings.
