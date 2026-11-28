# Pitch 26 — History Calendar

> Source: the owner's expanded pitch, Linear document "Pitch 26 — History Calendar" (Overload V1, created 2026-11-28). Copied here unchanged so the pitch folder holds every artifact.

**Project:** Overload V1
**Milestone:** MVP 5C — Features on Both Clients
**Type:** Feature
**Status:** Expanded — ready for the design and specification pipeline
**Appetite:** Medium (M)
**Clients:** Web + native iPhone
**Plan placement:** Free
**Depends on:** Pitch 4 — workout logging and history; uses the Wing-It sessions introduced by Pitch 25

---

## 1. The Problem

Overload already lets users review their training history, including workouts from earlier weeks and previous training blocks.

However, the existing History experience primarily organizes workouts in a chronological, week-at-a-glance format.

That is useful when someone knows roughly when a workout happened, but it is less convenient when they want to understand their training across an entire month.

A user may want to answer:

* Which days did I actually train this month?
* When did I last train?
* Did I train on that particular Tuesday?
* Which workouts were planned versus spontaneous?
* Did I skip a scheduled workout?
* What exercises did I do on a particular date?
* How did my training look across several weeks?

Answering these questions should not require repeatedly navigating backward through individual weeks.

The recent addition of Wing-It Workouts makes the distinction between planned and actual training even more valuable.

A person might have a scheduled Upper Body workout but complete an unrelated Wing-It session instead. Their calendar should reflect what actually happened without pretending that the planned workout was fulfilled.

**Overload needs a calendar-based way to see training history without changing or reinterpreting that history.**

---

## 2. Appetite

**Medium (M).**

Build a calendar view inside History for both web and native iPhone.

Reuse the existing account-scoped history, scheduling, and workout-detail capabilities.

The feature should focus on browsing and understanding training dates.

It must not become a new training planner, workout editor, consistency-scoring system, or workout scheduling engine.

The added complexity is justified by four interacting needs:

1. Showing multiple types of training days accurately.
2. Supporting historical navigation across months.
3. Opening the correct workout from a selected date.
4. Delivering equivalent, accessible experiences on web and iPhone.

Avoid expanding this into a large analytics dashboard.

---

## 3. Desired Outcome

Users can open History, switch to a calendar, and immediately see their workout activity across a month.

The calendar distinguishes relevant states:

* Completed planned workouts.
* Completed Wing-It workouts.
* Scheduled workout days.
* Explicitly skipped workout days.
* Days without relevant activity.

A user can select a date and see the training records belonging to that day.

If there is a logged workout, the user can open its normal workout details.

The existing chronological History view remains available.

Both views must agree about what happened.

### Core success scenario

A user who completed several planned workouts and two Wing-It workouts can navigate to an earlier month, identify those dates, and open each completed workout.

The same workouts must appear in the existing History list.

Nothing about the underlying workouts or schedules changes merely because the user opens the calendar.

---

## 4. Solution Shape

### 4.1 Add a Calendar View to History

Introduce a calendar-based view alongside the existing History experience.

Users should be able to move between the existing list and the new calendar without losing access to either.

The existing History view is not being replaced.

The calendar should fit naturally into the current History navigation on each client.

Web and iPhone should offer equivalent capability without requiring identical layouts.

### 4.2 Monthly Calendar

The primary calendar shows one month at a time.

Each date provides an easily understood indication of its training status.

Users can:

* View the current month.
* Navigate to previous months.
* Return to the current month.
* Select a date.
* View the activities associated with that date.
* Open completed workouts directly.

Historical navigation must support the user's complete retained workout history, not only their current mesocycle.

Do not introduce an arbitrary six-month or one-year cutoff.

### 4.3 Training-Day States

The calendar distinguishes the following concepts.

**Completed planned workout** — A planned workout was actually logged and completed.

**Completed Wing-It workout** — An independent unplanned workout was logged and completed.

**Scheduled workout** — A planned training session exists for the date and is not represented as completed merely because it was scheduled.

**Skipped workout** — A planned session was explicitly recorded as skipped under the existing workout rules.

**No workout activity** — No relevant historical or scheduled activity exists for the selected date.

The calendar must use the existing authoritative definitions of these states.

