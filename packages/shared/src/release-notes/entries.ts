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
    // Pitch 27C (overload-onboarding, RD-22): the Plan Library, safer
    // activation, private-by-default profiles, and the You tab. Staging only,
    // internal, not significant: a quiet entry, no dialog. The native tour's
    // wording names You (tour/content.ts); no new tour step.
    id: "2026-11-29-plan-library",
    date: "2026-11-29",
    title: "Your Plan Library",
    body: "Your Plan Library keeps every block: the active one, drafts (including blocks friends send you), and archived ones. Duplicate a block or reuse an archived one as a draft, and Overload always asks before replacing your current block. Profiles start hidden from search and open to friends only, and on the iPhone your profile and friends are under You.",
    significant: false,
    audience: "internal",
  },
  {
    // Pitch 27B (overload-onboarding, design §7): people and in-app sharing.
    // Staging only, internal, not significant: a quiet entry, no dialog, and
    // no tour step (people live in the account area; the tour covers training).
    id: "2026-11-29-find-friends-share-in-overload",
    date: "2026-11-29",
    title: "Find friends and share inside Overload",
    body: "Find people by username, add friends, and send a workout, the structure of one you finished, or a whole training block straight to someone's Shared with me. They add their own copy or decline. Only your username and the name and bio you choose are visible, never your training.",
    significant: false,
    audience: "internal",
  },
  {
    // Pitch 27 (overload-onboarding): Friends & Workout Sharing, on staging.
    // Worded for both clients because the staging app has it; at its
    // Production release the note is re-dated to that day and worded for the
    // clients that release actually reaches (web-only if the iPhone screens
    // wait for a native release, the Pitch 25/26 pattern). Not significant:
    // a quiet entry, no dialog. No tour step (design.md §13).
    id: "2026-11-28-share-a-workout",
    date: "2026-11-28",
    title: "Share a workout with a friend",
    body: "Share a session from your plan, or the structure of a workout you finished, as a private link or code. Your friend adds their own copy or logs their own numbers. Your weights, reps, and history are never shared, and you can stop sharing a link at any time.",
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
    // Pitch 21l (OVE-260, overload-onboarding): the iPhone app's private
    // TestFlight beta, the first native announcement (21j RD-6). Significant:
    // a new way to use the whole product. Internal, not public: it is an
    // invite-only beta, not a store launch (21l RD-14, RD-24), and its words
    // make sense to a web reader who isn't invited. No tour step: the tour
    // already covers the app, and About this app is a support screen.
    // PROVISIONAL date: written 2026-11-26. It reaches Production alone, in
    // release B at the start of the beta; change the id and date to that
    // day BEFORE release B merges (21l RD-25), and move it to the TOP of
    // this list then: Wing-It and History calendar (both 2026-11-28) are
    // already published above it.
    id: "2026-11-26-overload-on-iphone",
    date: "2026-11-26",
    title: "Overload on iPhone",
    body: "Overload now has an iPhone app, in a private beta for invited testers. Log your workouts, follow your plan and this week's schedule, and check your history, goals, exercises, and gyms, all on the same account as the web. If you're invited, install it with Apple's TestFlight app and sign in as usual.",
    significant: true,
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
    body: "The same updates you see here are now listed on Overload's public changelog, next to the pricing, privacy, and terms pages. Find the links at the bottom of Settings.",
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
