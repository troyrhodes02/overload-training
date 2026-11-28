# Pitch 26 — History Calendar: runbook

What the owner does outside the codebase. The run delivered Pitch 26 to staging; both owner checks passed, and the web and API release to Production was approved on 2026-11-28 (§3). Native distribution is not done.

## 1. Status

| Step | State |
| --- | --- |
| Linear milestone "Pitch 26 — History Calendar" | Created by the run (none existed). Tickets OVE-276 to OVE-279. Linear's free-plan issue limit refused two more tickets, so workstream 5 (parity suites and test accounts) is in OVE-276 and workstream 6 (release note, review, delivery) in OVE-279 |
| Migration | None (read-only feature) |
| Feature merged into `staging` | Done — #384, squash `758ba71`. Tickets in #379–#383 |
| Staging web deployment | Ready. Staging API smoke-checked (§4) |
| Expo **staging** update (runtime `2e4a65d9cd…`, unchanged) | Published — group `dfb608c8…` (§4) |
| Owner device check 1 — calendar history navigation | **Passed** (owner, physical iPhone, 2026-11-28) |
| Owner device check 2 — Wing-It and planned on the same day | **Passed** (owner, physical iPhone, 2026-11-28) |
| Production release (web + API) | **Released 2026-11-28**: #386 squash `f7d7624`, deployment `dpl_FzeymNwzhzEsahDEYquXh3KSCVuV` Ready on `www.overloadtraining.app`; synced into staging. Record `docs/releases/2026-11-pitch-26-history-calendar-production.md` |
| Production Expo update / iOS build / TestFlight | **Not authorized** and not done. TestFlight 1.0.0 (2) is untouched. Pitch 25 and Pitch 26 native screens are candidates for the next combined, separately approved native release |

## 2. Owner device checks (one at a time, on Overload Dev)

Overload Dev connects to staging. First pull the staging update: open the app, close it fully, and open it again; the update applies on the next launch. In More → About this app, the update id should match §4.

The accounts are disposable `overload-dev` accounts made for these checks on 2026-11-28. Their stories are anchored to that day. Each password is in `~/.overload-dev/accounts/<email>.txt`. To copy one without printing it:

```bash
sed -n 's/^PASSWORD=//p' ~/.overload-dev/accounts/<email>.txt | tr -d '\n' | pbcopy
```

If you test on a later day, make fresh accounts first. Each takes about 2.5 minutes:

```bash
set -a; . apps/web/.env.overload-dev; set +a
npm run dev:test-account -- --email p26-history-2@example.com --profile 26-history --confirm-ref vdxrmfadikwzodjljbdi --execute
npm run dev:test-account -- --email p26-sameday-2@example.com --profile 26-same-day --confirm-ref vdxrmfadikwzodjljbdi --execute
```

### Check 1 — Calendar history navigation

Account: `p26-owner-history@example.com`. It holds 32 finished workouts over about nine weeks and two blocks (Strength Block 1, archived; Strength Block 2, active), with Upper A planned today.

1. Open **History**. If the tour opens, skip it. Tap **Calendar** in the List / Calendar switch.
2. This month shows: dots under the dates you trained, rings under planned days still to come, and today circled and selected.
3. Tap a date with a dot. The panel below shows that workout with "Done" and its block, gym, and exercise count.
4. Tap the workout. Its normal detail opens with the actual exercises and sets.
5. Go back. The calendar shows the same month with the same date still selected.
6. Tap **‹** for the previous month. Tap a date with a dot. The row's second line names **Strength Block 1** (the earlier block). Open it and check its sets, then go back.

**Pass:** the calendar shows real historical training on the right dates and opens the normal workout detail.

### Check 2 — Wing-It and planned on the same day (after check 1 passes)

Account: `p26-owner-sameday@example.com`. Its story matches Check 1, plus a Wing-It workout finished today at Riverside Fitness (Barbell Squat 2 sets, Wide-Grip Lat Pulldown 1 set). Today's planned Upper A was not started.

1. Open **History → Calendar**. Today is selected. Under today's date there is a ring and a small square.
2. The panel lists two rows: **Upper A · Upcoming** (not tappable) and **Wing-It workout · Done** (Riverside Fitness · 2 exercises).
3. Open the Wing-It workout. It shows Squat with 2 sets and Lat Pulldown with 1 set.
4. Go to **Today**. Upper A is still planned, with **Start workout**, unchanged.

