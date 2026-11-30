# Pitch 27B — Runbook (owner steps outside the codebase)

## 1. Status

| Workstream (Linear milestone "Pitch 27B — Profiles, Friends & In-App Sharing"; no issues, at the free-plan limit) | State |
| --- | --- |
| 1. Profiles and discovery | Done |
| 2. Friend relationships and privacy | Done |
| 3. Direct invitation infrastructure | Done |
| 4. Whole-block snapshot and import | Done |
| 5. Web experience | Done |
| 6. Native experience | Done |
| 7. External sharing UX cleanup | Done |
| 8. Verification and staging delivery | Done 2026-11-29 (§8, §9) |
| Owner Check 1 | Passed (owner, 2026-11-29) |
| Owner Check 2 | Passed (owner, 2026-11-29): a whole block shared and imported as an independent draft |
| Production | Release prepared together with 27A–27C (web + API, migrations 9u → 9v → 9w): `docs/releases/2026-11-pitch-27-sharing-friends-plan-library-production.md`. The owner applies the migrations; the release PR merges only after they are verified. Native distribution pending (separate approval) |

## 2. Owner checks

Two accounts stay signed in the whole time. There is no switching.

| | Where | Account | Username |
| --- | --- | --- | --- |
| **A** | Overload Dev on the iPhone | `p27-owner-a@example.com` | `p27_owner_a` |
| **B** | Staging website on the Mac | `p27-owner-b@example.com` | `p27_owner_b` |

Both accounts are on `overload-dev`, and their passwords are in `~/.overload-dev/accounts/`. To copy one without showing it:
```sh
sed -n 's/^PASSWORD=//p' ~/.overload-dev/accounts/p27-owner-a@example.com.txt | tr -d '\n' | pbcopy
```

### Check 1: find a friend and share a workout

1. **iPhone (A):** More → **Find people** → type `p27_owner_b` → open the result.
2. **iPhone (A):** tap **Add friend**. The button changes to Cancel request.
3. **Web (B):** open **People** in the sidebar's account group (it shows a count) → under Requests, **Accept** `p27_owner_a`.
4. **iPhone (A):** Plan → **Upper A** → **Share** → **Send in Overload** → choose `p27_owner_b` under Friends → check the confirmation names `@p27_owner_b` → **Send**. You see "Sent to @p27_owner_b."
5. **Web (B):** open **Shared with me** (it shows a count) → open **Upper A**.
6. **Web (B):** check the exercises, sets, and rep ranges → **Add to my plan** (a block, or A new draft block; Not on the schedule).
7. **Web (B):** the new copy opens in B's plan.

**Pass:** you can find each other, become friends, and share a workout entirely inside Overload.

### Check 2: share an entire block

Passed 2026-11-29: A shared a whole block with B, and B accepted it on the web as an independent draft.

## 3. Test accounts

`p27-owner-a` and `p27-owner-b` carry over from Pitch 27A, each with two blocks. The run made no data changes to them. Its integration and isolation suites run on a disposable local database.

## 4. Production plan (not authorized; for the owner's later release)

- Migrations are ordered: `9u_workout_sharing` (27A) must reach Production before `9v_profiles_friends_invitations` (27B). Both are additive.
- Apply them with a backup taken immediately before (`npx prisma migrate deploy` against the Production `DIRECT_URL`, by the owner). Then verify:
  - row-level security is on `friendships`, `user_blocks`, and `share_invitations`, with no policies;
  - the three new triggers exist;
  - the anon Data API returns `[]` for each new table.
- The web and API code must ship **after** 9v, because Profile reads select the new columns.
- **Mobile API:** every 27B route is new. No existing response changed shape, so the installed TestFlight 1.0.0 (2) is unaffected. Its native screens need a native release with Pitch 25 and 26's screens, which needs a separate owner decision.
- **Discoverability defaults: superseded by Pitch 27C.** Migration `9w_privacy_defaults` follows 9v and makes existing and new accounts hidden from search and friends-only, keeping explicit choices (27C spec RD-12, RD-13). 9u, 9v, and 9w ship together and in order.

## 5. Decisions on the owner's behalf

All are in `spec.md` → Resolved Decisions:

