# Overload 2.0 · A2 — Navigation (design)

**Inputs:**
- the brief, Phase A2;
- OD-3, OD-4 and OD-5;
- RD-6 and RD-7;
- contract §7;
- architecture §3 and §4 (where features live).

**References:**
- `p3x-navs-*` (all three widths);
- `p3w-mwToday-*` and `p3w-mwYou-*` (phone web);
- `p3w-dToday-*` and `p3w-dProfile-*` (desktop);
- `p3s-me-*` (You);
- `p3p-plan-*` (Training resources).

**Client scope:** both. **Capability:** Free. No feature is removed: every destination keeps its URL and route.

## 1. The five destinations

| Destination | Web root | iPhone tab | Web sub-pages (desktop sidebar, also reachable in the page) |
|---|---|---|---|
| Today | `/` | `today` | none |
| History | `/history` | `history` | none |
| Plan | `/plan` | `plan` | Plan library (`/plan`), Exercises (`/exercises`), Gyms (`/gyms`) |
| Goals | `/goals` | `goals` | none |
| You | `/you` (new) | `more` (RD-6) | Profile (`/you`), Friends (`/people`), Shared (`/shared`) |

**Active state.** Every existing route belongs to exactly one destination:
- `/exercises` and `/gyms` belong to Plan;
- `/people`, `/shared`, `/share`, `/settings/**` and `/feedback` belong to You;
- `/log/**` belongs to Today.

**Settings, Help, What's New, feedback and billing:**
- On every client, Settings is the You header's gear, and Help is the You header's "?".
- The desktop sidebar also shows "Help & guides", "What's New", and the account row with its gear.
- Plan & Billing, Send feedback, What's New, and sign-out live in Settings, so they are still reachable on every width.
- Admin shows in the desktop sidebar and in Settings, for the allowlisted owner only. `requireAdmin()` stays the check.
- Until A5 ships the Help & Learning Center, "?" opens the existing help (`/support` on the web, More → Help on iPhone).

## 2. Phone web (under 768 px), `p3w-mw*`

- **No menu button.** The top bar is the compact mark and nothing else. Tab roots draw their own title.
- **A bottom tab bar:**
  - the Layered glass pill, 64 tall, 12 px from the sides, above the safe area;
  - five equal items, each an icon (from the map) over a 12 px label;
  - the selected item has an `accentSoft` pill with an `accentText` icon and label;
  - You shows a count badge (incoming requests plus pending invitations);
  - each item is at least 44×44, and the bar is `nav` with `aria-label="Primary"`, with `aria-current="page"` on the selected item.
- **Hidden** inside a workout (`/log/**`), which has its own header and Log set, and while the on-screen keyboard is open (the visual viewport shrinks by more than 150 px).
- **Content** gets bottom padding equal to the bar height plus the safe area, so nothing hides under it.

## 3. Tablet (768–1023 px)

A 96 px icon rail:
- the mark;
- the five destinations, each an icon over its label;
- then, at the bottom, Help ("?") and the account avatar (→ You).

## 4. Desktop (1024 px and up), `p3w-d*`

A 248 px sidebar on `canvas`:
- the lockup;
- the five destinations. The active destination is an `accentSoft` row and expands its sub-list. Sub-items are indented with a 1 px `edge` guide, and Friends and Shared carry badges.
- at the bottom:
  - Help & guides;
  - What's New;
  - the account row (placeholder avatar, display name or name, `@username`) with a gear to Settings;
  - Admin above the account row when allowlisted.

The content column widens to 1200 px. Pages keep their current widths until A3 and A4.

## 5. You (web `/you`, iPhone `more` root), `p3s-me-*` and `p3w-mwYou-*`

Tier 1 only: existing fields, with no new reads (architecture §7.3). Counts, Highlights, Blocks and Workouts are Phase B.

- **The header row:**
  - the title "You";
  - on the right, the "?" capsule (Help) and the gear capsule (Settings).
- **Profile header:**
  - the placeholder avatar (88);
  - the display name (or "@username", or "Your profile");
  - `@username` with a lock when not discoverable;
  - the bio;
  - the privacy line;
  - Edit profile (→ profile and privacy settings) and Find friends (→ People).
- **Rows** (GroupedList):
  - Friends and requests (badge = incoming requests);
  - Shared with me (badge = pending invitations). "Shared by me" is a tab inside it, so it gets no row of its own (Pitch 27C RD-18).
- **Owner note:** "Only you see this page. Friends see your name, username and bio." (`overload-design-system`, social rule 2).

## 6. Plan → Training resources, `p3p-plan-*`

The Plan page (both clients) ends with a "TRAINING RESOURCES" section with three rows:
- Plan library;
- Exercises;
- Gyms.

On the web, Plan library is the current page, so it shows only Exercises and Gyms. On iPhone they open in the Plan stack. The old `more/exercises` and `more/gyms` routes keep working, for deep links and old builds.

## 7. States

- **Badges:** a badge shows only when its count is above 0. A failed count read shows no badge, never an error.
- **Admin:** the item is hidden unless the server resolved the account as admin.
- **Signed out:** none of this navigation renders. Public pages keep their own header.

## 8. Motion

- Tab change: no transition on the web (an instant page change). The iPhone uses the system behaviour.
- The bar's hide and show is a 160 ms `exit` / 200 ms `standard` translate. Under reduced motion it is instant.

## 9. User guidance

Decided by `overload-onboarding`.

- **Web tour:**
  - The phone navigation step points at the tab bar (`nav-tabs`), and the menu step goes away.
  - Plan, History and Goals keep their sidebar anchors, falling back to the page heading.
  - Exercises and Gyms keep their sidebar anchors, now sub-items of Plan, falling back to the page heading.
  - Plan & Billing anchors on its page heading: it left the navigation for Settings.
- **iPhone tour:** the native wording says Exercises and Gyms are in Plan.
- **What's New:** none until the redesigned screens ship together (A3/A4 entry).
- **Help:** the A5 catalogue covers "Where did Exercises and Gyms go?"

### Tour steps changed

| # | id | Screen | Targets (first visible wins) | Title | Body |
| - | -- | ------ | ---------------------------- | ----- | ---- |
| 3 | `navigation` | Today `/` (phone) | Tab bar | **Getting around** | Use the tabs to get around: Today, History, Plan, Goals, and You. Exercises and Gyms are in Plan, and Settings is behind the gear on You. |
| 11 | `settings` | Settings `/settings` | Replay tour button | **Settings** | Your name, timezone, and appearance live here, behind the gear on You. Come back to replay this tour any time. |
