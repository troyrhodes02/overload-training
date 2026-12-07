# Overload 2.0 · Phase 0 — Spec: design governance and skills

**Inputs:**
- [pitch.md](pitch.md) and [../program-brief.md](../program-brief.md) §2;
- [design.md](design.md), the Layered contract;
- [../phase-3-architecture.md](../phase-3-architecture.md);
- [../README.md](../README.md), the binding decisions.

**UI design step:** recorded as **skipped** for this slice. Phase 0 changes no product UI. The owner-approved boards in `assets/reference/` are the visual contract that A1 onward implements, and A1 carries the component-gallery preview.

## 1. Scope

| Area | Change |
|---|---|
| Program record | `docs/pitches/overload-2-0/`: README (decisions, slices, status), program brief, Phase 3 architecture, reference boards (88 JPEGs, 1×, light and dark) |
| Contract | `o2-00-design-governance/design.md` |
| New skills | `overload-design-system`, `overload-visual-review`, `overload-help-content` |
| Updated skills | `overload-ui-design` (rewritten for Layered and the new navigation), `overload-mobile-ui` (rewritten), `overload-cross-platform` (one design system, one navigation, shared content), `overload-onboarding` (short tours, invitation, help), `overload-design-doc`, `overload-spec`, `overload-ticket-worker`, `overload-review-audit` (references, visual acceptance, help in guidance, privacy rules) |
| CLAUDE.md | Status line for Overload 2.0; Recharts and the iPhone's SVG charts; design rules point at the design-system skill; visual acceptance and `overload-visual-review` for UI work; help articles in the guidance ticket; the program folder in the docs layout |
| Linear | A milestone per slice in project Overload V1 |

No app code, data, tokens in code, migrations or deployments change in this slice.

## 2. Non-design rules preserved

The updated skills keep every product rule they carried before:

- account isolation;
- logged sets as the only source of truth;
- computed-on-read progression;
- the two deload systems;
- server-side entitlement enforcement;
- the iPhone has no purchase flow;
- no rest timer and no AI coach;
- the admin boundary;
- personal-data rules;
- honest verification.

Where a skill line changed, it changed only how things look or where they live.

## 3. Acceptance criteria

1. Every owner decision from the brief and the Phase 3 approval is recorded in the README as OD-1 to OD-14.
2. design.md documents:
   - shared semantic tokens;
   - typography and workout-number treatment;
   - the light and dark surface hierarchy;
   - components, icons and navigation conventions;
   - motion and haptics;
   - accessibility, targets and contrast;
   - Reduce Motion and Reduce Transparency;
   - platform adaptations;
   - visual regression;
   - native-build implications.
3. The three new skills exist with valid front matter and are listed by the harness.
4. The design skills no longer describe Inter, the near-black palette, the "More" tab or a phone-web menu as current.
5. `CLAUDE.md` points UI work at the design system and the visual-review step, and no invariant text was weakened. The diff touches only the lines listed in §1.
6. `npm run format:check` passes. Lint, typecheck and unit tests pass, unchanged by this slice.
7. An independent reviewer (a separate agent with no part in writing these files) reviewed the slice. Every finding is fixed or recorded below.

## Resolved Decisions

Program-level run decisions RD-1 to RD-10 are in the README. Decisions specific to this slice:

| # | Decision | Rationale and authority |
|---|---|---|
| P0-1 | The references are stored as 1× JPEGs (quality 0.86) in the repo, about 6.7 MB, rather than 2× PNGs (43 MB). | Enough fidelity for review; keeps the repo small. The full-resolution PNGs remain in the published galleries. |
| P0-2 | Social-profile and privacy-design guidance lives in `overload-design-system` ("Social surfaces and privacy") and is referenced from `overload-design-doc` and `overload-review-audit`. | One place, read by every UI slice |
| P0-3 | Help content gets its own skill, `overload-help-content`, rather than growing `overload-onboarding`. | Different lifecycle: articles change with features, tours rarely |
| P0-4 | Titles use weight 600 on both clients. The boards' 550 is not available as a static iPhone weight. | Platform parity, with an imperceptible difference |
| P0-5 | The product-boundary text in `CLAUDE.md` ("no view of anyone's training") is **not** changed in Phase 0. Phase C proposes the exact amendment in its privacy spec and applies it only after its security review. | OD-9; RD-9 |

## Open Questions

None for Phase 0. The pitch-roadmap row is listed in the runbook as an owner amendment.

## Linear

Milestones are recorded in the README once created. Phase 0 has no implementation tickets; its record is this spec and the feature PR.
