# Overload 2.0 · A3 — Today and the workout (design)

**Inputs:**
- [pitch.md](pitch.md);
- the program contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md): §5.2 BlockCard, WorkoutCard and GoalCard, and §6 Today;
- the README decisions OD-2 and OD-6;
- the visual references `r3c-today-*` (iPhone and web Today, Layered), `p3t-today-*`, `p3t-todayScroll-*`, `p3w-mwToday-*` and `p3w-dToday-*` in `../o2-00-design-governance/assets/reference/`.

This document covers **A3a (Today)**. The workout and the Spotlight add their own sections when their pull requests land.

## 1. Order (OD-2, the brief)

1. **Brand row:** the compact mark and the account's long date ("Monday, December 7"). The phone-web header hides on Today, because this row replaces it.
2. **Greeting:** the server's greeting in the `greeting` type role. Its second sentence ("Upper A is up.") is in the secondary text color. It is the page's h1 (web) and the header (VoiceOver).
3. **Strength Block card:** one card (detail in §2).
4. **Workout card:** the hero (detail in §3).
5. **Progress Spotlight:** the A3 Spotlight pull request.
6. **Goals:** up to three active goals.
7. **Recent:** the last four finished workouts.

**Desktop (lg and up):** two columns. Items 1–5 are on the left; Goals and Recent are in a 22–24 rem column on the right. The page widens (`data-wide-page`). **Phone and tablet:** one column in the order above.

## 2. Strength Block card (Round 1 Soft Glass structure)

**Header row:**
- the block's own name, uppercase, in `label`;
- "Week 4 of 6" in accent text.

**Seven day cells:** weekday, date, and session name (or Rest).
- Today is solid primary with the current glow.
- A selected non-today cell has the accent edge ring.
- A finished workout has a check.
- A day with only a skip is struck through.
- The cells are still the week's tabs: tapping one previews that day below, and writes nothing, as shipped.

**Dashed divider.**

**Week segments:**
- one per block week;
- past weeks in a lighter blue, the current week in primary, future weeks inset;
- a scheduled deload week is amber (`deloadSegment`) whatever its position.

**Deload tag:**
- in a deload week, "This week";
- otherwise, the next deload week and its date ("Week 6 · Mon, Dec 21");
- no tag when the block has no deload week.

A block with no active week (no active block) shows no card, as before.

## 3. Workout card

**Gym line:** the map pin and the gym in accent text. It shows the workout's gym, or else the gym where this session was last trained. It is omitted when neither is known.

**Session name and meta:** the session name in `title1`. The meta line is "4 exercises · last trained Mon, Nov 30". In progress it reads "1 of 4 exercises logged", and done reads "4 of 4 exercises logged". A deload week is shown by the deload banner and the block card's tag, not in this line.

**Set ring:** the done count over "of 12" (`Ring` with a sublabel). It is spoken as "4 of 12 sets logged". When done, a Done chip replaces it.

**Exercise list:**
- Each row shows the name and the scheme.
- **Pro:** the call tag (Progress, Deload) followed by the engine's action in its own words. A hold shows its plain words and no tag. A machine shows "Weight set once the gym is chosen".
- **Free:** the plain list and the one quiet Pro note, as shipped.
- **Desktop:** a column header (Exercise · Target · Today's call) and the evidence line under each call.
- **Phone:** the call only. The evidence stays in the workout's recommendation panel.

**Start:** Start workout or Resume workout, a full-width xl primary button with the play icon.

**Quiet actions,** directly under Start: Swap day · Skip workout · Wing-It, as icon + text buttons at least 44 pt tall.
- Swap day and Skip workout appear only when today's workout can still change this week. Each opens the same confirmation as before.
- Wing-It is here only while nothing Wing-It is open, blocked or finished today. Otherwise the Wing-It section shows, as shipped.
- On desktop the three are pills in the card's action area with "Changes this week only; each asks first."

**Missed day:** the missed-day prompt comes first. The day's card is dimmed and inert below it with "opens once … is settled", as before. Goals are hidden while a missed day waits.

## 4. Goals

- **Section label:** "Goals", with "All goals" on the right.
- **Each goal:** a ring with its whole percent, "Goal · Exercise", the target, and "e1RM 215 of 262 lb". Tap it to open the goal.
- **No active goal:** one line, "No active goals. Set one ›".
- **Goal reached:** on the web, the existing reached card shows here. On iPhone it stays on the Goals tab.

## 5. Recent

- **Section label:** "Recent", with "History" on the right.
- **Rows:** up to four, each with the session name, the gym, the date and "N sets". A row opens the logged workout.
- **Empty:** nothing shows before the first finished workout.

## 6. States

- **Loading:** unchanged skeletons.
- **Load failure:** unchanged.
- **Older server (iPhone):** the new fields (`recent`, `blockName`, `deloadWeeks`, `nextDeload`, `plannedSets`, `setsDone`, `lastTrained`) are optional. Missing fields hide their pieces and never break the card.

## 7. Motion and accessibility

**Motion:** none new; the ring animates only when Reduce Motion is off (A1 primitive).

**Accessibility:**
- every action is at least 44 pt;
- the day cells keep the tab role and their spoken labels;
- the block header speaks "This week · Week 4 of 6 · Deload week";
- the segments speak "Block weeks: week 4 of 6".

## 8. User guidance

Decided by `overload-onboarding`. The tour steps keep their anchors:
- `today-heading` (web) and `today-header` (iPhone) are now on the greeting;
- `today-start` is on Start;
- `today-day` is on the workout card.

The iPhone label becomes "the Today greeting". There is no new What's New entry until 2.0 ships as a whole (A5's one-time invitation).

No step's title or body changes, so this slice has no "Tour steps changed" table. Only the iPhone anchor's spoken label changes (`apps/mobile/src/tour/steps.ts`).
