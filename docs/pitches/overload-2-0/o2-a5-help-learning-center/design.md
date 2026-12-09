# Overload 2.0 · A5 — Help & Learning Center (design)

**Version:** 0.2 (draft, 2026-12-09; amended after independent review, spec RD-A5-38 to RD-A5-52)
**Pitch source:** [pitch.md](pitch.md) (the owner's brief §8 and Phase A5).
**Focus:** a shared help catalogue with natural-phrasing search, Help screens on the web, the public web and the iPhone, contextual help sheets that never leave the workout, deep links, short replayable tours, and the one-time Overload 2.0 invitation.

**Inputs:**

- the program contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md) (§2 tokens, §5 components, §6 icons, §7 navigation, §8 motion, §9 accessibility);
- the README decisions OD-2, OD-4, OD-10, OD-11 and OD-15;
- [../phase-3-architecture.md](../phase-3-architecture.md) §3 (navigation), §4 (the Help, tour, support and feedback rows), §6 ("Help in context"), §8 (Help & Learning Center) and §13 (A5);
- the Help boards: `p3h-help-*`, `p3h-helpSearch-*`, `p3h-article-*`, `p3h-invite-*`, `p3t-workoutHelp-*`, `p3w-dHelp-*`; the entry points on `p3s-me-*`, `p3w-mwYou-*`, `p3s-settings-*`, `p3x-navs-*`; the deferred Questions block on `p3e-dBilling-*`. `p3h-todayHelpB-*` (a "?" on Today) is **non-binding** and is not built;
- the help that earlier slices named for A5: A2 design (User guidance), A3b spec (Guidance), A4b design (User guidance), A4 design §19, A4c design (User guidance, conditional on A4c);
- the screens as they ship on `staging` today (§3), so the design replaces real content.

All styling inherits from Overload's Tailwind and shadcn/ui theme and the Layered design system. This design doc only defines feature-specific usage, variants, and states.

## 1. Vision

A lifter with a question finds the answer in the words they would use, without leaving what they were doing. "Why did it say deload?" is answered in two taps from the workout, with the same numbers the call used, and the lifter is back at the set. A returning lifter is told once that the app changed and can see what moved in a minute.

**North star:** *every question has one plain answer, one tap from where it comes up.*

## 2. Design principles

1. **Explain, never coach.** Help says what the app does and why, in plain second person. It never tells anyone how to train, never motivates and never promises results. No chat input, no persona, no AI.
2. **In place, not away.** Contextual help opens as a sheet over the screen that raised the question. Inside a workout it never navigates away; the full article opens inside the same sheet.
3. **Same numbers as the call.** A recommendation's help sheet repeats the call's own evidence line, and every rule number in an article comes from the progression config, so Help can never disagree with the engine.
4. **One catalogue, three readers.** The iPhone, the web app and the public web render the same articles from `packages/shared`. Only the deep links differ by platform.
5. **Help is never gated, and never sells.** A Free lifter reads every article. Pro features are described accurately; the iPhone shows no price and no purchase link.
6. **Quiet.** One invitation, offered once per account until it is answered. No badges, no completion marks on tours, no unread counts.

## 3. What ships today

Recorded from the code on `staging` (2cdf415a).

| Area | Web today | iPhone today |
|---|---|---|
| "?" on You | Links to `/support` (A2-3). | Pushes `/more/help` (`HelpScreen`, Pitch 21j A7). |
| Desktop sidebar and rail | "Help & guides" → `/support` (`HELP_LINK`). | — |
| Settings → Help & guides | → `/support`. | → `/more/help`. |
| Settings → Take a tour | Starts the 11-step tour (`settings-replay` anchor). | Returns to You's root and starts the 11-step native tour (RD-A4-39). |
| Help content | `/support`: one card. Signed out: the support address and Email support; signed in: Send feedback, the address as a fallback, Privacy Policy. Linked from login, signup, forgot and reset password, the privacy page, delete account and the marketing footer. | "Get help": one paragraph (`HELP_INTRO`), Send feedback (`/feedback?category=question`), Email support when the server configures an address. |
| Contextual help | None. No "?" in the workout, on the exercise page or in the builder; A3 left the Help catalogue out of scope. | None. |
| Tours | One 11-step tour (`TOUR_CONTENT`): auto-starts once for new web accounts; replay from Settings. | The same steps on tab roots (21k); auto-start is off until the server sets `MOBILE_TOUR_AUTO_START`. |
| 2.0 announcement | None. A3 and A4 added no significant release note ("A5's invitation covers the redesign"). | None. |
| Plan & Billing Questions | Not built (A4 RD-A4-21: "help content is A5"). | Not on the iPhone board. |

## 4. Visual language

| Token | Use in A5 |
|---|---|
| `canvas`, `surface` (dark `surfaceTop` gradient), `surfaceRaised`, `surfaceInset` | Screens; topic, tour and article cards and the best-match card; row icon tiles, chips and the step numbers; the search field |
| `edge`, `edgeStrong` | Row dividers inset to the text; card rings; the secondary button's edge |
| `text`, `textSecondary` | Titles and body; meta lines ("2 min read · Updated for Overload 2.0", "9 articles", "60 sec · replay any time"), section labels |
| `accent` / `onAccent` | The one primary action per screen: the article's deep link ("See Overhead Press history"), the sheet's "Back to the set", the tour card's play disc |
| `accentText` | The topic eyebrow above an article title, text links, the selected row title on desktop |
| `accentSoft` + `accentEdge` | Selected topic and article rows on desktop; "Read the guide" and "Take the tour" (tinted buttons, as drawn); the search highlight on matched words |
| `progressText`/`progressFill`, `deloadText`/`deloadFill` | Only where an article or sheet shows the call's own tag (Progress, Deload, Hold — trend flat, Deload week) |
| `glass` / `glassSolid` | The sheet and the tab bar only (system materials on iPhone); `glassSolid` with Reduce Transparency |
| `scrim` | Behind the contextual sheet and the desktop dialog |

- **Type:** Geist. Help home and article titles `title1`; topic and sheet titles `title2`; article sub-headings `headline`; row titles and chips `bodyStrong` / `callout`; body `body` at a 24 px line height for reading; meta `caption`; section labels `label` (12 px, uppercase, +0.06em).
- **Reading width:** an article's text column is at most 680 px wide on the web.
- **Icons:** from the map only (spec §11 lists the additions). Topic tiles use the topic's icon in a 36 px `surfaceRaised` tile; article rows use `helpArticle` (file-text / doc.text); the deep-link button `openInApp` (arrow-up-right).
- **No glow (OD-15):** the boards draw a blue halo under the primary buttons and the tour discs; every button here is a solid fill with no shadow.
- **Light and dark:** every screen through tokens, reviewed in both.

