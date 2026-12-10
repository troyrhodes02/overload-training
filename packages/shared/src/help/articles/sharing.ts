/** Help topic "Friends and sharing" (spec §9), in display order. */
import type { HelpArticle } from "../types";
import { REVIEWED, callout, h, p, steps } from "./blocks";

export const SHARING_ARTICLES: readonly HelpArticle[] = [
  {
    id: "add-friends",
    title: "Find and add friends",
    summary:
      "Find people by username and send a friend request; being friends shares nothing about your training.",
    topic: "sharing",
    questions: [
      "add a friend",
      "find someone by username",
      "accept a friend request",
      "how do friends work",
    ],
    synonyms: ["friend request", "username", "people", "search people"],
    body: [
      steps([
        "Open **You** and choose **Friends and requests**.",
        "Search a username (on iPhone, tap **+** first), open the person, and tap **Add friend**.",
        "When they accept, you're friends. Requests to you wait under **Requests** for you to accept or decline.",
      ]),
      p(
        "You can find only people who chose to be findable by username, and the same goes for you: until you turn it on in Profile & privacy, you're hidden from search.",
      ),
      p(
        "Friends can send you workouts if your settings allow it, but being friends never shows anyone your training.",
      ),
    ],
    deepLinks: [{ destination: "friends" }],
    tour: "share-friend",
    related: ["what-friends-can-see", "profile-privacy", "share-a-workout"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "what-friends-can-see",
    title: "What friends can see",
    summary:
      "Friends see your username, display name and bio, and nothing about your training.",
    topic: "sharing",
    questions: [
      "what can my friends see",
      "can friends see my workouts",
      "is my training hidden from friends",
      "what does my profile show",
    ],
    synonyms: ["visible", "bio", "display name", "friends see"],
    body: [
      p(
        "Your profile shows only what you wrote for it: your **username**, an optional **display name** and an optional **bio**. Your first and last name are never shown.",
      ),
      p(
        "Being friends shares nothing about your training: no plan, no workouts, no weights, no goals and no history. There is no feed.",
      ),
      p(
        "Only what you choose to send leaves your account: a workout's or block's structure, or a progress card.",
      ),
      p(
        "Who can find you, and who can send you workouts, are your choices in Settings → Profile & privacy.",
      ),
    ],
    deepLinks: [{ destination: "profilePrivacy" }],
    related: ["profile-privacy", "share-a-workout", "block-someone"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "share-a-workout",
    title: "Share a workout or a block",
    summary:
      "Share sends a copy of a workout's or block's structure, by private link or straight to a person, and never what you lifted.",
    topic: "sharing",
    questions: [
      "share my workout with a friend",
      "send my plan to someone",
      "share a training block",
      "what does sharing send",
    ],
    synonyms: ["share", "send", "template", "structure", "share link"],
    body: [
      p("What each kind of share sends:"),
      p("**A finished workout:** its exercises, their order and set counts."),
      p(
        "**A planned workout:** its exercises with their planned sets and reps.",
      ),
      p(
        "**A block:** its name, its split (the **Structure** you chose), its length and deload cadence; its sessions on their days, each with its exercises and their planned sets and reps; and its planned cardio, with each entry's day, type and minutes.",
      ),
      callout(
        "The weights you lifted, the reps you did, RIR, records, calls, goals, gyms and gym-specific weights, workout dates, and a block's start date.",
        { lead: "Never shared." },
      ),
      h("How to share"),
      p(
        "From History, open a finished workout, tap the **Share** icon and choose **Share workout structure**. From Plan, share a planned workout or your block. Send it to a person by username, or make a private link or code.",
      ),
      p(
        "A link can be stopped at any time, and anyone who already added it keeps their copy. The other person reviews what you sent and adds their own copy, which never changes yours.",
      ),
    ],
    deepLinks: [{ destination: "history" }],
    related: [
      "open-a-shared-workout",
      "what-friends-can-see",
      "make-a-progress-card",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "open-a-shared-workout",
    title: "Open a shared workout, link or code",
    summary:
      "Open a share sent to you from You → Shared with me, or a link or code from Plan, then review it and add your own copy.",
    topic: "sharing",
    questions: [
      "open a shared workout",
      "someone sent me a code",
      "where do shared workouts go",
      "add a workout a friend shared",
    ],
    synonyms: ["shared with me", "code", "link", "inbox", "received"],
    body: [
      p(
        "Workouts and blocks sent to you by username arrive in **You → Shared with me**. For a link or code, use **Open a shared workout** in Plan.",
      ),
      steps([
        "Open the share and look it over.",
        "Add it. Nothing joins your plan until you confirm, and what you add is your own copy.",
      ]),
      p(
        "A finished workout's structure lets you log the same workout yourself, with your own weights. A block you add becomes a draft in Plan Library.",
      ),
      p(
        "You can decline anything sent to you, and blocked people can't send you anything.",
      ),
    ],
    deepLinks: [{ destination: "openShared" }, { destination: "shared" }],
    related: ["share-a-workout", "plan-library", "profile-privacy"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "make-a-progress-card",
    title: "Make a progress card",
    summary:
      "A progress card turns a reached goal or a set you're proud of into an image or a short silent video to share.",
    topic: "sharing",
    questions: [
      "share my lift as an image",
      "make a progress card",
      "create a picture of my lift",
      "share a set on social media",
    ],
    synonyms: ["card", "image", "video", "story", "post"],
    body: [
      steps([
        "On a finished workout, tap the **Share** icon, choose **Share a set as a card**, then choose the set. On a reached goal's page, choose **Share achievement**.",
        "Pick a template, where its text sits, and a background: dark, light, or your own photo or video.",
        "Share it.",
      ]),
      p(
        "Cards are made on your device. Only what's on the card is in it, your name stays off unless you add it, and a video has no sound.",
      ),
      p("Once shared, a card can't be taken back, so check it first."),
    ],
    deepLinks: [{ destination: "history" }],
    related: [
      "progress-card-from-a-new-best-set",
      "goal-reached",
      "what-friends-can-see",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "progress-card-from-a-new-best-set",
    title: "Make a progress card from a new best set",
    summary:
      "When a set is a new best, the shortcut beside it on the summary or the finished workout opens the card maker with that set already chosen.",
    topic: "sharing",
    questions: [
      "card from a new best set",
      "share my new best",
      "make a card from my best set",
      "new best shortcut",
    ],
    synonyms: ["pr card", "shortcut", "best set card"],
    body: [
      p(
        "A set that beats every earlier one is tagged **New best** in History, in History → Exercises, on the finished workout and on the workout summary.",
      ),
      p(
        "On the workout summary, and on the finished workout when you open it from History, **Make a progress card** beside it opens the card maker with that set chosen. The rest works like any card: pick a template and a background, then share.",
      ),
    ],
    deepLinks: [{ destination: "history" }],
    related: ["make-a-progress-card", "new-best-set"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "block-someone",
    title: "Remove a friend or block someone",
    summary:
      "Remove a friend to end a friendship, or block someone to end it, withdraw shares waiting between you and hide you from each other.",
    topic: "sharing",
    questions: [
      "remove a friend",
      "block someone",
      "unblock a person",
      "stop someone sending me workouts",
    ],
    synonyms: [
      "block",
      "unblock",
      "unfriend",
      "remove friend",
      "blocked accounts",
    ],
    body: [
      p(
        "**Remove friend** ends a friendship. You can still share by username if their settings allow it.",
      ),
      p(
        "**Block** ends your friendship and any requests, withdraws workouts waiting between you, and hides you from each other. A blocked person can never send you anything.",
      ),
      p(
        "In **Friends and requests**, **Blocked** lists the people you've blocked, and **Unblock** undoes it.",
      ),
    ],
    deepLinks: [{ destination: "friends" }],
    related: ["add-friends", "profile-privacy", "what-friends-can-see"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
];
