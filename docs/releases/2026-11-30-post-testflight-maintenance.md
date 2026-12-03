# Post-TestFlight maintenance cycle (2026-11-30)

The cleanup run handed off by `2026-11-native-testflight-1.0.0-3.md` §8. It covered:
- a Linear audit;
- the three named regressions;
- fixes merged into `staging`.

**Nothing was promoted.** There was no Production deploy or migration, no Expo update, no TestFlight build, and no Linear archive, close, or delete. The only status change was OVE-182, which moved through In Review to Done with its own PR.

**Update, 2026-12-03:** #406, #407 and #408 were **released to Production web/API** in #410 (`main` `dccf057`), with no migration. The Production checks and the post-release audit are in `2026-11-30-maintenance-release-production.md` §10.
- The iPhone half of #407 was **published on 2026-12-03** as Expo `production` update `01a23d91-ff09-724e-ba07-346115dc4419` (group `3a091d71…`). See the release record §11.
- **Closed out 2026-12-03:** the owner's iPhone checks passed.
- The §4 tickets are created: OVE-288 and OVE-289 (Done), and the §2 follow-ups OVE-290 to OVE-293 (Backlog).
- See the release record §12.

## 1. Results at a glance

| | |
| --- | --- |
| Open issues reviewed | **17 of 17** (OVE team, every non-completed state), plus the four Done siblings and OVE-240 for context |
| Merged into `staging` | #406 skip/start race (`2632da4`), #407 privacy stale overwrite (`d3fb940`), #408 OVE-182 (`3bc4c07`) |
| Staging deployment | Vercel `success` on `3bc4c07` |
| New Linear issues | **None could be created.** Linear refused: "You've exceeded the free issue limit for this workspace" (§4) |
| Integration suite | 2,128/2,128 on `3bc4c07`'s branch. The release record had 2,114/2,115 with the race failing |

## 2. Linear audit

**Status** values below are what the audit proposes. Only OVE-182 changed status. Every ticket whose proposal differs from its current status has an evidence comment in Linear dated 2026-11-30.

