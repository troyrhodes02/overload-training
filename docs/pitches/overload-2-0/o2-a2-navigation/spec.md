# Overload 2.0 · A2 — Spec: Navigation

**Inputs:**
- [pitch.md](pitch.md);
- [design.md](design.md);
- [preview.tsx](preview.tsx);
- the program [contract](../o2-00-design-governance/design.md) §7;
- the [README](../README.md) decisions OD-3, OD-4, OD-5, RD-6 and RD-7.

**Linear:** OVE-333 (implementation) and OVE-334 (staging OTA), milestone "Overload 2.0 — A2 Navigation".

**Client scope:** both. **Capability:** Free. **Data, API, migrations:** none.

## 1. Web

| File | Contract |
|---|---|
| `components/shell/nav-items.ts` | The model: `DESTINATIONS` (id, href, label, icon from the shared map, `owns` prefixes, `children` sub-pages); `destinationFor(pathname)`, which gives exactly one destination or null; `isSubActive` (the longest sibling wins); `hidesTabBar` (`/log/**`); `navCount` (You = requests + invitations, Friends = requests, Shared = invitations); `HELP_LINK` (`/support` until A5), `WHATS_NEW_LINK`, `SETTINGS_LINK`, `ADMIN_LINK`. |
| `components/shell/tab-bar.tsx` | Below md: the glass pill tab bar, `nav aria-label="Primary"`, `aria-current="page"`. Hidden (translated away, `tabIndex -1`) in a workout or while the on-screen keyboard is open (visual viewport more than 150 px short). Sets `data-tabbar`. |
| `components/shell/app-nav.tsx` | md to lg: a 96 px rail (mark, destinations, Help, avatar → You). lg and up: a 248 px sidebar (lockup, destinations, the active destination's sub-pages, Help & guides, What's New, Admin when allowlisted, an account row with a gear → Settings). |
| `components/shell/app-shell.tsx` | The phone header is the mark only. The `TabBar` is mounted. The content pads by `--tabbar-space`. |
| `app/globals.css` | `--tabbar-space`: 0, or `5.25rem + safe area` below md while `[data-tabbar="visible"]` exists. |
| Pinned thumb-reach bars (8 files) | `bottom-(--tabbar-space)` instead of `bottom-0`. |
| `app/(app)/you/page.tsx` | You: the header with "?" and the gear; the profile card (avatar placeholder, display name or `@username`, the handle and a lock when hidden, bio, privacy line, Edit profile, Find friends); rows (Friends and requests, Shared with me, with counts); the owner note. It reads only the account's own social fields and counts. |
| `components/shell/settings-links.tsx` | On Settings: Plan & Billing, What's New, Help & guides, Send feedback, Admin (allowlisted only) and Sign out (this browser only). |
| `components/plan/training-resources.tsx` | The end of Plan: Exercises and Gyms. |
| Removed | `mobile-nav.tsx`, `nav-more-group.tsx`, `account-footer.tsx` (the type moved to `shell-account.ts`). |

## 2. iPhone