It must not invent a skip, completion, or missed-day status solely for display.

If the existing History system distinguishes additional states such as missed and unfinished, the design and specification should decide how to represent them truthfully without conflating them with skipped or completed sessions.

### 4.4 Multiple States on the Same Day

A date can contain more than one meaningful event.

For example: a user has Upper Body scheduled on Friday. Instead, they complete a Wing-It Leg Day.

The calendar must not incorrectly show Upper Body as completed.

Selecting Friday should allow the user to understand that:

* A Wing-It workout was completed.
* A separate planned Upper Body workout still existed.
* Those records are distinct.

Likewise, a user may complete multiple workouts on one date.

The calendar cannot assume one date equals one workout.

The presentation must provide access to every relevant logged session without discarding one or assigning an inaccurate combined status.

### 4.5 Select a Date

Tapping or clicking a date reveals its relevant activity.

For completed workouts, show enough identifying information for the user to choose the correct session. Examples of useful information include:

* Workout name or Wing-It label.
* Workout status.
* Associated gym, where relevant.
* Basic workout summary already supported by History.

The selected-date experience should remain concise.

Do not duplicate the full workout-detail screen inside the calendar.

### 4.6 Open Workout Details

Selecting a completed workout opens its existing History detail experience.

Preserve the information already available there, including exercises, logged sets, and relevant workout summary.

The calendar should be another route into the same authoritative workout records.

It must not introduce a separate detail model or a second version of workout history.

When the user navigates back, preserve the selected month and date where practical.

### 4.7 Existing List and Calendar Agreement

The current History list remains authoritative as an existing product experience.

If a workout appears in the list, the calendar must make it accessible on the correct date.

If a completed workout appears in the calendar, opening it should lead to the same workout the list would open.

Dates, statuses, and workout identities should not conflict.

History filtering or grouping must not silently hide legitimate completed sessions.

### 4.8 Wing-It Integration

Pitch 25 introduced unplanned sessions.

The calendar must recognize Wing-It as real logged training.

A completed Wing-It workout:

* Appears on the day it was performed.
* Is visually distinguishable from a planned workout.
* Opens the normal completed workout details.
* Remains independent of any scheduled workout on the same day.

The calendar must never rewrite a Wing-It workout into a planned session.

### 4.9 Historical and Scheduled Dates

History is primarily about what actually happened.

Scheduled information adds useful context, but should not overwhelm completed training.

The design should distinguish past activity from upcoming plans.

For dates with no workout history, it must be clear whether a marker represents a scheduled session, an explicit skip, or simply no recorded activity.

Do not infer that a blank calendar date represents a training failure.

### 4.10 Cross-Client Consistency

Both web and native iPhone must represent the same underlying account history.

A workout completed on the phone should appear on the web calendar.

A workout completed on the website should appear on the phone calendar.

A Wing-It session should retain its identity on both clients.

All data remains account-scoped and authoritative.

---

## 5. User Experience Requirements

### 5.1 Native iPhone

The calendar must be comfortable to use one-handed. Prioritize:

* Easy month navigation.
* Readable date cells.
* Clear selection state.
* Large enough touch targets.
* A compact activity summary.
* Simple access to completed workout details.
* Natural return navigation.

Do not require precise taps on tiny status dots to open a date. Selecting the date itself should be sufficient.

A dense calendar should not force the user to zoom or use awkward horizontal scrolling.

### 5.2 Website

The web calendar should work comfortably on desktop and smaller browser screens.

Use available screen space appropriately without introducing an unrelated dashboard redesign.

Users should be able to select dates, navigate months, and open workout details with mouse or keyboard.

### 5.3 Visual Meaning

Different workout states must be distinguishable.

A sensible starting point is to use a restrained combination of color and small indicators.

However, color must not be the only means of determining status.

Provide clear labels in the selected-date details and accessible descriptions for assistive technologies.

Avoid overwhelming the calendar with icons, numbers, or competing badges.

### 5.4 Empty States

Handle:

* An account with no workout history.
* A month with no recorded activity.
* A month with scheduled workouts but no completed sessions.
* A date with no relevant workout.
* An account that has completed only Wing-It workouts.

