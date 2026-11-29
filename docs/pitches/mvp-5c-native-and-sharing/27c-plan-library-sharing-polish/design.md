# Pitch 27C — Design: Plan Library & Sharing Polish

Read with `pitch.md`. The web contract is `preview.tsx`. Native screens follow `overload-mobile-ui`, the shared `Button`, `GroupedList`, `ChipGroup`, and `StateView`, and the dark-mode chore's rules: `primaryText` for text-tinted actions, `headerActions` for header items, and no per-screen colors.

## 1. Words (shared, `@overload/shared/plan/library`)

| Key | Text |
| --- | --- |
| Library title | Plan Library |
| Library intro | Every block you've kept. Only the active block drives your schedule. Activating another always asks first. |
| Groups | Active · Drafts · Archived |
| Group help (Drafts) | Saved, not started. Yours, copies, and blocks from friends. |
| Group help (Archived) | Earlier and retired blocks. Open one to see what it held, or use it again as a new draft. |
| Confirm title | Activate this training block? |
| Confirm body, with an active block | You're currently training with **{current}**. Activating **{next}** will move your current block to Archived. Your completed workouts and training history will remain intact. |
| Confirm body, with nothing active | **{next}** becomes your current plan, starting {date}. |
| Confirm actions | Keep current plan · Activate new block |
| Activated | {next} is active. {current} is in Archived. |
| Import success title | Added to your Plan Library |
| Import success body | The imported block was saved as a draft. Your current training plan hasn't changed. |
| Import success actions | View in Plan Library · Activate now |
| Duplicate | Duplicate · "Saved a copy as a draft." |
| Use again (archived) | Use again as a draft · "Saved a new draft from {name}. Pick a start date when you activate it." |
| Archive draft | Archive draft · "It moves to Archived. You can still open it and use it again." |
| Start date label | Starts |

"Import" and "Activate" are never merged. Importing always says draft, and activating always says which block it replaces.

## 2. Web

**W1 Plan (`/plan`).** The h1 stays "Plan" (nav, tour anchor). Below "Open a shared workout", an h2 **Plan Library** with the intro, then three groups:
- **Active:** the existing card, or "Nothing is active. Activate a draft to start training it."
- **Drafts:** each row shows "Ready to activate" or "N items to finish", and the start date when one is set.
- **Archived:** renamed from Previous. Rows keep their date range and muted name.

The sticky actions (New mesocycle, Clone previous) and the import entry stay.

**W2 Block page (`/plan/{id}`).** The menu gains **Duplicate** for every status. Archived blocks get a sticky **Use again as a draft** (instant duplicate), and Clone forward stays in the menu for the lifter who wants to set dates first. A one-line state note under the meta line:
- Draft: "Draft · not on your schedule until you activate it."
- Active: "Active · this block drives Today and your schedule."
- Archived: "Archived · read-only. Your logged workouts from it stay in History."

**W3 Activate dialog.**
- The §1 title, body, and actions.
- A **Starts** date field, prefilled with the draft's start date, or with today in the account's time zone when it has none.
- Activate is enabled when the only readiness issue is a missing start date, because the dialog supplies one. Any other issue keeps the existing "Fix N items first".
- Errors stay inline, and nothing changes on a refusal.

**W4 Import success.** Adding a block from a link or an invitation lands on `/plan/{id}?added=1`. A banner at the top shows the §1 success title and body, with **View in Plan Library** (→ `/plan`) and **Activate now**. Activate now opens W3, which names the current block when there is one.

**W5 People.** The People page header gets "Your profile & privacy →" (→ Settings, Profile & privacy). When you're hidden, Find people shows: "You're hidden from search, so friends can't find you by username. Turn on Let people find me in Profile & privacy." with the link.

The web shell (sidebar, bottom nav) is unchanged.

## 3. Native

### 3.1 Navigation choice

| Option | One hand | Labels | Discoverable | VoiceOver / Dynamic Type | Predictable positions | Small screens | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Horizontally scrolling bottom bar | Poor: tabs off screen need a swipe on the bar | Hidden ones are invisible | Poor: nothing shows the bar scrolls, and a fade is easy to miss | `UITabBar` can't scroll, so it would mean a custom JS bar. That loses system tab semantics, Liquid Glass, large-text tab HUD, and the native tour mapping | Positions shift as it scrolls | Worst on SE | Rejected |
| 2. Fixed bar with a sixth "Friends" tab | Good | Six labels at 10 pt crowd | Good | iOS collapses a sixth tab into a system "More" on iPhone | Stable | Crowded | Rejected: it either collapses or forces a core tab out |
| 3. Five fixed tabs, with the fifth renamed **You** (person icon) and its hub led by profile, friends, and sharing; Plan Library on the Plan tab | Good | Unchanged count | Good: "You" says profile and people, and Plan Library sits where plans live | Native `UITabBar`, unchanged | Every tab keeps its slot and its routes (`/more/...`) | Unchanged | **Chosen** |

Option 3 adds no tab and moves no core training destination. Only the fifth tab's label and icon change. Its route stays `more`, so deep links, the tour, and navigation state are unaffected.

