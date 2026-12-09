# Overload 2.0 · A5 — Help & Learning Center (pitch)

The owner's brief ([../program-brief.md](../program-brief.md) §8, "Help & Learning Center — mandatory", and Phase A5: "Search, articles, contextual Help, tours and invitation") is the pitch. This page expands it from the brief, the binding decisions in [../README.md](../README.md) (OD-4, OD-10, OD-2, OD-11, OD-15) and the approved [phase-3-architecture.md](../phase-3-architecture.md) (§3 navigation, §4 the feature-location map rows "Help during a workout", "Take a tour", "Help and support" and "Send feedback", §6 "Help in context", §8 Help & Learning Center, §13 roadmap A5) and nothing else.

**Folder:** `docs/pitches/overload-2-0/o2-a5-help-learning-center/`. **Linear:** OVE-360 (docs). **Client scope:** both (web phone, tablet and desktop; iPhone; the public web). **Capability:** Free. Help is never gated (OD-10). **Migrations:** none. The invitation is once per account and computed from existing data, spent through the shipped tour-outcome write (spec RD-A5-12, decided by the owner's run lead after review).

## 1. Problem

A1 to A4 moved almost everything a returning lifter knows: five destinations, Exercises and Gyms under Plan, History → Exercises, Settings behind a gear, the inline set editor, Correct as a pencil, Add exercise in a planned workout, the iPhone plan builder. Nothing in the app explains any of it.

- **Help is one paragraph.** The "?" on You (A2) opens the pre-2.0 `/support` contact card on the web and the iPhone's "Get help" screen (Pitch 21j): an email address and Send feedback. There is no article, no search and no way to learn how a call was made.
- **The workout has no explanation in context.** A lifter who sees "Try 185 lb today (+5 lb)" or "Deload" cannot ask why without leaving the workout. Architecture §6 asks for a "?" in the recommendation panel that opens a sheet over the workout. A3 recorded the Help catalogue as out of scope (A3 pitch), so no contextual hook exists in the code today.
- **The tour is one long walk.** The 11-step tour (Pitch 11, 21k) visits every destination once. It cannot be aimed at a task ("how do I fix a logged workout?"), and it does not explain what moved in 2.0.
- **Existing lifters are not told the app changed.** A3 and A4 deliberately held back a What's New modal because "A5's one-time invitation covers the redesign" (A3 design §8 and §9.10, A4 design §19).
- **Earlier slices deferred their help here:** A2 ("Where did Exercises and Gyms go?"), A3b (adding an exercise to a planned workout), A4b (three plan-builder articles and two contextual entry points), A4 (four articles and two contextual entry points), and A4c (a units article, once A4c ships).
- **Signed-out visitors have no help page,** only `/support`.

## 2. Appetite

One slice, delivered as seven reviewable pull requests (spec §16): the shared catalogue and search; the web Help Center (in the app and public); the iPhone Help Center; contextual help on both clients; the short tours; the 2.0 invitation (no migration); guidance. If it grows, cut desktop polish and article count in the less-used topics before any accessibility state, any contextual entry point in the workout, or any test that protects links and numbers.

## 3. In scope

1. **A shared, version-controlled catalogue** in `packages/shared/src/help/`: eight topics, typed articles (id, title, summary, question phrasings, synonyms, body blocks, deep links per platform, related ids, audience, the platforms an article appears on, last reviewed), rule numbers read from `progression/config.ts`, validated by tests like the release-note catalogue.
2. **Natural-phrasing search** that runs on the client over titles, questions, synonyms and summaries, with a short list of typo-tolerant matches. Deterministic, no AI, no network, works offline once loaded.
3. **The Help & Learning Center screens** on both clients: Help home (search, suggested questions, guided tours, topics, Still stuck?), topic, article, search results and no-results, with the desktop three-pane layout (`p3w-dHelp-*`).
4. **Entry points** (OD-4): the "?" on You (iPhone and phone web), Help & guides in the desktop sidebar and the tablet rail, Settings → Help & guides, Settings → Take a tour (opens Guided tours), and the public web.
5. **The public web:** `/help`, `/help/topic/[topic]` and `/help/[article]`, readable signed out, replacing `/support` (a permanent redirect) and keeping its contact card.
6. **Contextual help:** "?" entry points that open a sheet in place, never navigating away, starting with the workout's recommendation (`p3t-workoutHelp-*`), plus the deload week banner, RIR, gym-specific weights, Swap and Correct, Edit workout, the missed-day prompt, the exercise page header and trend (A4), and the iPhone builder's lock line and To finish label (A4b). The web Plan & Billing "Questions" block that A4 deferred (`p3e-dBilling-*`).
7. **Deep links** from articles into the app on each platform, with a test that every link resolves to a real route.
8. **Short, replayable, task-based tours** replacing the 11-step tour: Your first workout · Fix a logged workout · Plan your week · Share with a friend, plus the invitation's 60-second "What moved in Overload 2.0".
9. **The dismissible Overload 2.0 invitation** on Today for existing accounts (`p3h-invite-*`), offered once per account until it is answered, never over a workout. (Architecture §8 says "once per account per platform"; spec RD-A5-12 settles it as once per account with no migration, reversible by a later migration with owner approval.)
10. **User guidance:** a release-note entry, the tour registry, and the gallery baselines for the new components.

## 4. Out of scope, and who owns it

| Not here | Owner |
|---|---|
| A chatbot, AI answers, generated help text, an AI coach, any model call | **Never** (OD-10, CLAUDE.md product boundaries) |
| A paid gate on any article, tour or contextual sheet | **Never** (OD-10) |
| Help content for the lb/kg preference ("Use kilograms or pounds") | **A4c**'s guidance ticket, once A4c ships (spec RD-A5-20) |
| Free/Pro parity audit, unified feature lists, the fail-closed plan check | **A6** |
| Profile-first You, Friends redesign | **B** |
| Help articles about opt-in visibility | **C**, in the same change as the visibility rules |
| The landing page's Help links and a restyled public frame | **D** |
| A search service, analytics on what lifters search, or any stored query | Not planned (architecture §8: "no database and no search service") |
| Any change to the progression engine, entitlements, billing, sharing rules or a logged-history write path | Not in Overload 2.0 Phase A |

## 5. Capability gating

| Feature | Gate |
|---|---|
| Help home, search, every topic and article, the public `/help` | Free, signed in or out |
| Guided tours and the 2.0 invitation | Free |
| Contextual help sheets | Free. The recommendation sheet appears only where a call is shown, and calls stay behind `progression_insights` exactly as shipped; the sheet adds no Pro value of its own |
| Articles that describe Pro features | Free to read; they describe the feature accurately and say it is part of Pro. No price on iPhone, no purchase link in the app, never "upgrade now" |

## 6. No-gos

- No chatbot, no AI, no free-text answers generated at runtime, no network call to search.
- No paid gate on Help, and no locked article.
- No article describes an unshipped feature as available.
- No contextual sheet navigates away from an active workout.
- No public page reads account data. Public help is static content; it never personalises from a URL parameter.
- No stored progression value and no new engine output. Rule numbers come from `progression/config.ts`.
- No query logging, search analytics or third-party tracking.
- No migration and no new stored state. The invitation is computed on read and spent by the shipped tour-outcome write.
- No price, purchase link, "checkout" or "subscribe" in any article an iPhone reader sees; billing articles that need them are web-only.
- No Production, no `main`, no Production OTA, no TestFlight.
