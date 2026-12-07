# Workout Corrections & Recovery — Runbook

What the owner does outside the codebase. This pitch has no migration, no new environment variable, no new provider, and no Production step in this run.

## 1. Staging (done by the run)

- Feature PR into `staging` (see the PR for its number and commit).
- Web: the staging Vercel Preview, against `overload-dev`.
- iPhone: an over-the-air update on the Expo `staging` channel, published only if the staging-only token is configured; otherwise this is listed under §4 as an owner step.

## 2. Test accounts

Use fresh disposable `overload-dev` accounts (`npm run dev:test-account`), never your own or a modified QA account. Two are needed for the isolation checks. Their password files are in `~/.overload-dev/accounts/`.

## 3. Owner acceptance checks

Make the accounts first, from the repository root:

```
npm run dev:test-account -- --email wcr-a@example.com --profile standard
npm run dev:test-account -- --email wcr-b@example.com --profile standard
npm run dev:test-account -- --email wcr-gym@example.com --profile gym
```

Each check names the client. "Both" means the staging web Preview and the iPhone on the Expo `staging` channel (More → Diagnostics → API should show the staging origin). Check both appearances at least once.

**Check 1: Resume from History (OVE-317).** Account A, web. Start today's workout, log one set, then leave the workout. Open History, then that day.
- Pass if the record says "In progress" and offers Resume workout, which opens the workout with the set in place.
- Pass if a Wing-It exercise never shows "(as planned)".

**Check 2: Finish always asks (OVE-318).** Account A, both.
- Pass if Finish with every set logged still shows the confirmation, and "Keep logging" changes nothing.
- Pass if, with sets missing, the confirmation lists each short exercise.
- Web Wing-It: Previous and Add exercise share the first row, and Next or Finish sits alone below.
- iPhone: after finishing a Wing-It workout, Today no longer offers to resume it.

**Check 3: Change exercise with logged sets (OVE-319).** Account A, both, in a workout in progress. Log 2 sets of an exercise, then open More on its card (iPhone) or "Change exercise" (web) and choose another exercise.
- Pass if the confirmation names both exercises and "2 logged sets", and says weights, reps, RIR, and times stay as logged.
- Pass if Cancel leaves the card unchanged.
- Pass if Change exercise shows the sets under the new name with the same values.
- Pass if a bodyweight exercise is not offered for a weighted card that has sets.
- Pass if an exercise with no sets still swaps at once, with no confirmation.

**Check 4: Edit workout, web (OVE-320).** Account A, on a finished planned workout with one exercise marked not done. History → the workout → Edit workout.
- Pass if Save changes stays disabled until something changes.
- Change one set's reps, add a set to the not-done exercise ("Logging sets here marks it as done." appears), change one exercise, then Save. Pass if the record shows every change, the workout's date and status are unchanged, and the History week still shows the day as complete.
- Pass if Cancel with changes asks "Discard your changes?", Keep editing keeps the draft, and Discard changes leaves the record untouched.
- Pass if leaving with the browser's back button or a reload while there are changes asks first.

**Check 5: Edit workout, iPhone (OVE-320).** Account A, a finished Wing-It workout. History → the workout → Edit.
- Pass if the editor opens full screen and a swipe down does not close it.
- Add an exercise with two sets, change a weight, then Save. Pass if the record shows both, and the workout stays in History on its day.
- Pass if Cancel with changes asks first.

**Check 6: A failed save changes nothing.** Account A, web and iPhone together. Open Edit workout for the same finished workout on both. On the phone, add set 3 to an exercise and Save. On the web, add a different set 3 to the same exercise and Save.
- Pass if the web says "This workout changed somewhere else. Nothing was saved." and offers Reload.
- Pass if, after Reload, the record shows only the phone's set and none of the web draft's other changes.

**Check 7: Baselines stay put.** Gym account. Note the working weight shown for a machine exercise at its gym, edit a finished workout to add a heavier set of that exercise, then Save.
- Pass if the next workout at that gym starts from the same weight as before the edit.

**Check 8: Goals.** Account A. Set a goal a little above a lift's best.
- Pass if an edit to a finished workout that reaches it completes the goal once.
- Pass if saving the same edit again does not complete it a second time.
- Pass if lowering the set afterwards leaves the goal completed.

**Check 9: Isolation.** Account B, web. Paste account A's `/history/{id}/edit` URL.
- Pass if it shows not found and nothing of A's appears.

**Check 10: What's New (OVE-322).** A fresh account, both.
- Pass if "Fix a workout after you log it" appears once and not again after it is dismissed.

Device-only behavior (the keyboard over set rows, the page-sheet pickers, haptics) was not verified by the run. It needs the iPhone checks above.

## 4. Production

**Release A (web and API) is LIVE (2026-12-07).**
- #458 was squash-merged as `main` `e617f30`; Vercel `overload-training-k5kzd2c95`.
- No migration. Production data is identical row for row before and after.
- Synced to staging by #459.

**Release B is UPLOADED, with App Store Connect pending.**
- iPhone build **1.0.0 (5)** (EAS `a5e01aaa`, runtime `bf0aa15a…`) was uploaded to App Store Connect by submission `1371be9f`.
- Adding it to iOS Overload Beta, and any Beta App Review, are owner steps.

**What's New:** `2026-12-07-workout-corrections` waits in draft PR #460 until the build is available to testers.

Full record: `docs/releases/2026-12-workout-corrections-card-trim-production.md`, which holds the owner's App Store Connect steps (§9).

### 4.1 Final iPhone acceptance on build 1.0.0 (5) (Production, the owner's own account)

**Edit workout writes real history.**
- A saved set can be corrected later, but nothing can be deleted: an added set is permanent.
- Prefer discarding a draft, or editing a value and editing it back.
- Add a set only where it really belongs.

| # | Check | Pass if |
| --- | --- | --- |
| P1 | More → About / Diagnostics | Version 1.0.0 (5) and runtime `bf0aa15a…`. No update is applied |
| P2 | Start any workout, log one set, tap Finish | A confirmation appears first. Cancel keeps the workout open, and Finish completes it |
| P3 | In a workout, More on a card with logged sets → Change exercise → pick one → confirm | The confirmation names both exercises and the set count. The sets move unchanged, with the same values. Re-run it to change back |
| P4 | History → a finished workout → Edit workout → change one weight → Cancel → Discard | Nothing changes, and the record is identical |
| P5 | Edit workout → change one weight → Save changes, then edit it back → Save changes | Each save shows the new value. The workout stays finished with the same date. The Today recommendation and gym baseline don't change |
| P6 | History with an unfinished workout (if any) | It offers Resume, which opens the workout |
| P7 | What's New, after PR #460 merges | "Fix a workout after you log it" appears once and not again after it's dismissed |

Not verifiable by the run: the keyboard over set rows, the page-sheet pickers, haptics, and anything on a device.
