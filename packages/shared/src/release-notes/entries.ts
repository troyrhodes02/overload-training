import type { ReleaseNoteEntry } from "./types";

/**
 * THE RELEASE NOTES (What's New spec §8; R5–R8). Every entry lives here and
 * nowhere else: the What's New dialog, the What's New page, and any future
 * public changelog read this list through catalog.ts.
 *
 * Adding an entry is a data change (the `overload-onboarding` skill describes
 * it): put a new object at the TOP of the list, dated the day the change
 * reaches production. Nothing else changes. CI validates the list
 * (tests/unit/release-notes-catalog.test.ts):
 *
 *   - id: permanent kebab-case slug, unique, <= 64, starting with its own
 *     date: YYYY-MM-DD-short-name
 *   - date: YYYY-MM-DD shipping date; the list is newest first, so each date
 *     is <= the one above it (same date: the upper entry is newer)
 *   - title: 1-80 characters, one line
 *   - body: 1-400 characters, one to three plain sentences, no HTML or links
 *   - significant: true only if it should open the dialog
 *   - audience: "internal" (a pre-launch development milestone, shown only in
 *     in-app What's New) or "public" (a public product release, shown on the
 *     public changelog AND in What's New). See types.ts.
 *
 * Never delete, re-order, or re-date a published entry, and never change its
 * id: every account's seen point refers to it. Correct wording mistakes in
 * place only.
 *
 * What's New launches with no entries (R8): nothing is backdated to fill it.
 *
 * Overload has not launched publicly yet, so every entry below is "internal":
 * the public changelog (/changelog) shows a pre-launch empty state until the
 * first "public" entry exists. When the product launches, add ONE consolidated
 * launch entry at the top with `audience: "public"`, dated the real launch day
 * — do not reclassify these development milestones.
 */