- **Tabs:** unchanged in shape (`today`, `history`, `plan`, `goals`, `more`, labelled You). The SF Symbols are pinned to the shared icon map by a test.
- **You (`more/index.tsx`):**
  - the title with Help (→ `/more/help`) and Settings (→ `/more/settings`) round 44 pt buttons;
  - the profile card on `Surface` (placeholder avatar, name, handle and lock, bio, privacy line, Edit profile, Find friends);
  - Friends & sharing;
  - Updates & help (What's New, Take a tour, Send feedback, Get help);
  - Sign out;
  - the owner note;
  - the footer.
  - The Training and Settings rows are gone.
- **Plan:**
  - a Training resources group (Exercises, Gyms), with the tour anchors `plan-exercises` and `plan-gyms`;
  - new routes `plan/exercises`, `plan/gyms` and `plan/gyms/[gymId]`;
  - `LibraryRoute` and `GymsScreen` take a `stack`, so detail links stay in Plan;
  - New goal's "add a gym" opens `/plan/gyms`.
- **Old routes:** the `more/exercises` and `more/gyms` routes stay (deep links, older builds).
- **Delivery:** JavaScript only, so a staging OTA for the A1 development build's runtime.

## 3. Tour

- **Shared words:**
  - navigation: "Use the tabs to get around … Exercises and Gyms are in Plan, and Settings is behind the gear on You."
  - settings: "… live here, behind the gear on You."
  - The native navigation wording says Exercises and Gyms are in Plan.
  - Recorded under "Tour steps changed" in design.md.
- **Web:**
  - the phone navigation step points at `nav-tabs`;
  - `nav-menu` and `nav-billing` are removed, and Plan & Billing anchors on its page heading;
  - the sidebar keeps `nav-plan`, `nav-history`, `nav-goals`, `nav-exercises` and `nav-gyms`.
- **iPhone:** the Exercises and Gyms steps move to the Plan tab.

## 4. Tests

| Test | Proves |
|---|---|
| `apps/web/tests/unit/navigation.test.ts` | The five destinations in order with the map's icons; sub-pages; 23 routes each owned by exactly one destination; whole-segment matching; counts; the tab bar is phone-only, labelled, glass, unfocusable when hidden and hidden in a workout; no pinned bar sits at `bottom-0`; rail and sidebar widths; Admin only for admins; Settings reaches every page the old sheet held; You and Plan links; no menu sheet |
| `apps/web/tests/unit/tour-registry.test.ts` | Copy follows the latest "Tour steps changed" table; the phone step is the tab bar; sidebar anchors never sit on the tab bar |
| `apps/web/tests/unit/deliberate-absences.test.ts` | `you` is the one new app route |
| `apps/mobile/tests/navigation-a2.test.ts` | Tab symbols match the map; the Plan routes exist and stay in their stack; More's routes remain; You has no Exercises or Gyms |
| `apps/mobile/tests/account-settings.test.tsx`, `screens.test.tsx`, `plan.test.tsx`, `tour-flow.test.tsx` | You's rows, buttons and owner note; Plan's Training resources; the tour walks Exercises and Gyms on Plan |

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| A2-1 | URLs are unchanged. You is a new `/you`, and every old page belongs to one destination by prefix. | Brief: no lost capability. Old links and bookmarks keep working. |
| A2-2 | Plan & Billing, What's New, Help, feedback, Admin and sign-out move to Settings on the web. The sidebar also shows Help & guides and What's New. | OD-3 (Settings behind You's gear). The old sheet's pages must stay reachable at every width. |
| A2-3 | "?" opens the existing help (`/support` on the web, More → Help on iPhone) until A5. | A5 builds the Help & Learning Center |
| A2-4 | No separate "Shared by me" row. It is a tab of Shared with me. | Pitch 27C RD-18 removed it deliberately |
| A2-5 | With no display name, the name line is `@username` and the handle line is omitted. | Avoids showing the handle twice (found in the visual review) |
| A2-6 | The iPhone Exercises and Gyms move into the Plan stack with new routes. More's routes remain. | OD-4; deep links and installed builds |
| A2-7 | The tab bar hides only in a workout and while the keyboard is open. Pinned bars sit above it through one CSS variable. | Contract §7; a workout has its own bar |
| A2-8 | The tour's Exercises and Gyms steps stay after Goals (shared order) and switch back to the Plan tab. | Changing the shared order would also change the web tour; keep it stable |
| A2-9 | Signed-in pages have no automated screenshot baselines in this slice. They are reviewed by screenshot on overload-dev at 390, 820 and 1440 in both appearances. | The visual harness has no auth; seeded baselines would need a stable account (revisit in A3) |
| A2-10 | Page content widths are unchanged. The column widens in A3 and A4. | The pitch's appetite |

## Visual acceptance

- **References:** `p3x-navs-*`, `p3w-mwToday-*`, `p3w-mwYou-*`, `p3w-dToday-*`, `p3s-me-*`, `p3p-plan-*`.
- **Reviewed** on a disposable overload-dev account: Today, Plan, You, Settings and Exercises at 390, 820 and 1440 px, light and dark, plus scrolled-bottom checks of Plan and Goals.
- **iPhone:** unverified on a device (runbook).

## Independent review

A separate reviewer agent read the diff against `staging`. It found no security or privacy problem: `/you` uses `requireAccount()` and the account's own scoped reads, and Admin stays behind the server allowlist. Its findings and the fixes:

| Finding | Fix |
|---|---|
| Blocking: an account with no block never saw Training resources, so a new account could not reach Exercises below lg | Rendered in the empty state too; the test counts both branches |
| The phone tour card covered the tab bar it pointed at | The card docks at the top when the target is in the lower half; a fixed target is not scrolled |
| e2e specs still used the menu sheet and `nav-menu` | Rewritten for the tab bar, You → gear → Settings and `nav-tabs` (local-stack e2e, not run here: no Docker) |
| The hidden tab bar was still read by screen readers | `inert` while hidden |
| The rail's avatar link had no name | `aria-label` "You: name" and a title |
| Toasts overlapped the tab bar and raised bars | The phone offset adds `--tabbar-space` |
| `aria-current` was inconsistent | "page" on the exact page only; "true" on the destination or sub-page that holds it |
| Keyboard detection: zoom, first check, timing | Height scaled by the zoom, checked on mount, a 160 ms exit and 200 ms return |
| `/you` missing from the protected-route test | Added |

Accepted as decided: "?" opens `/support` until A5 (A2-3).

## Open Questions

None.
