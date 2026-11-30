# Pitch 27C — Runbook (owner steps outside the codebase)

## 1. Status

| Workstream (Linear milestone "Pitch 27C — Plan Library & Sharing Polish"; no issues, at the free-plan limit) | State |
| --- | --- |
| 1. Plan Library | Done |
| 2. Safe activation and archive lifecycle | Done |
| 3. Sharing import integration | Done |
| 4. Privacy rollout defaults (migration 9w) | Done |
| 5. Native navigation redesign (the You tab) | Done |
| 6. Web navigation and accessibility | Done |
| 7. Tests, review, and staging delivery | Done 2026-11-29 (§8, §9) |
| Owner Check 1 | Passed (owner, 2026-11-29): import into the Plan Library, cancel changed nothing, activation archived the previous block, History intact |
| Owner Check 2 | Passed (owner, 2026-11-29): the You tab, Friends, Profile, and Shared with me easy to find; hidden from search and Friends only by default; readable in dark mode. The five-fixed-tabs navigation decision is accepted |
| Production | Release prepared together with 27A–27C (web + API, migrations 9u → 9v → 9w): `docs/releases/2026-11-pitch-27-sharing-friends-plan-library-production.md`. The owner applies the migrations; the release PR merges only after they are verified. Native distribution pending (separate approval) |

## 2. Owner checks

One account, on the iPhone, the whole time. There is no Mac step and no switching.

| | Where | Account | Username |
| --- | --- | --- | --- |
| **A** | Overload Dev on the iPhone (latest staging update) | `p27-owner-a@example.com` | `p27_owner_a` |

The account is on `overload-dev`, and its password is in `~/.overload-dev/accounts/`. To copy it without showing it:
```sh
sed -n 's/^PASSWORD=//p' ~/.overload-dev/accounts/p27-owner-a@example.com.txt | tr -d '\n' | pbcopy
```

**Prepared for the check (§3).** A trains **Strength Block 2** (active) and has **Strength Block 1** (archived). A friend, `p27_owner_b`, has sent A a block called **Upper/Lower — 4 Days**, waiting under Shared with me.

### Check 1: Plan Library and safe activation

1. **Import (it stays a draft):**
   - Open the **You** tab (the fifth tab, a person icon) → **Shared with me** → **Upper/Lower — 4 Days** → **Add block to my plan**.
   - You see **Added to your Plan Library**: "The imported block was saved as a draft. Your current training plan hasn't changed."
   - Tap **View in Plan Library**.
2. **Groups:** check the Plan Library shows **Active** (Strength Block 2), **Drafts** (Upper/Lower — 4 Days), and **Archived** (Strength Block 1).
3. **Open the draft:** tap **Upper/Lower — 4 Days**. Check its workouts by day (and any cardio), then open one workout and check its exercises, sets, and rep ranges. Go back.
4. **Cancel changes nothing:**
   - Leave **Starts** on Today and tap **Activate**.
   - The alert says "You're currently training with Strength Block 2. Activating Upper/Lower — 4 Days will move your current block to Archived. Your completed workouts and training history will remain intact."
   - Tap **Keep current plan**, go back, and check the library is unchanged.
5. **Activate:** open Upper/Lower — 4 Days again → **Activate** → **Activate new block**.
6. **Result:** the Plan Library shows Upper/Lower — 4 Days under Active, and Strength Block 2 under Archived next to Strength Block 1.
7. **History intact:** open **History** and step back a week or two. Strength Block 2's finished workouts are still there.

**Pass:** plan activation is explicit, reversible through safe library actions, and loses no training history. If you want Strength Block 2 back later, open it in Archived → **Use again as a draft**.

### Check 2: navigation and privacy (passed 2026-11-29)

1. In dark mode, open **You** and check Friends, Shared with me, Find people, and your profile card are easy to find and read.
2. Open the profile card (**Profile & privacy**): "People can find me by username" is **Off**, and "Who can send you workouts" is **Friends only**, because the account never chose otherwise.
3. Open **Shared with me**, then return to **Today** with the tab bar.

