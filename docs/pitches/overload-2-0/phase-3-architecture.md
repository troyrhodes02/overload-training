# Overload 2.0 · Phase 3: Navigation, information architecture and social experience (owner-approved 2026-12-07)

## 1. Summary

This is a design proposal for owner review. Nothing here is approved, and nothing in the app, its skills or its data has changed. It builds on the Phase 1 audit and on the owner's chosen visual direction, Round 3 C "Signature Night Refined — Layered". Every board keeps:

- the combined Strength Block and week card under the greeting;
- the inline set editor;
- the pencil for Correct;
- the compact Overload mark on Today.

The recommendations:

- **Navigation**
  - **The same five destinations everywhere:** Today · History · Plan · Goals · You. Same order, names and icons on the iPhone app, phone browsers and desktop.
  - **Phone browsers:** the menu button goes; they get the iPhone's bottom tab bar.
  - **Desktop:** a sidebar of the five destinations with their sub-pages visible.
  - **Tablet widths:** an icon rail.
- **You becomes your training profile:**
  - a familiar profile header: placeholder photo, three counts, name, username, bio;
  - Settings behind a gear and Help behind a "?";
  - Friends and everything shared with you live here, in one inbox.
- **Exercises and Gyms move to Plan** as "Training resources" on every client. Exercise records are also one tap from History → Exercises.
- **Help & Learning Center** is a first-class part of You:
  - on iPhone and phone browsers, the "?" in the You header;
  - on desktop, an item in the sidebar;
  - a public `/help` on the web;
  - contextual help sheets in the workout and on recommendations.
- **Progress Spotlight on Today:** one full-width card in a new Progress section, under the workout card. Recommendation: one featured lift chosen by a fixed rule (A). Swiping (B) is an acceptable alternative. Automatic rotation (C) is possible but not recommended.
- **Social privacy is unchanged:**
  - Friends still see only a name, username and bio.
  - Training highlights shown to friends would be new opt-in switches, all off by default. They need a migration and API work, so they go in their own phase.
- **Sequencing:**
  - **Phase A:** the core redesign.
  - **Phase B:** Profile and Friends on existing data.
  - **Phase C:** new social capabilities, with migrations.
  - Then one coordinated Production release and a new TestFlight build.

**Labels used below:**
- **Exists:** shipped today.
- **Moves:** shipped, in a new place.
- **New entry:** shipped, with an extra way in.
- **Consolidated:** duplicates merged.
- **UI only:** new presentation of shipped behaviour.
- **Proposed:** new capability, needs a product decision.

## 2. Evidence reviewed

- **The Phase 1 UI/UX audit** (screen inventory, navigation map, journeys, Help Center proposal, skills plan). It is the foundation here; this document does not repeat it.
- **Round 1, 2 and 3 galleries and owner feedback:**
  - Round 3 C Layered is the visual direction.
  - The Soft Glass block card, the inline set editor, the pencil for Correct and the mark on Today are fixed requirements.
- **Code, read only, for this phase:**
  - **Social:** `apps/web/src/lib/data/social-access.ts`, `workout-share-access.ts`, the `Profile`, `friendships`, `user_blocks`, `share_invitations` and `workout_shares` models, `packages/shared/src/contracts/social.ts`, the 27B and 27C Resolved Decisions.
  - **Entitlements and billing:** `packages/shared/src/billing/plans.ts` and `copy.ts`, `lib/entitlements/resolve.ts` and `gate.ts`, `UpgradeNote`, `ProNote`, Plan & access, `/settings/billing`, `/pricing`.
  - **Progression:** `progression/engine.ts`, `recommendation.ts`, `history.ts`, `config.ts`, the gated readers.
  - **Help and guidance:** tour content, the release-note catalogue, `/support`, the iPhone help screen.
  - **Marketing:** `lib/marketing/copy.ts`, `cta.ts`, `screenshots.ts`, and every "blizzy" reference.
- **Not reviewed:**
  - native iPhone screenshots (still missing from the evidence set);
  - live staging, which was not opened in this phase.

The boards in the gallery are drawn previews with sample data, not screenshots.

## 3. Navigation architecture

### 3.1 The five destinations (all clients)

