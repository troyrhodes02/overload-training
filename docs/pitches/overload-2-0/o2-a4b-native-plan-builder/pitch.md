# Overload 2.0 A4b — Native Plan Builder (Pitch)

> **Status (2026-12-08): approved by the owner (OVE-345).** The upstream amendments are made (CLAUDE.md, the PRD, the pitch and mobile roadmaps, the architecture docs and the `overload-cross-platform` skill). Implementation waits only for the UI preview (`preview.tsx`) and the spec reconciled with it.

**Proposed folder:** `docs/pitches/overload-2-0/o2-a4b-native-plan-builder/`
**Client scope:** both, plus API (the iPhone gets the builder; the web gets one shared rule fix and shared words, with no visible redesign).
**Capability:** Free (confirmed from the code, see §6).
**Owner requirement (2026-12-07):** "Create and edit plans on iPhone — its own pitch and spec. … Aim for core parity … Reuse domain logic; identify web-only gaps. Accessible Layered native UI. No plan generation or automatic prescription changes. Required before Production."

## 1. Problem

A lifter can train, log, correct, review history, set goals and activate a block on the iPhone, but cannot build or change the plan that drives all of it. Today the phone shows the plan read-only and sends the lifter to the web:

- `apps/mobile/src/plan/BlockScreen.tsx` offers "Edit on the web" on a draft, and `library-model.ts` says "N items to finish on the web".
- `apps/mobile/src/plan/PlanScreen.tsx` says "Edit this plan on the web" and "Open Plan on the web".
- `PLAN_LIBRARY_COPY.empty` (`packages/shared/src/plan/library.ts`) reads "No blocks yet. Build one on the web…".

So a new iPhone-only lifter cannot start training at all without a browser, and an existing lifter cannot fix a rep range, swap a planned exercise, or add a workout between sessions at the gym. That blocks a phone-first Production release.

The mobile API exposes only three plan writes today, all from Pitch 27C: activate, duplicate, and archive a draft (`apps/web/src/app/api/mobile/v1/mesocycles/[mesocycleId]/{activate,duplicate,archive}/route.ts`). Every other builder write is a web server action in `apps/web/src/app/(app)/plan/actions.ts`.

## 2. Appetite

Medium-large: three reviewable PRs (API, native edit, native create and lifecycle) plus a guidance ticket. No migration. No new native module. If it grows past that, cut the named-weekday offer and the planned-cardio editor first. Never cut the active-block rules or isolation coverage.

## 3. Solution outline

1. **API (additive within v1).** About fifteen thin route adapters over the existing plan write modules (`apps/web/src/lib/plan/mesocycles.ts`, `sessions.ts`, `cardio.ts`). They cover creating a draft, editing details, sessions (add, rename, set day, duplicate, remove), planned exercises (add, edit sets and reps, replace, remove, reorder), and planned cardio. Creates and removes carry an `Idempotency-Key`. Edits are absolute values. The web's relative "move up or down" is replaced on the phone by one new **absolute** reorder operation. That is the write the mobile roadmap called "relative and unsafe to retry".
2. **One domain fix, on both clients.** On an active block, adding or duplicating a session onto an occupied day with "replace" today moves the occupant off its weekday. CLAUDE.md forbids changing a session's weekday on an active block. The server will refuse it, as it already refuses moving a session.
3. **Native editing.** The existing Block screen and Session screen become editors for drafts and the active block, and stay read-only for archived blocks. Changes made here: details, the week and its sessions, a session's exercises with sets and rep targets, planned cardio per day, and the readiness checklist with a route to each fix.
4. **Native create and lifecycle.** New block (name, structure preset, length, deload cadence) from the Plan Library and the empty Plan tab. The 27C activate, duplicate, use-again and archive-draft actions stay, without their "on the web" copy.

## 4. Rabbit holes