### State treatments

| State | Treatment |
|---|---|
| Matched words in a search snippet | `accentSoft` fill, `text` colour, 4 px radius (`p3h-helpSearch-*`) |
| Call tags inside help | The shipped tags, unchanged: Progress (`progressFill`, trending-up), Deload (`deloadFill`, trending-down), Hold — trend flat (the stalled pair, minus), Deload week (the scheduled words). A plain hold has no tag here either |
| A Pro feature in an article | A plain sentence ("This is part of Pro.") and the article's `audience` shown as a quiet "Pro" caption under the title. Never a lock, never a price on iPhone |
| A deep link not available on this platform | The button is not shown. A web-only destination on iPhone (plan import) is named in words: "on the Overload website", with no link. Billing articles are web-only; iPhone Help's only billing words are "Plans and billing are managed on the Overload website.", unlinked (spec RD-A5-43) |
| Selected (desktop panes) | `accentSoft` with `accentEdge`, title in `accentText` |

## 5. Information architecture

```text
You (tab) ── "?" ─────────────────────────► Help & guides (HC1)
Desktop sidebar / rail ── Help & guides ──► Help & guides (HC1, three panes ≥1024)
Settings ── Help & guides ────────────────► HC1
Settings ── Take a tour ──────────────────► HC1, scrolled to Guided tours
Public web ── /help ──────────────────────► Public Help (PW1) ─► /help/[article] (PW2)
/support ─────────────────────── 308 ─────► /help

Help & guides (HC1)
 ├─ [Search help or ask a question] ─► Results (HC2): Best match · More results · Not what you need?
 ├─ Suggested questions (chips) ─────► Results for that phrase (HC2)
 ├─ GUIDED TOURS (cards) ────────────► the tour runs (TR1)
 ├─ TOPICS (8 cards) ────────────────► Topic (HC3) ─► Article (HC4)
 └─ STILL STUCK? Send feedback · Email support

Article (HC4) ── deep link ─► the app screen ; ── tour ─► TR1 ; ── Related ─► Article ; ── Share ─► public URL

In context ── "?" ─► Help sheet (CX1/CX2) ── "Help article · 2 min" ─► the article, inside the sheet
Today ── once ─► Overload 2.0 invitation (INV1) ── Take the tour ─► "What moved" tour
```

**The eight topics, in order** (architecture §8): Getting started · Logging workouts · Progress and deloads · Plans and blocks · Goals and records · Friends and sharing · Account and Pro · Privacy and data. The full article list is in spec §9.

**Routes.**

| Surface | Web (signed in) | Public web | iPhone |
|---|---|---|---|
| Help home | `/you/help` | `/help` | `/more/help` |
| Search | `/you/help?q=` | `/help?q=` | `/more/help?q=` (in-screen state) |
| Guided tours | `/you/help?section=tours` | (no tours signed out) | `/more/help?section=tours` |
| Topic | `/you/help/topic/[topicId]` | `/help/topic/[topicId]` | `/more/help/topic/[topicId]` |
| Article | `/you/help/[articleId]` | `/help/[articleId]` | `/more/help/[articleId]` |
| Contextual sheet | in-page dialog | — | in-screen page sheet |

The in-app web Help lives under You (`/you/help`) because it needs the signed-in shell (`p3w-dHelp-*` draws the sidebar), while the public pages need the public frame and read no account data. The iPhone keeps `/more/help`, so A2's "?" and every installed build's route still work.

## 6. HC1 Help & guides (home)

**Reference:** `p3h-help-*` (iPhone and phone web), `p3w-dHelp-*` (desktop, §10).

```text
│ ‹            Help & guides               │   pushed from You; tab bar, You selected
│ ┌ 🔍 Search help or ask a question ─────┐ │
│ [Why did it say deload?] [What is RIR?]   │   suggested questions, wrapping chips
│ [Change an exercise after logging]        │
│ [Swap today with another day]             │
│ GUIDED TOURS                              │
│ ┌──────────────┐ ┌──────────────┐ ┌──     │   horizontal, snapping
│ │ (▶)          │ │ (✎)          │ │       │
│ │ Your first   │ │ Fix a logged │ │       │
│ │ workout      │ │ workout      │ │       │
│ │ 60 sec ·     │ │ 45 sec ·     │ │       │
│ │ replay any   │ │ replay any   │ │       │
│ │ time         │ │ time         │ │       │
│ └──────────────┘ └──────────────┘ └──     │
│ TOPICS                                    │
│ ┌ [▷] ─────────────┐ ┌ [✎] ─────────────┐ │   two columns
│ │ Getting started  │ │ Logging workouts │ │
│ │ 6 articles       │ │ 12 articles      │ │
│ ├ [↗] ─────────────┤ ├ [📅] ────────────┤ │
│ │ Progress and     │ │ Plans and blocks │ │
│ │ deloads 9 art.   │ │ 11 articles      │ │
│ │ …four more…                          │ │
│ STILL STUCK?                              │
│ ┌ [💬] Send feedback                   › ┐│
│ │      Ask us; a person reads every question
│ │ [✉] Email support                    ↗ ││   only when the server configures an address
│ └───────────────────────────────────────┘│
│        help@…  (selectable caption)       │
```

- **Header:** iPhone: the native stack header (back capsule, centred "Help & guides"). Phone web: the same layout under the tab bar shell with a back link to You.
- **Search field:** `surfaceInset`, 44 tall, search icon, placeholder "Search help or ask a question". Typing switches the screen to results (HC2) in place; clearing returns here. It is a search field (`type="search"`, `enterKeyHint="search"`; iPhone `returnKeyType="search"`).
- **Suggested questions:** four chips (`surfaceRaised` pills with an `edge` ring, `callout` text): "Why did it say deload?", "What is RIR?", "Change an exercise after logging", "Swap today with another day". A chip fills the field with its phrase and shows the results, so the lifter sees the best match with its action (spec RD-A5-6).
- **Guided tours:** cards 172 wide, `surface` card, a 36 px accent disc with the tour's icon (`onAccent` glyph), title `bodyStrong` (two lines), meta "60 sec · replay any time". The four tours in order: Your first workout (play), Fix a logged workout (pencil), Plan your week (calendar-range), Share with a friend (users). The "What moved in Overload 2.0" tour is not in this row; it is reached from the invitation and its article (§13). Tapping a card starts the tour (§13). On iPhone, Help is pushed on You, so the tour first returns to You's root (spec RD-A5-16).
- **Topics:** a two-column grid of `surface` cards: icon tile, topic name `bodyStrong`, "N articles" `caption` (the real count for this platform: two billing articles are web-only, so Account and Pro shows 8 on the web and 6 on iPhone). At accessibility text sizes the grid becomes one column.
- **Still stuck?:** the content of today's "Get help" moves here, so nothing is lost: Send feedback ("Ask us; a person reads every question", → the feedback form with Question chosen) and, when configured, Email support (opens Mail; the address as a selectable caption under the group; the shipped "Couldn't open Mail…" banner on failure).
- **States:** the catalogue ships in the app, so there is no loading or error state for content. The only server-backed item is the support address (iPhone `app-config`, web server-side); until it arrives, the Email support row is absent, never a placeholder.
- **Opened with `?section=tours`** (Settings → Take a tour): scrolls to GUIDED TOURS and moves VoiceOver / focus to its label.

