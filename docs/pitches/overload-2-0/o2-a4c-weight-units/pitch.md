# Weight Units (lb/kg) — pitch

> **Status (2026-12-07): draft for owner review (OVE-346).** Implementation waits for the upstream amendments named in the spec and for the UI preview (`preview.tsx`), which CLAUDE.md requires before a spec is final.

**Source:** owner requirement, 2026-12-07: "App-wide lb/kg preference — dedicated spec first. Cover canonical storage, API contracts, progression, gym weights and increments, set entry, history and records, goals and e1RM, Spotlight and cards, sharing and exports, web/mobile sync, precision and rounding. No silent mutation of stored values, no conversion drift. Unit-aware labels and increments. Backward compatible. Do not implement a display-only label swap."

**Folder:** `docs/pitches/overload-2-0/o2-a4c-weight-units/`, an Overload 2.0 slice, because the owner raised it in the 2.0 acceptance. The pitch roadmap needs a matching row; that is an upstream amendment the owner makes.

## Problem

Overload only speaks pounds. Every weight column is `*_lbs` (`logged_sets.weight_lbs`, `goals.target_weight_lbs`, `gym_exercise_baselines.weight_lbs`), every validator is `checkWeightLbs`, every stepper and engine step is in pounds, and about 60 user-visible strings on the web, the iPhone and the shared package print "lb", "lbs" or "pounds".

A lifter who trains in kilograms has two bad options today:

- convert every set in their head before typing it, which is slow and error-prone mid-set;
- type kilograms into a pound box, which silently corrupts their history, their e1RM trend, their goals and every call the engine makes.

A display-only label swap would make the second failure invisible. A kg-labelled box that stored 100 as 100 lb would show "100 kg" back, while the engine compared it against real pound history, the step chips moved in pound plates, and the export said `weight_lbs: 100`.

## Appetite

Six reviewable pull requests into `staging`, in order:

1. Shared units core (pure functions, types, constants).
2. Schema and write path (migration on overload-dev only, the unit-aware write modules, the preference).
3. Read path and API (unit-aware DTOs, suggestions, server text, export).
4. Web UI.
5. iPhone UI (JavaScript only, ships by staging OTA).
6. Guidance (release note, method note, runbook).

## In scope

- **A per-account preference**, lb or kg, stored on the profile like Appearance and time zone. It defaults to lb for every existing and new account. It is set in Settings on the web and the iPhone, and both clients follow it.
- **Canonical storage with the typed value kept.** A set or goal typed in kg keeps the exact kilograms the lifter typed, next to its canonical pound value. Nothing already stored is rewritten.
- **Unit-aware set entry:** the weight field's unit label, spoken label, validation limits, stepper steps and step chip on the inline set editor, the edit-set form and Edit workout.
- **Unit-aware display** everywhere a weight or e1RM appears: the workout, the summary, History, exercise history and records, the trend chart, goals, Today, the Spotlight (when it ships) and progress cards.
- **Unit-aware recommendations:** the Progress step and the scheduled-deload rounding step in kg.
- **Goals** typed in either unit and viewed in the other.
- **API:** additive fields for new apps. The `*Lbs` fields stay exactly as they are for installed app versions.
- **Export:** the existing JSON keys stay; the typed kg value and the preference are added.
- **Tests:** round-trip exactness, no mutation on a preference change, identical calls in either unit, legacy-client writes, isolation, and gating.

## Out of scope

- Stones, or per-exercise and per-gym units. One preference per account.
- Converting or "cleaning up" existing history. No backfill writes to `logged_sets` or `goals`.
- A CSV export. None exists today; the JSON export is the only format.
- Unit handling in plan import. It never persists a load, and it already preserves units as written and flags mixed units (`apps/web/src/lib/import/parse/shorthand.ts`).
- Share snapshots. They carry no weights (`packages/shared/src/sharing/snapshot.ts`), so nothing changes.
- The admin area. It shows no weights and stays unchanged.
- The landing page. Its illustrative "185 lb" figures are marketing copy, not account data.
- Snapping a stepper tap to the step grid. That would change shipped OD-13 behaviour in pounds.

## Client scope and capability

- **Client scope:** both clients, plus the API and a migration.
- **Capability:** Free. Units are part of capture and display, and capture is never gated. Pro results (calls, suggestions, the e1RM trend) stay behind their existing capabilities in both units.

## Definition of done

- A lifter can choose kg on either client. The other client shows kg on its next read.
- They type 100 kg and read 100 kg back. They switch to lb and see 220.46 lb. They switch back and see 100 kg. Nothing in `logged_sets` or `goals` was written by either switch.
- Steps, chips, labels, validation, suggestions and records read in kg.
- An installed 1.0.0 app keeps working unchanged, in pounds.
- The engine's calls, goal percentages, record identities and Spotlight choices are identical whichever unit is chosen.

## Rabbit holes

- **Re-deriving a typed value from a converted one.** kg hundredths are coarser than lb hundredths, so lb → kg → lb is not the identity (100.01 lb → 45.36 kg → 100.00 lb). An edit form prefilled with a converted value and saved unchanged must not rewrite the set.
- **Float equality in the engine.** The stall gate compares e1RM values with `===`. The engine must keep running on one canonical scale, never on values converted for display.
- **Server-built text in old apps.** A recommendation line such as "Try 190 lb today (+5 lb)" is built on the server. An installed app that knows nothing about kg must keep seeing pounds there.
- **Stored idempotent responses.** A replayed `Idempotency-Key` returns a response stored before this shipped, which has no new fields.

## No-gos

- No silent mutation of stored values, and no backfill rewrite of history.
- No stored tag, e1RM or other derived conclusion.
- No `LoggedSet` written outside `src/lib/logging/logged-sets.ts`.
- No baseline write outside its set's transaction.
- No second e1RM formula. No conversion constant outside the shared units module.
- No breaking change to `/api/mobile/v1`.
- No Production migration, deploy, OTA or build.

## Dependencies and sequencing

- It builds on the Overload 2.0 UI on `staging`: the A3 inline set editor and step chip (OD-13). The Spotlight is A3's third pull request; whichever of the two lands second makes the Spotlight unit-aware.
- Migration `9x` is reserved by A3b, so this pitch's migration takes the next free name (written here as `9y_weight_units`).
- Because of that migration order and the shared editor code, Weight Units goes to Production with or after Overload 2.0, unless the owner decides otherwise (spec Open Question 1).
