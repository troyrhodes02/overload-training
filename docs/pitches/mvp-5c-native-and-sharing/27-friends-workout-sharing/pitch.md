# Pitch 27 — Friends & Workout Sharing

> Source: the roadmap entry "Pitch 27: Friends & Workout Sharing" (`docs/planning/pitch-roadmap.md`, MVP 5C), the PRD feature "Friends & Workout Sharing", and the owner's one-shot run prompt of 2026-11-28, which expands both, pre-resolves RD-1 to RD-16 (carried into `spec.md` → Resolved Decisions), and approves one narrow scope amendment (§6 below). No earlier pitch existed in Linear or the repository.

**Project:** Overload V1
**Milestone:** MVP 5C — Features on Both Clients (Linear: "Pitch 27 — Friends & Workout Sharing")
**Type:** Feature
**Appetite:** M to L (two flows on one mechanism, on two clients)
**Client scope:** Both — web and native iPhone, in one run
**Plan placement:** Free (no capability; sharing and importing are never gated)
**UI-bearing:** Yes
**Depends on:** Pitch 3 (Split & Mesocycle Builder), Pitch 25 (Wing-It Workouts), Pitch 21a to 21k (the iPhone app and the mobile API)

---

## 1. Problem

Lifters train with friends and swap workouts constantly ("send me that leg day"). Today the only way to pass an Overload workout to someone is to retype it: the recipient rebuilds the session exercise by exercise in the plan builder, or, after a workout done together, adds every exercise again to log their own numbers. That setup is the friction the product exists to remove. The product boundary also matters: no account may ever read another account's data live, so sharing has to work without giving the friend any view into the sender's account.

## 2. Desired outcome

A lifter can send a workout to a friend as a private link or code. The friend opens it, sees what it contains, and chooses what to do with it:

- **A planned workout template** (a session with its exercises, planned sets, and rep ranges): **Add to my plan** puts an independent copy into a block the friend chooses, on a day the friend chooses.
- **A completed workout's structure** (the exercises and how many sets were done, never the numbers): **Record my workout** prepares a workout in the friend's own account with every weight, rep, and RIR field empty, on the date and at the gym the friend confirms. The friend logs their own sets through the normal logging card and finishes it like any workout.

The sender can stop sharing a link at any time. A copy already taken stays with the person who took it.

## 3. User flows

1. **Share a planned workout (sender).** Plan → a session → Share → a link and code are created → Copy, or the iPhone share sheet.
2. **Share a completed workout's structure (sender).** History → a finished workout → Share workout structure → link and code, as above. The words make plain that the performance numbers are not shared.
3. **Open a share (recipient).** Tap the link (web) or paste the link or code (web or iPhone) → sign in if needed, and come back to the share → preview: title, kind, exercises in order, set counts, rep ranges for a template, and what each action will do.
4. **Add to my plan.** Choose a block (or a new draft block) and a free day or "Not on the schedule" → Add → the copy is in the plan, editable like any session.
5. **Record my workout.** Choose the date (today or a recent past day) and the gym → Record my workout → the workout opens with the shared exercises and empty set rows → log → Finish → it is in History and the History Calendar on that date.
6. **Manage shares (sender).** A short list of live links with Stop sharing.

## 4. Scope

- One snapshot-sharing mechanism: a private, non-enumerable code that is also the link, stored with a frozen, minimal snapshot, expiring, and revocable.
- Two share kinds on it: template and structure.
- Template import into the recipient's own plan; structure import into a prepared Wing-It workout in the recipient's own account.
- Web: Share on a planned session and on a finished workout, the share dialog, the recipient page with sign-in return, a code entry, and the live-links list in Settings.
- iPhone: the same, with the system share sheet, a deep link on the existing app scheme, code entry, and the live-links list in More.
- Mobile API endpoints for all of it, additive within v1.
- Cross-account isolation coverage, account deletion of shares, a release note, a runbook, and the upstream amendment below.

## 5. Non-goals

Friends lists, friend requests, following, feeds, public profiles, comments, reactions, leaderboards, direct messages, group challenges, live or collaborative workouts, shared editing, any copying of the sender's weights, reps, RIR, records, e1RM, or recommendations, showing the sender's numbers as a reference (an open beta question, §8), contacts access, notifications, progress cards (Pitch 28), billing changes, and any Production release.

## 6. Upstream scope amendment (owner-approved, 2026-11-28)

The roadmap and PRD said "logged history is never shared this way." The owner approved one narrow expansion: a user may intentionally share a **standalone snapshot of a completed workout** containing only exercise identities (a library exercise, or a custom exercise's name, muscle, and equipment), their order, and per-exercise set counts, so the recipient can prepare their **own** workout log. Still prohibited: any access to another account's logged records, sharing logged performance, copying sets as someone else's results, sharing a training history, live synchronization, cross-account ownership references, and public access to private data. This run records the amendment in the Product Brief, PRD, Pitch Roadmap, Architecture Doc, and `CLAUDE.md`.

## 7. Risks and rabbit holes

- **The cross-account read.** Resolving a code is the first read that crosses accounts. It must be one sanctioned module that returns the snapshot and nothing else, never the sender's id, source ids, or any live row.
- **Fabricating history.** The structure flow must never create a logged set. Set rows are empty until the recipient saves one; finishing needs the recipient's own set.
- **Silent plan edits.** An import never replaces a session on an occupied day and never edits an existing one.
- **Past dates.** A prepared workout on a past date behaves like logging a missed day late: its sets count on that date, and a machine baseline is applied when the set is saved, as today.
- **Duplicate imports.** Retries must not create a second copy.
- **Native runtime.** Deep links must use the scheme already in the installed build, or the update cannot ship over the air.

## 8. Open beta question (not built)

"When using a workout shared by someone you trained with, what information would be most helpful while entering your own results?" (1) Exercises and number of sets only; (2) exercises and sets, with the other person's results shown separately; (3) the other person's results prefilled as editable values; (4) something else; (5) I wouldn't use this feature. Follow-up: "Why would you prefer that option?" Recorded for later tester feedback in `runbook.md`. V1 ships option 1.

## 9. Definition of done

- A shared template arrives as a copy the recipient confirms, and the sender's account is never readable by the recipient (roadmap DoD 1).
- Revoking a share stops further imports and never removes a copy already taken (roadmap DoD 2).
- The cross-account isolation suite still passes and covers the new model (roadmap DoD 3).
- A shared completed workout prepares the recipient's own workout with every performance field empty; nothing is logged until the recipient logs it.
- Links work across clients: web to iPhone and iPhone to web.