## 7. HC2 Search results

**Reference:** `p3h-helpSearch-*`.

```text
│ ‹            Help & guides               │
│ ┌ 🔍 change exercise after logging   ✕ ┐  │
│ BEST MATCH                                │
│ ┌──────────────────────────────────────┐ │
│ │ Logging workouts                      │ │   topic, accentText caption
│ │ Correct an exercise after logging     │ │   title2
│ │ Once a set is ⟦logged⟧, Swap becomes  │ │   snippet; matched words highlighted
│ │ Correct, the pencil. Your ⟦logged⟧    │ │
│ │ sets move to the ⟦exercise⟧ you pick… │ │
│ │ [📖 Read the guide]  [↗ Open your workout]│   tinted + outline buttons
│ └──────────────────────────────────────┘ │
│ MORE RESULTS                              │
│ ┌ [📄] Swap an exercise before you log  › ┐│
│ │      Logging workouts                   ││
│ │ [📄] Edit a finished workout          › ││
│ │ [📄] Why can't I swap after logging?  › ││
│ └─────────────────────────────────────────┘│
│ ┌ [💬] Not what you need?               › ┐│
│ │      Ask us; a person reads every question
```

- **Results update as the lifter types** (no submit needed), at most one best match and seven more results.
- **Best match** appears only when the top result clearly leads (spec §8.4). Its snippet is the article's summary, with the words that matched marked. "Read the guide" opens the article; the second button is the article's primary deep link for this platform (absent when there is none, or when it is web-only on iPhone).
- **More results:** rows with the `helpArticle` icon tile, title, topic as the subtitle.
- **Not what you need?** always ends the list and opens the feedback form with Question chosen and the search words in the message box, which the lifter can edit before sending; nothing is sent automatically.
- **No results:**

```text
│ ┌ 🔍 kettlebell swing tempo          ✕ ┐  │
│ No guides match "kettlebell swing tempo". │   headline
│ Try fewer words, or one of these:         │   callout, textSecondary
│ [Why did it say deload?] [What is RIR?] … │   the suggested chips
│ ┌ [💬] Not what you need?               › ┐│
```

- **Search never asks a server**, never stores or logs the words, and works offline once the screen has loaded. It is a list of matches, not an answer: there is no chat bubble, no "assistant" and no generated text.
- **Announcements:** the result count is announced politely ("4 guides found"; "No guides found") after typing pauses.

## 8. HC3 Topic

```text
│ ‹ Help        Progress and deloads        │
│ How Overload makes its calls, and the     │   topic summary, callout, textSecondary
│ weeks it lightens on purpose.             │
│ ┌ [📄] How progress, hold and deload work›┐│
│ │      2 min                              ││
│ │ [📄] Why did Overload say Deload?     › ││
│ │ [📄] What does "Hold — trend flat" mean?││
│ │ …                                       ││
│ └─────────────────────────────────────────┘│
```

- A grouped list of the topic's articles in catalogue order, each with its reading time. Pro articles carry a quiet "Pro" caption beside the time; nothing is locked.
- iPhone: pushed in the You stack. Web phone: a page under the shell. Desktop: the middle pane (§10).

## 9. HC4 Article

**Reference:** `p3h-article-*`, the reading pane of `p3w-dHelp-*`.

```text
│ ‹      Progress and deloads           [⇪] │   back capsule, topic as title, Share capsule
│ Why did Overload say Deload?              │   title1
│ 2 min read · Updated for Overload 2.0     │   caption
│ A **Deload** call means one lift has      │   the one-sentence answer first
│ fallen short of its plan for a while. It  │
│ is about that lift only, and it only      │
│ suggests; your plan never changes on its  │
│ own.                                      │
│ How the call is made                      │   headline
│ (1) Overload reads the sets you logged    │   numbered steps (surfaceRaised discs)
│     for the lift, at the gym you logged   │
│     them.                                 │
│ (2) If a set lands below the bottom of    │
│     your planned rep range for **2        │   number from progression config
│     sessions running**, the call is Deload│
│ (3) Edit a past set and the call updates  │
│     straight away.                        │
│ ┌──────────────────────────────────────┐ │   callout card (surfaceRaised, edge)
│ │ [Deload]                              │ │   the call's tag, when the callout is about it
│ │ **A planned deload week is different.**│ │
│ │ Every 6th week of Strength Block 2    │ │   the lifter's own block when known (below)
│ │ lightens every lift. During that week │ │
│ │ the per-lift calls pause.             │ │
│ └──────────────────────────────────────┘ │
│ [↗ See Overhead Press history]            │   primary deep link (no glow)
│ [🧭 Take the 45-second tour]              │   secondary, when the article has a tour
│ RELATED                                   │
│ ┌ [📄] How progress, hold and deload… › ┐ │
│ │      Help article · 2 min             │ │
│ └───────────────────────────────────────┘ │
│ Still stuck? Ask us ›                     │   quiet text link to feedback
```

- **Order** (the `overload-help-content` structure): the one-sentence answer, then steps or explanation, then the deep link and the tour, then Related.
- **Body blocks:** paragraph (with **bold** emphasis), sub-heading, numbered steps, callout (optionally led by a shipped call tag), and an image-free layout. No images, video or embedded media in A5.
- **Meta line:** reading time from the word count ("2 min read") and "Updated for Overload 2.0" while the article's last review falls in the 2.0 programme; later "Updated December 2026"-style month and year (spec §8.6).
- **Personal facts, signed in only.** Two slots read the lifter's own data that the client already holds, and fall back to general words:
  - the deload callout: "Every **6th** week of **Strength Block 2** lightens every lift." from the active block's name and cadence; with no active block, "Every Nth week of your block, as you set it, lightens every lift.";
  - the deep link: "See **Overhead Press** history" when the article was opened in context for a lift (the exercise page, the workout); otherwise the link's fallback destination, "Open History → Exercises" (spec RD-A5-45).
  The public web never personalises (§11).