- **Drag-and-drop reordering.** No drag-list library is installed, and a hand-built one over gesture-handler is a project of its own. Use Move up and Move down in a reorder mode, plus VoiceOver actions, sending the absolute order.
- **A native date picker.** No date-picker module is installed, and adding one needs a new native build. Use the 27C start-date choices (`startDateOptions`): today, the next six days, the block's own date, or no date on a draft.
- **Clone forward as a third copy action.** 27C made Duplicate (any block) and Use again (archived) the copy paths. Clone forward is Duplicate plus a details edit plus a start date chosen at activation, so the phone does not get a separate clone flow.
- **Live sync between phone and web.** Edits are serialized by the mesocycle row lock. The phone refetches on focus. A stale reorder is refused as a conflict. There is no realtime layer (CLAUDE.md).
- **Returning full plan bodies from writes.** Keyed replays would serve stale bodies. Writes return ids, and the app refetches.

## 5. No-gos

- No program or mesocycle generation. Presets stay structure only (`PRESET_STRUCTURES`, named empty sessions).
- No automatic prescription changes. A planned exercise starts with empty sets and reps (web spec D50). Nothing the engine computes ever writes to the plan, and no default sets or reps are suggested.
- No plan import on the phone. It stays web-only (CLAUDE.md; mobile roadmap).
- No billing, pricing or purchase link.
- No archive of the active block. A block leaves Active only when another is activated (27C RD-6).
- No reactivating or editing an archived block. Archived is read-only; Use again makes a new draft.
- No change to logged history, goals or gym baselines from any plan write. The plan modules already guarantee this.
- No new migration, table or column.

## 6. Capability gate

Plan building is **Free**. The web builder actions call `requireAccount()` and the plan modules, with no `requireCapability`. The only capability check under `/plan` is `plan_import` in `apps/web/src/app/(app)/plan/import/actions.ts`. CLAUDE.md: "Capture is free and interpretation is paid." Every new endpoint is Free and calls no progression reader.

## 7. Client scope

| Layer | What changes |
|---|---|
| Shared (`packages/shared`) | Request and response contracts. The builder's words moved into one shared module. A pure order helper. Existing parsers reused unchanged. |
| Server (`apps/web/src/lib`) | One new absolute reorder function in `plan/sessions.ts`. The active-block displacement refusal. New thin adapters in `lib/api/mobile/plan-builder.ts`. |
| Mobile API | About fifteen new route methods under `/api/mobile/v1/mesocycles/...`, registry and isolation cases. |
| Web UI | No new screens. The server's new refusal shows in the existing dialogs. Literal strings move to the shared copy, with no visible change. |
| iPhone UI | New block; editable Block and Session screens; exercise picker in plan mode; sets-and-reps and cardio forms; readiness checklist. |

## 8. Dependencies and sequencing

- Builds on A1 (Layered primitives), A2 (navigation), and the Plan hierarchy now on `ove-341-plan-hierarchy` (OVE-341). Starts after OVE-341 merges into `staging`.
- Required before the Overload 2.0 Production promotion. On Production the web and API release must come first, then the app bundle that calls the new endpoints.
- **Upstream amendments the owner makes** (a run doesn't edit `docs/planning/`):
  - CLAUDE.md "Web-only for now" list (remove "the plan builder");
  - `docs/planning/mobile-roadmap.md` "Web-only for now";
  - `phase-3-architecture.md` §4, the row "Plan builder and editor";
  - the `overload-cross-platform` skill's example row;
  - the 2.0 README slice table (add A4b).

## 9. Definition of done

- A new iPhone lifter can build a draft from nothing, add exercises with sets and rep targets, put sessions on days, clear the checklist, activate it, and start Today's workout, without a browser.
- An active block can be edited on the phone within the same rules as the web: the start date and training days are fixed, sessions added later count from their creation day, and a trained session can't be removed.
- Every new endpoint is in the registry, has isolation cases, and passes. Lint, typecheck, format, unit, integration and build are green.
- iPhone states are captured in the simulator, or reported as unverified with owner steps.