### 3.2 Tabs

The tabs are Today · History · Plan · Goals · **You** (`person.crop.circle` / `.fill`).

### 3.3 Y1 You (`/more`)

1. Header: eyebrow "Profile, friends, and settings", title **You**.
2. Profile card: display name or first and last name, @username, and a privacy line ("Hidden from search · Friends can send you workouts"). It opens **Profile & privacy** (the 27B My profile screen, retitled).
3. **Friends & sharing:**
   - Friends, with "N new" for requests;
   - Shared with me, with "N new";
   - Find people.
4. **Training:** Exercises and Gyms (tour anchors unchanged).
5. **Settings** opens S1.
6. **Updates & help:** What's New, Take a tour, Send feedback, Get help.
7. Sign out, then the footer: build line, About, and Diagnostics on staging.

### 3.4 S1 Settings (`/more/settings`, new)

- **Account:** Account details (the old profile screen: names, email, username, time zone), Plan & access, Appearance.
- **Your data:** Export your data, Privacy Policy.
- **Delete account:** apart and last, as 21j placed it.

### 3.5 Shared with me

It keeps its Shared with me / Shared by me control. A final group, **More ways to share**, holds:
- Open a link or code;
- Links you've shared.

These are the two rows that left the hub.

### 3.6 P1 Plan tab

- The Plan tab's title is the shared tab header, with no navigation bar, so there's nowhere for a header action. Instead a **Plan Library** row sits first, above the active block: "1 draft · 2 archived", or "Drafts, earlier blocks, and blocks from friends". It opens L1. The old "N drafts are on the web" line is gone.
- With no active block, the row still leads, and the empty state's action is **Open Plan Library** when drafts exist.

### 3.7 L1 Plan Library (`/plan/library`)

- Title **Plan Library** and the intro.
- An **Active** group: one row, or "Nothing is active".
- A **Drafts** group: each row shows "Ready to activate" or "N items to finish on the web", and "From a share" is not shown (RD-11).
- An **Archived** group: rows show their date range.
- Each row's spoken label adds the status ("…, draft, Ready to activate").
- Each row opens L2.
- Empty: "No blocks yet. Build one on the web, or add one a friend shares."
- Pull to refresh, a skeleton while loading, and `LoadErrorState` on error.

### 3.8 L2 Block (`/plan/block/{id}`)

- A header with the name, a status chip, the meta lines (dates or "No start date", length and deload, split), and the §2 W2 state note.
- **Workouts:** by weekday, then "Not on the schedule". Each row shows its exercise count and opens the existing session view (exercises, sets, rep ranges).
- **Cardio:** shown when the block has any.
- **Draft actions:**
  - A **Starts** `ChipGroup`: Today, Tomorrow, and the next five dates by short label, plus the draft's own future date when it has one beyond that.
  - **Activate** (primary, full width).
  - **Duplicate** (secondary).
  - **Archive draft** (text, destructive tone, confirm alert).
  - **Share block** (secondary).
- **Readiness:** if a draft has issues other than a start date, Activate is disabled, with "Finish N items on the web first" and the first issue's sentence.
- **Active actions:** Duplicate and Share block.
- **Archived actions:** Use again as a draft (primary) and Share block.
- **Activate:** with an active block, a system alert shows the §1 title, body, and two buttons (Keep current plan is the cancel). With none, it activates at once from the explicit button. Success uses a haptic and an announcement, and returns to L1 with the new Active.
- **Refusals:** conflict or not ready shows an inline `Banner`, and the data refetches.

### 3.9 Import success (N8 / M3)

`SharedPreviewContent`'s added state shows the §1 success title and body, with two buttons:
- **View in Plan Library** (primary) → L1;
- **Activate now** (secondary) → L2 for the new draft, where Activate and its confirmation run.

## 4. Accessibility

- Every action is a `Button` or `ListRow` with its role and a label naming the block, for example "Activate Upper/Lower".
- Start-date chips are a radio group.
- Status chips are spoken in the row label ("Upper/Lower, draft, ready to activate").
- Alerts are system alerts.
- Large Dynamic Type wraps the rows and buttons, with no fixed heights on text.
- Contrast comes from the chore's tokens. `button-contrast.test.tsx` covers every new variant, and its header guard covers the new screens.

## 5. States

| Screen | Loading | Error | Empty |
| --- | --- | --- | --- |
| L1 | Skeleton cards | `LoadErrorState` (GET /mesocycles) | No blocks state |
| L2 | Skeleton | `LoadErrorState` (GET /mesocycles/{id}). A 404 shows "This block isn't available." | A block with no workouts shows "No workouts yet" |

## 6. User guidance

- **Native tour wording (shared):**
  - navigation: "Today, History, Plan, Goals, and You. Exercises, Gyms, and your settings are under You.";
  - plan: adds that the Plan Library keeps drafts and earlier blocks, and that activating always asks first;
  - settings: "Your profile, friends, and settings live here in You."
- **Release note `2026-11-29-plan-library`:** Plan Library, safer activation, private-by-default profiles, and the You tab.
- **The 27B note:** unreleased, so it ships with this one. It names no tab, so it needs no change.