- **Pro articles:** a quiet "Pro" caption under the meta line, and the body says plainly that the feature is part of Pro. On iPhone no price, link, "checkout", "subscribe" or "upgrade"; on the web, never a price in an article (prices live on Plan & Billing and `/pricing`).
- **Account and Pro on iPhone:** "Why can't I subscribe in the iPhone app?" and "Can I cancel any time?" are web-only and do not appear in iPhone Help. "Check your plan and access" carries one iPhone-only sentence, "Plans and billing are managed on the Overload website.", with no link (21j RD-15, OD-11; spec RD-A5-43).
- **Share** (iPhone header capsule, web a quiet "Copy link" / Share button in the title row): shares the article's public URL (`PUBLIC_SITE_ORIGIN/help/{id}`, `https://www.overloadtraining.app/help/{id}`) through the system share sheet (iPhone) or the Web Share API with a copy-link fallback (web). Public content only; nothing about the lifter. Every environment shares the Production URL, so on staging a shared link 404s until Overload 2.0 is promoted (accepted, spec RD-A5-22).
- **Unknown or removed article id** (an old link): "This guide has moved." with "Go to Help & guides". Never an error page.
- **Large text:** the step discs grow with the text; the two buttons stack full-width; the callout's tag wraps above its text.

## 10. HC5 Desktop and tablet

**Reference:** `p3w-dHelp-*`.

```text
┌ sidebar ┐ Help & guides                       [🔍 Search help or ask a question      ]
│ Today   │ ┌ topics (240) ──┐ ┌ articles (300) ─────┐ ┌ reading pane (flex) ──────────────┐
│ History │ │ ▷ Getting      │ │ How progress, hold… │ │ Progress and deloads               │
│ Plan    │ │ ✎ Logging      │ │▌Why did Overload  ▐ │ │ Why did Overload say Deload?       │
│ Goals   │ │▌↗ Progress and▐│ │ What does "Hold —…  │ │ 2 min read · Updated for 2.0       │
│ You     │ │ 📅 Plans       │ │ Planned deload weeks│ │ …body, steps, callout…             │
│         │ │ ◎ Goals        │ │ How e1RM is …       │ │ [↗ See Overhead Press history]     │
│ ? Help ▌│ │ 👥 Friends     │ │ Gym-specific weights│ │ [🧭 Take the 45-second tour]       │
│ ✨ New  │ │ ✓ Account      │ └─────────────────────┘ │ RELATED …                          │
│ @sam ⚙  │ │ 🛡 Privacy     │                         └────────────────────────────────────┘
```

- **≥1024:** three panes inside the 1,200 px canvas: topics (240), the topic's articles (300), the reading pane (the rest). The selected topic and article are `accentSoft` with `accentEdge`. The sidebar's **Help & guides** item is the active item; You is not (the board).
- **URLs keep state:** `/you/help/topic/[topicId]` selects a topic and shows its first article in the reading pane; `/you/help/[articleId]` selects the article and its topic. Choosing a row pushes a history entry, so Back works.
- **`/you/help` with nothing chosen:** topics with none selected; the middle pane lists the suggested questions as article rows under "SUGGESTED"; the reading pane shows GUIDED TOURS (the four cards as a 2 × 2 grid) and Still stuck?.
- **Search on desktop:** the title-row field. While it has text, the middle pane becomes the results (BEST MATCH row first, accent-marked) and the reading pane shows the best match, or the first result; no results shows the no-results block in the middle pane and leaves the reading pane on what was open.
- **768–1023 (rail):** one centred column (max 720) with the phone layout: home, topic and article as separate pages. The rail's Help item is active.
- **Under 768 (phone web):** the phone layout with the five-tab bar, You selected.

## 11. PW1–PW3 Public Help (signed out, or anyone)

The public pages use the existing public frame (wordmark, Home · Pricing · Changelog, the server-resolved Sign in / Open Overload action, the footer) with Layered content inside. Phase D restyles the frame itself.

```text
┌ Overload   Home  Pricing  Changelog                 [Sign in] ┐
│ Help & guides                                                  │   title1
│ [🔍 Search help or ask a question                       ]      │
│ [Why did it say deload?] [What is RIR?] [Change an exercise …] │
│ TOPICS   (4 columns ≥1024, 2 on phones)                        │
│ ┌ Getting started ┐ ┌ Logging workouts ┐ ┌ Progress… ┐ ┌ Plans… ┐
│ …                                                              │
│ CONTACT                                         (id="contact") │
│ ┌ Get help ───────────────────────────────────────────────────┐│
│ │ Email the person who runs Overload and they'll get back to  ││   the shipped /support card,
│ │ you.  help@…   [✉ Email support]                            ││   same words and variants
│ │ Privacy Policy                                              ││
│ └─────────────────────────────────────────────────────────────┘│
└ Pricing · Changelog · Help · Privacy Policy           © Overload ┘
```

