/** Help topic "Getting started" (spec §9), in display order. */
import type { HelpArticle } from "../types";
import { REVIEWED, WEB, h, p, steps } from "./blocks";

export const GETTING_STARTED_ARTICLES: readonly HelpArticle[] = [
  {
    id: "what-overload-does",
    title: "What Overload does",
    summary:
      "Overload logs the training plan you build, keeps your whole history, and with Pro reads each lift to say whether to progress, hold or deload.",
    topic: "getting-started",
    questions: [
      "what does overload do",
      "what is this app for",
      "how does overload work",
      "is overload a training program",
    ],
    synonyms: ["overview", "introduction", "basics", "start here"],
    body: [
      p(
        "Overload is a strength training log built around **your own plan**. You build a block of weeks, put sessions on the days you train, and give each exercise its sets and a rep range. Overload never writes a program for you.",
      ),
      p(
        "In the gym you log what you actually lift: the weight, the reps and, if you like, your reps in reserve. Every set is kept, and your history goes back as far as you've trained.",
      ),
      p(
        "With Pro, Overload reads those sets lift by lift and makes a call for the next session: **Progress** (add weight), **Hold** (stay) or **Deload** (back off). Each call says why, from the sets you logged. Your plan only changes when you change it.",
      ),
      h("Free and Pro"),
      p(
        "Planning, logging, History, goals, each lift's best set and your data export are free. Pro adds the calls, e1RM trends, and the best-e1RM and rep records.",
      ),
    ],
    deepLinks: [{ destination: "today" }],
    related: ["find-your-way-around", "how-calls-work", "free-and-pro"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "whats-new-in-overload-2",
    title: "What's new in Overload 2.0",
    summary:
      "Overload 2.0 brings the same five tabs to every screen, a new Today and workout, Exercises and Gyms under Plan, and Help & guides.",
    topic: "getting-started",
    questions: [
      "what changed in overload 2.0",
      "whats new in the redesign",
      "why does the app look different",
      "what moved in the new version",
    ],
    synonyms: ["redesign", "update", "new version", "changes", "new look"],
    body: [
      p(
        "Overload 2.0 is a redesign of the iPhone app and the website. Nothing you logged changed and nothing was removed; some things moved.",
      ),
      h("Five tabs everywhere"),
      p(
        "**Today**, **History**, **Plan**, **Goals** and **You** are the same on iPhone, in a phone browser and in the desktop sidebar.",
      ),
      h("Today and the workout"),
      p(
        "Today shows your block, this week and today's workout, with a Progress Spotlight on one lift. In a workout, Swap, Correct, Didn't do and Add exercise sit under each card, and Finish is at the top.",
      ),
      h("Things that moved"),
      p(
        "Exercises and Gyms are in Plan, under Training resources, with Plan Library below them once you have a block. Settings is behind the gear on You, and Help & guides opens from the ? on You.",
      ),
      p("The tour shows each of these in about a minute."),
    ],
    deepLinks: [],
    tour: "whats-moved",
    related: [
      "find-your-way-around",
      "where-did-exercises-and-gyms-go",
      "where-did-my-settings-go",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "find-your-way-around",
    title: "Find your way around: the five tabs",
    summary:
      "Today, History, Plan, Goals and You hold everything in Overload, on iPhone, in a phone browser and on the desktop.",
    topic: "getting-started",
    questions: [
      "where is everything",
      "what are the tabs",
      "how do i get around the app",
      "find my way around overload",
    ],
    synonyms: ["navigation", "tabs", "menu", "sidebar", "tab bar"],
    body: [
      p(
        "Overload has five places. On iPhone and in a phone browser they are the tab bar at the bottom; on a wider screen they are the sidebar or the rail on the left.",
      ),
      p(
        "**Today**: today's workout or rest day, this week's schedule, Wing-It, cardio, the Progress Spotlight and your goals.",
      ),
      p(
        "**History**: every workout week by week, a month calendar, and Exercises, with each lift's records and trend.",
      ),
      p(
        "**Plan**: your active block and its sessions, Change this week, Training resources (Exercises and Gyms) and, once you have a block, Plan Library.",
      ),
      p("**Goals**: your active goals, Goal history and New goal."),
      p(
        "**You**: your profile, friends, what's been shared with you, Help & guides (the ?) and Settings (the gear).",
      ),
      p(
        "On the desktop, Help & guides and What's New also sit at the bottom of the sidebar, above your account and its Settings gear.",
        WEB,
      ),
    ],
    deepLinks: [],
    tour: "whats-moved",
    related: [
      "whats-new-in-overload-2",
      "where-did-exercises-and-gyms-go",
      "where-did-my-settings-go",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "where-did-exercises-and-gyms-go",
    title: "Where did Exercises and Gyms go?",
    summary:
      "Exercises and Gyms moved to Plan, under Training resources, above Plan Library once you have a block.",
    topic: "getting-started",
    questions: [
      "where are my exercises",
      "where did gyms go",
      "cant find the exercise library",
      "where is my gym list",
    ],
    synonyms: ["exercise library", "gym list", "training resources", "moved"],
    body: [
      p(
        "In Overload 2.0, **Exercises** and **Gyms** live in **Plan**, under **Training resources**, with **Plan Library** below them once you have a block. They are part of how you set up your training, so they sit with your plan.",
      ),
      steps([
        "Open **Plan**.",
        "Scroll to **Training resources**.",
        "Choose **Exercises** or **Gyms**.",
      ]),
      p(
        "Everything is where you left it: your custom exercises, favorites and gyms did not change.",
      ),
    ],
    deepLinks: [{ destination: "exercises" }, { destination: "gyms" }],
    related: ["exercise-library", "manage-gyms", "find-your-way-around"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "where-did-my-settings-go",
    title: "Where did my settings go?",
    summary:
      "Settings opens from the gear on You, and on the desktop also from the gear beside your account at the bottom of the sidebar.",
    topic: "getting-started",
    questions: [
      "where are the settings",
      "how do i open settings",
      "where is sign out",
      "where did whats new go",
    ],
    synonyms: [
      "gear",
      "preferences",
      "sign out",
      "log out",
      "account settings",
    ],
    body: [
      p("Settings opens from the **gear** at the top of **You**."),
      p(
        "On the desktop, it's also the gear beside your account at the bottom of the sidebar.",
        WEB,
      ),
      p(
        "Settings is one list: your account, Profile & privacy, Time zone, your plan, Appearance, What's New, Take a tour, Help & guides, Send feedback and Your data, with Sign out and Delete account at the end.",
      ),
      p(
        "What's New and Take a tour moved into Settings, and Sign out is at the bottom of it. Take a tour opens Guided tours in Help & guides, where any tour replays.",
      ),
    ],
    deepLinks: [{ destination: "settings" }],
    related: ["find-your-way-around", "account-details", "check-your-plan"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "iphone-and-web",
    title: "Use Overload on iPhone and the web",
    summary:
      "One account works in the iPhone app and on the Overload website, and everything you log shows up on both.",
    topic: "getting-started",
    questions: [
      "is there an iphone app",
      "can i use overload on my phone and computer",
      "does my data sync between iphone and web",
      "how do i get the iphone app",
    ],
    synonyms: ["sync", "website", "browser", "testflight", "desktop"],
    body: [
      p(
        "Sign in with the same email and password on iPhone and on the website. Your plan, workouts, goals and settings belong to one account, so a set logged on one shows on the other.",
      ),
      p(
        "The iPhone app is in a private beta for invited testers through TestFlight. On any phone you can also use Overload in the browser, with the same tabs as the app.",
      ),
      p("Plans and billing are managed on the Overload website."),
      p(
        "Overload needs a connection to save a set. If the gym has no signal, note your sets and log them when you're back online.",
      ),
    ],
    deepLinks: [],
    related: [
      "check-your-plan",
      "find-your-way-around",
      "build-a-block-on-iphone",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
];
