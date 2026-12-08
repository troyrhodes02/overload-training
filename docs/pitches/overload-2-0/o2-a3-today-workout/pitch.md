# Overload 2.0 · A3 — Today and the workout (pitch)

The owner's brief ([../program-brief.md](../program-brief.md), Phase A3) is the pitch.

**Problem.** Today does not follow the approved Layered design (OD-2). The block, the week, and the deload sit in separate pieces. The workout card has no circular progress. Swap Day, Skip Workout, and Wing-It are hard to find. Goals and recent workouts are missing from Today. The workout screen still uses the pre-2.0 editor and navigation.

**Appetite.** Three pull requests:

- **A3a, Today:** the brand row, greeting, block card, workout card, schedule actions, Goals, and Recent.
- **A3 workout:** the inline set editor, increments, Up next, All exercises, swipe, and the web summary.
- **A3 Spotlight:** the Progress Spotlight (OD-6).

**In scope:** the brief's A3 list.

**Out of scope:**

- adding an exercise to a planned workout (A3b);
- History, Plan, Goals, and Settings screens (A4);
- the Help catalogue (A5);
- any change to the progression engine, the entitlement rules, or the data model.

**Client scope:** both. **Capability:** Free. Progression calls stay behind `progression_insights` exactly as shipped.

**No-gos:**

- no stored derived values;
- no new reads of another account's data;
- no migration;
- no Production.