- **PW1 `/help`:** title, search (results on the same page, live as you type; a `?q=` link is read by the page's client island only, so the indexable HTML never carries the query, spec RD-A5-51), suggested chips, the eight topics, and the **contact card at the bottom** (the shipped `SupportCard`: signed out, the address and Email support; signed in, Send feedback first). No Guided tours section: tours run inside the app.
- **PW2 `/help/[articleId]`:** the article (HC4) in a 680 px column with Related; deep links point at app routes, so a signed-out visitor goes through sign-in and lands there. No personal facts and no tour button. "Still stuck? Contact us" links to `/help#contact`.
- **PW3 `/help/topic/[topicId]`:** the topic list.
- **`/support`** permanently redirects to `/help`. Every in-product link to `/support` (login, signup, forgot and reset password, privacy page, delete account, marketing footer "Support" → "Help") moves to `/help`; in-app links move to `/you/help`.
- **What the public pages read:** the static catalogue only, plus the session's presence for the frame's action and the contact card's variant (as `/support` does today). They never read a profile, a plan or any training data, and never print a value from the URL into the server-rendered page (a `?q=` is shown only by the client island, inside the search field and the "No guides match" line, escaped).
- **Search engines:** `/help` and every article are indexable, with the article's title and summary as the page title and description.

## 12. Contextual help

### CX1 The recommendation sheet (the workout)

**Reference:** `p3t-workoutHelp-*`.

```text
│ (the workout, dimmed under the scrim)     │
│ ┌──────────────── ─── ─────────────────┐ │   page sheet, grabber
│ │ Why +5 lb today?                  (✕) │ │   title2; close capsule
│ │ [↗ Progress]  Try 185 lb today (+5 lb)│ │   the call's tag and action, verbatim
│ │ Your plan says 6–8 reps. **8 reps on  │ │   plan range + the evidence line, verbatim
│ │ every set, 2 sessions running at      │ │
│ │ Northside Strength.** Reaching the top│ │   the kind's explanation (catalogue; the
│ │ of your planned range twice in a row  │ │   count from config, in words)
│ │ is the signal to add weight.          │ │
│ │ (1) Log what you actually do. If 185  │ │
│ │     is too heavy, type the weight you │ │
│ │     used.                             │ │
│ │ (2) The next call updates from your   │ │
│ │     logged sets. Nothing changes your │ │
│ │     plan for you.                     │ │
│ │ ┌ [📖] How progress, hold and deload › ┐│ │   the article, opened inside the sheet
│ │ │      Help article · 2 min           ││ │
│ │ [        Back to the set        ]     │ │   primary, full width
│ └──────────────────────────────────────┘ │
```

- **Where the "?" lives:** a 24 px `help` glyph with a 44 px hit area at the bottom-right of the call panel inside the exercise card (as drawn), and in the exercise page's Next time panel. Label: "Why this call?". It appears only where a call is shown, so a Free account (which sees the Pro note instead of a call) never sees it there.
- **What it says** depends on the call, never more than the call already showed:

| Call | Title | Article |
|---|---|---|
| Progress (loaded) | "Why +5 lb today?" ("next time" after the workout) | How progress, hold and deload work |
| Progress (bodyweight) | "Why make it harder today?" | How progress, hold and deload work |
| Progress released by RIR | as Progress | How RIR can change a call |
| Hold | "Why the same weight?" | How progress, hold and deload work |
| Hold, held at the limit (RIR) | "Why the same weight?" | How RIR can change a call |
| Hold — trend flat | "Why Hold — trend flat?" | What does "Hold — trend flat" mean? |
| Reassess | "Why reassess the weight?" | How progress, hold and deload work |
| Deload | "Why Deload?" | Why did Overload say Deload? |
| Deload week (scheduled) | "Why a deload week?" | Planned deload weeks |

  The +5 is the engine's increment from config (pounds until A4c ships; then the lifter's unit, spec RD-A5-20); the tag, action and evidence are the call's own strings. The plan range line ("Your plan says 6–8 reps.") uses the target the card already shows and is left out when there is none. The explanation states the rule with the count in words from config ("twice in a row", spec RD-A5-47), so it never repeats the evidence's "2 sessions running".
- **The article inside the sheet (CX2):** tapping the article row pushes the full article inside the same sheet (a back chevron returns to the explanation). Its deep link and tour buttons are hidden inside a workout: the sheet never leaves the workout. "Back to the set" always closes the sheet and returns focus to the "?".
- **Detents (iPhone):** medium, expanding to large for the article. Web under 768: a bottom sheet; at 768 and wider, a centred dialog (max 560), as the A4 Change this week dialog.

### CX3 Other entry points

Each is the same "?" glyph (44 hit area, labelled) opening a sheet with the article's summary, its first steps and "Read the full guide" (inside the sheet). In a workout, the article stays in the sheet; elsewhere "Read the full guide" may open the article page.

| Where | Context id | Article | Clients |
|---|---|---|---|
| Workout: the call panel | `workout.call` | by call (CX1) | both |
| Workout and Today: the scheduled deload week banner | `workout.deloadWeek` | Planned deload weeks | both |
| Workout: beside the RIR control's label | `workout.rir` | What is RIR? | both |
| Workout: the gym weight line ("130 lb here") on a machine or cable | `workout.gymWeight` | Gym-specific weights | both |
| Swap picker header | `workout.swap` | Swap an exercise before you log | both |
| Correct exercise header | `workout.correct` | Correct an exercise after logging | both |
| Edit workout header | `history.editWorkout` | Edit a finished workout | both |
| Today: the missed-day prompt's title row | `today.missedDay` | Missed a day: log it late, shift or skip | both |
| Exercise page header (A4) | `exercise.header` | Find a lift's records and trend | both |
| Exercise page: Next time panel | `exercise.call` | by call (CX1) | both |
| Exercise page: Trend card (A4) | `exercise.trend` | How e1RM is estimated | both |
| iPhone builder: the active block's lock line (A4b) | `plan.lockLine` | Edit your active block (what's fixed and why) | iPhone |
| iPhone builder: a draft's To finish label (A4b) | `plan.toFinish` | Fix the items to finish | iPhone |
| Settings → Profile & privacy footer | `settings.privacy` | Who can find you and send you workouts | both |

### CX4 Plan & Billing Questions (web)

**Reference:** `p3e-dBilling-*`. Under the plan card, a "Questions" card of three disclosure rows (Radix accordion): "What happens to my data if I go back to Free?", "Can I cancel any time?", "Why can't I subscribe in the iPhone app?". Each opens to its article's summary and "Read the guide". Shown in every billing state, because the answers are true in each (spec §9). The last two articles are web-only. The iPhone Plan & access board has no Questions block, so none is added there.

## 13. TR1 Guided tours

The 11-step tour is replaced by short, task-based tours (architecture §8). They use the shipped mechanism: a coach mark anchored to a real control, Back / Next / Skip, "N of M", the web popover and the native overlay. A step whose control is not on screen is skipped on the web or explained in words on iPhone, as shipped. Two changes to the mechanism: a tour has an id and its own steps, and the web gains the iPhone's **note** step (a centred card with no highlight) for things a tour cannot point at, such as the inside of a workout.

| Tour | Length | Steps (in order) | Starts from |
|---|---|---|---|
| **Your first workout** | 60 sec | Today · Your block · Logging a workout (Start) · Calls (Pro accounts with a call) · Change today · In the workout (note) | Help, its article, the automatic first-run start for new accounts |
| **Fix a logged workout** | 45 sec | History · Open a workout · Edit workout (note) · Correct (note) | Help, its article |
| **Plan your week** | 45 sec | Plan · Your block · Change this week · Training resources · Import an existing plan (web, Pro, when import is on) | Help, its article |
| **Share with a friend** | 40 sec | You · Friends · Shared with you · Sharing a workout (note) · Profile & privacy | Help, its article |
| **What moved in Overload 2.0** | 60 sec | Today · Getting around · History · Training resources · Settings · Help & guides | the invitation, "What's new in Overload 2.0" |

The words for each step are in §23. Tours never write anything, never start a workout and never open one; inside a workout there is no tour. A tour run is never marked as done in Help (no ticks, no progress), so a tour is always simply "replay any time".

