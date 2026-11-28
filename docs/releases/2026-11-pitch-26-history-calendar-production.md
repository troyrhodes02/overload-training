# Release — Pitch 26: History Calendar (web + API, no migration)

**Scope:** the website gains a List / Calendar switch on History with a monthly calendar, and the versioned mobile API gains one read-only endpoint, `GET /api/mobile/v1/history/calendar?month=YYYY-MM`. **No migration.** **No native distribution:** no Production Expo update, no iOS build, no TestFlight submission. TestFlight 1.0.0 (2) testers keep their approved app unchanged.

Release branch `release/26-history-calendar` (from `main` `dcf982b`), cherry-picked from staging: #384 (feature squash `758ba71`, with ticket PRs #379–#382 and review fixes #383) and #385 (runbook and staging delivery record, `36b0111`), plus one release commit that rewords the note for the website. Not included: the reserved "Overload on iPhone" release note (21l release B), the staging-only 21l runbook status, and the Pitch 25 release-result section kept on staging. The tree equals staging `36b0111` except those three and the reworded note.

Owner acceptance (2026-11-28, physical iPhone on staging): Check 1 (calendar history navigation) and Check 2 (Wing-It and planned on the same day) both passed. The owner approved the Production web/API release on 2026-11-28.

## 1. Release note

`2026-11-28-history-calendar`, **"History calendar on the web"**, `significant: false`, at the top of the list. The installed iPhone app reads What's New too, and its History has no calendar yet, so the note names the website and opens no dialog anywhere (the Pitch 25 pattern). `main` now carries the native calendar code, undistributed. Any later Production Expo update or build from `main` delivers it (and Pitch 25's Wing-It screens), so that native release must add its own release note for the iPhone.

## 2. Production migration

None. The calendar reads the existing History data and stores nothing. No environment variable, provider, billing, entitlement, tour, or Expo channel change.

## 3. TestFlight 1.0.0 (2) compatibility

- The new endpoint is additive; the installed build never calls it. `minimumAppVersion` stays `0.0.0`.
- No existing endpoint, field, or shared contract type changed: the contract diff only adds `CalendarEntryDto`, `HistoryCalendarDayDto`, and `HistoryMonthDto`.
- The History week, cardio-week, and week-schedule readers were refactored to share their builders with the month. `main`'s existing mobile API and History integration tests run unchanged against the release code (the only test-file edits add cases), so the responses the build reads are unchanged.

## 4. Post-release verification (run, non-destructive)

App config unchanged; the new route answers a JSON 401 without a token (deployed, not 404); existing mobile routes answer as before; public pages render; signed out, `/history` redirects to `/login`; Production aggregates (logged sets with their hash, sessions, comps, billing accounts, free-Pro and billing switches) read before and after, read-only. No Production test account is authorized, so the run makes no signed-in check and writes no data.

## 5. Rollback

Promote the previous Production deployment (`dcf982b`, `dpl_EJRtcCBZfSKyMwYCuZHp1RBdwxL1`) in Vercel, or revert through a PR. Nothing is stored, so there is nothing to undo in the data.

## 6. After the release

Synchronize `main` into `staging` through a PR with a normal merge commit, keeping staging's reserved "Overload on iPhone" note (it moves to the top when release B re-dates it) and the staging-only 21l docs.