export const RELEASE_NOTES: readonly ReleaseNoteEntry[] = [
  {
    // Overload 2.0 A6 Entitlement & Accessibility (OVE-368, PR 7,
    // overload-onboarding), web and iPhone: one form and one set of words for
    // the Pro notes and locks, the "Couldn't check your plan." line instead
    // of an error page, keyboard focus and Skip to content on the web,
    // VoiceOver announcements on iPhone, and Reduce Motion and Increase
    // Contrast on both. Copy from A6 design §17, tightened to three
    // sentences. Not significant (RD-A6-36): a change in form, not a new
    // capability, and the A5 "Overload 2.0 is here" invitation is the 2.0
    // announcement, so no dialog competes with it. No tour step (design §17:
    // no step targets a note). It reaches iPhone through GET /release-notes,
    // so it passes the iPhone purchase-word guard (no price, plan purchase or
    // upgrade words). PROVISIONAL date: written 2026-12-10 at staging
    // delivery; re-date it (and its id) to the day it reaches Production with
    // Overload 2.0 (spec §12).
    id: "2026-12-10-clearer-free-and-pro",
    date: "2026-12-10",
    title: "Clearer Free and Pro, and easier to use",
    body: "Pro notes and locks now look and read the same on the web and iPhone. If Overload can't check your plan, it says so, and logging and your history work as usual. Keyboard focus is clearer on the web, VoiceOver announces more on iPhone, and both follow Reduce Motion and Increase Contrast.",
    significant: false,
    audience: "internal",
  },
  {
    // Overload 2.0 A5 Help & Learning Center (OVE-361..366, overload-
    // onboarding and overload-help-content), web and iPhone: Help & guides,
    // contextual "?" help, and the short replayable tours. Copy is A5 design
    // §23, verbatim. Not significant (RD-A5-25): the one-time "Overload 2.0
    // is here" invitation on Today is the 2.0 announcement, so no dialog
    // competes with it. THIS ENTRY'S DATE IS THE INVITATION'S CUTOVER
    // (spec §5.1, RD-A5-38): `OVERLOAD_2_NOTE_ID` in help/invitation.ts names
    // it, and accounts created before 00:00 UTC on this date are invited.
    // PROVISIONAL date: written 2026-12-09 at staging delivery; re-date it
    // (its id, and OVERLOAD_2_NOTE_ID with it) to the day Overload 2.0
    // reaches Production, which moves the cutover to that day.
    id: "2026-12-09-help-and-guides",
    date: "2026-12-09",
    title: "Help & guides",
    body: "Tap ? on You for Help & guides: search in your own words, short guides with links into the app, and short tours you can replay. In a workout, ? beside a call explains how it was made.",
    significant: false,
    audience: "internal",
  },
  {
    // Overload 2.0 A4 supporting screens (OVE-354..358), guidance OVE-359
    // (overload-onboarding), web and iPhone: History → Exercises and the new
    // best set. Copy is the A4 spec §12, verbatim. Not significant (design
    // §19: "one entry, not the modal"; the A5 Overload 2.0 invitation covers
    // the redesign). No new tour step: the History step's words now name
    // Exercises (RD-A4-29). The list and new bests are Free; the exercise
    // page's Pro records and trends stay gated as shipped (RD-A4-9).
    // PROVISIONAL date: written 2026-12-09 at staging delivery; re-date it
    // (and its id) to the day it reaches Production with Overload 2.0.
    id: "2026-12-09-every-lift-in-history",
    date: "2026-12-09",
    title: "Every lift in History",
    body: "History now has an Exercises tab: every lift you've logged, with its best set, records and trend. A new best set shows in History and on your workout summary, with a shortcut to make a progress card.",
    significant: false,
    audience: "internal",
  },
  {
    // Overload 2.0 A4b (OVE-350, OVE-351) and the A3 Progress Spotlight
    // (OVE-352), guidance OVE-353 (overload-onboarding): one entry for both.
    // Significant (A4b design §13): the iPhone gains the plan builder, a new
    // capability. No new tour step: Plan is already toured and its native
    // words now say you build there; the Spotlight sits on Today, which the
    // first step already tours, and opens on a tap. Free and Pro are named
    // honestly, with no price or purchase link (CLAUDE.md, mobile rules).
    // PROVISIONAL date: written 2026-12-09 at staging delivery; re-date it
    // (and its id) to the day it reaches Production with Overload 2.0.
    id: "2026-12-09-iphone-plan-builder-spotlight",
    date: "2026-12-09",
    title: "Build your plan on iPhone, and the Progress Spotlight",
    body: "In Plan on iPhone you can now build and edit a block: sessions on their days, exercises in your order with sets and reps, planned cardio, and the start date. An active block keeps its training days, so weeks you've trained never turn into missed days. Today features one lift in a Progress Spotlight that opens its history: your best set on Free, plus the e1RM trend and today's call with Pro.",
    significant: true,
    audience: "internal",
  },
  {
    // Overload 2.0 A3b (OVE-342..344, overload-onboarding), web and iPhone:
    // Add exercise on a planned workout, for that workout only. Not
    // significant: it extends the Wing-It add to planned workouts. No tour
    // step: Add exercise sits in the action row the workout already shows.
    // PROVISIONAL date: written 2026-12-08 at staging delivery; re-date it
    // (and its id) to the day it reaches Production with Overload 2.0.
    id: "2026-12-08-add-exercise-any-workout",
    date: "2026-12-08",
    title: "Add an exercise to any workout",
    body: "Add exercise now works in planned workouts too. The exercise is added to that workout only, tagged Added, and your plan stays the same. Its sets count in its history and records.",
    significant: false,
    audience: "internal",
  },
  {
    // Pitch 28 R5 (OVE-325..328, overload-onboarding), web and iPhone: card
    // videos up to 60 s, a line that says what will export, Change media,
    // and Trim. Not significant: a refinement of an existing feature. No tour
    // step (design §19): Change and Trim sit in the Media row beside Adjust.
    // PROVISIONAL date: written 2026-12-06 at staging delivery; re-date it
    // (and its id) to the day it reaches Production, and hold it out of a
    // web-only release until the iPhone build with Trim ships.
    id: "2026-12-06-card-video-trim",
    date: "2026-12-06",
    title: "Longer card videos, and Trim",
    body: "A progress card video can now run up to 60 seconds, and the composer says exactly what it will export. Change swaps the photo or video without leaving the card, and Trim chooses which part of a video the card uses.",
    significant: false,
    audience: "internal",
  },
  {
    // Workout Corrections & Recovery (OVE-316..320, OVE-322,
    // overload-onboarding), web and iPhone. Significant: lifters can now fix a
    // finished workout and correct an exercise that already has sets. No tour
    // step (spec RD-26): Edit lives on the History record, where corrections
    // already are. PROVISIONAL date: written 2026-12-06 at staging delivery;
    // re-date it (and its id) to the day it reaches Production, and hold it
    // out of a web-only release until the iPhone build with Edit workout ships.
    id: "2026-12-06-workout-corrections",
    date: "2026-12-06",
    title: "Fix a workout after you log it",
    body: "Open a finished workout in History and tap Edit workout to change an exercise, correct or add sets, or add an exercise to a Wing-It workout; nothing changes until you save, and nothing is deleted. In a workout, Change exercise moves logged sets to the right exercise exactly as logged, Finish always asks first, and an unfinished workout in History offers Resume.",
    significant: true,
    audience: "internal",
  },
  {
    // Pitch 28 (OVE-298, overload-onboarding): Shareable Progress Cards, on
    // the web and the iPhone. Significant: a new capability lifters will want
    // to know about. Internal, like every pre-launch entry. Worded so no
    // reader thinks anything is made public: the lifter chooses what is on the
    // image, and their name is off unless they add it. No tour step (design
    // §13, RD-18): the share icon sits on the goal and the finished workout
    // the lifter is already looking at. Held out of the web release (#449)
    // and released with TestFlight build 1.0.0 (4), the first build with the
    // card screens, so builds (1)-(3) never announced them (21l RD-25). Dated
    // the day build (4) reached testers. It names the privacy-policy update
    // (OVE-315): the camera, microphone, and Photos are new to the app.
    id: "2026-12-06-progress-cards",
    date: "2026-12-06",
    title: "Progress cards",
    body: "Turn a reached goal or a set you're proud of into an image or a short silent video: tap the share icon on a reached goal or a finished workout. Pick a template, where its text sits, and a background, including your own photo or video. Cards are made on your device, your name stays off unless you add it, and the privacy policy now explains how cards use the camera, microphone, and Photos.",
    significant: true,
    audience: "internal",
  },
  {
    // Pitch 21l (OVE-260, overload-onboarding), the reserved "Overload on
    // iPhone" note, released with TestFlight build 1.0.0 (3): the first
    // Production iPhone build with Pitches 25, 26, 27A-27C and the dark-mode
    // contrast chore. Significant (21l RD-24): it opens the dialog once, on the
    // web and in the app. Internal, not public: an invite-only beta, not a
    // store launch (RD-14), worded so a web reader who isn't invited
    // understands it. It names the iPhone screens only; the web-only notes
    // below (Wing-It, History calendar, Pitch 27) already covered the website.
    // It says sharing never sends weights, reps, or history, and that a
    // profile stays hidden from search and friends-only until the lifter
    // changes it (9w), so no reader thinks anything was made public. Re-dated
    // and moved to the top when it reached Production (RD-25): merged only
    // once build 1.0.0 (3) is available to the external testers. No tour step.
    id: "2026-11-30-overload-on-iphone",
    date: "2026-11-30",
    title: "Overload on iPhone",
    body: "The private iPhone beta for invited testers now has Wing-It workouts, the History calendar, friends and workout sharing (a workout or a whole block), and the Plan Library under You, plus clearer dark-mode buttons. Sharing sends a copy of a plan, never your weights, reps, or history, and your profile stays hidden from search and friends-only until you change it. Testers can update in TestFlight.",
    significant: true,
    audience: "internal",
  },
  {
    // Pitch 27A + 27B + 27C (overload-onboarding): sharing, friends and
    // profiles, in-app sharing, and the Plan Library reach Production on the
    // WEB only (with migrations 9u, 9v, 9w). The approved TestFlight build
    // keeps its screens until the owner authorizes a native release, so the
    // note names the website and is NOT significant: the installed iPhone app
    // reads What's New too, and must not open a dialog about screens it
    // doesn't have (the Pitch 25/26 pattern). It replaces the three staging
    // notes for these pitches; the iPhone gets its own note with its native
    // release. No tour step. Dated the day it reached Production. The
    // reserved "Overload on iPhone" entry is not part of this release.
    id: "2026-11-29-friends-sharing-plan-library",
    date: "2026-11-29",
    title: "Friends, workout sharing & Plan Library on the web",
    body: "On the website, add friends by username (profiles stay hidden from search until you turn it on) and send them a workout or a whole training block, or share one with a private link. They review it and add their own copy; your weights, reps, and history are never shared. Your Plan Library keeps your active, draft, and archived blocks, and asks before replacing the one you're training.",
    significant: false,
    audience: "internal",
  },
  {
    // Pitch 26 (OVE-279, overload-onboarding): History Calendar reaches
    // Production on the WEB only; the approved TestFlight build keeps its
    // History screen until the owner authorizes native distribution (with
    // Pitch 25's Wing-It screens). So the note names the website and is NOT
    // significant: the installed iPhone app reads What's New too, and must
    // not describe a screen it doesn't have (the Pitch 25 pattern). The
    // iPhone gets its own note with its native release. No tour step (spec
    // RD-20). Dated the day it reached Production. The reserved "Overload on
    // iPhone" entry is not part of this release (21l release B).
    id: "2026-11-28-history-calendar",
    date: "2026-11-28",
    title: "History calendar on the web",
    body: "On the website, switch History to Calendar to see a month of training at a glance. Choose a date to see what you did or had planned, and open any workout from there. The list is still there, unchanged.",
    significant: false,
    audience: "internal",
  },
  {
    // Pitch 25 (OVE-272, overload-onboarding): Wing-It workouts reach
    // Production on the WEB only; the approved TestFlight build keeps its UI
    // until the owner authorizes native distribution. So the note names the
    // website and is NOT significant: the installed iPhone app reads What's
    // New too, and must not open a dialog about a feature it doesn't show.
    // The iPhone gets its own note with its native release. No tour step
    // (spec RD-30). Dated the day it reached Production. The reserved
    // "Overload on iPhone" entry is not part of this release (21l release B).
    id: "2026-11-28-wing-it-workouts",
    date: "2026-11-28",
    title: "Wing-It workouts on the web",
    body: "On the website, start a workout from Today without a plan, even on a planned day. Choose a gym, add exercises as you go, and finish when you're done. It's saved to History, and your plan stays exactly as it is.",
    significant: false,
    audience: "internal",
  },
  {
    // This week's schedule on Today (OVE-240, overload-onboarding). Not
    // significant: an optional tool on Today, not a change to any call or
    // number. No tour step: the strip sits on Today in plain view and the
    // Today steps still read correctly. PROVISIONAL date: written 2026-11-24.
    // It reaches Production only after the owner applies migration 9s; if
    // that is a later day, change the id and date to that day BEFORE release.
    id: "2026-11-24-change-this-weeks-schedule",
    date: "2026-11-24",
    title: "Change this week's schedule from Today",
    body: "Today now shows your week. Skip a workout ahead of time, train a later workout today, or swap two days, including with a rest day. Only this week changes; your plan and next week stay as they are.",
    significant: false,
    audience: "internal",
  },
  {
    // Prescription-Aware Intelligence (OVE-192–196, overload-onboarding).
    // Significant: it changes the weight the card offers and the progress
    // calls lifters act on (the skill's correctness rule). No tour step: the
    // logging card's anatomy is unchanged and its step still reads correctly.
    // PROVISIONAL date: written 2026-11-15 while the feature is on staging.
    // If it reaches Production on a later day, change the id and date to that
    // day BEFORE release (it is unpublished until then).
    id: "2026-11-15-each-workout-remembers-its-weights",
    date: "2026-11-15",
    title: "Each workout remembers its own weights",
    body: "When an exercise is in more than one workout, each workout now offers the weight you last lifted in it and gets its own progress call. Other workouts' numbers show only as reference. Machines offer what you last lifted at that gym, so a recent increase shows up right away.",
    significant: true,
    audience: "internal",
  },
  // Workout Plan Import & Review (Pitch 22): its entry is HELD, not published.
  // The code ships to Production with PLAN_IMPORT_ENABLED off, and a
  // significant entry would open What's New for every account to announce a
  // feature none of them can use. Add it back, dated the day import is turned
  // on in Production (the contract forbids backdating), with this text:
  //   id: "<enable-date>-import-a-plan-you-already-wrote"
  //   title: "Import a plan you already wrote"
  //   body: "Bring an existing program into Overload — paste the text or upload
  //     a PDF, screenshots, or photos. Review what we read next to your source,
  //     fix anything, and create the plan. Part of Pro."
  //   significant: true, audience: "internal" (or "public" after launch)
  {
    // All-time history (OVE-141–146, overload-onboarding). Significant: it adds
    // a capability (browsing every past week). Dated the Production release day
    // (2026-11-11, the owner's local day); published, so never re-dated. No tour
    // step: History is already toured (page-history) and the anchor stays on
    // the week navigation.
    id: "2026-11-11-all-time-history",
    date: "2026-11-11",
    title: "Your whole training history",
    body: "History now goes back as far as you've trained, not just this block. Step back a week at a time or jump to an earlier block. Weeks outside your current block show what you logged there.",
    significant: true,
    audience: "internal",
  },
  {
    // Navigation regrouping (OVE-119, overload-onboarding). Not significant:
    // the new layout is visible the moment it ships and changes no behavior;
    // list only. The Settings tour step was updated in the same change.
    id: "2026-11-11-navigation-regrouped",
    date: "2026-11-11",
    title: "Everything is in the sidebar now",
    body: "Settings, Plan & Billing, What's New, and Send feedback moved out of the ⋮ menu and into the sidebar (on a phone, the menu), under Account & app. Your account and Sign out are at the bottom.",
    significant: false,
    audience: "internal",
  },
  {
    // Workout Logging Refinements (Pitch 24; OVE-117, overload-onboarding).
    // SIGNIFICANT (opens the dialog): it fixes advice that was wrong after a
    // failed set (a correctness fix to recommendations), and changes how a
    // lifter plans and swaps. No tour step: no new surface, and the existing
    // Plan step ("sets and rep ranges") still reads true (spec RD-14).
    // PROVISIONAL date: written during the pipeline run on 2026-11-11, the day
    // the feature merges into staging. Before promotion, set `date` and the
    // id's date prefix to the production-ship day (the contract forbids
    // backdating); once it reaches production it is never re-dated.
    id: "2026-11-11-single-rep-targets-and-wider-swaps",
    date: "2026-11-11",
    title: "Single rep targets and wider swaps",
    body: "Plan an exercise as 3 × 10 as well as 3 × 8–10. Swap can now reach any muscle group. And after a set below your planned minimum, Overload asks you to reassess the weight instead of telling you to stay at it.",
    significant: true,
    audience: "internal",
  },
  {
    // Public Landing Page & Changelog (Pitch 21 / slug 20; OVE-103,
    // overload-onboarding). Changes nothing about how a lifter trains, so NOT
    // significant: list only, no dialog. No tour step (design doc §13).
    // PROVISIONAL date: written during the pipeline run on 2026-11-04 while the
    // feature PR waits for human approval. Before merging, set `date` and the
    // id's date prefix to the production-ship day (the contract forbids
    // backdating); once it reaches production it is never re-dated.
    id: "2026-11-04-public-changelog",
    date: "2026-11-04",
    title: "Overload's changelog is now public",
    // Corrected in place (A6 PR 7, RD-A6-125): the iPhone shows this entry and
    // has no pricing page or Settings links, so the wording names neither.
    body: "The same updates you see here are now listed on Overload's public changelog on the web, next to the privacy and terms pages.",
    significant: false,
    audience: "internal",
  },
  {
    // Plans, Billing & Promo Codes (Pitch 19; OVE-95, overload-onboarding).
    // Free and Pro are a major change to the offering, so this is significant
    // (opens the dialog). It describes only what shipped — capture stays free,
    // Pro adds interpretation, new accounts get a 14-day trial — and never says
    // payments are live or the product is open to the public (they are not).
    // PROVISIONAL date: written during the pipeline run on 2026-11-01 while the
    // feature PR is not yet merged. Before merging, set `date` and the id's date
    // prefix to the production-ship day (the contract forbids backdating).
    id: "2026-11-01-introducing-free-and-pro",
    date: "2026-11-01",
    title: "Introducing Free and Pro",
    body: "Keep planning and logging your workouts for free, always. Pro adds progression recommendations, e1RM trends, stall detection, and deeper exercise history. New accounts get 14 days of Pro to try it.",
    significant: true,
    audience: "internal",
  },
  {
    // Public Accounts, Recovery & Support (Pitch 18; OVE-88, overload-onboarding).
    // Password recovery restores a capability lifters expect and will look for,
    // so it is significant (opens the dialog). PROVISIONAL date: written during
    // the pipeline run on 2026-10-29 while the feature PR is not yet merged.
    // Before merging, set `date` and the id's date prefix to the production-ship
    // day (the contract forbids backdating, so dating = ship day); once it reaches
    // production it is published and never re-dated.
    id: "2026-10-29-reset-password-by-email",
    date: "2026-10-29",
    title: "Reset your password by email",
    body: "Forgot your password? From the sign-in screen, choose Forgot password and we'll email you a link to set a new one. The link works once and expires after an hour.",
    significant: true,
    audience: "internal",
  },
  {
    // Public Accounts, Recovery & Support (Pitch 18; OVE-88, overload-onboarding).
    // A quiet Settings addition that changes no existing behavior, so NOT
    // significant: it belongs in the What's New list, not the modal. Same
    // provisional dating as the entry above; re-date to the ship day at merge.
    id: "2026-10-29-export-your-data",
    date: "2026-10-29",
    title: "Export your data",
    body: "You can download everything in your account — plans, workouts, logged sets, goals, gyms, cardio, and profile — as one file, any time, from Settings. It's private to you and always free.",
    significant: false,
    audience: "internal",
  },
  {
    // Public Accounts, Recovery & Support (Pitch 18; OVE-88, overload-onboarding).
    // A small addition to the signed-out screens, NOT significant: list only.
    // Same provisional dating as the entries above; re-date at merge.
    id: "2026-10-29-help-when-signed-out",
    date: "2026-10-29",
    title: "Get help when you're signed out",
    body: "Can't sign in? A Need help? link on the sign-in and signup screens now points you to a support address.",
    significant: false,
    audience: "internal",
  },
  {
    // Projected e1RM overlay (OVE-80; overload-onboarding). An opt-in extra on
    // an existing chart that changes no existing behavior, so it is NOT
    // significant: it belongs in the What's New list, not the modal. Dated the
    // day it reaches production (the merge day); re-date if the merge slips.
    id: "2026-10-26-projected-rir-trend",
    date: "2026-10-26",
    title: "See a projected trend from your RIR",
    body: "On an exercise's e1RM trend, turn on Projected (RIR) to see a dotted line estimating what you might have had, based on the reps in reserve you logged. It's an estimate for the curious, not a fact and not a target — your real trend, records, and progression never use it.",
    significant: false,
    audience: "internal",
  },
  {
    // Admin Center & Feedback (Pitch 17; overload-onboarding, OVE-78): the
    // lifter-facing change only — the owner-only admin area is never
    // announced. PROVISIONAL date: written 2026-10-22 while the feature PR
    // waits for human approval (stop before merge). Before merging, set `date`
    // and the id's date prefix to the merge day (runbook 17 §6); once it
    // reaches production it is published and never re-dated.
    id: "2026-10-22-send-feedback",
    date: "2026-10-22",
    title: "Send feedback from Overload",
    body: "Found something that needs fixing, or have an idea or a question? Choose Send feedback in the menu at the top to send it straight to the person who runs Overload. Replies aren't sent in the app.",
    significant: true,
    audience: "internal",
  },
  {
    // Exercise History & PR Intelligence (Pitch 16). Dated the day it reaches
    // production: the run merges the feature PR on 2026-10-22 (runbook 16 §2
    // re-dates it if the merge slips to a later day before it ships).
    id: "2026-10-22-exercise-history",
    date: "2026-10-22",
    title: "Exercise history and records",
    body: "Open any exercise to see every session you've logged, your best set, heaviest weight, and rep records, and how the lift is trending. Each session shows the call it led to, and machines and cables keep their records per gym. Viewing it never changes your plan or your weights.",
    significant: true,
    audience: "internal",
  },
  {
    // Smarter & Explainable Progression (Pitch 15). PROVISIONAL date: written
    // 2026-10-21 while the feature PR waits for approval. Before merging, set
    // `date` and the id's date prefix to the merge day (runbook 15 §2); once it
    // reaches production it is published and never re-dated.
    id: "2026-10-21-clearer-progression-calls",
    date: "2026-10-21",
    title: "Clearer progression calls",
    body: "Every progression call now says what to do and why. Ready to go up shows the weight to try and the sets that earned it, a hold says what to stay at and what's left to earn the next step, and a deload says where your sets fell short. Overload never changes your plan or your weights.",
    significant: true,
    audience: "internal",
  },
  {
    // RIR Logging & Autoregulation (Pitch 14). PROVISIONAL date: written
    // 2026-10-21 while the feature PR waits for approval. Before merging, set
    // `date` and the id's date prefix to the merge day (runbook 14 §3); once it
    // reaches production it is published and never re-dated.
    id: "2026-10-21-reps-in-reserve",
    date: "2026-10-21",
    title: "Reps in reserve",
    body: "You can now record how many reps you had left on a set, from 0 to 4+, right under the reps. It's optional and adds no taps when you skip it. If you reach the top of your range at 0, Overload holds the weight; if every set had 2 or more to spare, a flat trend no longer holds you back.",
    significant: true,
    audience: "internal",
  },
  {
    // Faster Logging UX (Pitch 13). PROVISIONAL date: written 2026-10-20 while
    // the feature PR waits for approval. Before merging, set `date` and the
    // id's date prefix to the merge day (runbook 13 §2); once it reaches
    // production it is published and never re-dated.
    id: "2026-10-20-faster-workout-logging",
    date: "2026-10-20",
    title: "Faster workout logging",
    body: "Logging a set now takes fewer taps. Each exercise shows what you did last time, your weight carries over from set to set, and the next set is ready for its reps as soon as you log one. Tap a logged set to fix a typo.",
    significant: true,
    audience: "internal",
  },
];