## 14. INV1 The Overload 2.0 invitation

**Reference:** `p3h-invite-*`.

```text
│ ⟋ Monday, December 7                      │
│ Good evening, Sam. Upper B is up.         │
│ ┌──────────────────────────────────────┐ │
│ │ [✨] Overload 2.0 is here          (✕) │ │   icon tile; headline; close
│ │      See what moved in 60 seconds.    │ │   caption
│ │      We'll only ask once.             │ │
│ │      [▶ Take the tour]   Not now      │ │   tinted button; quiet text button
│ └──────────────────────────────────────┘ │
│ ┌ STRENGTH BLOCK 2 ──────── Week 4 of 6 ┐ │   the block card, unchanged below
```

- **Who:** accounts created before Overload 2.0 reached their environment: `Profile.createdAt` before the cutover, which is the date of A5's What's New entry (on Production, re-dated to the release day; spec §5.1). Accounts created after it never see it; they get "Your first workout" as their first-run tour.
- **Where:** on Today, between the greeting and the block card, while it is offered (as drawn; spec RD-A5-14). Desktop: the top of Today's first column.
- **Once per account, until answered** (spec RD-A5-12): the card appears on whichever client the lifter opens, the web (any browser) or the iPhone, and keeps appearing until it is answered on either. Showing it spends nothing. Answering it anywhere ends it everywhere.
- **Answering it:** **Take the tour** starts "What moved in Overload 2.0" from Today, and that run's finish or skip ends the invitation. **Not now** and **✕** close the card (a height collapse; a fade with Reduce Motion) and record the tour outcome "skipped", which ends it. No toast.
- **Any tour ends it.** A tour finished or skipped on or after the cutover, from Help, the first-run tour, or Settings in an older iPhone build, also ends the invitation: that lifter has already found the tours (spec RD-A5-39).
- **Never over a workout or another prompt:** it is not shown while a workout is in progress (Today shows Resume), while a tour is due or running (on iPhone, a due first-run tour counts only when the server has switched the automatic tour on), or while a What's New dialog is waiting. It waits until the next Today without one.
- **Caption:** "See what moved in 60 seconds. We'll only ask once." The board's "Shown once." would be untrue, because the card stays until answered (spec RD-A5-40).
- **Afterwards:** Help → Getting started → "What's new in Overload 2.0" has the same tour.
- **Failure:** if recording the answer fails, the card closes for this visit and returns next time; it never blocks Today. A tour run interrupted before it finishes or is skipped leaves the card to return.

## 15. Deep links

- Articles name destinations, not URLs; each destination has a web route and an iPhone route, or none on a platform. A test fails if a route does not exist in the app (spec §8.5).
- **Pages on the Overload website:** one destination is external, the Privacy Policy ("What Overload keeps, and who can see it"): a normal link to `/privacy` on the web, and on iPhone the website in the browser, as Settings and sign-up already open it (spec RD-A5-44).
- **Fallbacks:** a link that needs a lift ("See Overhead Press history") falls back to a general destination ("Open History → Exercises") when Help was opened with no lift in context and on the public web, so no article ends in a dead link (spec RD-A5-45).
- **Labels** say where they go: "Open History", "See Overhead Press history", "Open Plan", "Open Settings → Profile & privacy", "Open your workout".
- **"Open your workout"** opens the workout in progress when there is one, and Today otherwise.
- **Web-only destinations on iPhone** (plan import) show no button; the article says "on the Overload website" in words. Plan & Billing's purchase controls are never a destination on iPhone, and the articles about them are web-only.
- **On the public web,** deep links are plain links to app routes; a signed-out visitor signs in and lands there.
- **iPhone:** a destination opens in its own tab's stack (History in History, Plan in Plan). From a contextual sheet inside a workout, deep links are not shown.

## 16. Navigation flows

```text
You ─ "?" ─► Help ─ search "why deload" ─► Best match ─ Read the guide ─► Article ─ See … history ─► Exercise page (History tab)
Workout ─ call "?" ─► Sheet ─ article row ─► Article (in the sheet) ─ ‹ ─► Sheet ─ Back to the set ─► Workout
Settings ─ Take a tour ─► Help (Guided tours) ─ Fix a logged workout ─► tour on History ─ Done ─► History
Today ─ invitation ─ Take the tour ─► "What moved" on Today, History, Plan, You
/support ─► /help ─ topic ─► article ─ Open History ─► /login ─► /history/exercises
Desktop sidebar ─ Help & guides ─► /you/help ─ topic ─► first article ─ article row ─► reading pane
```

- Web URLs carry state (`?q=`, `?section=tours`, topic and article paths); Back always works, and closing a contextual dialog never adds a history entry.
- iPhone: Help is in the You stack; contextual sheets are page sheets over the current screen; deep links switch tab and push in that tab's stack.

## 17. Interaction details

- **Keyboard (web):** `/` focuses the Help search on Help pages; arrow keys move through results; Enter opens; Escape clears the field, then closes a sheet and returns focus to its "?". Topic and article lists are links in order. The desktop panes keep focus on the chosen row while the reading pane's heading is announced. Tour popovers keep their shipped keys.
- **Loading:** none for content on Help's own screens (bundled). The public pages render on the server; the in-app pages render on the server with the island for live search. Inside a workout, the help sheet's explanation shows at once and the article text loads on demand when the sheet opens, with a one-line skeleton, so the workout itself never carries the catalogue (spec RD-A5-52).
- **Errors:** an unknown article id shows "This guide has moved." A deep link whose screen fails loads that screen's own error state. A failed invitation "shown" write is silent (§14).
- **Notifications:** none added. "Link copied" (web share fallback) uses the shipped toast.
- **Destructive actions:** none.
- **Haptics (iPhone):** selection on a suggested chip and on tour Next; nothing else. Opening a sheet uses the system's own.
- **Motion:** sheets and dialogs use `standard` (A1 presets); the invitation's close uses `exit`; tour steps crossfade. Nothing on the set-entry path changes.

## 18. Responsive behaviour

| Width | Help home | Topic / article | Contextual help | Invitation |
|---|---|---|---|---|
| < 768 | iPhone layout, tab bar (You) | pages | bottom sheet | above the block card |
| 768–1023 (rail) | one column (720) | pages | centred dialog (560) | above the block card |
| ≥ 1024 (sidebar) | three panes | three panes | centred dialog (560) | top of Today's first column |
| Public, any width | one column (max 960) with a 2/4-column topic grid | article column 680 | — | — |

Every action is reachable at 390 px; the search field, chips and tour cards sit in the top half.

## 19. Component inventory

