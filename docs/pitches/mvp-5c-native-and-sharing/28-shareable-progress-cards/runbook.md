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
| **R1** (OVE-299 to OVE-303): templates, video, camera, share icons | **Merged 2026-12-05** (#422 → `a0c5b7e`); Vercel staging succeeded; staging OTA `85c306e1` for runtime `a2f8b038` only. **Needs the new Overload Dev build** (§9.1) |
| **R1 revision** (OVE-304 to OVE-306) | Merged 2026-12-05 (#431 → `32430cb`); staging OTA `49731ab0` (§9.7) |
| **R3** (OVE-307 to OVE-310): framing | Merged 2026-12-05 (#438 → `181ec29`); Overload Dev build `086c1d0e` 0.1.0 (2), runtime `4f0548ab`; staging OTA `20150c55` (§9.8) |
| **R4** (OVE-311 to OVE-313): gestures, swiping, Position | Merged 2026-12-06 (#445 → `222d684`); same runtime; staging OTA `5a420c97` (§9.9) |
| **Owner acceptance (iPhone)** | **Owner-verified GREEN on 2026-12-06** for the five R4 checks in §9.10. Camera capture, VoiceOver, the web checks, and Safari video were **not performed** (§9.10) |
| Follow-ups | OVE-314 (design polish, not blocking). OVE-315 (privacy policy): **live on Production 2026-12-06** with release A |
| Production | **Released 2026-12-06.** Release A: web, API, and `/privacy` (#449, `main` `2f48887`). Release B: TestFlight build 1.0.0 (4) (EAS `90435bbd`, runtime `ce409536…`), **Testing in iOS Overload Beta** (owner-confirmed). What's New note `2026-12-06-progress-cards` (#450). Record: `docs/releases/2026-12-pitch-28-progress-cards-production.md`. Owner device acceptance of build (4) is pending (§9 step 5 of the record) |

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

- ~~At the next native build: add `NSPhotoLibraryAddUsageDescription` and bring Save Image back; update the photos purpose string (RD-11).~~ **Done in R1** (RD-32): the R1 build has both, and Save Image and Save Video are offered only on it.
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

## 9. Refinement R1: templates, video, camera, share icons

R1 adds three card templates (Classic, Spotlight, Panel), photo or video backgrounds from the camera or the library, real video cards, and icon-led share entry points. It covers the web and the iPhone. Spec §21 and RD-25 to RD-49 are the contract.

- **Branding is mandatory:** there is no switch.
- **Identity starts off:** display name and username are off by default.
- **Nothing is uploaded or stored.** Video is made on the phone (AVFoundation) or in the browser (MediaRecorder).

### 9.1 Install the new Overload Dev build (required)

R1 adds native code: the card video module, `expo-video`, and the camera, microphone, and add-photos permission strings. That changed the runtime fingerprint, so **the build you have installed (`f4c6f802`, or older) cannot run R1's screens.** An intermediate build, `a9256c0b` (runtime `993bc50b`), was superseded by the review's native fix (RD-50): don't install it. A staging update never reaches an older build; that build keeps the R0 card screens, which keep working.

| Field | Value |
| --- | --- |
| EAS build | `f3cdf8d0-c1b2-4f3e-afdf-29e690078fd6` (development profile, channel `staging`) |
| Runtime | `a2f8b0386b99686a4b0c8cdebb713942ac6217da` |
| Commit | `35127f1` |
| Device | provisioned UDID `00008140-000C19123AD3001C` |

1. On the iPhone, open `https://expo.dev/accounts/wtrhodes/projects/overload/builds/f3cdf8d0-c1b2-4f3e-afdf-29e690078fd6` and tap **Install**. It replaces Overload Dev in place, and your sign-in stays.
2. Open Overload Dev **twice**: the first launch downloads the latest staging update for this runtime, and the second applies it (§9.4).

### 9.2 Owner checks on the iPhone (`p28-cards@example.com`)

**R1-1: Entry points.**
1. History → a finished workout: the header shows a **share icon** (no large buttons).
2. Tap it. The action sheet offers **Share workout structure** (Pitch 27, unchanged), **Share a set as a card**, and **Cancel**.
3. In that workout, tap a set → **Edit set**: a **Share as card** row opens the composer on that set.
4. Goals → the reached goal: a header share icon opens its card.

**R1-2: Composer.**
- Swipe the card left and right: Classic, Spotlight, and Panel, with dots and the name under the card, and a light tick on each change.
- Dark and Light chips work, and the detail chips (identity off) work.
- Check the composer in light and dark mode, and at the largest Dynamic Type size (Settings → Accessibility → Larger Text). The card shrinks, and every control stays reachable.

**R1-3: Camera photo.**
1. Tap the media chip → **Take Photo or Video**. The camera permission prompt shows the camera string; allow it. Take a photo.
2. The card shows it, covered, under the scrim, with legible text on all three templates.
3. Tap **Share**. The sheet now lists **Save Image**. Save it, and check the photo in Photos.

**R1-4: Camera video.**
1. Record a ~10 s video. The microphone prompt appears once. The preview plays it muted and looping under the card.
2. Tap **Share video**. You see "Making your video… N%", then the share sheet.
3. Send it to **Instagram Story** and **Messages**, and use **Save Video**.
4. Check:
   - portrait 9:16 and the overlay on every frame;
   - no sound;
   - it plays in Photos.

**R1-5: Library video longer than 30 s.**
1. Choose a 45 s+ clip from the library. The chip reads "Video · 0:45", and "First 30 s of 0:45" appears.
2. Export it. The result is 30 s.
3. Start another export and tap **Cancel**. It stops at once, with no error and no share sheet.

**R1-6: Denial and recovery.**
1. Settings → Overload Dev → Camera: off.
2. Back in the composer, tap **Take Photo or Video**: "Overload can't use the camera…" appears with **Open Settings**, which opens the app's settings.
3. Dark and Light still work.
4. Turn the camera back on.

**R1-7: VoiceOver.**
- The card reads "Template, Classic, 1 of 3" followed by its summary. Swipe up or down to change the template.
- Chips read as radio buttons or switches, with their state.
- The progress announces at 25 % steps, and "Cancel making the video" is distinct from the header's Cancel.

**R1-8: Reduce Motion.** With Reduce Motion on, the video preview holds its first frame.

**Pass:** every exported card or video matches its preview; nothing asks for anything beyond the camera, microphone, and add-to-photos; no export includes email, gym, plan, RIR, or e1RM.

### 9.3 Owner check on the web (staging URL, `p28-cards@example.com`)

1. On a finished workout, the share **icon** opens a menu: Share workout structure, or a set as a card. Each set row has a small card icon. A reached goal has a compact **Share** button.
2. In the composer:
   - the three templates are a row of tiles;
   - the backgrounds are Dark, Light, and **Photo or video…**;
   - choose a video (a longer one uses its first 30 s) and click **Download video**.
3. "Making your video… N%" shows, with Cancel and "Keep this tab open.", then a download:
   - MP4 in Chrome or Safari (WebM where MP4 isn't available);
   - it plays with the overlay on every frame.
4. Check at phone width (390 px) and in dark mode.

### 9.4 Staging delivery (R1)

- **Feature PR:** #422, squash-merged into `staging` as `a0c5b7e` on 2026-12-05. The Vercel staging deployment succeeded.
  - Ticket PRs: #423 (OVE-299 shared), #424 (OVE-301 native module), #425 (OVE-300 web), #426 (OVE-302 iPhone), #427 (OVE-303 guidance and review fixes).
- **Overload Dev build:** `f3cdf8d0`, finished; runtime and fingerprint `a2f8b038`.
- **Staging OTA:** published with `npm run mobile:update:staging` to the **`staging` channel only**.

  | Field | Value |
  | --- | --- |
  | Update group | `85c306e1-e20f-4a32-b789-520a9dbb01a1` |
  | iOS update | `01a247f8-ba30-7a84-9732-46a12eb7eda1` |
  | Runtime | `a2f8b0386b99686a4b0c8cdebb713942ac6217da` |
  | Commit | `a0c5b7e` |

  The older runtimes received nothing new, so the installed `f4c6f802` build is never sent JavaScript it can't run.
- **Nothing reached Production:** no merge into `main`, no `production` channel, and no TestFlight or App Store Connect upload.

### 9.5 Device-only checks (unverified by the run)

The run compiled the iOS app for the simulator (Xcode: BUILD SUCCEEDED with the new Swift code), but it **did not run anything on a device or simulator**. These are **unverified** until §9.2 is done:

- the camera, the microphone prompt, and the library picker for videos;
- AVFoundation export:
  - the real output's size, frame rate, and duration;
  - the overlay alignment;
  - HDR or HEVC sources;
  - rotated (portrait-recorded) sources;
- the `expo-video` preview loop and Reduce Motion;
- the share sheet destinations, Save Image, and Save Video;
- Instagram Story placement of a 9:16 video;
- VoiceOver on the carousel, and the largest Dynamic Type size;
- the no-camera message (an iPhone always has a camera, so in practice it is seen only on a simulator).

The **web** video path was verified in Chrome against overload-dev (an MP4 download and the 390 px dark layout) and by Playwright: pixels, cancel, and cancel at the clip's end. Safari's MediaRecorder was not checked.

**Suite notes (feature branch, final run):**
- Unit: mobile 1000, web and shared 3092; workspace boundaries pass.
- Integration: 131 suites, 2158 tests.
- Web production build: no secret in client chunks.
- Playwright: 33 of 34. `auth.spec` "signup is closed…" fails only because this Mac's `apps/web/.env.local` sets `OVERLOAD_SIGNUP_MODE`, which the e2e server loads; the config blanks only the legacy `OVERLOAD_SIGNUP_OPEN`. With `OVERLOAD_SIGNUP_MODE=closed` all 8 auth tests pass. Follow-up: have `playwright.config.ts` set the mode to `closed`.

### 9.6 Production plan (R1 additions; not authorized)

- **The iPhone half needs a new Production build.** It adds native modules and permission strings, so it cannot reach TestFlight 1.0.0 (3) by OTA; `npm run mobile:update:production` would refuse the fingerprint mismatch.
- The web and API are additive. No migration and no environment change.
- Re-date `2026-12-04-progress-cards` at the release.
- If the iPhone R1 build is not distributed with the web release, reword the release note for the website only, so the installed app's What's New never describes screens it lacks.

### 9.7 Revision: camera/video diagnosis, broadcast Spotlight, compact overlays (2026-12-05)

Tickets OVE-304, OVE-305, OVE-306; spec §21.6 and RD-51 to RD-55. Everything in this revision is JavaScript, so it runs on the **same Overload Dev build `f3cdf8d0`** (runtime `a2f8b038`). There is no new build.

**Why the phone said "Update Overload to use the camera and video" (RD-53).** That note appears only when the running app has no `OverloadCardVideo` native module. The run checked build `f3cdf8d0` itself:
- its IPA contains the module and `ExpoVideo`;
- the app's module provider registers both;
- the module is named `OverloadCardVideo` in Swift and in JavaScript;
- the build has the camera, microphone, and add-photos strings;
- its profile includes your iPhone.

A development build runs whatever JavaScript Metro serves without checking that the binary matches, so an **older** Overload Dev binary connected to Metro shows R1's composer without the module. The staging update cannot cause this: it only reaches runtime `a2f8b038`, which has the module. The run could not read your phone's runtime (the inspector connection closed). **The cause on your phone is unverified until you read Diagnostics (step 1).**

**R2-0: Confirm the build (do this first).**
1. Open Overload Dev → **More → Diagnostics → Native capabilities**.
2. Expected on the right build: **Build runtime `a2f8b0386b`**, and **Card camera and video**, **Video playback**, and **Photo picker** all reading **Available**. **JavaScript runtime** reads `a2f8b0386b` (or "—" if it can't be read; then rely on Build runtime).
3. If **Build runtime** is anything else, or the footer says "This build is for runtime …, but the JavaScript it is running needs …":
   - install `f3cdf8d0` from `https://expo.dev/accounts/wtrhodes/projects/overload/builds/f3cdf8d0-c1b2-4f3e-afdf-29e690078fd6` (tap **Install**; it replaces Overload Dev in place);
   - open it, connect to the staging development server or let it load the staging update, then repeat step 1.
4. If Build runtime is `a2f8b0386b` but Card camera and video says **Not in this build**, stop and report it: that would be a real defect, and none of the run's evidence points to it.

**R2-1: Camera and video (repeat R1-3 to R1-5 once R2-0 passes).** Take a photo, choose a photo, record a video, and choose a video. Preview a video card. Export it (the text and branding appear on every frame, and it plays in Photos). Share it through the iOS sheet.

**R2-2: Spotlight broadcast.** Swipe to **Spotlight** on Dark, Light, a photo, and a video:
- the header shows the lockup and a blue **TRAINING HIGHLIGHT** tag over a thin accent rule;
- the blue slab shows "LOGGED SET" (or "GOAL REACHED") and the name in capitals;
- the board shows **WEIGHT 310 lb | REPS 11** with a divider, and "lb" sits on the number's line;
- a bodyweight set shows **LOAD Bodyweight | REPS 12**, and a goal shows its target with "Reached with …" under it;
- the footer shows the date (when on) and three small accent bars.

**R2-3: Compact overlays.** On a photo, all three templates leave most of the photo visible. Classic is a small block at the bottom left, Spotlight a lower-third, and Panel a shorter panel. The text is still easy to read on a bright photo, and the Overload lockup is visible. Turn the date and the identity chips on and off: they appear and disappear as before.

**Pass:** each export (image and video) matches its preview; nothing is clipped; no new permission prompts.

**Staging delivery (revision).**
- **Feature PR:** #431, squash-merged into `staging` as `32430cb` on 2026-12-05. The Vercel staging deployment succeeded.
  - Ticket PRs: #429 (OVE-304 Diagnostics) and #430 (OVE-305 and OVE-306 renderer, tests, docs). Both include the independent review's fixes.
- **No new build.** The iOS fingerprint is still `a2f8b0386b99686a4b0c8cdebb713942ac6217da`, so build `f3cdf8d0` runs it.
- **Staging OTA:** published with `npm run mobile:update:staging`, to the **`staging` channel only**.

  | Field | Value |
  | --- | --- |
  | Update group | `49731ab0-6a81-46f5-a643-d49ae82f5d81` |
  | iOS update | `01a2485a-4ec3-7583-9404-05d0dadc66f2` |
  | Runtime | `a2f8b0386b99686a4b0c8cdebb713942ac6217da` |
  | Commit | `32430cb` |

- **Checks run on the feature branch:**
  - lint, typecheck, format;
  - unit tests: mobile 1011, web and shared 3114, workspace boundaries;
  - integration: 131 suites, 2158 tests;
  - production build, with no server secret in the client bundle;
  - Playwright `cards` and `cards-video`: 7 of 7 (one flake on the first run passed 4 of 4 on repeat).
- **Unverified until R2-0 to R2-3 are done on the iPhone:**
  - the phone's actual runtime;
  - the camera and library (photo and video), the video preview, the export, and the share sheet;
  - the Spotlight and compact overlays as drawn on the device.
- **Nothing reached Production:** no merge into `main`, no `production` channel, and no TestFlight upload.

### 9.8 Refinement R3: native media fix and framing controls (2026-12-05)

Tickets:
- OVE-307: identifiable builds;
- OVE-308: the framing engine;
- OVE-309: iPhone Adjust mode;
- OVE-310: web Adjust and delivery.

Spec §21.7 and RD-56 to RD-63; design §17.

**Why camera and video were unavailable (RD-56).**
- **What your Diagnostics showed:** build runtime `2e4a65d9cd`; photo picker Available; card camera and video missing.
- **Cause:** that binary is a pre-R1 Overload Dev build (`c22ac9a0` or `f4c6f802`) running R1's JavaScript from the development server. A development build never checks that the JavaScript matches the binary. R1 build `f3cdf8d0` was never on the phone.
- **Why it went unnoticed:** every Overload Dev build was labelled "0.1.0 (1)", so the binaries looked alike.
- **The fix:** each development build now gets its own build number, and Diagnostics shows it.

**R3-0: Install the R3 build (required; it replaces Overload Dev in place, and your sign-in stays).**
1. On the iPhone, open `https://expo.dev/accounts/wtrhodes/projects/overload/builds/086c1d0e-42e8-499c-90e8-627d47a41494` and tap **Install**.
2. Open Overload Dev → **More → Diagnostics → Native capabilities**. Expected:
   - **Installed build:** `0.1.0 (2)`;
   - **Build runtime:** `4f0548ab4d`;
   - **Card camera and video**, **Video playback**, and **Photo picker:** all **Available**;
   - no "Install the latest Overload Dev build" footer.
3. If Installed build still reads `0.1.0 (1)`, the old binary is still installed. Delete Overload Dev from the home screen, then repeat step 1.

| Build | Value |
| --- | --- |
| EAS build | `086c1d0e-42e8-499c-90e8-627d47a41494` (development profile, channel `staging`) |
| Version | 0.1.0 (2) |
| Runtime and fingerprint | `4f0548ab4d9ee727de57f7cd31fbb60741653ad6` |
| Checked in the IPA | `OverloadCardVideo` (with `videoInfo` and the framing compositor), `ExpoVideo.framework`, `ExpoImageManipulator.framework`, the image picker, and the camera, microphone, photos, and add-to-Photos usage strings |

**R3-1: Camera and video (`p28-cards@example.com`).** These are the R1 checks R1-3 to R1-5, now on the right build:
- take a photo; choose a photo; record a video; choose a video;
- a video card's preview plays;
- **Share video** makes a video that plays in Photos, with the card on every frame;
- **Save Video** and **Save Image** appear in the share sheet.

**R3-2: Framing a photo.** Choose a portrait photo, then tap **Adjust** (beside the media chip).
- The card gets a blue ring, the chips give way to "Pinch to zoom. Drag to move. Fill, 100 %", and the toolbar replaces Share.
- **Drag:** the photo moves under the card's text and lockup, which stay put. It stops at the photo's edge: no empty band ever appears in Fill.
- **Pinch:** it zooms about your fingers, from 100 % to 400 %, with a light tick at each end. Pinching in stops at 100 %.
- While adjusting, swiping doesn't change the template, the screen doesn't scroll, and dragging down doesn't pull the sheet closed.
- **Fit** shows the whole photo on the dark backdrop. **Fill** covers the card again.
- **Flip** mirrors the photo only; the text and the Overload lockup read normally.
- **Reset** returns to Fill at 100 %, centered and unflipped.
- **Done** brings back the chips and Share. Swipe templates: the framing stays.
- **Share**, then **Save Image**: the image in Photos matches the preview exactly (crop, zoom, position, flip).

**R3-3: Framing a video.** Choose a landscape clip and a portrait clip, then repeat R3-2.
- The preview plays with the framing as you adjust it.
- **Share video**, then **Save Video**. On every frame of the saved video, the crop, zoom, position, and flip match the preview, and the card isn't mirrored.
- Check one short clip (1–5 s) and one long clip (over 30 s; the video uses its first 30 s).
- Choosing a new photo or video starts it unframed (Fill, 100 %).

**R3-4: VoiceOver (optional).** In Adjust mode the card reads "Photo or video, Fill, 100 %". Swipe up or down to zoom. The actions rotor offers Move left, Move right, Move up, and Move down.

**R3-5: Web (staging URL, same account).** On a set or goal card, choose a photo or video, then click **Adjust**:
- drag the preview; Ctrl/⌘ + scroll or pinch to zoom; use the Zoom slider;
- Fill/Fit, Flip, and Reset;
- template tiles and the download keep the framing.

**Pass:** every export matches its preview, nothing is uploaded, and no new permission prompts appear.

**Device behaviour stays unverified until you complete R3-0 to R3-3.** The run checked the code, the IPA's contents, the Swift compositor (on this Mac), and the web in Chrome. It could not use a physical iPhone.

**Staging delivery (R3).**
- **Feature PR:** #438, squash-merged into `staging` as `181ec29` on 2026-12-05. The Vercel staging deployment succeeded.
  - Ticket PRs: #433 (OVE-308), #434 (OVE-307), #435 (OVE-309), #436 (OVE-310), and #437 (the independent review's nine fixes, spec RD-64).
- **New build:** `086c1d0e` (0.1.0 (2)), runtime `4f0548ab4d9ee727de57f7cd31fbb60741653ad6`. The merged code resolves to the same runtime.
- **Staging OTA:** published with `npm run mobile:update:staging`, to the **`staging` channel only**. Only build 0.1.0 (2) can receive it; older Overload Dev builds receive nothing.

  | Field | Value |
  | --- | --- |
  | Update group | `20150c55-789d-44a0-b462-958ec630eb12` |
  | iOS update | `01a2489a-b750-79ed-a2c3-d51336445f84` |
  | Runtime | `4f0548ab4d9ee727de57f7cd31fbb60741653ad6` |
  | Commit | `181ec29` |

- **Checks run:**
  - lint, typecheck, format;
  - unit tests: mobile 1034, web and shared 3159, workspace boundaries;
  - integration: 131 suites, 2158 tests;
  - production build, with no server secret in the client bundle;
  - Playwright `cards` and `cards-video`: 8 of 8;
  - the Swift harness on this Mac;
  - a browser check of the web composer on overload-dev at phone and desktop widths.
- **Unverified until R3-0 to R3-3 are done on the iPhone:** the installed build and its capabilities, the camera and library, the gestures, and the framed image and video exports in Photos.
- **Nothing reached Production:** no merge into `main`, no `production` channel, and no TestFlight upload.

### 9.9 Refinement R4: fluid gestures, seamless templates, and position (2026-12-06)

Tickets:
- OVE-311: placement in the shared renderer;
- OVE-312: iPhone gestures, carousel, and Position;
- OVE-313: web Position, docs, and delivery.

Spec §21.8 and RD-65 to RD-73; design §18.

**No new build.** R4 is JavaScript only: it uses native code already in build 0.1.0 (2) (runtime `4f0548ab4d9ee727de57f7cd31fbb60741653ad6`). If **More → Diagnostics** shows **Installed build 0.1.0 (2)**, the staging update arrives on its own. Close Overload Dev fully and open it twice.

**R4-1: One continuous gesture (`p28-cards@example.com`).** Open a set or goal card, choose a portrait photo, then tap **Adjust**.
- **Pinch while moving:** place two fingers and spread them while sliding them across the card. The photo zooms and moves at the same time, and the spot under your fingers stays under them.
- **Change direction:** reverse direction mid-pinch. It follows smoothly.
- **Change fingers:** lift one finger and keep dragging with the other, then put the second finger back and pinch again. The photo never jumps.
- **The screen stays still:** the composer now covers the whole screen. Nothing drags, bounces, or closes, the screen doesn't scroll, and the template carousel doesn't move.
- **Bounds:**
  - Fill never shows an empty edge.
  - Fit keeps the whole photo on the card.
  - Pinching stops at 100 % and 400 %, with a light tick at each limit.
- **Fit, Flip, Reset, and Done** work as in R3. The status line under the card updates when your fingers lift.
- Repeat with a landscape video and a portrait video. The clip keeps playing while you adjust.

**R4-2: Swiping templates without a flash.** With a photo (and again with a video), swipe slowly and quickly between Classic, Spotlight, and Panel.
- Each card is complete while it slides and when it lands, with no grey stand-in, blank frame, or loading tick.
- A video keeps playing through the swipe and doesn't restart. Swipe slowly so two pages show at once: the clip plays on both, and no page freezes or goes black. One player feeds every page, which only an iPhone can confirm.
- With a large photo (for example a full-resolution camera photo), swipe and adjust for a minute. The card never goes blank or reloads.
- Your photo or video, its framing, and Date, Display name, and Username stay as you set them.

**R4-3: Position.** Under **Background**, a 3 × 3 **Position** grid shows the current position's name.
- Defaults: **Bottom left** on Classic and Spotlight, **Bottom center** on Panel. The cards look exactly as they did in R3.
- Tap each of the nine cells on each template.
  - The card's text and numbers move together and keep their layout.
  - The Overload lockup is always visible.
  - Nothing is clipped or off the card.
  - Classic's lines align left, center, or right with the column.
  - Spotlight's header and footer stay put while its two panels move.
  - Panel narrows on the left and right columns.
- Once you pick a position, it stays when you swipe templates or choose new media.
- Share or save an image and a video at a non-default position (for example **Top right**). In Photos, the image and every frame of the video have the text exactly where the preview had it.
- Your name stays off unless you turn it on.
- **VoiceOver (optional):** each cell reads like "Top left, radio button". The grid is hidden in Adjust mode.

**R4-4: Web (staging URL, same account).**
- A **Position** grid with the current name sits under Background.
- Clicking a cell, or using the arrow keys (Left and Right step through the cells, Up and Down change row, Home and End), moves the preview and the template tiles.
- **Download** and **Download video** use the same position.

**Pass:** every export matches its preview, nothing is uploaded, and no account data changes.

**Device behaviour stays unverified until you complete R4-1 to R4-3 on the iPhone.**

What the run checked:
- **Real Chrome (Playwright):**
  - the iPhone's own card page: each live page is pixel-equal to its exported PNG (mean difference ≤ 0.25 / 255) across 3 templates × 3 positions × 3 framings;
  - web video: every recorded frame matches the preview (mean difference 0.9–1.6 / 255, against about 31 for the wrong position).
- **The Swift compositor on this Mac:** with a renderer-made Panel "top right" overlay, the text pixels are white on every exported frame.

**Staging delivery (R4).**
- **Feature PR:** #445, squash-merged into `staging` as `222d684` on 2026-12-06. The Vercel staging deployment succeeded.
  - Ticket PRs: #440 (design, preview, spec), #441 (OVE-311), #442 (OVE-312), #443 (OVE-313), and #444 (the independent review's fixes).
- **No new build.** The merged code still resolves to runtime `4f0548ab4d9ee727de57f7cd31fbb60741653ad6`, the runtime of build `086c1d0e` (0.1.0 (2)).
- **Staging OTA:** published with `npm run mobile:update:staging`, to the **`staging` channel only**. Only build 0.1.0 (2) can receive it.

  | Field | Value |
  | --- | --- |
  | Update group | `5a420c97-347c-4b55-a8d4-b424731713db` |
  | iOS update | `01a24be7-45e4-7a6a-9522-49c07739c4c3` |
  | Runtime | `4f0548ab4d9ee727de57f7cd31fbb60741653ad6` |
  | Commit | `222d684` |

- **Checks run:**
  - lint, typecheck, format;
  - unit tests: mobile 1045, web and shared 3177, workspace boundaries;
  - integration: 131 suites, 2158 tests;
  - production build;
  - Playwright `cards`, `cards-video`, and `cards-iphone-page`: 10 of 10;
  - the Swift harness on this Mac.
- **Independent review:** 8 findings. Six were fixed in #444:
  - the photo is decoded once from one shared blob URL;
  - requests queued before a web-view reload are dropped;
  - a golden test pins R3's default drawings;
  - the pager re-aligns when its width changes;
  - letter-spaced rows align by their ink;
  - tapping the shown default chooses it.

  One is a device check, added to R4-2 (one video player on several pages). One was kept: the grid's radio state follows the Background chips on the same screen.
- **Unverified until R4-1 to R4-3 are done on the iPhone:** the gestures, the swipe with no flash, the shared video player, memory with a large photo, and the positioned exports in Photos.
- **Nothing reached Production:** no merge into `main`, no `production` channel, and no TestFlight upload.

### 9.10 Owner acceptance (iPhone, 2026-12-06)

The owner tested Overload Dev, with the R4 staging update, on a physical iPhone. Only the five checks below were reported, and they are recorded as **owner-verified**. Everything else in this runbook keeps its earlier status.

| # | Owner-verified check | Result | Covers |
| --- | --- | --- | --- |
| A1 | Pinch to zoom and pan at the same time, without lifting fingers | **GREEN** | R4-1 (the continuous gesture) |
| A2 | Swiping between templates is smooth with no flicker, and the framing is kept | **GREEN** | R4-2 (no flash; framing kept) |
| A3 | All nine positions work across the templates | **GREEN** | R4-3 (positions on the device) |
| A4 | The saved photo matches the preview: crop, position, statistics, and branding | **GREEN** | R3-2 last step; R4-3 image export |
| A5 | The exported video plays in Photos, with matching framing, and the statistics and branding are visible throughout | **GREEN** | R3-3 export; R4-3 video export |

**Not performed, so not passed.** These stay unverified until someone does them:
- **Camera capture:**
  - taking a photo and recording a video with the camera;
  - the camera and microphone prompts;
  - camera denial and recovery.

  This covers R1-3, R1-4, R1-6, and R3-1.
- **Library video edge cases:**
  - a clip over 30 s is trimmed to its first 30 s;
  - cancelling an export;
  - a 1–5 s clip.

  This covers R1-5 and R3-3.
- **Gesture and swipe details not separately reported:**
  - the 100 % and 400 % limits and their ticks;
  - Fit bounds, Flip, and Reset during Adjust;
  - adjusting a playing video;
  - one video playing on two pages at once;
  - the large-photo soak.

  This covers R4-1 and R4-2.
- **Share sheet:** the destinations (Messages, AirDrop, Files, Instagram Story) and Save Image and Save Video in the share sheet (Check 2, R1-3, R1-4).
- **Accessibility:** VoiceOver, Reduce Motion, and the largest Dynamic Type size (R1-2, R1-7, R1-8, R3-4, R4-3).
- **Identity:** stays off until switched on (Check 3).
- **Web:** Checks 1 and 4, §9.3, R3-5, and R4-4. **Safari video export** (MediaRecorder) has never been checked; Chrome has, by Playwright.
- **Diagnostics:** the build reading (R2-0, R3-0). The gestures could only work on the R4 code, but the build number was not reported.

**Design feedback (not blocking):** some templates look less attractive at certain positions, and the 3 × 3 selector could be more intuitive and polished. Tracked in **OVE-314** (Backlog, design first). Not implemented.

### 9.11 Refinement R5: 60 s videos, Change media, and Trim (2026-12-06)

R5 (design §19, spec §21.9, RD-74 to RD-84) fixes the owner's report that a 47 s video exported only 30 s. The cause was a deliberate 30 s limit in the composer's JavaScript, with a chip label that showed the source's length rather than the exported one; the installed exporter made a clean 30.000 s file as asked. R5 ships in two steps. **Nothing in R5 is in Production.**

#### 9.11.1 Step 1: 60 s, the export line, and Change media (OVE-325)

No new build is needed. Step 1 changes only JavaScript, and the iOS runtime stays `4f0548ab4d9ee727de57f7cd31fbb60741653ad6`, so it reaches the installed Overload Dev 0.1.0 (2) as a staging update. The run proved the unchanged exporter, given the values Step 1 sends, makes a 47.0 s file from a 47 s clip, a 60.0 s file from a 72 s clip, and a 24.5 s file from a range ending at 0:24.5 (`modules/overload-card-video/test/run.sh`, macOS). The camera's 60 s stop is passed straight to iOS's own `videoMaximumDuration`; it needs no rebuild.

**Owner checks on the iPhone** (Overload Dev, after the Step 1 update; `p28-cards@example.com`):

1. **The 47 s clip.** Open a set card. Media → Choose from Library → a 40–55 s video.
   - Pass if the chip reads "Video · 0:47" (the clip's length) and the line under the Media row reads "Exports the whole clip · 0:47".
   - Pass if the preview plays the whole clip, then loops.
   - Share video → Save Video. Pass if the file in Photos runs the whole 47 s, with the statistics and branding to the end.
2. **A clip over 60 s.** Change → Choose from Library → a 70–90 s video.
   - Pass if the chip reads "Video · 1:00" and the line reads "Exports 0:00.0–1:00.0 of 1:12 · Up to 60 s" (with that clip's length).
   - Save Video. Pass if the file in Photos is 1:00.
3. **The camera stops at 60 s.** Change → Take Photo or Video → record video. Pass if recording stops by itself at 1:00, and the card uses it whole.
4. **Change media keeps the card.** With a photo: choose Panel, pick Top right, and turn Date off. Then Change → Choose from Library → a video.
   - Pass if Panel, Top right, and Date off are kept.
   - Pass if Adjust starts unzoomed and centered.
   - Pass if Change → Remove Photo or Video returns to Dark, the Media row disappears, and Cancel in the menu changes nothing.
5. **The media chip only selects.** With media chosen, tap Dark, then the media chip. Pass if it makes the media the background again without opening the menu.

**Owner checks on the web** (the staging URL, `p28-cards@example.com`, desktop and phone width):

1. Photo or video… → a 40–55 s video. Pass if the line under the buttons reads "Exports the whole clip · 0:47" and the downloaded video runs the whole clip.
2. Change… → a 70–90 s video. Pass if the line reads "Exports 0:00.0–1:00.0 of …· Up to 60 s" and the download is 1:00.
3. With a photo, choose Panel, pick Top right, and turn Date off, then Change… → a video. Pass if those are kept and Adjust is reset. Remove returns to Dark.

#### 9.11.2 Step 2: Trim (OVE-326 to OVE-328)

Step 2 changes the native exporter (a start time, the timeline's frames, and a capability flag), so it needs the **new Overload Dev build** listed in §9.11.3. Install it from the link there before these checks. On the old build (0.1.0 (2)) and on TestFlight 1.0.0 (4) there is no Trim chip, and a longer clip uses its first 60 s (design §19.5). Check that on the old build first if it is still installed.

**Owner checks on the iPhone** (the new Overload Dev build; `p28-cards@example.com`):

1. **Trim is there.** Open a set card, then Media → Choose from Library → a 70–90 s video. Pass if the Media row shows Change, Adjust, and **Trim**.
2. **The timeline.** Tap Trim.
   - Pass if the chips are replaced by Start / Length / End, a strip of eight frames from the clip, and "0:00 · Up to 60 s · 1:12" under it.
   - Pass if the bar shows Cancel, Reset, and Done, and the template can't be swiped.
3. **Drag the start handle** right by about 10 s. Pass if the preview holds on the frame at the handle while you drag, the readout follows in tenths, and the card loops from the new start once you let go.
4. **Slide the range.** Drag inside the outlined range. Pass if the whole range moves, keeps its length, and stops at the clip's end with one tick.
5. **The limits.**
   - Drag the end handle right past 60 s of length. Pass if the start comes along, with one tick.
   - Drag the start handle onto the end. Pass if it stops 1 s before the end.
6. **Cancel, Reset, Done.**
   - Cancel restores the range from when Trim opened.
   - Reset returns to 0:00.0–1:00.0.
   - Done keeps the range. Pass if the line reads "Exports 0:12.4–0:52.4 of 1:12" (your range), and the chip shows its length.
7. **The export matches.** Share video → Save Video. Pass if the file in Photos starts on the frame where the range starts, runs its length, and has the statistics and branding throughout. Repeat once with a range that ends at the clip's end.
8. **Zoom, position, and template are kept.** With a range set, Adjust → zoom and move the clip, pick Top right and Panel, then export. Pass if the file has all three and the range.
9. **VoiceOver.** Turn on VoiceOver and open Trim.
   - Pass if each handle reads "Start of clip, 0:12.4" or "End of clip, …, adjustable".
   - Pass if a swipe up or down moves it half a second.
   - Pass if the readout reads as one line.
10. **Change resets the range.** Change → Choose from Library → another video. Pass if Trim closes and the line says the new clip's whole length or its first 60 s.
11. **Cancel an export.** Start Share video on a long range, then tap Cancel. Pass if it stops and nothing is saved.
12. **A long source.** A 3–5 minute video. Pass if Trim opens within a few seconds, the frames appear, and dragging stays smooth.

**Owner checks on the web** (the staging URL, desktop and phone width):

1. Photo or video… → a 70–90 s video → **Trim**. Pass if the panel shows the readout, eight frames, two handles, and Cancel / Reset / Done. While it is open, the Position grid is set aside, and Share and Download are disabled until Done or Cancel.
2. **Keyboard.** Tab to "Start of clip".
   - Pass if → and ← move it half a second, and Page Up and Page Down move it 5 s.
   - Pass if Home and End go to the limits.
   - Pass if a screen reader reads the time.
3. **Pointer.** Drag a handle, and drag inside the range. Pass if they behave as on the iPhone, and the preview holds the edge while dragging.
4. Done, then Download video. Pass if the file starts at the range's start and lasts its length (recording takes that long; keep the tab open).

**Not verified by the run (device only):**
- the drag's feel and frame rate on a real iPhone;
- the haptic tick;
- VoiceOver speech;
- frame-strip speed on long or 4K/HDR sources;
- the saved files in Photos.

The run verified the native exporter on macOS (the harness) and the web in Chrome.

Step 1's staging delivery (PR, commit, and update group) is recorded in §9.11.3.

#### 9.11.3 Staging delivery record (2026-12-07; nothing in Production)

| Step | What | Where |
| --- | --- | --- |
| 1 | PR #455, squash `2c2e11e` | `staging` (web deployed by Vercel) |
| 1 | OTA group `61fe0e04-418a-40ca-a9d2-880df8bc0dae` (iOS update `01a24f02-6bdd-704a-9713-db2d0eb6aa9f`) | Expo `staging` channel, runtime `4f0548ab…`, for Overload Dev **0.1.0 (2)** |
| 2 | PR #456, squash `3622b66` (with the independent review's fixes, OVE-329) | `staging` (web deployed by Vercel) |
| 2 | **New Overload Dev build 0.1.0 (3)**, EAS build `826834bb-6c24-4e45-8c61-1698706811c6`, development profile, internal distribution | Install: <https://expo.dev/accounts/wtrhodes/projects/overload/builds/826834bb-6c24-4e45-8c61-1698706811c6> |
| 2 | OTA group `f694771c-1097-4548-a545-dc5f2fa6d0f3` (iOS update `01a24f29-695a-7e6e-a177-43c33098cd90`) | Expo `staging` channel, runtime `dd7771ba726dc0a7f83a1669244aab4a6fc52f87`, only for 0.1.0 (3) |

What this means on the owner's phone:
- **0.1.0 (3)** has Step 1 and Trim.
- **0.1.0 (2)** keeps Step 1 only (OTA `61fe0e04`), with no Trim chip. That is the older-build behaviour of design §19.5.
- **TestFlight 1.0.0 (4)** (Production, runtime `ce409536`) is unchanged.

No Production merge, Production OTA, TestFlight build, or Production data change was made.

**Before a Production release** (owner approval required):
- the owner checks in §9.11.1 and §9.11.2 on 0.1.0 (3) and the staging web;
- a production build, because the runtime changed, so an OTA can't carry Trim to 1.0.0 (4);
- re-dating the provisional What's New entry `2026-12-06-card-video-trim`, and holding it out of a web-only release.

Workout Corrections & Recovery (#454) is also still on staging only, and both can be released together.

#### 9.11.4 Production release (2026-12-07)

**Release A (web) is LIVE.**
- #458 → `main` `e617f30`, Vercel `overload-training-k5kzd2c95`.
- The website has 60 s videos, Change media, and Trim.

**Release B is UPLOADED, with App Store Connect pending.**
- iPhone build **1.0.0 (5)**: EAS `a5e01aaa-88f5-43cc-a2fd-270593fcc19d`, runtime `bf0aa15a16c217029a857da0223375859672757c`.
- The native exporter's start time and frames are in the IPA.
- Submission `1371be9f` uploaded the build.
- The group, any review, and availability are owner steps (record §9).

**Old builds:** builds 1.0.0 (1)–(4) never show Trim, because they lack `supportsClipRange`, and they receive no update.

**What's New:** `2026-12-07-card-video-trim` waits in draft PR #460.

**Record:** `docs/releases/2026-12-workout-corrections-card-trim-production.md`.

**Final iPhone acceptance on build (5):**
- Checks 1, 6, 7 and 10 of §9.11.2, on a 70–90 s video;
- Change in §9.11.1;
- Diagnostics shows the runtime `bf0aa15a…` and "Installed build" 5.

## 10. Production readiness (assessed 2026-12-06; read-only, nothing released)

### 10.1 What would reach Production

`main` is `dccf057`, and staging is `39abacb`. Apart from docs, the code difference is Pitch 28 only: R0 #414, R1 #422, R1 revision #431, R3 #438, R4 #445, and their runbook records. Some other pitches' runbooks and release records also carry close-out notes written on staging after their releases; those are docs only.

- **Web:**
  - the `/cards/goal|set|workout/[id]` pages and server actions;
  - share entry points on goals and history;
  - `workout-share-menu`;
  - the shadcn `toggle-group` component;
  - the card composer (templates, video via MediaRecorder, framing, Position).
- **Mobile API** (additive): `GET /api/mobile/v1/cards/{goals,sets,workouts}/{id}`.
  - Free, read-only, and account-scoped, with isolation coverage in `isolation/mobile-api.int.test.ts`.
  - No existing response changes, and the minimum app version is unchanged.
- **Shared package:**
  - `cards/` (content, copy, framing, render, the generated renderer, video) and `contracts/cards.ts`;
  - the release note `2026-12-04-progress-cards` (significant, internal).
- **iPhone (needs a new binary):**
  - the native module `modules/overload-card-video` (an AVFoundation compositor);
  - new dependencies `expo-video` and `expo-asset`;
  - `expo-image-picker` now has the camera and microphone enabled, and a new `NSPhotoLibraryAddUsageDescription` string;
  - the card screens, and Diagnostics "Native capabilities".
- **Tooling:**
  - `cards:renderer` scripts;
  - `eas.json` development `autoIncrement` (development profile only);
  - `.prettierignore` for the generated renderer.
- **Migrations: none.** `apps/web/prisma` is identical on both sides.
- **Environment variables, providers, billing: none.** Cards are Free and use no capability. They make no external call and use no new Storage bucket.

### 10.2 Checks and reviews on record

- **Every round:** lint, typecheck, format, unit, integration (131 suites, 2158 tests), the production build with its client-bundle secret check, and Playwright `cards` and `cards-video`.
- **From R4:** Playwright `cards-iphone-page`, a real-Chrome comparison of the iPhone card page with its exports.
- **Swift compositor harness:** run on this Mac.
- **Independent reviews and their fixes:**
  - R0: #420;
  - R1: #427, including the native fix RD-50;
  - R1 revision: #429 and #430;
  - R3: #437, nine fixes;
  - R4: #444.
- **Known limitations:**
  - see §9.10's "Not performed" list;
  - Safari's MediaRecorder is unverified;
  - local Playwright `auth.spec` "signup is closed" fails only with this Mac's `.env.local` (§9.5).

### 10.3 Blocking and remaining risks

1. **OVE-315 is resolved on staging** (2026-12-06). It must reach Production in release A, before build (4) is submitted.
   - **The old text:** the live `/privacy` page still says "The iPhone app doesn't use your location, contacts, camera, microphone, or Apple Health." It stays wrong until release A ships.
   - **The new text:** a "Progress cards: photos, videos, the camera, and the microphone" part, separated into four steps:
     - **choosing:** iPhone media comes through the system picker, and the website gets only the file you pick;
     - **recording:** the camera on tap; the microphone prompt and why; the recording stays on the iPhone, and the card video is silent;
     - **making the card:** on the device; not uploaded or kept by Overload; an image card carries no hidden photo details; temporary copies are deleted when done, except that the camera's original recording or a copy left by a crash can stay in the app's private storage until iOS clears it, and Overload doesn't send them anywhere;
     - **saving and sharing:** add-only to Photos via the share sheet, Download and Share on the web, and other apps' terms.
   - **Kept unused:** location, contacts, and Apple Health stay listed as unused, and push notifications as not sent.
   - **Independent review:** no false claim about uploads, servers, or third parties. Five wording points were applied:
     - copies that can outlive the card;
     - the phone browser's camera option in the file chooser;
     - the microphone prompt as "may ask", because its timing on the device is unverified;
     - the file name;
     - Photos off stops only saving.

     Not claimed until a device check: that card videos carry no source metadata. Possible later hardening: sweep the picker's cache and leftover recordings when a card opens.
   - **Withdrawal:** "Withdraw a choice" now covers turning off the camera, the microphone, or Photos in iOS Settings.
   - **Date:** the date is 2026-12-06. If release A ships on another day, move `PRIVACY_POLICY_UPDATED_ON` to the Production day in the release branch.
   - **Owner: App Store Connect App Privacy.** The recommended answers stay as in the OVE-265 runbook §3:
     - card media isn't collected, because nothing leaves the device for Overload or a partner;
     - **Audio** stays "No";
     - **Photos or Videos** stays "Yes", for feedback screenshots only.

     You make the declaration.
   - **Owner decision: an in-app notice.** The policy promises an in-app notice for a significant change, and this change describes new uses that arrive with build (4). The recommendation is to add one sentence to the held release note in release B: "The privacy policy now explains how cards use the camera, microphone, and Photos."
2. **Owner acceptance still open:**
   - **Required before release:**
     - camera photo and video capture with the permission prompts (R1-3, R1-4);
     - one web pass on staging (Check 1, R4-4, and a video download);
     - Check 3 (identity stays off).
   - **Recommended:** Safari video export, VoiceOver basics, and the share-sheet destinations.
3. **What's New on old builds.**
   - The iPhone reads release notes from the API, so once the web ships, TestFlight 1.0.0 (1)–(3) show "Progress cards" for screens they don't have.
   - Ship the note only with the new build (§10.4, release B), as 21l did.
4. **OTA split by runtime.**
   - After release, `main`'s JavaScript has a new fingerprint. `npm run mobile:update:production` from `main` targets only the new build's runtime, so builds (1)–(3) (runtime `920ec3f2…`) get nothing.
   - A hotfix for them would have to be published from a commit with the old fingerprint.
5. **Beta App Review.**
   - New permissions can trigger review of the external build.
   - The reviewer account (`apple_reviewer`) has no logged history. It can reach a card only by finishing a workout. Seeding it would be a Production data write, which only the owner can authorize.
6. **A device-only failure mode** (the shared video player, memory) was checked only on the owner's phone and only as far as §9.10 reports.

### 10.4 Release plan (for the owner to authorize; nothing done)

**Release A: web and API** (`docs/pipeline/production-promotion-prompt.md`).
1. OVE-315 is fixed on staging (#448). Have the owner read `/privacy` on the staging URL.
2. Create a release branch from `main` (`dccf057`) and bring in the Pitch 28 code from staging. Staging's code is `main` plus Pitch 28, so a tree diff works.
3. Include OVE-315.
4. **Hold the release note** until release B: remove `2026-12-04-progress-cards` from the release branch, or reword it for the web only. The recommendation is to hold it.
5. Compare the release with `staging`, excluding the held note.
6. Run the full checks again.
7. Open the release PR into `main`.
8. Once the owner merges it, check Vercel Production:
   - `/cards/*` needs sign-in;
   - the three mobile GETs return 401 without a token;
   - app-config is unchanged.
9. Rollback: promote the previous Production deployment (now `dccf057`'s) in Vercel. There is no migration, so nothing else needs undoing.

**Release B: the iPhone build and note** (owner steps).
1. Build from `main` after release A, from `apps/mobile`: `npx eas-cli build --platform ios --profile production --non-interactive`. The build number becomes 1.0.0 (4), with a new runtime.
2. Before submitting, confirm the IPA contains:
   - `OverloadCardVideo`;
   - `ExpoVideo`;
   - the camera, microphone, photos, and add-to-Photos strings.
3. Submit with `eas env:exec production "EAS_BUILD_PROFILE=production npx eas-cli submit --platform ios --id <build> --non-interactive --wait"`.
4. The owner adds the build to "iOS Overload Beta" and answers any review questions.
5. After the owner's device smoke test on build (4), re-date the release note to that day and ship it in a small release PR.
6. **No Production OTA is needed:** build (4) embeds the JavaScript. Publish a Production OTA only for a later fix, and only for build (4)'s runtime.
7. Rollback: testers keep or reinstall build (3) in TestFlight. Expire build (4) in App Store Connect if needed. An OTA can return build (4) to its embedded bundle with `update:roll-back-to-embedded`.

**Owner acceptance for release B, on build (4):**
- sign in;
- a goal card and a set card;
- camera photo and video;
- Save Image and Save Video;
- one video export in Photos;
- Diagnostics shows the new runtime.
