# Overload 2.0 · A4 — Supporting screens (pitch)

The owner's brief ([../program-brief.md](../program-brief.md), Phase A4: "History, Plan, Goals, Settings, Progress Cards and sharing") is the pitch. This page expands it from the brief and the approved [phase-3-architecture.md](../phase-3-architecture.md) (§3 navigation, §4 the feature-location map, §5 priorities 4 and 10, §7 privacy, §9 Free and Pro, §13 roadmap A4) and nothing else.

**Folder:** `docs/pitches/overload-2-0/o2-a4-supporting-screens/`. **Client scope:** both (web phone, tablet and desktop; iPhone). **Migrations:** none.

## 1. Problem

A1 to A3 gave both clients the Layered system, the five destinations, Today and the workout. The screens a lifter reaches from them still look and behave like the pre-2.0 app:

- **History** has List and Calendar, but no **Exercises** segment. Records and trends for a lift are reached through several different stacks (architecture §4, "Exercise records and trend"); on iPhone the History tab cannot open them at all. The A3 Spotlight's "All exercises ›" link points at Plan → Training resources → Exercises only as a stand-in until A4 builds History → Exercises (A3 design §10.1).
- **The desktop canvas** is wider since A2, but History is still a single column; the architecture asks for a list and detail layout (§3.5, §5 item 10).
- **Plan** has its approved order since OVE-341 and the iPhone builder since A4b, but the Plan library, Training resources (Exercises, Gyms) and the web block pages still use older surfaces, and the two Plan entries the architecture adds (Change this week, Open a shared workout; §3.1, §4) are missing.
- **Goals** uses rings on Today, but the Goals destination itself still draws flat progress bars on both clients, not the Layered GoalCard list with one-line rings and calm reached cards.
- **Settings** is a long page on the web and an older list on iPhone, not the grouped list the boards draw (`p3s-settings-*`), and Plan & access / Plan & Billing are not the Layered plan cards (`p3e-access-*`, `p3e-dBilling-*`).
- **Progress cards and sharing** (Pitches 27, 27B, 27C, 28) work, but their screens predate Layered, and the architecture adds two ways in: from the workout summary and from a new best set (§4, "Progress cards").

## 2. Appetite

One slice, delivered as a few reviewable pull requests, one per destination (spec §15): History (with Exercises), Plan and Training resources, Goals, Settings with Plan & access, then progress cards and sharing, then the guidance ticket. It restyles real content. If it grows, cut desktop polish before any state, and never cut a Free/Pro or privacy state.

## 3. In scope

1. **History** on both clients: the Workouts · Calendar · Exercises segments (`p3p-history-*`; "List" becomes Workouts), the logged workout and Edit workout in Layered, and the desktop list and detail (`p3w-dHistory-*`).
2. **History → Exercises:** every lift the lifter has logged, searchable, most recent first (`p3p-historyEx-*`), and the exercise page (records tiles, Next time, the gym scope, the trend segments, sessions; `p3p-exercise-*`, Free `p3e-freeExercise-*`). It becomes the destination of the Spotlight's "All exercises ›".
3. **Plan:** restyle what A3 (OVE-341) and A4b have not: the web Plan library and block pages, Training resources (Exercises library, exercise detail, custom exercise forms, Gyms) on both clients, and the web plan import entry; add the architecture's Change this week and Open a shared workout entries. The A4b iPhone builder is not redone.
4. **Goals:** the Goals destination as GoalCards with one-line rings (`p3x-rings-*`), reached goals, the new and edit goal forms.
5. **Settings:** the grouped list (Account, Plan, App, Help, Your data, then Sign out; `p3s-settings-*`), and Plan & access (iPhone) / Plan & Billing (web) as Layered plan cards (`p3e-access-*`, `p3e-dBilling-*`, `p3e-entStates-*`).
6. **Progress cards:** the card composer and its entry points, including the two new ways in the architecture names (the workout summary and a new best set).
7. **Sharing:** the share sheets and pages for a template, a finished workout's structure and a block; links and codes; the You → Shared inbox, sent and links tabs; opening a shared code.
8. **User guidance:** tour anchors that move, and one What's New entry for the redesigned screens (A5 owns help articles).

## 4. Out of scope, and who owns it

| Not here | Owner |
|---|---|
| Help & Learning Center: the catalogue, search, articles, contextual help sheets, the public `/help`, the four tours, the 2.0 invitation | **A5** |
| Free/Pro parity audit, the fail-closed plan-check fallback, unified `/pricing` and `/settings/billing` lists, contrast, motion and keyboard verification across the app | **A6** |
| Your profile's counts, Highlights, Blocks and Workouts; Friends and friend profiles redesign | **B** |
| Opt-in visibility (Only me / Friends / Public), anything new shown to friends, a profile photo | **C** |
| Landing page, screenshots, OG image, BLIZZY clean-up | **D** |
| The iPhone plan builder (A4b) and the lb/kg preference (A4c, which adds the Units row this slice leaves room for) | **A4b**, **A4c** |
| Today, the workout, the summary, the Spotlight | **A3** (done) |
| Any change to the progression engine, entitlement rules, billing, Stripe, prices, the free-Pro period, sharing rules or the data model | Not in Overload 2.0 Phase A |

## 5. Capability gating (unchanged; the server decides)

| Feature | Gate |
|---|---|
| History: Workouts, Calendar, a logged workout, Edit workout | Free |
| History → Exercises list (lifts, best set, last date, gym weight, New best set) | Free |
| Exercise page: best set, heaviest weight, most reps, the reps trend, sessions | Free |
| Exercise page: best e1RM and the e1RM and weight trends | Pro, `e1rm_trends` |
| Exercise page: rep records and the call each session led to | Pro, `exercise_history_intelligence` |
| Exercise page: Next time (call, evidence, weight to try) | Pro, `progression_insights` |
| Plan, Plan library, Exercises, Gyms, the builder | Free |
| Plan import (web only) | Pro, `plan_import`, behind its own kill switch |
| Goals | Free |
| Settings, Plan & access / Plan & Billing (read-only on iPhone; no price or purchase link there) | Free |
| Progress cards, sharing, the Shared inbox | Free |

A Free account never receives a Pro result, and every locked state is the one quiet note (web adds "Explore Pro"; iPhone has no link or price).

## 6. No-gos

- No new feature, field or data exposure because a board draws it. Sharing keeps every rule: a shared workout is structure only (exercise identities, order and set counts; rep ranges for templates), never weights, reps, RIR, dates, gyms or records.
- No stored derived value, no second formula, no new engine output.
- No migration. A screen that would need one stops the slice.
- No purchase link, price or checkout on iPhone.
- No Production.