| Component | Web | iPhone | New or reused |
|---|---|---|---|
| `HelpSearchField` | `components/help/help-search.tsx` (client island) | `help/HelpSearchField.tsx` | new |
| `SuggestionChips` | `components/help/suggestion-chips.tsx` | `help/SuggestionChips.tsx` | new (Layered chip) |
| `TourCard` (disc, title, meta) | `components/help/tour-card.tsx` | `help/TourCard.tsx` | new |
| `TopicCard` / `TopicGrid` | `components/help/topic-grid.tsx` | `help/TopicGrid.tsx` | new |
| `BestMatchCard` (snippet with highlights, two actions) | `components/help/best-match.tsx` | `help/BestMatchCard.tsx` | new |
| `ArticleBody` (paragraph, heading, steps, callout, personal facts) | `components/help/article-body.tsx` | `help/ArticleBody.tsx` | new |
| `StepList` (numbered discs) | in `ArticleBody` | in `ArticleBody` | new |
| `HelpButton` ("?" 24 glyph, 44 target) | `components/help/help-button.tsx` | `help/HelpButton.tsx` | new |
| `HelpSheet` (sheet / dialog with an inner article stack) | `components/help/help-sheet.tsx` (Radix Dialog; bottom sheet under 768) | `help/HelpSheet.tsx` (`Modal` page sheet, as `AllExercisesSheet`) | new |
| `InvitationCard` | `components/today/invitation-card.tsx` | `today/InvitationCard.tsx` | new |
| `QuestionsCard` (accordion) | `components/settings/billing-questions.tsx` | — | new (web only) |
| Contact card | the shipped `SupportCard`, restyled to tokens | the "Still stuck?" group | reused |
| `GroupedList`, `Row`, `Tag`, `LayeredCard`, `SectionLabel`, `Button`, `PlaceholderAvatar` | A1/A4 | A1/A4 | reused |
| Tour popover / overlay | `components/tour/*` (gains the note step) | `tour/TourOverlay.tsx` (note exists) | extended |

Every new primitive is added to the A1 gallery in both themes in the same change.

## 20. Visual acceptance and deviations from the boards