**Pass:** the calendar keeps what was trained apart from what was planned.

Web parity was verified by the run (§5). Report any defect by its check number and step.

## 3. Production release (later, separate, owner-authorized)

This is not part of this run. When the owner approves Pitch 26 for Production, follow `docs/pipeline/production-promotion-prompt.md`, with these specifics:

1. **No migration.** Nothing to apply, nothing to back up for this pitch.
2. **Web and API release** of the Pitch 26 commits (the feature squash on staging plus its delivery record). The new endpoint is additive. TestFlight 1.0.0 (2) never calls it, and `minimumVersion` stays as it is.
3. **Release note.** Re-date `2026-11-28-history-calendar` (both the id and the date) to the release day. Keep it below nothing newer. If the iPhone calendar is **not** distributed in the same release, reword it for the website only, so the installed app's What's New never describes a screen it doesn't have (the Pitch 25 pattern).
4. **Native.** The iPhone calendar reaches Production phones only through a Production Expo update or a new build. That is a human step, separately authorized. It also carries Pitch 25's accepted native Wing-It UI.
5. **Smoke checks after the deploy:**
   - `GET /api/mobile/v1/history/calendar` without a token returns a JSON 401 (the route is deployed, not 404).
   - `app-config` is unchanged.
   - Signed in on the web: History → Calendar shows this month, and a logged workout opens.

**Rollback.** Revert the web release. Nothing is stored, so there is nothing to undo in the data.

## 4. Staging delivery record

- Feature PR into `staging`: #384, squash `758ba7189687c59f856522499bf64298bb072765`. The ticket PRs, merged into `feature/26-history-calendar`:
  - #379 (OVE-276), #380 (OVE-277), #381 (OVE-278), #382 (OVE-279);
  - review fixes #383.
- Staging web: `https://overload-training-git-staging-wtrhodes02-gmailcoms-projects.vercel.app`. The deployment for `758ba71` is Ready.
- **API smoke check** (through `vercel curl`; staging is protected):
  - `GET /api/mobile/v1/app-config` answers 200 and is unchanged (`minimumAppVersion` 0.0.0, `tourAutoStart: false`).
  - `GET /api/mobile/v1/history/calendar` without a token answers a JSON 401, so the route is deployed and not a 404. `GET /history` also answers 401.
  - Signed in as `p26-owner-sameday@example.com`: the calendar answers 200 with November 2026 (30 days, ‹ October, › December). Today holds "Upper A · planned · upcoming" and "Wing-It workout · complete · Riverside Fitness · 2 exercises". There are 16 completed workouts in the month.
- **Expo staging update:**
  - Group `dfb608c8-80e8-4827-a579-6cce2bec6747`; iOS update id `01a2242f-4d29-70bd-93a2-7cbae1e5db63`; built from `758ba71`.
  - Runtime `2e4a65d9cda7675d9e8a7f1725dcc6b64468ac6c` (unchanged). Compatible build: `c22ac9a0` (Overload Dev), so no new build is needed.
  - Published by `npm run mobile:update:staging`, which checks for a matching staging build before it publishes.
- **Nothing on the Production channel.** No Production build, no TestFlight change.
- **Owner accounts** (`overload-dev`, made 2026-11-28 at about 21:30 UTC, timezone America/Chicago):
  - `p26-owner-history@example.com` (profile `26-history`);
  - `p26-owner-sameday@example.com` (profile `26-same-day`).

## 5. What the run verified

The counts are in feature PR #384.

- Root `npm test`: web 2,870, mobile 844, workspace guards 23; all pass.
- Integration: full suite 1,812 in 123 suites before the review fixes, then the calendar suites 30/30 after them.
- **Browser check:** a local production build against `overload-dev` with both owner accounts, in light at 390 px and dark at 1280 px:
  - list → Calendar → select a date → open the detail with its sets;
  - the back link and browser Back return to the same date;
  - arrow keys, and PageUp keeping focus in the new month;
  - an earlier block's workout opens; the earliest month has no ‹;
  - Wing-It beside a planned day; Today still offers Start workout.
- **axe:** no violations on the calendar at 390 px. At 1280 px, two findings in the desktop shell (the active navigation item's contrast and one control's name). The unchanged list page shows the same two, so they are pre-existing and not part of this pitch.
- **Not verified by the run:** the simulator, the physical iPhone, VoiceOver, and Dynamic Type on a device. Those are the owner checks in §2.
