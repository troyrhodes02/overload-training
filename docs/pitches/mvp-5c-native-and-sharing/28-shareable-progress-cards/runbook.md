# Pitch 28 — Runbook (owner steps outside the codebase)

## 1. Status

| Ticket (Linear milestone "Pitch 28 — Shareable Progress Cards") | State |
| --- | --- |
| OVE-294 Card sources, contracts, and mobile API (C1–C3) | Done (#415) |
| OVE-295 Shared renderer and generated web-view source | Done (#416) |
| OVE-296 Web composer, entry points, download and browser share | Done (#417) |
| OVE-297 iPhone composer and share sheet | Done (#418) |
| OVE-298 User guidance and runbook | Done (#419) |
| Review fixes | All 8 `/review` findings fixed (#420, RD-24) |
| Staging (web) | **Merged 2026-12-05** (#414 → `bcf8998`); Vercel staging deployment succeeded (§8) |
| iPhone (staging channel) | **Published 2026-12-05**: update group `b068120c`, runtime `2e4a65d9cd` (unchanged), so the installed Overload Dev build receives it (§8) |
| Owner checks | Pending (§2) |
| Production | **Not released.** Nothing in this run touched Production (§4) |

There is **no migration**. Cards are drawn on the device from data the account already has. Nothing is stored: no card, no image, no photo, and no "record" label.

## 2. Owner checks

**Account.** One `overload-dev` account works on both the web and the phone:

| | Where | Account |
| --- | --- | --- |
| **Web** | the staging URL, in a desktop browser and in a phone-width window | `p28-cards@example.com` |
| **iPhone** | Overload Dev (latest staging update) | `p28-cards@example.com` |

To copy the password without showing it:
```sh
sed -n 's/^PASSWORD=//p' ~/.overload-dev/accounts/p28-cards@example.com.txt | tr -d '\n' | pbcopy
```

**What the account has (§3):**
- a reached goal, **Barbell Bench Press - Medium Grip 5 × 1**, reached with 170 lb × 8;
- finished workouts in the weeks of Nov 20 and Nov 27, 2026;
- no display name or username on its profile, until you add one in Check 3.

### Check 1: a goal card (web)

1. Open **Goals** and find the reached goal in the history. Open it.
2. **Share achievement** sits under the target. It is not offered on an active goal, or on one you archived by hand.
3. The composer shows the card at 9:16:
   - **Goal reached**, the exercise name, **5 lb × 1**;
   - "Reached with 170 lb × 8";
   - "Reached" plus the date;
   - Overload branding.
4. Toggle **Date**, **The set that reached it**, and **Overload branding**. Each change redraws only that line.
5. Try **Light**, then **Photo**: choose a photo, which fills the card behind a dark scrim. Then go back to Dark.
6. Click **Download image**:
   - The file is `overload-goal-YYYY-MM-DD.png` (`.jpg` for Photo).
   - It is 1080 × 1920, and it looks exactly like the preview.
7. In a browser that can share files (Safari on a Mac or iPhone), **Share…** opens the system sheet. Cancelling it changes nothing.

**Pass:** the image shows only the goal, the result, and what you switched on. No email, gym, plan, or other exercise appears.

### Check 2: a set card (iPhone)

1. Open **History**, step back to a finished workout, and open it.
2. Tap **Share a set** (under Share workout structure). The **Choose a set** list shows each exercise's saved sets. Tap one.
3. Check the composer:
   - The card shows **Logged set**, the exercise, the set's weight × reps, and the date.
   - The header's **Back** returns to the list, and **Cancel** closes the modal.
4. **Style:** Dark, Light, and Photo:
   - **Photo** opens the system photo picker with no permission prompt.
   - Cancelling the picker keeps the previous style.
5. Tap **Share**. The iOS sheet opens with the image. Check:
   - **Messages**, **AirDrop**, **Save to Files**, and **Instagram** (Story) receive it.
   - **Save Image is not listed** (RD-12; see §6).
   - Swiping the sheet away is silent.
   - A completed share gives a light success tap, and the composer stays open.

**Pass:** what Instagram or Files receives matches the preview, and the share sheet never offers Save Image.

### Check 3: identity stays off unless you add it

1. In **You → Profile & privacy**, set a display name and a username.
2. Open a card again. **Display name** and **Username** now appear in Show on card, and both are **off**.
3. Turn on Username. "@username" is added to the card's last line. Share or download, and check the image.
4. Clear the display name and username afterwards if you like.

**Pass:** the card carries no identity until you switch it on, and never your first name, last name, or email.

### Check 4: changed since opened

1. On the web, open a set card and leave the tab open.
2. In another tab, edit that set's reps in History (`Edit set`) and save.
3. Back in the composer, click **Download image**:
   - "This set changed since you opened it…" appears, the card redraws with the new reps, and nothing downloads.
   - Click again, and it downloads.
4. Restore the reps.

**Pass:** a card can never export values older than what is saved.

## 3. Check data (prepared by the run, overload-dev only)

- `p28-cards@example.com` was made with `npm run dev:test-account -- --profile standard` (seeded blocks and finished workouts).
- The browser verification (OVE-296) set the goal **Barbell Bench Press - Medium Grip 5 × 1**, which completed immediately from existing history. It also edited one set's reps and then restored them.
- Nothing else in the account changed. No other account was touched.

## 4. Production plan (not authorized; for the owner's later release)

- **No migration**, and no environment variable or provider change.
- **Web and API.** Promote with the usual release branch from `main` (`docs/pipeline/production-promotion-prompt.md`):
  - the changes are the three read-only mobile GETs (`/cards/goals/{id}`, `/cards/sets/{id}`, `/cards/workouts/{id}`), the `/cards/...` web pages, and the release note;
  - the mobile API change is additive, so TestFlight 1.0.0 (3) is unaffected.
- **Release note.** `2026-12-04-progress-cards` is dated per spec §7.4. When the web reaches Production, re-date its id and date to the real Production day in the release branch, as 21l RD-25 did for `2026-11-30-overload-on-iphone`.
- **iPhone screens.**
  - They reach testers only through a Production OTA or a new native build, and either one is a separate owner decision.
  - `npm run mobile:update:production` checks the runtime fingerprint against the finished Production build and refuses a mismatch.
  - This run published nothing to the `production` channel.
- **Billing:** the feature is Free. No capability or plan state changes.

## 5. Decisions on the owner's behalf

All are in `spec.md` → Resolved Decisions. The ones you will notice:

| RD | Decision |
| --- | --- |
| RD-5 | A card never completes or changes a goal. A goal that is reached but still active (pending) gets no card until the existing logic completes it. |
| RD-10 | The photo always covers the card, centered, with no pan or zoom. It is re-encoded on the device, so camera and location metadata are dropped. It is never uploaded. |
| RD-11, RD-12 | No change to the iPhone's photo permission text, and **Save Image is excluded** from the share sheet, because either change needs a new native build. Save to Files, Messages, AirDrop, and Instagram remain. |
| RD-14 | Every export re-reads the source first. If anything on the card changed, it redraws and asks you to export again. |
| RD-18 | No tour step. The buttons sit on the goal or workout you are already looking at. One significant release note. |
| RD-22 | Two pinned guards gained one documented entry each (the "Share achievement" words on Goals, and the composer's photo file input, which is not an upload). |
| RD-23 | The iPhone sends the photo to the drawing page once, not with every redraw. `expo-asset` is declared, and the runtime fingerprint is unchanged. |

## 6. Device-only checks (unverified by the run)

The run cannot use a simulator or a device, so these are **unverified** until Checks 2 and 3 are done:

- real drawing in the iPhone WebView (Inter font and the mark loading, and the Photo scrim);
- the share sheet's destinations, and how Instagram places a 9:16 image in a Story;
- that Save Image is absent;
- the photo picker on iOS 26;
- VoiceOver: the preview reads as one image with the card's summary, and the switches read their names;
- the largest Dynamic Type size on the composer.

## 7. Follow-ups (not built)

- **At the next native build:**
  - add `NSPhotoLibraryAddUsageDescription`, then remove `SAVE_TO_CAMERA_ROLL` from the exclusion in `apps/mobile/src/cards/card-share.ts` to bring Save Image back;
  - update the photos purpose string to mention card backgrounds (RD-11).
- **Other formats:** a square card, or other layouts, would be added in `render.ts` only (spec §20).

## 8. Staging delivery record

- **Feature PR:** #414, squash-merged into `staging` as `bcf8998` on 2026-12-05.
  - Ticket PRs: #415 (OVE-294), #416 (OVE-295), #417 (OVE-296), #418 (OVE-297), #419 (OVE-298).
  - Review fixes: #420.
- **Web:** the Vercel staging deployment for `bcf8998` succeeded.
- **iPhone:** an OTA was published to the **`staging` channel only** with `npm run mobile:update:staging`.

  | Field | Value |
  | --- | --- |
  | Update group | `b068120c-6759-4e74-8f37-9eeb7abc0ee7` |
  | iOS update | `01a246ad-b338-7bfe-a249-955127b5c01d` |
  | Runtime | `2e4a65d9cda7675d9e8a7f1725dcc6b64468ac6c` |
  | Commit | `bcf8998` |

  To receive it, open Overload Dev twice (it downloads on the first launch and applies on the next).
- **Checks before the merge** (feature branch, final run):
  - format, typecheck: clean;
  - lint: 0 errors;
  - unit tests: web 3043 and mobile 962 passed; workspace boundaries `fail 0`;
  - integration: 131 suites, 2158 tests passed (this includes the isolation suite and the mobile API contract tests);
  - web production build, with no secret values in client chunks;
  - iOS export, with no server secrets in the bundle;
  - browser checks against overload-dev: the main card check 19/19 and the review fixes 9/9;
  - unauthenticated Playwright: 3 passed.
- **Found by the full suite:**
  - Two date-dependent fixtures from `staging` (`billing-screen`, `history-calendar`) started failing on 2026-12-05. They were fixed in the tests only, with every assertion kept (`11cc72e`).
  - One random flake: the isolation "135" marker matched a timestamp. It passed on rerun.
- **Nothing reached Production:** no merge into `main`, no `production` channel, no build, and no App Store Connect upload.
