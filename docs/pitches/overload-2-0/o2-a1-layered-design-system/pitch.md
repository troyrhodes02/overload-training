# Overload 2.0 · A1 — Layered Design System (pitch)

The owner's brief ([../program-brief.md](../program-brief.md), Phase A1) is the pitch.

**Problem.** Both clients draw from the pre-2.0 palette, Inter and per-screen styling. The approved Layered direction (OD-1, OD-2) can't be built screen by screen until one shared system exists, is enforced, and is pinned by baselines.

**Appetite.** One slice. It covers foundations only, with no screen redesigns, which are A2 to A4.

**In scope:**
- shared tokens: colour, type, space, radius, elevation, material and motion;
- Geist on both clients;
- the Lucide ↔ SF Symbols icon map;
- web and native foundation primitives: card, panel, button, input, tag, ring, section label, avatar, badge and glass;
- enforcement tests: token parity, contrast, motion limits and canonical icons;
- a non-production component gallery;
- Playwright screenshot baselines;
- a new staging development build for the native dependencies.

**Out of scope:**
- navigation (A2);
- Today and the workout (A3);
- supporting screens (A4);
- help (A5).

**Client scope:** both. **Capability:** Free. No feature is added; it is a visual foundation.

**No-gos:**
- no change to data, API or entitlements;
- no Production, TestFlight or Production OTA;
- no glass on content surfaces.
