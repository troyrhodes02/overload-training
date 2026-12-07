# Workout Corrections & Recovery — Pitch

> Ad hoc pitch (MVP 5C, before the Overload 2.0 experience refresh). Source: the OVE-316 investigation (2026-12-06) and the owner's approved direction and final decision of the same day. Linear milestone "Workout Corrections & Recovery": OVE-321 (docs), OVE-317, OVE-318, OVE-319, OVE-320, OVE-322 (guidance), OVE-323 (review and staging delivery). Client scope: web, iPhone, and the mobile API. Plan placement: Free.

## 1. Problem

Two reports came in after Pitch 28:

- **Report A (web, Wing-It).** "It wouldn't let me go back and continue to add exercises within my wing workout … something cool would be to go in and edit a wing workout after it's already been submitted."
- **Report B (owner).** Sets were logged under the wrong exercise. After logging them, and again after finishing the workout, the exercise could not be changed.

The investigation reproduced both on overload-dev:

- **Web History is a dead end for a workout in progress.** It opens a read-only page with no Resume, no "In progress" marker, and no way to add an exercise. It also labels every Wing-It exercise "(as planned)".
- **On the web, Finish is easy to tap by mistake.** It is the primary button on a Wing-It workout's last card, and it completes the workout with no confirmation when every exercise has a set.
- **A finished workout is closed for good.** Only set values and the planned-set count can be corrected. No exercise or set can be added.
- **An exercise locks once its first set is logged.** A planned exercise can't be swapped, a Wing-It exercise has no swap at all, and after Finish nothing can change it.

The last two are intentional rules in the PRD ("Editing a past log"), the Guided Workout Logging spec (RD-51), and CLAUDE.md. The owner has approved amending them.

## 2. Desired outcome

A lifter can always get back into a workout that is still going, and can correct a workout after the fact without losing or distorting anything already logged.

- **Resume from History (web).** An in-progress workout in web History says so and offers Resume workout, as the iPhone already does. Wing-It exercises no longer say "(as planned)".
- **A deliberate Finish.** Finish always asks for confirmation, on the web and the iPhone. The web adopts the iPhone's Wing-It footer (OVE-275): Previous and Add exercise share a row, and Finish sits alone at the bottom.
- **Change exercise, during a workout.** An exercise that already has logged sets can be changed to the right one after an explicit confirmation. The confirmation names the original exercise, the replacement, and how many logged sets move, and says their values and times stay as logged. With no sets yet, today's fast swap stays as it is.
- **Edit workout, after it is finished.** History offers Edit workout on a finished workout, on both clients. It opens a clearly marked edit mode:
  - change an exercise, correct a set, add sets, and add exercises to a Wing-It workout;
  - nothing is saved until Save changes;
  - Cancel discards everything;
  - a failed or conflicting save changes nothing.
  
  The workout stays finished throughout. Its dates and the times of its existing sets are kept, gym baselines are not changed, and nothing is deleted.

## 3. User flows

1. **Resume from History (web).** History → an "In progress" row → the detail page shows "In progress" and Resume workout → the workout screen, where Add exercise works as usual.
2. **Finish.** On the last card the lifter taps Finish workout → a confirmation appears (it lists any unfinished exercises) → Finish workout confirms, or Keep logging returns to the workout.
3. **Change exercise, no sets yet.** This is the existing swap, unchanged: for a planned exercise, Swap exercise → pick → done. For a Wing-It exercise, Remove and add the right one.
4. **Change exercise, sets logged.** Change exercise opens the picker → the lifter picks a replacement → a confirmation reads "Change Barbell Bench Press to Incline Dumbbell Press? Your 3 logged sets move to Incline Dumbbell Press, with their weights, reps, RIR, and times kept as logged." → Change exercise saves. Cancel changes nothing.
5. **Edit a finished workout.** History → a finished workout → Edit workout. The edit mode is labelled "Editing … · Nothing changes until you save". In it the lifter can:
   - change an exercise;
   - edit set values;
   - add a set;
   - log sets for an exercise that was marked not done;
   - add an exercise (Wing-It only).
   
   Save changes commits all of it at once and returns to the record. Cancel with unsaved changes asks "Discard your changes?".

## 4. Scope

- **Web:** a Resume workout entry on in-progress History; correct Wing-It labels; a confirmation on every Finish; the Wing-It footer; Change exercise in the runner, with its confirmation; and an Edit workout page for finished workouts.
- **iPhone:** a confirmation on every Finish; Change exercise in the exercise action sheet, with its confirmation; Edit workout from a finished workout in History; and clearing the stale Wing-It Resume after Finish.
- **Server:** one exercise-correction service; a baseline-neutral way to add a set to a finished workout, inside `logged-sets.ts`; and an atomic save of a whole edit, followed by one goal reconciliation.
- **Mobile API:** `PUT /logged-exercises/{id}/correction` and `GET /logged-exercises/{id}/correction-candidates`; `POST /workouts/{id}/edits`, which takes an Idempotency-Key; and an additive `purpose` parameter on the existing exercise-candidates read. All of it is additive.
- **Docs:** deliberate amendments to the PRD, the Guided Workout Logging spec, the Pitch 25 spec, and CLAUDE.md, plus a What's New entry.

## 5. Non-goals

- **Deleting a logged set or exercise.** RD-52 of Guided Workout Logging stands.
- **Reopening a finished workout.** It never goes back to in progress.
- **Changing a workout's date, gym, or block,** or merging two exercises.
- **Adding an exercise that isn't in the plan to a planned workout.** A planned workout's exercises carry a plan snapshot, enforced by a database trigger, and the live workout can't do this either.
- **Replaying or re-tuning gym baselines.**
- **Reopening a completed goal.**
- **A Production release, Production builds, or Production OTA updates.**

## 6. Risks

- **A correction or edit could lose or alter logged history.** Mitigation: a correction only repoints which exercise the sets belong to; sets are added only through `logged-sets.ts`; and every save is one transaction under the workout lock.
- **A goal could be awarded by a half-saved edit.** Mitigation: the save is atomic, and goals are reconciled once, after it commits.
- **One account could reach another's data.** Mitigation: everything goes through the scoped client, every referenced row must belong to the workout being edited, and the isolation suite covers each new endpoint.
- **Installed iPhone builds could break.** Mitigation: the API changes are additive only, and the existing swap route is unchanged.

## 7. Definition of done

- **Behaviour on both clients:** every flow in §3 works on the web and the iPhone. Edited workouts stay complete, keep their dates and set times, and leave gym baselines unchanged. A failed or conflicting save changes nothing.
- **Tests:** isolation, idempotency, and goal-consistency tests pass, along with the full suite.
- **Docs:** the planning docs are amended.
- **Review:** an independent review is done and its findings are resolved.
- **Staging:** the web is on staging, and the iPhone build is on the Expo staging channel.
- **Owner hand-off:** the owner acceptance checks are listed in `runbook.md`.