| Destination | Icon | What lives there |
|---|---|---|
| Today | sun | today's workout or rest day; schedule changes for this week; Wing-It; cardio; missed-day prompt; Progress Spotlight; goals; recent |
| History | rotate-ccw-clock | Workouts (week list) · Calendar · Exercises (records and trend for every lift you've logged) |
| Plan | calendar-range | the active block (the same combined card), sessions, Change this week, Training resources: Plan library, Exercises, Gyms; open a shared workout |
| Goals | target | active goals, reached goals, new goal |
| You | user-round | your profile; friends and requests; shared with you; Help & guides ("?"); Settings (gear) |

- **Today's icon changes on web**, from a house to the sun, to match iPhone. Plan keeps the web's calendar-range icon on both clients.
- **The You badge is new on iPhone.** It counts incoming friend requests plus pending shared workouts, using counts the server already returns (`socialCounts`). The web's separate People and Shared badges fold into it.
- **What's New still has no badge**, as decided before.

### 3.2 iPhone app

- **The floating Layered tab bar stays.**
  - Tab roots use a large title with at most two glass buttons on the right.
  - Pushed screens use a back capsule, a centred title and one optional action.
- **You (Option A, recommended):**
  - the header shows `@username` and a lock when the profile is private, then "?" (Help & guides) and the gear (Settings);
  - next come the profile block, the Friend requests and Shared with you rows, then the Highlights · Blocks · Workouts tabs.
- **One-handed use:**
  - Primary actions sit in the lower half.
  - Log set stays at the bottom of the workout.
  - Finish is reachable from the top bar and from the All exercises sheet.
  - Swap day, Skip workout and Wing-It sit just above the tab bar on Today.

### 3.3 Phone browsers (under 768 px)

- **The menu button and its sheet are removed.**
- **The same five-tab bar sits above Safari's own bottom bar**, and pages are the iPhone layouts at the same widths.
- **The admin area keeps its own header** and is reached from the account area (owner only).

### 3.4 Tablet and narrow desktop (768–1023 px)

- **An icon rail** of the five destinations with labels, then Help and the account avatar.
- **Content uses one or two columns** depending on the page.

### 3.5 Desktop (1024 px and wider)

- **A 248 px sidebar.**
  - The five destinations come first. The active one expands its sub-pages: Plan → Plan library · Exercises · Gyms, and You → Profile · Friends · Shared, with badges.
  - At the bottom: Help & guides, What's New, and an account row with the Settings gear.
- **The content canvas widens from today's 640 px to about 1,200 px**, with real desktop layouts:

  | Page | Layout |
  |---|---|
  | Today | three columns |
  | History | list and detail |
  | Friends | list and profile |
  | Help | topics, articles and reading pane |
  | Profile | profile and side column |

## 4. Where every feature lives, before and after

| Feature | iPhone today | Web today | Proposed, all clients | Change |
|---|---|---|---|---|
| Start or resume today's workout | Today | Today | Today | Exists |
| Wing-It | Today, bottom card | Today, bottom card | Today: a third quiet action under Start workout; rest-day card | New entry |
| Swap day, Skip workout | Today week strip | Today, floating text buttons | Today, under Start workout; also Plan → Change this week | New entry |
| Train today | Another day's preview | Same | Rest-day card on Today; day preview | New entry |
| Missed-day prompt | Today | Today | Today | Exists |
| Cardio log | Today | Today | Today, rest-day card and day menu | Exists |
| Exercise overview and jump | None (segments not tappable) | None | All exercises sheet (iPhone, phone web); exercise list (desktop) | UI only |
| Move between exercises | Previous / Next | Previous / Next | Swipe the card, All exercises, and Previous/Next kept as accessible actions | UI only |
| Swap, Correct, Didn't do | Behind a ⋯ menu | Buttons | Visible icon actions under the card; pencil for Correct | Moves |
| Add exercise to a planned workout | Wing-It only | Wing-It only | Shown in the approved Round 3 design | Proposed: domain change |
| Finish | Header, or last card | Last card only | Header Finish and the All exercises sheet | New entry |
| Workout summary | iPhone Summary | None (returns to Today) | Summary on both, with next-time calls and a card shortcut | New on web |
| Help during a workout | None | None | "?" in the recommendation opens a help sheet over the workout | New |
| History (week list, calendar) | History | /history | History: Workouts · Calendar · Exercises | Exists |
| Exercise records and trend | Several stacks → exercise history | /exercises/[id] | History → Exercises; Spotlight; Goals; workout summary | New entry |
| Exercise library and custom exercises | You → Exercises | Primary nav | Plan → Training resources → Exercises | Moves |
| Gyms | You → Gyms | Primary nav | Plan → Training resources → Gyms | Moves |
| Plan library | Plan → Library | /plan | Plan → Plan library | Exists |
| Plan builder and editor | Web only | /plan | Native builder on iPhone (A4b, owner decision 2026-12-08); the web unchanged | Planned (A4b) |
| Plan import (AI) | Web only | /plan/import | Plan library on the web | Exists |
| Open a shared code or link | You → Shared → More ways to share | Text link on /plan | Share button on Plan; You → Shared | Consolidated |
| Goals and reached goals | Goals | /goals | Goals | Exists |
| Progress cards | History ⋯; reached goal | Same | Also from the workout summary and a new best set | New entry |
| Profile and privacy | You → Profile & privacy, and Account details | Settings section | You → Edit profile; Settings → Profile & privacy | Consolidated |
| Friends and requests | You → Friends | /people | You → Friends; counts and requests on your profile | Consolidated |
| Find people | You → Find people | /people search | Friends → add button; "Find friends" on your profile | Consolidated |
| Shared with me, shared by me, links | You → Shared, Your links | /shared, plus a Settings duplicate | You → Shared (inbox, sent, links); Settings duplicate removed | Consolidated |
| Blocked accounts | Profile & privacy | /people/blocked | Friends → Blocked accounts; Profile & privacy | Exists |
| Settings | You list | /settings (long page) | Gear on You; account row on desktop; grouped list | Moves |
| Plan & access / Plan & Billing | Settings | Secondary nav | Settings → Plan & access (web: Plan & Billing) | Moves |
| What's New | You | Secondary nav | Settings → What's New; desktop sidebar | Moves |
| Take a tour | You | Settings | Help & guides → Guided tours; Settings | Consolidated |
| Help and support | You → Get help (one paragraph) | /support (contact card) | Help & guides: "?" on You, desktop sidebar, public /help | New |
| Send feedback | You | Secondary nav | Help & guides; Settings | Exists |
| Export, delete account | Settings | Settings | Settings → Your data | Exists |
| Appearance, time zone | Settings | Settings | Settings | Exists |
| Sign out | You | Sidebar footer | Settings | Moves |
| Admin (owner only) | — | Secondary nav | Desktop account menu, allowlist only | Moves |

No capability is removed.

## 5. Navigation and discoverability improvements, in priority order

1. **One five-tab model on every client.** It removes the phone-web menu and the six-item web nav, and matches iPhone.
2. **An exercise overview in the workout** (All exercises): jump to any lift, add, or finish. Today there is no overview at all.
3. **Visible Swap / Correct / Didn't do actions** under the exercise card instead of a ⋯ menu.
4. **Records one tap from History** (Exercises segment), and from the Spotlight.
5. **One Shared inbox and one Friends list under You**, with a You badge on iPhone.
6. **Help everywhere:** the "?" on You, contextual sheets, and a public /help.
7. **Workout summary on the web**, with next-time calls and the card shortcut.
8. **Exercises and Gyms under Plan**, freeing the web nav and matching how lifters think ("my training setup").
9. **Wing-It, Swap day and Skip workout visible on Today** without scrolling; Change this week also on Plan.
10. **Desktop canvas widened, with two-pane layouts** for History, Friends and Help.

## 6. Today and workout navigation

- **Today order** (unchanged from Round 3):
  1. mark and date;
  2. greeting;
  3. combined block card;
  4. workout card;
  5. Progress (Spotlight);
  6. Goals;
  7. Recent.

  The ring on the workout card counts sets.
- **In progress:**
  - The workout card shows each exercise's sets (done, current, to do) and a single Resume workout button.
  - The greeting names the next set.
- **Rest day.** The card offers Train Upper A today (from Thursday, this week only), Start a Wing-It workout, and Log cardio. Each change confirms first and changes this week only, as shipped.
- **Moving between exercises**, one interaction model:
  - **Swipe** the exercise card horizontally to go to the next or previous exercise. The swipe starts only on the card body, never on the steppers, the step chip or the value fields, and only once the movement is clearly horizontal (more than 20° off vertical, past 24 px). Vertical scrolling always wins.
  - **All exercises sheet:** numbered list with set counts, jump, Add exercise, Finish workout.
  - **Previous / Next stay** as accessible actions (VoiceOver rotor and keyboard) and on desktop.
  - **With Reduce Motion on**, the page change is a crossfade.
- **Correcting and editing:**
  - The four actions stay: Swap, Correct (pencil), Didn't do, Add exercise.
  - Edit a logged set by tapping its row; the existing edit sheet opens.
  - Correcting after logging keeps the shipped confirmation, which names both exercises.
- **Finish:**
  - Finish is in the header and in All exercises.
  - Then comes a summary on both clients. It shows sets and time, the next-time call per lift (Pro), a new best set (proposed), and Make a progress card, Edit workout and Share workout.
- **Help in context.** A "?" in the recommendation panel opens a sheet that explains the call in plain words, with the same numbers as the evidence line, and links to the full article. The sheet never leaves the workout.
- **Product decision:** adding an exercise to a planned workout is a domain change. Today it is allowed only in Wing-It. It needs its own pitch, because it writes new logged exercises in a planned session.

## 7. Profile and Friends

### 7.1 What exists today

| Data | You | A friend | Found by search | Pending request (either side) | Someone you blocked | Someone who blocked you |
|---|---|---|---|---|---|---|
| Username | yes | yes | yes | yes | yes, to unblock | not found |
| Display name (optional) | yes | yes | yes | yes | yes | not found |
| Bio | yes | yes | on opening the profile | yes | yes | not found |
| First and last name | yes | never | never | never | never | never |
| Photo | does not exist | — | — | — | — | — |
| Counts (workouts, friends, goals) | not shown today | never | never | never | never | never |
| Workouts, records, plans, gyms, goals | yours | never | never | never | never | never |

Other rules that exist today:

- **Search:**
  - finds only accounts that turned on "People can find me by username";
  - matches the start of a username, from 3 characters, at most 10 results;
  - never shows anyone blocked in either direction.
- **Hidden accounts** can still be opened by someone they are related to: through a request, a friendship, a block or an invitation.
- **Missing, hidden, suspended and blocking accounts** all show "We couldn't find that person."
- **Sharing** is a frozen snapshot of exercise names and set counts (and rep ranges for templates), never weights, reps, dates, gyms or records. "Who can send me workouts" is Anyone, Friends only (the default) or Nobody.
- **The only cross-account readers** are `social-access.ts` and `workout-share-access.ts`.

### 7.2 Your profile versus a friend's profile

- **Your profile (You tab)**
  - **What it shows:**
    - the photo placeholder;
    - three counts: Workouts, Friends, Goals reached;
    - display name, `@username` and "Private profile" when hidden from search;
    - bio;
    - Edit profile and Find friends;
    - Friend requests and Shared with you rows;
    - tabs:

      | Tab | Content |
      |---|---|
      | Highlights | best sets per lift |
      | Blocks | active, draft and archived |
      | Workouts | a grid of finished workouts |
  - **A standing note:** "Only you see Highlights, Blocks and Workouts. Friends see your name, username and bio."
- **A friend's profile:**
  - **Layout:** centred and quieter, with no counts.
  - **Shows:** name, username and bio, a Friends menu (Unfriend, Block) and Send a workout.
  - **"Between you":** blocks and templates they sent, and workouts you sent. This comes from your own inbox and outbox, so it is not new exposure.
  - **A privacy line:** training is never shown, even to friends.
- **Other states drawn** (Study board):
  - a request from a private profile;
  - request sent;
  - you blocked someone;
  - not found;
  - no friends yet (with the "you're hidden from search" note);
  - find people;
  - Profile & privacy as it exists;
  - the proposed highlight switches.

### 7.3 What each part needs

| Tier | What | Needs |
|---|---|---|
| 1 · UI only | You as a profile layout from existing fields; Friends and requests in one list; friend profile with "Between you"; privacy screens and states; the You badge | No schema or API change. Web and mobile UI, one consolidated Shared screen |
| 2 · New presentation of your own data | Your counts (finished workouts, friends, goals reached); Highlights (best set per lift across exercises); Workouts grid; Blocks list | New owner-only read queries, for example a scoped count of finished workouts and best sets across lifts. Pro rules apply: best e1RM and rep records stay Pro. New mobile API fields, backward compatible. No migration. Isolation tests extended for the new reads |
| 3 · New social capabilities | Opt-in highlights shown to friends (best sets, workout count, current block name); a profile photo; friend count visible to others | Product decisions and a pitch each. New `Profile` privacy columns, default off (a migration). `social-access.ts` extended as the only reader. Isolation-suite cases for every field. Mobile API changes that old app versions tolerate. A photo needs a new private Storage bucket, deletion on account delete, and moderation rules; CLAUDE.md requires a pitch for any new user-uploaded file |
| Not recommended | Followers, feeds, likes, comments, messaging, leaderboards, public profiles, "friends since" dates | Product boundaries in CLAUDE.md, or new exposure without user value |

### 7.4 Privacy rules the design follows

- Friendship never unlocks training data.
- Anything new shown to friends is opt-in per item and off by default. It is never shown to non-friends, and never includes per-set weights, gyms, goals or plans.
- The not-found answer stays identical for missing, hidden, suspended and blocking accounts. No screen reveals a block, a decline or an account's existence.
- First and last names never appear on social surfaces. Display name and username only.
- Counts on your own profile are yours alone.

## 8. Help & Learning Center

- **Placement (recommended):**
  - **iPhone and phone web:** the "?" in the You header.
  - **Desktop:** "Help & guides" in the sidebar.
  - **Web, signed out:** a public `/help` and `/help/[slug]`, replacing `/support`, with the contact card at the bottom.
  - **In context:** sheets from the workout, recommendations, the deload banner, RIR, gym-specific weights, missed-day choices, Swap versus Correct, and Edit workout.
  - **Alternative B:** a "?" on every tab's header. More discoverable, but it adds a button to every screen and competes with the brand row on Today.
- **Structure:**
  - **Search:** the field accepts natural questions.
  - **Suggested questions.**
  - **Guided tours:** short, replayable, task-based. Your first workout · Fix a logged workout · Plan your week · Share with a friend.
  - **Eight topics:** Getting started · Logging workouts · Progress and deloads · Plans and blocks · Goals and records · Friends and sharing · Account and Pro · Privacy and data.
  - **Articles:** steps, a deep link into the app, and related articles.
  - **"Still stuck?"** goes to the existing feedback form.
- **Content model:**
  - `packages/shared/src/help/` holds typed articles. Each has an id, title, summary, body blocks, topic, synonyms and question phrasings, deep links per platform, related ids, audience, and a last-reviewed date.
  - Articles are validated like the release-note catalogue and live in version control.
  - Rule numbers (for example "2 sessions running") are read from `progression/config.ts`, never retyped.
  - There is no database and no search service.
- **Search:**
  - client-side over the catalogue: title, synonyms and question phrasings, with a short list of typo-tolerant matches;
  - works offline once loaded;
  - no AI and no chatbot;
  - "Not what you need?" goes to feedback, which a person reads.
- **Tours and the 2.0 invitation:**
  - The 11-step tour is replaced by four short tours, each launchable from its article and replayable.
  - Existing accounts see one dismissible card on Today: "Overload 2.0 is here", Take the tour / Not now. It shows once per account per platform and never over a workout.
  - Storing "seen" needs a decision: reuse `ReleaseSeen` with a reserved id, or add a column to `TourProgress`.
- **Maintenance:**
  - Every UI-bearing pitch's guidance ticket updates the tour, the release note and the affected articles.
  - A unit test fails on a contextual link to a missing article, or an article deep link to a removed route.
  - Articles past their last-reviewed date are listed for review.
- **Accessibility:**
  - full Dynamic Type;
  - the sheets are real dialogs with focus kept inside;
  - light and dark;
  - the same content on web and iPhone.

## 9. Free and Pro

The server decides; the client only shows what came back. A Free account never receives a Pro result. Nothing in this proposal changes prices, gating, billing configuration, the free-Pro period or server checks.

**Production state today** (from the latest release records, not from code): the free-Pro period is on, Stripe billing is off and plan import is off. Every account therefore shows "Pro — included for everyone", and no locked states appear.

**The four Pro capabilities:**

| Capability | What it covers |
|---|---|
| `progression_insights` | calls, evidence, the weight to try, the stall check |
| `e1rm_trends` | e1RM and weight trends, best e1RM |
| `exercise_history_intelligence` | per-session calls, rep records |
| `plan_import` | importing a written plan, behind its own kill switch |

**What happens on each surface:**

| Surface | Free | Pro | Free meets Pro (web) | Free meets Pro (iPhone) | Trial or included | Off or error |
|---|---|---|---|---|---|---|
| Today workout card | Plan, last time, gym weights | Calls with weight to try | Inline note + Explore Pro | Note, no link | Same as Pro | Call fails: "Couldn't load the call for this lift." Retry (iPhone today) |
| Logging card | Logging, gym weights | Call and evidence | Inline note | Note | Same as Pro | Same as above |
| Workout summary | Sets, time | Next-time calls per lift | Note | Note | Same as Pro | — |
| Exercise history | Best set, heaviest, most reps, reps trend | Best e1RM, rep records, e1RM and weight trends, per-session calls | Block note | Note + locked tiles | Same as Pro | — |
| Progress Spotlight (new) | Best set and new best set | Trend and call | Lock line in the card | Same, no price | Same as Pro | Hidden when nothing to show |
| Plan import (web) | Locked entry | Import | "Part of Pro. Explore Pro" | Not on iPhone | Same as Pro | "Temporarily unavailable" |
| Plan & access / Plan & Billing | Plan label, Pro adds, Free always includes | Same, with renewal | Subscribe (when billing is on) | No link: "managed on the Overload website" | "Pro — trial · N days left" / "Pro — included for everyone" | Billing off: "aren't available yet" |
| Progress cards, history calendar, sharing, friends | Free | Free | — | — | — | — |

**Purchase flow and platform rules:**

- **Web purchase:** Upgrade → Plan & Billing → verify email (first checkout only) → disclosure (a trial account starts paying today) → Stripe Checkout (promotion codes) → "Finishing up — confirming your subscription…" → Portal for changes.
- **iPhone:** no price, no purchase link and no checkout until the store billing path is decided.
- **Proposed fix:** the web shows the generic error page when the plan check fails. It should instead show the page without Pro parts and "Couldn't check your plan. Retry." This fails closed.
- **Copy mismatch:** the `/pricing` and `/settings/billing` feature lists differ. Unify them on the shared lists in `packages/shared/src/billing/`.

## 10. Progress Spotlight

- **Place:** Today, in a Progress section under the workout card and above Goals. On desktop, the top of the right column. The whole card opens that lift's exercise history.
- **Four states:**

  | State | Source |
  |---|---|
  | Progress | shipped call and e1RM trend |
  | Hold — trend flat | shipped call |
  | Declining | shipped Deload call; new label: say the trend is falling |
  | New best set | new detection |

  - The falling label would expose the engine's existing internal stall-trend value through the API (no migration).
  - New-best-set detection compares the last workout's best set with earlier records, computed on read.
  - Nothing is stored and no rule changes.
- **Behaviour, the owner's decision:**
  - **A, recommended:** one featured lift. The choice follows a fixed rule:
    1. a lift in today's workout with a Deload or "Hold — trend flat" call;
    2. a new best set from the last workout;
    3. a lift in today's workout with a Progress call;
    4. otherwise the most recently trained lift.
  - **B:** swipe through up to four lifts in the same order. The next card peeks, there are page dots, and VoiceOver gets "Spotlight 1 of 4" with Next and Previous actions.
  - **C:** slow rotation, 8 s per card, once through, then it stops. It pauses on touch, focus or VoiceOver and stays paused. It never rotates with Reduce Motion on. A pause button is always visible.
- **Free:** the card shows the best set (Free) and a lock line for the trend and the call. On iPhone there is no price or link.
- **Not enough history:** "Log the same lift in 2 sessions and its trend shows up here", with no tag.
- **Goal rings:** the number and % stay on one line at every text size. The ring grows with the text, and at the largest sizes the goal card stacks the ring above the text.

## 11. Landing page brief

The landing page is not changed in this phase.

**Outdated today:**

- **No platform claim.** Nothing says there is an iPhone app; it is in TestFlight beta.
- **A promise the product no longer keeps.** "Won't … show your training to anyone" conflicts with opt-in sharing and progress cards. Suggested: "Your training stays private. You choose what to share, and with whom."
- **The Free list omits shipped features:**
  - Wing-It;
  - the history calendar;
  - friends and sharing;
  - the plan library;
  - progress cards;
  - workout corrections;
  - schedule changes;
  - the iPhone app.
- **Old screenshots.** They were captured 2026-11-04 from the old web UI. `training-secondary.webp` is referenced but missing.
- **An empty changelog.** `/changelog` still shows "Overload is almost here", because every release note is internal.
- **Two feature lists.** `/pricing` and `/settings/billing` differ.
- **Possible invite-only text.** The "invite-only right now" note can still render if signup mode is set to invite.

**CODE BLIZZY leftovers:**

| Where | What | Action |
|---|---|---|
| User-facing | `promoReminder` (`lib/billing/screen.ts`) shows the code "BLIZZY" to accounts that signed up through the old campaign, while Subscribe is offered | Remove, or keep for those accounts until the code expires (owner decision) |
| Admin | "Signed up via /blizzy" label and redemption counts (`components/admin/overview.tsx`, `lib/admin/*`, `app/admin/billing`) | Rename to "Creator campaign (ended)", or remove |
| Config | Stale comment about "the creator's /blizzy page" (`lib/billing/config.ts`) | Update the wording |
| Schema | The `blizzy` enum value and migration 9k | Keep: historical data. Never rename or drop without a pitch |
| Docs | The offer is inconsistent: 50% off (Pitch 20, pipeline guide) versus 25% for three months (checklist, code) | Correct the docs to match the code |
| Tests | Tests that guard the removal | Keep |

**Revised structure:**

1. **Hero:** "You logged the reps. Know what to do next." Keep the line, with a new Layered iPhone and desktop screenshot pair. Buttons: Start free, and "Get the iPhone beta" only when the owner decides public TestFlight wording.
2. **Today in one look:** the block card and workout card, with the Spotlight.
3. **The call (Pro):** Progress / Hold / Deload with the evidence line, plus "your plan never changes on its own".
4. **The log:** the inline set editor, corrections, and history that is never overwritten.
5. **Per-gym weights.**
6. **Training with friends:** share a workout or block, with privacy first ("Friends see your name, never your training").
7. **Help built in:** search and guided tours.
8. **The boundary:** no program generation, no coach, no ads, private by default.
9. **Plans:** Free and Pro from one shared list. Prices read from the existing display and change with billing state and the free-Pro period.
10. **Platforms:** web today; iPhone in beta. Android is not promised.
11. **Closing call to action.**

**Screenshots needed:** iPhone light and dark, all Layered:

- Today;
- workout with the inline editor;
- Spotlight;
- exercise history;
- profile;
- Help;
- desktop Today and History.

They come from a seeded `dev:test-account` story, never a real account. An updated OG image is also needed.

**Responsive:**

- one column under 768 px;
- the screenshot pair stacks with the iPhone first;
- 44 px buttons;
- no text in images;
- full reduced-motion support for any media.

## 12. Product decisions for the owner

1. **You:** profile-first (A, recommended) or a hub list (B)?
2. **Exercises and Gyms:** move to Plan (recommended) or stay under You?
3. **Help:** the "?" on You plus contextual help (recommended), or a "?" on every tab?
4. **Progress Spotlight:** one featured lift (A, recommended), swipe (B) or slow rotation (C)?
5. **Spotlight additions:** approve the falling-trend label and the new-best-set detection (both computed on read, no migration)?
6. **Planned workouts:** allow Add exercise in a planned workout (domain change, own pitch), or show Add exercise only in Wing-It?
7. **Counts on your own profile:** Workouts, Friends and Goals reached. Agree with these three?
8. **Opt-in highlights for friends (Phase C):** which items, if any? A profile photo?
9. **The 2.0 invitation:** store "seen" in `ReleaseSeen` or `TourProgress`. And should it appear above the block card for its one showing (as drawn), or below the workout card?
10. **Web Today icon:** a house or the sun (proposed: sun, as on iPhone)?
11. **BLIZZY:** remove the promo reminder and rename the admin label now, or let them lapse?
12. **Landing page:** may it name the iPhone app while it is a TestFlight beta, and with what wording?
13. **Plan-check failure on the web:** approve the fail-closed fallback?

## 13. Implementation roadmap

Each step is its own pitch through the full UI pipeline (pitch → design doc → preview → spec → tickets), staged on `staging` and the Expo staging channel. Nothing reaches Production until the coordinated release.

**Phase 0 · Approval and skills.** Gate: this document and the galleries are approved.
- The owner approves the navigation, the social direction and the decisions above.
- Skills are updated, and enforcement and baselines are added (section 14).

**Phase A · Core redesign.**
- **A1 · Design-system foundation:**
  - Layered tokens in `packages/shared/src/design`, generated web CSS, native theme;
  - component inventory (cards, lists, segmented control, sheets, Spotlight, rings, tab bar, sidebar);
  - motion and reduced-transparency rules.
  - Token changes alter the Expo fingerprint, so this needs a native build, not only an over-the-air update.
- **A2 · Navigation shell:**
  - five tabs on phone web;
  - desktop sidebar and tablet rail;
  - You restructure without new social data;
  - Exercises and Gyms under Plan;
  - one Shared screen;
  - the You badge.
- **A3 · Today and workout:**
  - Spotlight (the chosen behaviour);
  - All exercises sheet and swipe;
  - visible actions;
  - summary on the web;
  - contextual help entry points.
- **A4 · History, Plan, Goals and Settings restyle:**
  - History → Exercises;
  - desktop two-pane layouts.
- **A5 · Help & Learning Center:**
  - catalogue, search, articles, public `/help`;
  - four tours;
  - the 2.0 invitation;
  - link-integrity test.
- **A6 · Free and Pro states:**
  - consistent notes and locked tiles;
  - unified feature lists;
  - the fail-closed plan-check fallback, if approved.

**Phase B · Profile and Friends on existing data.** Starts once Phase A is stable on staging.
- **B1 · UI only (Tier 1):** profile layout, Friends and requests, friend profile with "Between you", every privacy state.
- **B2 · Your own data (Tier 2):** counts, Highlights, Workouts grid and Blocks, through new owner-only reads and backward-compatible API fields. Isolation suite extended.

**Phase C · New social capabilities (Tier 3).** Each item is its own pitch and decision.
- Opt-in highlights: a migration with privacy columns default off, `social-access.ts`, the isolation suite, API compatibility.
- A profile photo, if approved: a new private bucket, deletion on account delete, and moderation.

**Coordinated release.**
- Production release branch (cherry-picked approved work) and migrations applied by the owner from a runbook.
- New TestFlight build, What's New, the landing-page update and new screenshots.

**Rules for every phase:**
- `LoggedSet`, baseline and isolation invariants unchanged.
- No stored progression values.
- iPhone checks on a real device reported as unverified until the owner runs them.

## 14. Design-skill update plan

Do this only after the owner approves the complete design. Then, in order:

1. **New `overload-design-system`:**
   - Layered tokens as the single source;
   - the component inventory per platform;
   - glass only on the tab bar, header capsules and sheets, with reduced-transparency fallbacks;
   - motion at 150 ms or less on input paths, and Reduce Motion behaviour;
   - one-line goal rings;
   - how to add a token (fingerprint and native-build note).
2. **`overload-ui-design`:**
   - rewrite to the Layered direction and the five-destination navigation (remove "never a hamburger" contradictions and other stale lines);
   - patterns for every surface in this gallery: profile, friends, help, Spotlight, entitlement notes.
3. **`overload-mobile-ui`:**
   - You as profile, the tab badge, sheets and swipe rules;
   - SF Symbols mapping;
   - Reanimated motion behind Reduce Motion and Reduce Transparency;
   - preview and screenshot requirements.
4. **`overload-cross-platform`:**
   - the navigation table (section 3);
   - the feature-location map as the source of truth;
   - phone-web parity with iPhone;
   - the iPhone purchase-link rule restated.
5. **Social privacy rules,** in `overload-ui-design` and the design-doc skill:
   - the privacy rules in section 7.4;
   - the "Tier" test for any new profile field;
   - not-found sameness;
   - no first or last names on social surfaces.
6. **New `overload-help-content`** (or an extended `overload-onboarding`):
   - article schema and voice ("explain, never coach");
   - constants from config;
   - deep links;
   - link-integrity test;
   - the per-pitch maintenance step;
   - the 2.0 invitation key.
7. **`overload-onboarding`:**
   - remove the obsolete gate;
   - coverage audit for the four tours;
   - native placement.
8. **New `overload-visual-review`:**
   - Playwright at 390, 768, 1024 and 1440 in light and dark, compared with the approved preview;
   - `toHaveScreenshot` baselines on seeded stories;
   - axe checks;
   - honest reporting of device-only checks.
9. **`overload-spec`, `overload-ticket-worker`, `overload-review-audit`, `overload-design-doc`:**
   - require screenshot evidence against the preview;
   - flag raw colours and components outside the inventory;
   - design doc §13 adds help content.
10. **CLAUDE.md** (an owner-approved edit, last):
    - point the UI-bearing pitch rule at the design-system skill and the visual-review step;
    - add help content to the guidance ticket;
    - add the social-privacy design rules.

## 15. Owner review checklist

- [ ] The five destinations and their order are right for every client.
- [ ] Phone web drops the menu for the bottom tab bar.
- [ ] Desktop sidebar with visible sub-pages; tablet icon rail.
- [ ] You: profile-first (A) or hub (B).
- [ ] Exercises and Gyms under Plan.
- [ ] The feature-location map: nothing important missing or misplaced.
- [ ] Workout: All exercises sheet, swipe rules, visible actions, Finish placement, summary on web.
- [ ] Decision on Add exercise in planned workouts.
- [ ] Your profile: counts, tabs and the privacy note.
- [ ] A friend's profile shows only name, username, bio and "Between you".
- [ ] Privacy and relationship states read correctly.
- [ ] Phase C opt-in highlights: which items, if any; a photo or not.
- [ ] Help placement and structure; the four tours; the 2.0 invitation.
- [ ] Free and Pro states and words; the fail-closed proposal.
- [ ] Progress Spotlight: behaviour A, B or C; approve the two new pieces.
- [ ] One-line goal rings.
- [ ] Landing-page brief, BLIZZY clean-up, platform wording.
- [ ] Roadmap: Phase A → B → C → coordinated release.
- [ ] Skills update order.
- [ ] Both themes look cohesive on every board.