| RD | Decision |
| --- | --- |
| RD-21 | Findable by default, with a 3-character prefix search, 10 results, and 30 searches a minute. |
| RD-22 | Anyone who can see you can send to you, by default. |
| RD-25 | An invitation carries its own snapshot, so Withdraw and Stop sharing stay independent. |
| RD-29 | Neutral not-found responses. |
| RD-34 | Copy link uses React Native core's Clipboard, so no new build is needed (supersedes 27A RD-30). |
| RD-44 | Sending starts from the workout or block, so the profile has no workout picker. |

- The backdated-baseline question from 27A is still open, and 27B doesn't change it (RD-43).
- Blocking marks the blocked person's pending sends as "declined", the same word as an ordinary decline, so a block is never revealed (RD-37).

## 6. Device-only checks (unverified by the run)

VoiceOver on the new screens, the largest Dynamic Type sizes, the system share sheet, Copy link on the device clipboard, and the iOS 26 rendering of the new screens. Owner Check 1 covers the main flow.

## 7. Follow-ups (not built)

- Notifications for new invitations (V1 shows counts only).
- Profile photos.
- A web tab-bar badge (RD-36 uses counts in the account group).

## 8. Independent review record

An independent reviewer audited the whole diff across the 13 areas in the run prompt §17.

**Blocking (both fixed, with regression tests):**

| | Finding | Fix |
| --- | --- | --- |
| B1 | A sender who turned off "discoverable" couldn't be blocked by the person they sent to. | Someone who sent you an invitation counts as related, so you can open their profile and block them. Invitations also have a Block action on the web and the iPhone. |
| B2 | In username search, `_` acted as a `LIKE` wildcard, so `___` listed everyone. | Search now uses an exact prefix comparison. `___` finds nothing. |

**Non-blocking, fixed:**

| | Finding | Fix |
| --- | --- | --- |
| NB1 | A block could race a friend request. | A per-pair advisory lock is shared by request, accept, and block. Accept refuses when a block exists, and lists and counts filter blocks. |
| NB2 | Every web page render read invitation snapshots to count them. | A lean pending-only count, with no snapshot. |
| NB3 | An account with no username could send requests or invitations that nobody could see the sender of. | Sending is refused until the account chooses a username. |
| NB5 (part) | Display names could pass for Overload or its staff, and the inline buttons on Friends had the same VoiceOver label. | Display names that start with Overload or staff words are refused, and each inline button's label names its person. |

**Non-blocking, recorded:**

| | Finding | Note |
| --- | --- | --- |
| NB4 | An older staging over-the-air JS build would show a block link as a workout to Record. | The server refuses that safely by kind. The updated over-the-air update fixes the display. |
| NB5 (rest) | A keyed accept of a structure loses the unkeyed path's unique-violation retry. | The worst case is a 500 on a rare concurrent Wing-It race, and a retry with the same key succeeds. |

Promotion note from the review: 9v requires 9u, so they ship together and in order (§4).

## 9. Staging delivery record

| Item | Value |
| --- | --- |
| Feature PR | #397, squash-merged into `staging` as `d4423cf` |
| Contains | Pitch 27A (`4e9109a`, migration 9u), the dark-mode button chore (`fbfb795`, record `33dff26`), and Pitch 27B |
| Migration | `9v_profiles_friends_invitations`, applied to `overload-dev` with the guarded `migrate-dev` wrapper |
| Database checks | Row-level security on all three new tables with 0 policies, the three triggers present, `WorkoutShareKind` gains `block`, anon REST returns `[]` |
| Web | Staging deployment for `d4423cf` Ready |
| API smoke on staging (`p27-smoke-a/b`) | 16/16 checks: find, `___` matches nobody, request and accept, send, inbox, the sender gets 404 on the recipient's preview, preview with no ids, accept as a new draft, keyed replay, block link and its preview, counts |
| Expo channel | `staging` only |
| Update group | `f8bc11af-0923-46ee-ab0a-b7d29b5dac1c` |
| iOS update ID | `01a22829-ad41-7ad3-920e-0b077707dbca` |
| Runtime | `2e4a65d9cda7675d9e8a7f1725dcc6b64468ac6c` (unchanged), received by Overload Dev build `c22ac9a0` |

Nothing went to Production: no Production migration, web or API deploy, `production`-channel update, iOS build, or TestFlight change.