**Pass:** friends, profile, and sharing are discoverable on the iPhone, and an account with no explicit choice is private by default.

## 3. Check data (prepared by the run, overload-dev only)

- `p27-owner-a` and `p27-owner-b` carry over from Pitches 27A and 27B.
- **Migration 9w** made both hidden from search and friends-only. Neither had chosen a privacy setting, so neither had an explicit choice to keep.
- **The Check 1 block,** prepared in B's account:
  - B's archived **Strength Block 1** was duplicated through the new `POST /mesocycles/{id}/duplicate` endpoint;
  - the copy was renamed **Upper/Lower — 4 Days** with one guarded SQL `UPDATE` on that row (disposable test data);
  - it was sent to A through `POST /invitations` as a block.
  - B's other blocks, including the draft B imported in 27B Check 2, are untouched.
- **A's data:** nothing in A's account changed except the pending invitation, which A accepts in Check 1.

## 4. Production plan (not authorized; for the owner's later release)

**Migration order:**
1. `9u_workout_sharing` (27A);
2. `9v_profiles_friends_invitations` (27B);
3. `9w_privacy_defaults` (27C).

They are additive and must apply in that order, in one maintenance step. Take a backup immediately before, then run `npx prisma migrate deploy` against the Production `DIRECT_URL` (the owner does this).

**9w on Production:**
- 9v gives every existing profile the old open values.
- 9w finds no row that differs and no explicit choice, so every existing account lands **hidden from search** and **friends only**, with `privacy_chosen_at` empty.
- New accounts get the same defaults.

Then verify:
```sql
SELECT discoverable, incoming_shares, count(*) FROM profiles GROUP BY 1, 2;  -- expect one row: false | friends | N
SELECT column_default FROM information_schema.columns
  WHERE table_name = 'profiles' AND column_name IN ('discoverable', 'incoming_shares');  -- false, 'friends'
```

**Web and API code** ship after the migrations.

**Mobile API:**
- The five `/mesocycles` routes are new.
- `GET /plan` and every existing response are unchanged, so TestFlight 1.0.0 (2) is unaffected.
- The native screens (Plan Library, the You tab) reach testers only through a native release together with the 25, 26, 27A, and 27B screens, which needs a separate owner decision.

## 5. Decisions on the owner's behalf

All are in `spec.md` → Resolved Decisions:

