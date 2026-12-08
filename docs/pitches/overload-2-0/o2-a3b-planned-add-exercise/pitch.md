# Overload 2.0 · A3b — Add an exercise to a planned workout (pitch)

The owner's brief ([../program-brief.md](../program-brief.md) §6) and OD-7 are the pitch.

**Problem.** In a planned workout, the lifter can swap an exercise or mark it "Didn't do", but can't add one. Someone who adds a set of curls or a finisher to Upper A has nowhere to log it. The A3 design shows Add exercise in the workout's action row and in the All exercises sheet on every workout. Today it works only on Wing-It (RD-A3-10).

**Appetite.** Three reviewable pull requests:
1. **Reads by plan context.** Every read that splits planned from Wing-It history decides by whether the exercise has a plan snapshot, not by the workout's kind. Nothing changes today: the database ties the two together.
2. **The domain change.** Migration `9x` (overload-dev only) adds an immutable "added" marker. The write path, the server action, the mobile API (the existing `PUT /workouts/{id}/exercises/{exerciseId}`) and Edit workout let a planned workout take an added, open-ended exercise.
3. **The UI on web and iPhone.** Add exercise is enabled on planned workouts in the action row and in All exercises. Added exercises are marked "Added" in the workout, the summary and History.

**In scope:**
- adding to an in-progress planned workout;
- adding through Edit workout on a finished planned workout;
- removing an added exercise that has no sets;
- the History and summary wording;
- regression and isolation tests.

**Out of scope:**
- changing the plan (`Session` and `SessionExercise` are never written; OD-7);
- giving an added exercise a target or a progression call (it has no plan);
- reordering;
- the Spotlight (A3 Spotlight);
- lb/kg (its own spec).

**Client scope:** both, plus API. **Capability:** Free. Logging is capture, and capture is never gated.

**No-gos:**
- no write to the plan;
- no invented target;
- no stored derived value;
- no `LoggedSet` written outside `logged-sets.ts`;
- no baseline write outside its set's transaction;
- no Production migration;
- no Production.
