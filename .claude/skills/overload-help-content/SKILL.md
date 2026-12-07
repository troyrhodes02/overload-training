---
name: overload-help-content
description: >
  Write and maintain Overload's Help & Learning Center content: the shared,
  version-controlled article catalogue, topics, question phrasings and
  synonyms for search, step-by-step how-tos, contextual help entry points,
  deep links into the app, and short replayable guided tours. Use whenever a
  pitch adds, changes, moves or removes something a lifter can see or do
  (every guidance ticket), when writing the User guidance section of a design
  doc or spec, and when the user says "help article", "help center", "how-to",
  "contextual help", "help link", "deep link", "guided tour" or "learning
  center". Never builds a chatbot or AI coach.
---

# Overload help content

Overload 2.0's Help & Learning Center (Phase A5) is code-based content shared by the web and the iPhone. This skill keeps it accurate as the product changes. It works with `overload-onboarding`, which owns tours and release notes.

## Where content lives

Phase A5 builds the catalogue. Before A5 merges, there is nothing to update; say so and stop.

- **The articles:** `packages/shared/src/help/`. Typed records, validated by tests. Each has:
  - `id`: stable, kebab-case, never reused;
  - `title`;
  - `summary`: one sentence;
  - `topic`: one of the eight topics;
  - `questions`: natural phrasings a lifter would type;
  - `synonyms`;
  - `body`: blocks of paragraphs, steps, callouts, and a deep-link block;
  - `deepLinks`: per platform;
  - `related` ids;
  - `audience`: all, Free or Pro, purely informational, since Help is never gated;
  - `lastReviewed`.
- **Contextual entry points:** they reference article ids (for example the workout's recommendation "?" opens `why-deload`). A test fails if an id or a deep-link route doesn't exist.
- **Tours:** short, task-based and replayable, defined in the tour registry (`overload-onboarding`). Articles link to them.

## Writing an article

- **Voice:** explain, never coach.
  - Say what the app does and why, in plain second person and present tense.
  - No advice about how to train, no motivation, no emoji.
  - Help never authors a program, never gives medical advice, and never promises results.
- **Numbers come from code.** Rule values (sessions running, increments, deload cadence) are read from `packages/shared/src/progression/config.ts` and inserted, never retyped.
- **Use the product's words:** session, block, deload, Hold — trend flat, gym-specific weight, Wing-It, Correct, Swap.
- **Structure:**
  1. a one-sentence answer first;
  2. then steps or explanation;
  3. then a deep link ("See Overhead Press history", "Open Plan") and related articles.

  Keep it under about 250 words.
- **Questions and synonyms:** write three to six phrasings a lifter would type ("why did it say deload", "lower weight suggestion", "deload vs planned deload week"). Search matches these, so they matter as much as the title.
- **Free and Pro:**
  - Describe Pro features accurately: what they do and that they are part of Pro.
  - No prices on iPhone, no purchase links in the app, never "upgrade now".
  - Describe the free-Pro period only as the shipped plan copy does.
- **Privacy topics:** describe exactly what friends can see under the current rules (`overload-design-system`, Social surfaces). Update them in the same change as any Phase C visibility change.

## Every guidance ticket

When a pitch ships a visible change:

1. List the articles it makes wrong or incomplete (search the catalogue for the feature's words and routes).
2. Update them and bump `lastReviewed`.
3. Add an article if a new surface needs explaining.
4. Add or move contextual entry points where lifters will need them.
5. Update tours and the release note with `overload-onboarding`.
6. Run the help tests:
   - schema;
   - unique ids;
   - every contextual id resolves;
   - every deep link resolves to a real route on each platform;
   - config-sourced numbers;
   - no article past its review window.

## Never

- A chatbot, AI answers or generated help text at runtime.
- A paid gate on Help.
- An article describing an unshipped feature as available.
- A contextual help sheet that navigates away from an active workout. It opens as a sheet over the workout.