An empty calendar should not imply that the user has failed to train.

### 5.5 Accessibility

Preserve the established accessibility expectations for web and native mobile. Include:

* VoiceOver and screen reader descriptions.
* Dynamic Type.
* Adequate contrast.
* Keyboard navigation on web.
* Clear selected-day focus.
* Accessible month navigation.
* Reduced-motion support.
* Usability without interpreting color alone.

---

## 6. Accuracy and Data Integrity

This feature is a new view of existing training data. It is not a new source of truth.

* **Recorded workouts.** Use real logged workouts and their recorded dates. Do not create synthetic workout records to populate calendar cells.
* **Scheduled workouts.** Use existing schedule semantics. Do not assume that the absence of a completed workout means a scheduled session was skipped.
* **Explicit skips.** Only show a day as skipped where existing authoritative state supports that classification.
* **Time zones.** Use Overload's established account-time-zone and workout-date rules. Workouts logged late at night must not appear on different dates between web and mobile.
* **Multiple workouts.** Do not overwrite or hide a second session on the same date.
* **Old history.** Previous training blocks must remain available.
* **Account ownership.** Every calendar lookup must respect authenticated account ownership. No account may read another user's workouts, training schedule, or historical activity through calendar navigation.

---

## 7. Definition of Done

### Calendar functionality

* Users can access a calendar from History on web.
* Users can access the calendar from History on iPhone.
* Users can navigate between months.
* Users can reach all retained historical workout dates.
* Users can select a date and inspect its relevant activity.
* Users can open completed workouts from a selected date.

### Workout status accuracy

* Completed planned sessions are represented accurately.
* Completed Wing-It sessions are represented accurately.
* Scheduled sessions use existing schedule status.
* Explicit skips use existing skip status.
* A completed Wing-It workout does not falsely complete a separate planned workout.
* Multiple workouts on one date remain individually accessible.

### History consistency

* Every completed workout shown in the existing History list is accessible from the calendar.
* Completed workouts opened from the calendar match their existing History details.
* The calendar and History list agree about workout dates and identities.
* Earlier training blocks remain accessible.

### Cross-client quality

* Web and iPhone display consistent underlying history.
* The native calendar is comfortable for one-handed use.
* Calendar navigation and workout selection are accessible.
* Existing History functionality remains intact.

### Data protection

* Viewing the calendar does not mutate workouts, plans, or schedules.
* Account isolation continues to hold.
* No real LoggedSet is rewritten, detached, or deleted.
* Existing planned and Wing-It logging remain unaffected.

### Delivery

* Automated and independent review checks pass.
* Staging web verification passes.
* A compatible staging Expo update is published.
* Physical-iPhone acceptance is completed by the owner.
* Production release remains separately authorized.

These outcomes expand the roadmap's core requirement that every logged day be visible, openable, and consistent with the existing list.

---

## 8. Non-Goals

Pitch 26 does not include: creating workouts by tapping future dates; editing workout records directly from the calendar; rescheduling workouts by dragging calendar entries; building or modifying mesocycles; changing missed-workout calculations; new skip or attendance rules; workout reminders or push notifications; workout streaks; consistency scores; training adherence percentages; monthly performance dashboards; workout volume heatmaps; training recommendations; workout sharing; social activity calendars; syncing to Apple Calendar or Google Calendar; exporting calendar feeds; changing workout history or progression rules.

Those capabilities are outside this pitch, not hidden requirements.

---

## 9. Risks and Rabbit Holes

1. **Turning the calendar into a planner.** A visual calendar naturally invites drag-and-drop scheduling and future workout creation. Do not follow that path. This is a History calendar, not a replacement for Plan.
2. **Mixing scheduled and actual activity.** The most serious correctness risk is displaying planned training as though it happened. Preserve the distinction between scheduled, skipped, and completed.
3. **Oversimplifying multiple workouts.** A single colored dot cannot always capture the full meaning of a date. The design needs a clear way to reveal multiple entries without crowding the month view.
4. **Inferring missed workouts.** Do not create new missed-day logic inside the calendar. Use existing authoritative rules.
5. **Incorrect dates across time zones.** Date handling should remain consistent with established Overload behavior. Avoid web/mobile disagreement around midnight and historical dates.
6. **Large historical ranges.** The user must be able to reach old training history without loading every workout into memory at once or making month navigation unusably slow. The technical approach belongs in the design and specification stages.
7. **Visual overload.** A calendar filled with colors and symbols can become less useful than the existing list. Prioritize clarity.
8. **Unnecessary data changes.** This should primarily be a read-oriented feature. Avoid unnecessary migrations or new persisted status fields where the existing history model can support the experience.