| RD | Decision |
| --- | --- |
| RD-3 | The iPhone offers start dates from today to six days ahead (or the draft's own later date). The web keeps a free date field, defaulting to today when the draft's date has passed. |
| RD-4, RD-5 | Duplicate and Use again make a new draft with **no start date**, the same workouts, and the same recurring-workout identity, so weight memory continues as clone forward does. An archived block is never reactivated in place. |
| RD-6 | No standalone "archive the active block". A block leaves Active only when another is activated. |
| RD-7 | The iPhone warns only when another block is active. With nothing active, the explicit Activate button is the confirmation. |
| RD-12 | New accounts start hidden and friends-only too. Tradeoff: two brand-new people can't find each other until one turns on discovery. Find people now says so and links to the setting (RD-15). |
| RD-16 | Navigation: five fixed tabs, with More renamed **You**. There is no scrolling tab bar and no sixth tab. Plan Library lives on the Plan tab (design §3.1 compares the three options). |
| RD-17 | Settings is its own screen under You (account details, plan, appearance, export, privacy policy, and delete account). |

## 6. Device-only checks (unverified by the run)

VoiceOver on the Plan Library, block screen, You, and Settings; the largest Dynamic Type sizes on the start-date chips and block actions; the iOS 26 tab bar showing **You** with the person icon; and the system alert on a real device. Check 1 covers the main flow.

## 7. Follow-ups (not built)

- A "from @friend" label on imported drafts (needs a provenance column; RD-11).
- Editing a draft on the iPhone (the builder stays web-only).

## 8. Independent review record

An independent reviewer audited the whole diff across the eleven areas in the run prompt §15. **Blocking: none.**

**Non-blocking, fixed (with tests):**

| | Finding | Fix |
| --- | --- | --- |
| NB1 | On the iPhone, a second Duplicate from the same screen replayed the first copy, because the key never changed. | Each finished copy starts a new key. |
| NB2 | Two activations racing through the mobile API could return a 500, because the unique index surfaced inside the keyed transaction. | They now answer 409 conflict, like the web. A test races them. |
| NB3 | An imported draft read "1 item to finish on the web", though the missing start date is chosen while activating. | The count leaves out the start date, on both clients. |
| NB4 | Saving the profile form stamped `privacy_chosen_at` even when only the bio changed, because both clients send every field. | Only an actual change of a privacy value stamps it. |
| NB5 | The native tour still said "More" in its locations. | They now say "You". |
| NB6 | The web dialog's start date could go stale after editing the details on the same page. | It re-reads the draft's date each time it opens. |
| — | The import banner was a live region around buttons, and Activate now could open a block with no Plan underneath. | The status is on the title only, and the Plan stack has `index` as its initial route. |

**Recorded, not changed:**
- **Partial privacy choices on staging:** a staging row that changed only one privacy value keeps 9v's value for the other. That only arises on staging, because on Production every row lands private.
- **Web Duplicate has no idempotency key:** only the pending state prevents a double click, which is harmless (an extra draft).
- **Replacing the active block mid-workout:** a workout in progress from today on the replaced block may not show on Today. Its logged sets are intact and it is in History. This is the same as the web today, and the iPhone now allows it too.
- **Owner note:** after 9w, staging test accounts (including new `npm run dev:test-account` accounts) start hidden and friends-only. Turn discovery on first for any friend-finding test.

## 9. Staging delivery record

| Item | Value |
| --- | --- |
| Feature PR | #399, squash-merged into `staging` as `b911b64` |
| Contains | Pitch 27A (`4e9109a`, 9u), the dark-mode button chore (`fbfb795`), Pitch 27B (`d4423cf`, 9v), and Pitch 27C, all ancestors of `staging` |
| Migration | `9w_privacy_defaults`, applied to `overload-dev` with the guarded `migrate-dev` wrapper. The order on disk is 9u → 9v → 9w |
| Database checks | Defaults `false` and `'friends'`, `privacy_chosen_at` timestamptz. All 70 staging profiles are hidden and friends-only, with none holding an explicit choice to keep. Row-level security is still on `profiles` |
| Web | Staging deployment for `b911b64` Ready |
| API smoke on staging (`p27-smoke-a/b`) | 21/21 checks (detail below). Smoke A's logged history (32 workouts, 264 sets) is byte-identical before and after |
| Check 1 data | §3: B's "Upper/Lower — 4 Days" sent to A (pending) |
| Expo channel | `staging` only |
| Update group | `86d3bfae-c2e1-4599-a233-e87fe5bf6850` |
| iOS update ID | `01a2288e-fed6-7173-a112-4745467e28a1` |
| Runtime | `2e4a65d9cda7675d9e8a7f1725dcc6b64468ac6c` (unchanged), received by Overload Dev build `c22ac9a0` |

The 21 smoke checks:
- 9w left the account hidden and friends-only, and a hidden account can't be found;
- the library reads, with no account ids in them;
- another account gets 404 on a read and on a duplicate;
- a keyed duplicate replays;
- the copy is a draft with no start date;
- a stale confirmation is a 409 and writes nothing;
- activation archives the confirmed block, and a keyed retry replays it;
- exactly one block is active afterwards;
- `GET /plan` keeps its shape;
- Use again makes a new draft, and that draft can be activated;
- Archive draft works, and the active block can't be archived on its own (400 `invalid_state_transition`).

Nothing went to Production: no Production migration, web or API deploy, `production`-channel update, iOS build, or TestFlight change.
