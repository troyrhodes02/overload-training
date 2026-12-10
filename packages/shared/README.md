# @overload/shared

Source-only, platform-independent TypeScript shared by the web app (`apps/web`) and the iPhone app (`apps/mobile`). There is no build step: consumers compile it from `src/`.

**Status:** filled by slice **21b — Shared Package & Contracts**; the web consumes it (`transpilePackages`). Import a module by its subpath: `@overload/shared/<domain>/<name>`, which is the web's old `@/lib/<domain>/<name>` path (spec `docs/pitches/mvp-5b-mobile-app/21b-shared-package-contracts/spec.md` §5). There is no barrel export.

Tests for this package live in the web's unit project (`apps/web/tests/unit`), which compiles it through a Jest mapper; `npm test` from the root runs them.

## What is here (21b)

| Path | Contents |
| --- | --- |
| `progression/` | e1RM (the one formula), constants, scheduled-deload math, the reactive engine, its types, history projections, the one recommendation-wording builder |
| `logging/` | RIR scale, logging-card rules, the weight rule and the one weight formatter, the reps rule, effective schedule and missed days, workout corrections (finish and change-exercise words, Edit workout parsing and draft rules) |
| `sharing/` | Friends & Workout Sharing (Pitch 27): share codes (generate, normalize, parse a pasted link), the strict snapshot shape (a workout, or a whole block since 27B), limits, and the shared words |
| `social/` | Profiles, Friends & In-App Sharing (Pitch 27B): limits, the profile and username-query parsers, which profile fields a save sends (`profile-changes`), and the shared words |
| `profile/` | Overload 2.0 B Profile & Friends: the profile's words (`PROFILE_COPY`, `personName`), Highlights selection, achievements and when a block is finished, Between you rows, the Blocks lines and order, and the Workouts tile's dot row; pure, computed on read |
| `cards/` | Shareable Progress Cards (Pitch 28 and its R1 refinement): the card content model (what a card draws, defaults with identity off, the accessible summary, freshness check, templates and backgrounds, image format and file name), the video limits and recorder types (`video.ts`), the words, and the one canvas renderer (three templates, mandatory branding, the transparent video overlay) with its generated WebView source |
| `plan/` | rep targets, calendar and "today" in a time zone, presets, weekday names, plan validation and readiness, and the Plan Library words and activation rules (27C) |
| `cardio/`, `exercises/`, `goals/`, `gyms/`, `accounts/`, `feedback/` | validation parsers and limits, taxonomy, `isGymVariable`, loading mode, goal progress, the exercise image URL builder |
| `billing/plans.ts`, `entitlements/types.ts` | plan and capability names and the plan-capability map (data only; the server resolves and enforces) |
| `release-notes/`, `tour/content.ts`, `tour/tours.ts`, `appearance/` | release notes, tour copy and order, the tour ids, appearance values |
| `help/` | Help & Learning Center (Overload 2.0 A5): the 63 articles and eight topics, config-sourced values and the literal-number guard, destinations, contextual help and the call sheet model, the sheet's first steps (`sheet.ts`), deterministic search, reading time, `validateHelpCatalog`, and the Overload 2.0 invitation's cutover, eligibility and visibility rules (`invitation.ts`) |
| `site/origin.ts`, `legal/` | the public site origin and the Privacy Policy path and URL |
| `design/tokens.ts` | colors, radius, type, control heights, overlay, chart (kept equal to the web's `globals.css` by a test) |
| `enums.ts` | Prisma enum values as tuples (checked against `Prisma.$Enums` by a test) |
| `contracts/` | mobile API request and response types, the error envelope, app config, wire conventions (`wire.ts`) |
| `ids.ts`, `words.ts`, `env.d.ts` | `isUuid`; `plural` ("1 set", "14 sets"); the one ambient global (`process.env.NODE_ENV`) |

## What may be added here later

- More pure rules, content, and contracts as later slices need them, always moved (never copied) from the web.

## What never belongs here

Enforced by `eslint.config.mjs` (lint) and by the root workspace check (`npm test` → `scripts/workspace-boundaries.mjs`, rule B3):

- `@prisma/client` or any Prisma module, `next`, `react`, `react-dom`, `react-native`, `@supabase/*`, or `server-only`.
- Node built-ins (`node:*`, `fs`, `path`, …), the DOM, and `process.env` other than `NODE_ENV` (rule B3e). The code also runs on Hermes.
- The web app's `@/` alias, `@overload/web`, and the web's Node-only packages (`sharp`, `heic-convert`, `pdfjs-dist`, `stripe`, `@anthropic-ai/sdk`).
- Any runtime `dependencies`.
- Anything that enforces access: the account-scoped data layer, entitlement resolution, and gating stay in `apps/web`. The mobile app receives Pro results from the API and never runs the engine itself.

## Commands

From the repository root: `npm run lint` and `npm run typecheck` include this package.