---

## 10. Dependencies and Release Boundaries

* **Pitch 4 — Workout Logging and History** provides the authoritative completed-workout records and existing History behavior.
* **Pitch 25 — Wing-It Workouts** provides the unplanned workout identity and its integration into normal History. Pitch 26 must recognize that existing capability.
* **Native iPhone foundation** provides established native History navigation, workout details, authentication, and the versioned mobile API.

Before implementing Pitch 26, inspect the actual repository and determine whether Pitch 25's Production promotion has completed. Do not assume Production release merely because staging acceptance passed.

**Production TestFlight.** Overload 1.0.0 (2) has been approved for external beta testing. The owner's friends are beginning to use the approved Production app. Pitch 26 must not silently update their installed app. Development remains staging-only until the owner explicitly authorizes a separate release.

**Billing.** The temporary global free-Pro period remains active in Production, with Checkout disabled. Pitch 26 is a Free feature regardless of that temporary arrangement. Do not change billing, Stripe, complimentary membership grants, or account entitlements.

---

## 11. Open Questions for Design and Specification

These should be resolved using existing product conventions and source code, without changing the pitch's scope.

1. What is the most natural Calendar/List switch within the current web History experience?
2. How should that switch work within the native iPhone History screen?
3. What visual representations best distinguish completed planned, completed Wing-It, scheduled, and explicitly skipped activity?
4. How should multiple types of activity appear in a single date cell?
5. What information should appear immediately after selecting a date?
6. How should days with multiple completed sessions be presented?
7. How should an explicitly skipped scheduled workout and a completed Wing-It workout coexist on the same date?
8. How should the calendar represent an unfinished workout without implying it was completed?
9. Should upcoming scheduled dates appear in History, and if so, within what existing planning horizon?
10. How should historical dates and training blocks be navigated efficiently?
11. How should the selected date and month persist when moving between workout details and the calendar?
12. Which existing history and scheduling queries can be reused?
13. How can the design stay accessible when multiple statuses share a date?
14. What are the minimum physical-iPhone checks needed after automated verification?

Any change to the actual meaning of a workout status, scheduled day, skip, or missed workout is outside the authority of this pitch and must not be silently introduced during implementation.

---

## 12. Acceptance Scenarios

* **Scenario A — Completed workouts across a month.** A user opens History and switches to Calendar. They navigate to a month containing several completed workouts. Each logged day is identifiable. Selecting a date shows the correct completed workout, which opens the existing details. **Pass:** The calendar provides a usable month-level view of real training history.
* **Scenario B — Wing-It and a planned workout on the same date.** A user has a scheduled workout but completes Wing-It instead. They open the calendar and select that date. The calendar identifies the completed Wing-It workout without treating the scheduled workout as completed. **Pass:** Actual training and planned training remain independent.
* **Scenario C — Historical navigation.** A user navigates to an earlier month and selects a completed workout from a previous training block. The workout opens with its original exercises and logged sets. **Pass:** Calendar navigation is not limited to the active mesocycle.
* **Scenario D — Cross-client consistency.** The user completes a workout on one client and opens History Calendar on the other. The workout appears on the correct day and opens the same history. **Pass:** Web and native views agree.

Automated testing should cover the detailed state combinations and edge cases. Owner testing should remain focused and minimal.

---

## 13. Final Success Statement

**Pitch 26 is complete when Overload users can browse their complete training history through a clear monthly calendar on web and iPhone, distinguish planned and actual activity, and open any completed workout directly from its date.**

The existing History list remains available and agrees with the calendar.

Wing-It workouts appear correctly without changing scheduled workout status.

The experience is fast, accessible, Free, and usable one-handed on iPhone.

No workout data, scheduling rule, or progression calculation is changed merely to support the calendar.