| Screen | Must match | Deviations (and why) |
|---|---|---|
| HC1 Help home | `p3h-help-*` | Topic counts are the catalogue's real counts, not the board's sample numbers. A "Still stuck?" group is added below the topics (the board is cut off there; it carries today's Get help so nothing is removed). Tour discs have no glow (OD-15). |
| HC2 Search | `p3h-helpSearch-*` | None in structure. "Open your workout" opens Today when no workout is in progress. |
| HC4 Article | `p3h-article-*` | No glow under the deep-link button (OD-15). The deload callout names the lifter's own block only when the client has it, otherwise general words; the public page always uses general words. |
| HC5 Desktop | `p3w-dHelp-*` | The board draws only the article state; the home and search states are designed from it (§10). No glow. |
| CX1 Workout help sheet | `p3t-workoutHelp-*` | The evidence is the engine's own sentence, shown as written ("8 reps on every set, 2 sessions running at Northside Strength."), instead of the board's rewording ("You got 8 on every set…"): the progression module has one wording builder and help must not paraphrase it. The rule sentence reads "twice in a row" as the board does, rendered from the config value in words (spec RD-A5-47). No glow under Back to the set. |
| INV1 Invitation | `p3h-invite-*` | The caption reads "We'll only ask once." instead of "Shown once.", because the card stays until it is answered (spec RD-A5-12, RD-A5-40). Its position above the block card is the board's, while it is offered (RD-A5-14). |
| Entry points | `p3s-me-*`, `p3w-mwYou-*`, `p3s-settings-*`, `p3x-navs-*` | None. |
| CX4 Questions | `p3e-dBilling-*` (Questions block) | None. The board's "Shown with billing on (staging)" chip is an annotation. |
| Today | — | `p3h-todayHelpB-*` is non-binding; Today gets no "?" (OD-4). |
| Every screen | — | OD-15: no glow, halo or coloured shadow anywhere. |

## 21. Accessibility, motion, transparency and privacy

- **Accessibility:**
  - every "?" is a button labelled for its question ("Why this call?", "What is RIR?", "About gym-specific weights") with a 44 pt / px target;
  - the sheets and dialogs are real dialogs: focus moves to the title, stays inside, Escape or the close button returns focus to the "?"; iPhone sets `accessibilityViewIsModal`;
  - articles use real headings (the title is the page's h1, sub-headings h2), steps are an ordered list, callouts are notes; bold is emphasis, never the only signal;
  - topic cards read "Progress and deloads, 9 guides"; tour cards "Your first workout, 60-second tour, replay any time"; the best match reads "Best match: Correct an exercise after logging, Logging workouts";
  - the result count is announced politely; highlights in snippets are not announced as separate items;
  - Dynamic Type to accessibility sizes: chips wrap, the topic grid becomes one column, tour cards grow taller, article buttons stack; web zoom to 200% without horizontal scrolling;
  - call tags inside help keep their words (never colour alone);
  - contrast to AA, checked with axe on the web.
- **Reduce Motion:** sheets and dialogs fade instead of sliding; the invitation closes without collapsing; tour steps crossfade; the tour carousel does not animate its snap.
- **Reduce Transparency:** the sheet and the tab bar use `glassSolid` (system materials handle it on iPhone); the scrim is solid.
- **Privacy:**
  - Help reads nothing new about the lifter. The personal facts (§9) are the lifter's own active block name and cadence and an exercise name the screen already showed;
  - the public pages read no account data and never personalise from the URL;
  - search words stay on the device: they are not sent, stored or logged; "Not what you need?" pre-fills the feedback message, which the lifter sends only if they choose;
  - "What friends can see" describes exactly the shipped rules (display name, username, bio; friendship shares no training) and is updated in the same change as any Phase C visibility change;
  - no third-party embeds, trackers or external links beyond the shipped Privacy Policy and the mailto.

## 22. Out of scope

- **Deferred to later slices:** the units article ("Use kilograms or pounds") and its contextual help, owned by A4c's guidance ticket (spec RD-A5-20); Free/Pro parity and unified feature lists (A6); help for opt-in visibility (C); Help links on the landing page and the public frame's restyle (D).
- **Permanent:** a chatbot, AI answers or any AI coach; program generation; a paid gate on Help; a rest timer; dated goals; progression analysis of cardio; a feed, likes, comments or leaderboards; any admin view of training content.

## 23. User guidance

Decided by `overload-onboarding` and `overload-help-content`.

- **Help:** the catalogue in spec §9 is the A5 content; every article earlier slices deferred here is in it, except A4c's (RD-A5-20).
- **Tours:** the registry changes from one tour to five (§13). The steps and their words:

| id | Title | Body | Web target | iPhone target |
|---|---|---|---|---|
| `today` | Today | Each day starts here. When your plan has a workout today, it shows up below; rest days and finished days say so too. | Today heading | the Today greeting |
| `today-block` | Your block | Your block, its week and your training days sit in one card, with the planned deload week marked. | the block card | the block card |
| `logging` | Logging a workout | (shipped words) | Start / today's plan | Start / today's plan |
| `today-call` | Calls | Each lift shows a call: add weight, stay, or back off, with the reason. In the workout, ? explains how it was decided. | the first call line | the first call line |
| `today-schedule` | Change today | Change what you train today, for this week only. Your plan and next week stay as they are. | the schedule actions | the schedule actions |
| `in-workout` | In the workout | Each exercise opens with its sets. Type or step the weight and reps, then Log set. Swap, Correct, Didn't do and Add exercise sit under the card, and Finish is at the top. | note | note |
| `history` | History | (A4 words) | History item / title | the History title |
| `history-open` | Open a workout | Open any finished workout to see every set you logged and to edit it. | the first finished row | the first finished row (else words) |
| `edit-workout` | Edit workout | Edit workout fixes weights and reps, adds a set you missed or corrects an exercise. It changes the record only, never your plan, and calls update straight away. | note | note |
| `correct` | Correct | During a workout, the pencil corrects an exercise you logged under the wrong name. Your sets move across exactly as logged. | note | note |
| `plan` | Plan | (shipped words; iPhone keeps its A4b words) | Plan item / title | the Plan title |
| `plan-block` | Your block | The same block card as Today: the week you're in, your training days and the deload week. | the block card | the block card |
| `change-week` | Change this week | Swap a day or skip a workout for this week only. Next week goes back to your plan. | Change this week row | Change this week row |
| `plan-resources` | Training resources | Exercises and Gyms live here, with your Plan Library of drafts and earlier blocks. | Training resources | Training resources |
| `plan-import` | Import an existing plan | (shipped words) | the import action (Pro, import on) | none (web only) |
| `you-profile` | You | Your profile, your friends and everything shared with you live here. | You title | the You header |
| `friends` | Friends | Find people by username and accept requests. Being friends shares nothing about your training. | Friends row | Friends & sharing row |
| `shared` | Shared with you | Workouts and blocks friends send arrive here. Nothing joins your plan until you confirm. | Shared row | Shared with you row |
| `share-structure` | Sharing a workout | A finished workout shares its exercises, their order and set counts. A planned workout or block shares its exercises with planned sets and reps. Never what you lifted, your dates or your gyms. | note | note |
| `navigation` | Getting around | (shipped words; iPhone keeps its native words) | the tab bar (phone) | note |
| `settings` | Settings | Your account, appearance and data live behind the gear on You. Take a tour in Settings opens Guided tours, where any tour replays. | gear / Take a tour row | the gear |
| `privacy` | Profile & privacy | In Settings, Profile & privacy decides who can find you and who can send you workouts. | gear | the gear |
| `help` | Help & guides | The ? opens Help & guides: search in your own words, short guides, and these tours any time. | Help & guides item / You "?" | the You "?" |

  The `goals`, `exercises`, `gyms` and `plan-billing` steps leave the registry (no tour uses them; Goals, Exercises and Gyms are reached from the tours' Training resources and Today steps, and Plan & Billing from Account and Pro articles).
- **What's New** (one entry, not significant, because the invitation is the announcement; it ships with the invitation, and its date is the invitation's cutover, re-dated to the Production day at promotion, spec §5.1): "Help & guides" — "Tap ? on You for Help & guides: search in your own words, short guides with links into the app, and short tours you can replay. In a workout, ? beside a call explains how it was made."
- **The invitation** is guidance in its own right (§14).

## 24. Plan placement and client scope

**Plan placement:** Free. Help, tours, the invitation and contextual help are never gated. Calls stay behind `progression_insights`, so the recommendation sheet exists only where the server already returned a call.

| Surface | Shared logic | API | Web UI | iPhone UI | Reason |
|---|---|---|---|---|---|
| Catalogue and search | `help/` (articles, topics, values, destinations, search, contexts, words) | none | in-app and public pages | Help screens | one catalogue (OD-10) |
| Contextual help | `help/contextual.ts`, `recommendationHelp` | none (uses data already on screen) | `HelpButton`, `HelpSheet` | the same | help in context (architecture §6) |
| Tours | `tour/` (tours, steps, words) | none (unchanged tour state) | engine: tour id, note step | provider: tour id | short replayable tours |
| Invitation | `help/invitation.ts` (words, cutover, eligibility and visibility rules) | `GET /me` optional computed field; spent through the shipped `PUT /me/tour/outcome` | Today card, the shipped `recordTourOutcomeAction` | Today card | once per account, no migration (spec RD-A5-12) |
| Public Help | the same catalogue | none | `/help`, `/help/*`, `/support` redirect | — | signed-out help |
| Plan & Billing Questions | articles | none | accordion | — | the A4-deferred board block |

**Mobile notes:** every iPhone change is JavaScript (screens, routes, the catalogue, icon map entries): it ships by staging OTA on the current development build. No native module, font, permission or `app.config.ts` change. No purchase path, price or link on iPhone.

## 25. Mobile design

| Screen | Place | Native pattern | Differs from the web because |
|---|---|---|---|
| Help home | You stack (`/more/help`), pushed by "?" | `ScrollView` with a search `TextInput`, wrapping chips, a horizontal snapping `ScrollView` of tour cards, a two-column grid, a `GroupedList` | — |
| Search | same screen, in-screen state | results replace the sections; the keyboard's Search key dismisses it | — |
| Topic, article | pushed in the You stack | native stack header with the topic as title; the Share capsule uses the system share sheet | Share is a native sheet; the web copies the link |
| Contextual sheet | over the current screen | RN `Modal` page sheet (as `AllExercisesSheet`), an inner two-page stack, a close capsule | the web uses a dialog at ≥768 |
| Invitation | Today, above the block card | `LayeredCard`; the close capsule; `exit` motion or none with Reduce Motion | — |
| Tours | tab roots | the 21k overlay; a tour started from Help first returns to You's root | the native tour never pops a stack the lifter left open (21k RD-5) |

States on iPhone: no loading or error for content; Email support appears only when `app-config` returns an address; an older server without the invitation field shows no invitation; deep links to a screen that fails show that screen's shipped error; the Privacy Policy opens in the browser; Account and Pro lists six articles (the two billing articles are web-only).
