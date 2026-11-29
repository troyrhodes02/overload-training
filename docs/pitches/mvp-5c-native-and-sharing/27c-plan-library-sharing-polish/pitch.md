# Pitch 27C — Plan Library & Sharing Polish

> Source: the owner's one-shot run prompt of 2026-11-29 ("Pitch 27C — Plan Library, Privacy Defaults & Mobile Navigation"), written after both Pitch 27B owner checks passed on staging: one sent a workout between friends, and one sent a whole block, which arrived as a draft. No earlier 27C document existed. The prompt's decisions are carried into `spec.md` → Resolved Decisions.

**Project:** Overload V1
**Milestone:** MVP 5C — Features on Both Clients (Linear: "Pitch 27C — Plan Library & Sharing Polish")
**Type:** Feature (polish of shipped staging work)
**Appetite:** M
**Client scope:** Both, web and native iPhone, in one run
**Plan placement:** Free (no capability; nothing here is gated)
**UI-bearing:** Yes
**Depends on:** Pitch 3 (the plan lifecycle), Pitch 21h (the native Plan tab), Pitch 27A (sharing, migration 9u), Pitch 27B (profiles, friends, invitations, whole-block import, migration 9v), and the dark-mode button contrast chore

---

## 1. Problem

Pitch 27B made a whole training block shareable, and accepting one adds it as a draft. Three gaps showed up once it worked:

- **On the iPhone, a draft goes nowhere.** The Plan tab shows only the active block, and says drafts and earlier blocks "are on the web". A lifter who accepts a friend's block on the phone can't look at it again, start it, or set it aside.
- **The defaults are too open for existing accounts.** 27B made every account findable by username and open to workouts from anyone who could see it. When 9v reaches Production, existing lifters would become findable without having chosen to be.
- **More is overcrowded.** On the phone, Friends, Profile, and Shared with me are rows 9 to 15 of a long settings list.

## 2. Desired outcome

- **A Plan Library on both clients.** Every block the lifter keeps is grouped as Active, Draft, or Archived. They can open any block's full structure, duplicate it as a new draft, use an archived block again as a new draft, archive a draft, and activate a draft. Activation always says which block it replaces, and nothing changes until the lifter confirms.
- **Import, then decide.** Accepting a shared block says "Added to your Plan Library" and offers View in Plan Library or Activate now. Activate now goes through the same confirmation.
- **Private by default.** Existing and new accounts are hidden from search and accept workouts from friends only, until the lifter chooses otherwise. Choices a lifter already made are kept.
- **A clear place for people.** On the phone, the fifth tab becomes **You**: your profile, friends, and sharing at the top, settings below. The Plan Library lives on the Plan tab.

## 3. Scope

- The existing lifecycle (draft → active → archived), extended with:
  - a start date chosen while activating;
  - a one-step duplicate of any block into a new draft with no start date.
- Plan Library reads and the three lifecycle actions on the versioned mobile API, all additive.
- Native screens: the Plan Library and the block view, with Activate, Duplicate, Use again, Archive draft, and Share.
- Web: the Plan page as the Plan Library (Active, Drafts, Archived), the confirmation wording and start date, Duplicate, and the import success choices.
- Migration `9w_privacy_defaults`, ordered after 9v: new defaults, an explicit-choice timestamp, and a rollout backfill that keeps explicit choices.
- Native navigation: the You tab and a shorter hub, with sharing tools moved onto Shared with me. On the web, People links to your profile, and Find people says when you're hidden.
- Tour and release-note wording, tests, review, staging delivery, and a runbook.

## 4. Non-goals

The following are out of scope:
- notifications, bells, inboxes beyond Shared with me, and realtime updates;
- gym-location awareness, gym-specific substitutions, and repeated-swap suggestions;
- new progression rules;
- feeds, chat, and profile photos;
- coaching or program sales, and billing changes;
- native plan editing (the builder stays web-only);
- a new lifecycle state, and archiving the active block on its own;
- Pitch 28, and any Production release.

## 5. Risks

- **Losing history.** Activation and archiving change one column on two blocks. They must never touch logged sessions, sets, cardio, goals, or baselines.
- **Two active blocks.** Concurrent activations must leave exactly one. The row lock, the confirmed-active check, and the per-account unique index already enforce this, and tests cover it.
- **Reviving old dates.** A block reused from the archive must not carry its old calendar into the present.
- **Privacy rollout.** The backfill must not override a choice a staging lifter made on purpose, and Production must land private.
- **Navigation churn.** Renaming a tab must keep its position, its routes, and the tour.

## 6. Definition of done

- Owner Check 1: on the iPhone, open the Plan Library and activate a friend's imported draft. Cancelling changes nothing, and confirming makes it Active and moves the previous block to Archived, with history intact.
- Owner Check 2: on the iPhone, Friends and Profile are easy to find in dark mode. An account with no explicit choice shows hidden and Friends only.
- Staging contains Pitch 27A, the dark-mode chore, Pitch 27B, and Pitch 27C together.