| Issue | Now | Classification | Evidence | Proposed action |
| --- | --- | --- | --- | --- |
| OVE-111 target-identity guards | In Review | **Already resolved** | #137 (`63e95d9`) and follow-up `9add85b` are on `main` and `staging` | Done (owner) |
| OVE-105 Import 1 | Backlog | **Already resolved** | #130 (`6d3f29c`) on `main`. Import models and the private bucket exist. Siblings 107/108/110/112 were marked Done today | Done (owner) |
| OVE-106 Import 2 | Backlog | **Already resolved** | #130: extraction port, confirm adapter, threat and extract integration suites | Done (owner) |
| OVE-109 Import 5 | Backlog | **Already resolved** (within its stated limits) | #130: retention, spend, cleanup script, golden set of 50 or more. The scheduled purge stays blocked by the no-scheduler decision | Done (owner) |
| OVE-262 21l Check A | Todo | **Appears complete** | Builds (1)–(3) uploaded. The owner check on (3) passed 5/5 | Done (owner confirms Check A) |
| OVE-263 21l review and invitations | Backlog | **Appears complete** | `/privacy` live. External group Testing with 2 testers, which implies review approval and invitations sent | Done (owner) |
| OVE-264 21l Check B, tour, closeout | Backlog | **Open, owner-gated** | No Check B record. `MOBILE_TOUR_AUTO_START` unset. Runbook §10 table is stale (states 3–6 "No") | Keep. Update the runbook at closeout |
| OVE-104 Privacy and Terms | Backlog | **Partly superseded** | Privacy published (OVE-265). Deletion now cancels Stripe. No Terms page exists | Rescope to Terms only. Owner/legal facts needed |
| OVE-20 protect history from plan edits | Backlog | **Partly resolved** | Start date and weekday locked (OVE-138). Rep ranges snapshotted per `LoggedExercise`. `deloadEveryWeeks` and `lengthWeeks` still editable on an active block and read live, which relabels past deload weeks | Rescope. **Owner decision:** refuse, or apply future weeks only |
| OVE-182 idempotency pruning | Backlog | **Confirmed → fixed** | No prune existed. Rows grew with every create and appeared in the export | **Done** (#408) |
| OVE-69 advice around a scheduled deload | Backlog | **Confirmed, needs owner decision** | The summary checks only the current week for a deload (`progression/queries.ts`), so "Try X next time" can point into a deload week | Keep. Owner wording decision |
| OVE-172 reps message above 1,000 | Backlog | **Confirmed, deferred** | `REPS_MESSAGES.required` is the only message. The web edit-set dialog doesn't pre-check the upper bound (the iPhone dialog does) | Keep. The ticket asks for an owner wording decision |
| OVE-175 QA reset unlink | Backlog | **Confirmed, low** | `mesocycleId: { not: null }` is still repeated (`scripts/qa-fixture/qa.ts:155, :525`). The `confirm.ts` "somehow no id" comment is unchanged | Keep (dev-only tool) |
| OVE-73 exercise-history reads | Backlog | **Confirmed, deferred (performance)** | `history-queries.ts` still calls `describeScope` and per-prefix `callsBySession` | Keep. Not needed at current data sizes |
| OVE-238 editable custom exercises and gyms | Backlog | **Deferred, owner decision** | Not a defect | Keep |
| OVE-239 "Not logged" label | Backlog | **Deferred, owner decision** | Not a defect. Same as the §8 follow-up | Keep |
| OVE-79 admin delete (BLOCKED) | Backlog | **Blocked, needs upstream amendment** | No `deleteAccountAsAdmin`. CLAUDE.md still makes deletion user-initiated | Keep blocked |

**No duplicates found.** Searches for "skip", "race", "privacy" and "schedule" found no existing ticket for the two new bugs.

**Not ticketed, still open from §8:**
- light-mode status chips under AA contrast;
- raw Pressables fading on press;
- web dark `text-primary` at 4.1:1;
- the `import-errors` PdfEngineError flake.

These are untouched this cycle: they are UI polish and a test flake, outside the priority order. They need tickets once Linear has room.

## 3. The three named investigations

### A. Skip/start race: fixed (#406)

- **Cause.** `lockMesocycleForStart` took the block's row lock and read the skip and move state in **one** statement. Under READ COMMITTED the snapshot predates the lock wait, so a start that waited behind a skip read the week from before the skip and started the workout anyway.
- **Same gap on the missed-day path.** `resolveMissedDay` took no lock at all, so "log it late" and a missed-day skip or shift could both succeed in either order.
- **Found by independent review.** A start that waited behind an archive of the block (activating another block) created a workout on the archived block.
- **Fix.** The read is now a separate statement after the lock. It also returns the block's status, start date and length, and the occurrence is checked again against them. `resolveMissedDay` takes the lock first. This adds one statement per new workout, and the demo seed stays inside its OVE-212 budget.
- **Tests.** `tests/integration/schedule-start-serialization.int.test.ts` covers 7 deterministic cases with both orders, using `pg_stat_activity` to confirm the second write waited. 6 of 7 failed before their fix. The old probabilistic test passed 5/5 reruns.
- **No schema, API or data change.**

**Existing Production rows (owner, read-only).** Rows the race already made stay as they are. To count any planned day that is both skipped and trained:

```sql
SELECT count(*) FROM missed_day_resolutions r
JOIN logged_sessions ls
  ON ls.mesocycle_id = r.mesocycle_id AND ls.scheduled_for = r.missed_on
WHERE r.outcome = 'skipped' AND ls.kind = 'planned';
```

A non-zero count needs a separate decision. Never delete the logged workout.

### B. Privacy stale overwrite: fixed (#407)

- **The bug.** Both the iPhone screen and the **web** form (same flaw, found in this audit) sent all four profile fields on every save, so a bio edit wrote back privacy choices as they were when the form opened.
- **The fix.** Both now send only the fields changed since the form loaded or last saved (`@overload/shared/social/profile-changes`). After a save, both show the stored profile: an independent-review finding, fixed before merge.
- **Server and old builds.** The server already accepted partial updates, so the **API is unchanged**. Builds 1.0.0 (2) and (3) keep the old behavior until the iPhone change ships.

### C. Build number and minimum version: recommendation, no code change

- **What the gate compares.** The server gate (`apps/web/src/lib/api/mobile/version.ts`) compares `X-Overload-App-Version`. The app sends `Constants.expoConfig.version`: the marketing version of the **running JavaScript**, which an Expo update also carries. The native build number (`CFBundleVersion`) is display-only and never sent.
- **Builds (2) and (3).** Both report 1.0.0 and share runtime fingerprint `920ec3f2…`. Neither has an update on the `production` branch, so each runs its embedded bundle. The difference between them is only JavaScript.
- **Consequence.** A `production`-channel update reaches both builds and makes them identical. There's no need to exclude build (2); the API is backward compatible and the 1.0.0 (2) contract suites pass.
- **Recommendation (owner decision; amends 21l RD-18, "1.0.0 for the whole beta"):**
  - Raise the marketing version (`PRODUCTION_VERSION` in `apps/mobile/app.config.ts`) whenever a release must be told apart by the gate. That covers a new binary **or** a Production update.
  - Version is excluded from the fingerprint, so a bump never splits the runtime.
  - Only then raise `MOBILE_MIN_APP_VERSION`, and only with explicit approval.
  - Don't add a build-number header. Old builds don't send it, and a new binary is needed to change it anyway.
  - A new marketing version may need a fresh Beta App Review.
- **Not done:** no version bump and no minimum-version change.

## 4. Linear capacity

- **The cap.** The OVE team has **275 non-archived issues** (OVE-5 to OVE-279). The free plan limit is 250, and creating an issue fails.
- **Room needed.** To get back to 250 and create the 2 new bug tickets, about **27–28** must be archived. 40 or more leaves headroom.
- **Candidates.** All are Done or Canceled from fully released pitches. **Not archived:** that needs the owner's approval.
  - OVE-5…OVE-35: MVP 1–2 build tickets, all Done.
  - OVE-36…OVE-78 and OVE-80…OVE-95: MVP 3–4 tickets, all Done or Canceled (OVE-43), **except OVE-69 and OVE-73, which are open** and are not candidates.
  - In total, 89 closed issues are candidates. Archiving the 28 oldest (OVE-5…OVE-32) is enough.
  - OVE-191: Canceled (wordmark change dropped).

**Tickets to create once there is room** (the text is ready to paste):

1. **Bug: a skip and a workout start sent together can both succeed (day both skipped and trained).** High.
   - Server-side, present on Production web and builds (2)/(3). No set was lost or changed.
   - Cause and fix as in §3A. Fixed in #406 (`2632da4`, staging).
   - Related: OVE-240.
   - Remaining: promotion to Production, and the read-only count above.
2. **Bug: profile saves write back stale privacy choices (web and iPhone).** Medium.
   - Cause and fix as in §3B. Fixed in #407 (`d3fb940`, staging).
   - Remaining: Production web release, and an iPhone update or build to reach testers.
3. Follow-up tickets for the §2 "not ticketed" UI items, and the OVE-20 rescope.

## 5. Release path for these fixes (owner approval needed for each step)

1. **Web/API promotion.** Use the normal release branch from `main`, cherry-picking #406, #407 and #408 (squash commits `2632da4`, `d3fb940`, `3bc4c07`).
   - No migrations.
   - The mobile API contract is unchanged, so builds (2)/(3) stay compatible. Run the 1.0.0 (2) contract suites on the release branch as usual.
   - Before promotion, check staging with two accounts: a skip then a start on Today, and a profile edit on one device after a privacy change on the other (CLAUDE.md requires staging verification for workout-start and privacy paths).
2. **iPhone.** The #407 change to `MyProfileScreen` is JavaScript only (the fingerprint inputs are unchanged). It can reach testers through a `production`-channel update from the released commit, or with the next build. Either is an owner step, combined with the §3C version decision.
3. **After release:** sync `main` into `staging`, and run the read-only count in §3A on Production.

## 6. Unverified

- No staging browser or two-device check of the fixes. Integration tests cover them, and the staging deployment succeeded.
- No device check of the iPhone profile screen. The native unit tests pass, but nothing ran on a simulator or a phone.
- The `expoConfig.version`-from-update behavior in §3C follows Expo's documented manifest behavior. It wasn't observed on a device.
