---
name: overload-visual-review
description: >
  Verify that an Overload screen or component matches the approved Overload 2.0
  Layered design: compare rendered screens with the visual acceptance
  references, maintain Playwright screenshot baselines, capture iPhone
  simulator screenshots where possible, and check both themes, breakpoints,
  Reduce Motion, Reduce Transparency, contrast, token-only styling and the
  icon map. Use for every UI-bearing ticket before it is marked done, during
  independent review of a UI slice, when updating a screenshot baseline, and
  when the user says "visual review", "screenshot comparison", "baseline",
  "does this match the design", or "pixel check". Reports what could not be
  verified on a device honestly.
---

# Overload visual review

Overload 2.0's approved boards are acceptance criteria. This skill turns "looks right" into a repeatable check. It applies `overload-design-system` and does not invent design.

## Inputs

1. **The slice spec's list of references.** Every UI-bearing spec names the files in `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/` its screens must match, plus its own `preview.tsx`.
2. **The design contract:** `docs/pitches/overload-2-0/o2-00-design-governance/design.md`.
3. **The running UI:**
   - Web: a production build pointed at `overload-dev` with a disposable seeded account (see `npm run dev:test-account`, and the browser-verification recipe in the runbooks).
   - iPhone: a simulator build where available.

## Web screenshots and baselines

- **Specs:** baseline specs live in `apps/web/e2e/visual/`. They use Playwright `toHaveScreenshot` with:
  - widths 390, 768, 1024 and 1440;
  - `colorScheme` light and dark;
  - `reducedMotion: "reduce"`, so captures are stable;
  - fixed clock and seeded data;
  - masks for anything time-dependent that can't be fixed.
- **Two kinds of baseline:**
  - **Component gallery:** the non-production design-system page (A1). Every inventory component in every state, in both themes.
  - **Screens:** each slice adds its screens with a seeded, disposable `overload-dev` account. Never the owner's or a QA account in use.
- **Updating a baseline** is a reviewed change:
  1. Regenerate with `--update-snapshots` for the affected specs only.
  2. Open the new image beside its reference.
  3. Commit the image in the same PR, with a line in the PR description saying what changed and why.
- **Threshold:** `maxDiffPixelRatio` 0.002 for components and 0.01 for screens. Raise it only with a recorded reason.

## iPhone screenshots

- Build or reuse a simulator build. Seed the state with a disposable account. Capture with `xcrun simctl io booted screenshot`.
- This Mac's simulator has no GUI input, so a run can launch and capture states that open on launch or by deep link, but cannot tap. Anything that needs interaction is **unverified**. List the exact owner steps: build, account, screen, state, both appearances, Reduce Motion and Reduce Transparency on and off.
- Never report a device or simulator check as passed if it wasn't run.

## The comparison

For each screen, against its reference, check:

| Area | What to check |
|---|---|
| Structure and order | Sections present and in order, e.g. Today runs brand → greeting → block card → workout card → Progress → Goals → Recent |
| Hierarchy | The right element leads; numbers are largest where the reference has them largest |
| Tokens | No literal colors; surfaces, text roles and status pairs match design.md §2 |
| Type | Geist, the role sizes, tabular numbers, uppercase labels |
| Shape | Radii, heights, 44 targets |
| Icons | From the map; Correct is a pencil |
| Words | The shipped wording for calls and states; no invented claims |
| States | Loading, empty, error, locked (Pro), offline, keyboard open, in progress, rest day, as the spec lists |
| Themes | Light and dark both checked |
| Accessibility | Contrast (axe on the web), focus order and ring, labels, Dynamic Type or zoom at 200% |
| Motion | Reduce Motion gives crossfades and no shimmer |
| Transparency | Reduce Transparency gives solid glass |
| Responsive | 390 / 768 / 1024 / 1440: phone tabs, rail, sidebar; no horizontal overflow |

**Every difference is either fixed or recorded** as a Resolved Decision in the slice spec, with its reason. Never accept a difference silently. A material deviation from an approved design detail (design.md §1, README OD-2) is a stop condition; report it.

## Reporting

In the ticket PR and the slice's feature PR, report:
- the references compared;
- the baselines added or updated;
- the widths and themes checked;
- the axe result;
- the iPhone screenshots captured;
- **a list of unverified checks** with the owner steps.

Attach or link the images. Don't summarise a check you didn't run.
