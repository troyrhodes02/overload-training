# Pitch 27B — Profiles, Friends & In-App Sharing

> Source: the owner's one-shot run prompt of 2026-11-28 ("Pitch 27B — Profiles, Friends & In-App Workout Sharing"), written after the owner tried Pitch 27A on staging: they shared a planned workout from the iPhone to a web account by link, then asked for sharing to happen inside the app between people who already use Overload. The prompt pre-resolves RD-1 to RD-20 (carried into `spec.md` → Resolved Decisions) and approves the scope amendment in §6. No earlier 27B document existed.

**Project:** Overload V1
**Milestone:** MVP 5C — Features on Both Clients (Linear: "Pitch 27B — Profiles, Friends & In-App Sharing")
**Type:** Feature
**Appetite:** L (identity, relationships, a delivery channel, and a third share scope, on two clients)
**Client scope:** Both, web and native iPhone, in one run
**Plan placement:** Free (no capability; nothing here is ever gated)
**UI-bearing:** Yes
**Depends on:** Pitch 27A (`27-friends-workout-sharing`, migration 9u), Pitch 3 (plans), Pitch 25 (Wing-It), the mobile API (21c), and the dark-mode button contrast chore (`chores/dark-mode-button-contrast`)

---

## 1. Problem

Pitch 27A made sharing safe: a frozen snapshot behind a private code, imported as the recipient's own copy. But between two people who both use Overload, a link is a detour. The sender copies a link, leaves the app, pastes it into a message, and the recipient comes back through a browser or a pasted code. The owner's first real test, an iPhone account sharing with a web account, worked, and showed that the round trip is the friction. Two more gaps:

- **A whole block** can't be shared, only one workout at a time. Lifters pass around programs, not single days.
- **The share sheet is the only way out on the iPhone.** There is no Copy link, and the message ran the text, link, and code together on one line.

## 2. Desired outcome

**Find someone → Share workout → They accept → Their own copy.** A lifter finds a friend by username, optionally becomes friends, and sends a workout or a whole block straight to them inside Overload. The recipient sees it under **Shared with me**, previews exactly what it contains, and accepts it as their own independent copy, or declines. Links still work for everyone else, with a dedicated Copy link and a clean share message.

Nobody's training becomes visible to anyone. A profile shows a username, an optional display name, and an optional bio, and nothing else.

## 3. User flows

1. **Set up my profile.** Settings (web) or More → My profile (iPhone): a display name and a short bio, both optional, plus two privacy choices: whether people can find me by username, and who can send me workouts (anyone, friends only, or nobody).
2. **Find someone.** People → search a username → results show the username and display name → open a profile.
3. **Friends.** On a profile: Add friend, Cancel request, Accept or Decline, Remove friend. People lists friends and requests, incoming and outgoing.
4. **Block.** On a profile: Block. It ends any friendship and request, withdraws pending workouts both ways, and hides each person from the other. Unblock from the blocked list.
5. **Send in Overload.** A session, a finished workout, or a block → Share → **Send in Overload** → pick a friend or search a username → confirm the person → Send. The sender sees it under Shared by me, pending until it's accepted, declined, or withdrawn.
6. **Shared with me.** An inbox of workouts and blocks sent to me, with a small count on the entry point. Open one → preview → accept it (Add to my plan, Record my workout, or Add block to my plan) or decline.
7. **Share a whole block.** Plan → a block → Share. The recipient's import is a new **draft** block with the same days, workouts, exercises, sets, rep ranges, and planned cardio, never activated and never touching their existing blocks.
8. **External links, cleaned up.** The share screen offers Send in Overload (primary), **Copy link** (copies only the URL, and says so), and **Share via…** (the system sheet, with the intro, link, and code on separate lines). Stop sharing is explained as ending the link only.

## 4. Scope

- Profile fields on the existing `Profile` and username: display name, bio, discoverability, and the incoming-share preference.
- Username search (prefix, discoverable accounts only, limited and rate-limited) and a minimal public profile.
- Friend requests and friendships, with deterministic handling of requests sent both ways at once.
- Blocking that overrides every other relationship.
- Direct share invitations: a recipient-scoped, frozen snapshot per invitation; an inbox; accept, decline, and withdraw; idempotent, transactional import.
- A third share scope, **block**, for links and invitations, imported as an independent draft block.
- The external-sharing cleanup above, keeping every 27A link and code working.
- Mobile API endpoints for all of it (additive within v1), web and iPhone screens, isolation coverage, account deletion and export, a release note, and a runbook.

## 5. Non-goals

Feeds, posts, comments, likes, messages, follower counts, following, leaderboards, activity of any kind, avatars or photo uploads, push notifications, contact import, showing anyone's training, plans, gyms, goals, records, or history on a profile, live or collaborative editing, authorship or licensing claims on reshared workouts, billing or entitlement changes, the backdated-baseline question from 27A (still a separate owner decision), and any Production release.

## 6. Scope amendment (owner-approved, 2026-11-28)

Pitch 27A kept "friends lists" and "public profiles" out of scope, and the product boundary says no account reads another account's data live. The owner approved a narrow expansion:

- **A minimal profile.** One account may see another's username, an optional display name, and an optional bio the owner chose to publish, plus the relationship between the two of them.
- **Mutual friendships and blocks** exist as records between two accounts.
- **A recipient-scoped invitation** carries a 27A-style snapshot from one account to another.

Still prohibited:
- any view of another account's training content (plans, logged sets, gyms, goals, records, history);
- names or emails from the account itself (the profile shows only what the owner typed into the profile fields);
- following, feeds, and messaging;
- any cross-account foreign key on imported rows;
- friendship as a permission to anything.

The amendment is recorded in the PRD, Pitch Roadmap, Architecture Doc, and `CLAUDE.md` in this run.

## 7. Why in-app sharing needs no public training data

An invitation carries the same frozen snapshot a 27A link carries: exercise identities, order, sets, and rep ranges (plus, for a block, its days, length, and planned cardio). It is built from the sender's own plan by the sender's own request and handed to exactly one recipient. The recipient never reads the sender's account. They read one invitation addressed to them, and accepting it writes rows into their own account only. Profiles and search reveal only fields the person chose to publish, and finding someone gives no access to anything they've trained.

## 8. Risks and rabbit holes

- **Enumeration.** Search must not become a directory dump: discoverable accounts only, a minimum query length, a short result list, and a per-account rate limit. An undiscoverable account and a username that doesn't exist must look the same to a stranger.
- **Harassment and spam.** Blocking must win over everything, and requests and invitations are capped and rate-limited.
- **Races.** Two people sending friend requests to each other at once, a double-tapped Accept, and an accept racing a withdraw must each resolve to one deterministic outcome.
- **Whole-block integrity.** Every day, workout, exercise, and target must arrive, or nothing must. Custom exercises must be created or matched under the recipient, once per distinct exercise across the block.
- **The cross-account surface.** All of it lives in one sanctioned module beside 27A's.
- **Native runtime.** Copy link must use what the installed build already has, so the update can ship over the air.

## 9. Definition of done

- Two accounts can find each other, become friends, and send a workout or a block inside Overload. The recipient accepts an independent copy (owner Checks 1 and 2).
- Privacy settings, blocking, withdraw, decline, and link revocation behave as specified, and the isolation suite covers every new table and endpoint.
- Every 27A flow still works, including old links and codes and completed-workout structures with empty performance fields.
- Staging contains Pitch 27A, the dark-mode button chore, and Pitch 27B together.
