/**
 * Help topic "Account and Pro" (spec §9), in display order. Billing answers
 * are true in every billing state (RD-A5-27) and live only in the two
 * web-only articles; the only billing words an iPhone reader sees are the
 * 21j sentence, unlinked (RD-A5-43). No price anywhere.
 */
import type { HelpArticle } from "../types";
import { IOS, REVIEWED, WEB, h, p, steps } from "./blocks";

/** The 21j sentence (`BILLING_FOOTNOTE`, apps/mobile/src/account/plan-model.ts). */
export const IPHONE_BILLING_SENTENCE =
  "Plans and billing are managed on the Overload website.";

export const ACCOUNT_ARTICLES: readonly HelpArticle[] = [
  {
    id: "free-and-pro",
    title: "What's free and what's in Pro",
    summary:
      "Free has the whole training tracker with no ads, and Pro adds Overload's reading of your training, such as calls and trends.",
    topic: "account",
    questions: [
      "whats the difference between free and pro",
      "what do i get with pro",
      "is overload free",
      "which features are in pro",
    ],
    synonyms: ["premium", "features", "plans", "difference", "free plan"],
    body: [
      h("Free"),
      p(
        "Plans and blocks, logging every set, all-time History and the calendar, goals, each lift's best set, exercises and gyms, friends and sharing, progress cards, and your data export. Free has no ads, ever.",
      ),
      h("Pro"),
      p(
        "Progress, Hold and Deload calls with the weight to try and the reason, Hold — trend flat and RIR in the calls, e1RM trends, the best-e1RM and rep records, and the call each past session led to in each lift's history.",
      ),
      p(
        "Everything you enter stays yours on either plan, and going back to Free never deletes or locks anything. A new account usually starts with a {{trialDays}}-day Pro trial, with no card needed.",
      ),
      p("Settings shows which plan your account has right now."),
    ],
    deepLinks: [{ destination: "planAccess" }],
    related: ["check-your-plan", "back-to-free", "how-calls-work"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "check-your-plan",
    title: "Check your plan and access",
    summary: "Settings shows your plan and exactly what it includes right now.",
    topic: "account",
    questions: [
      "what plan am i on",
      "do i have pro",
      "check my plan",
      "when does my trial end",
    ],
    synonyms: ["my plan", "trial", "access", "account status"],
    body: [
      p(
        "Open **Settings → Plan & access** to see your plan, what it includes and, during a trial, the days left.",
        IOS,
      ),
      p(
        "Open **Settings → Plan & Billing** to see your plan, what it includes and, during a trial, the days left. Any billing is managed there too.",
        WEB,
      ),
      p(IPHONE_BILLING_SENTENCE, IOS),
      p(
        "Your plan never changes what you've logged: every set, plan and goal stays yours.",
      ),
      // Overload 2.0 A6 (design §17, RD-A6-36): the plan-check line.
      p(
        "If Overload can't check your plan, it says so and shows your training without Pro parts. Try again in a moment.",
      ),
    ],
    deepLinks: [{ destination: "planAccess" }],
    related: ["free-and-pro", "back-to-free", "iphone-and-web"],
    audience: "all",
    lastReviewed: "2026-12-10",
  },
  {
    id: "back-to-free",
    title: "What happens to my data if I go back to Free?",
    summary:
      "Going back to Free deletes and locks nothing: everything you logged stays, and only Pro's reading of it stops showing.",
    topic: "account",
    questions: [
      "what happens to my data if i go back to free",
      "will i lose my history if pro ends",
      "what happens when my trial ends",
      "do i lose my calls on free",
    ],
    synonyms: ["downgrade", "trial ends", "lose data", "keep my data"],
    body: [
      p(
        "Nothing you entered is deleted or locked. Your plans, workouts, sets, goals, best sets, History and export all stay, and you keep logging as before.",
      ),
      p(
        "What stops is Pro's reading of your training: the Progress, Hold and Deload calls, the e1RM trends, and the best-e1RM and rep records.",
      ),
      p(
        "Calls are always worked out from your logged sets and never stored, so if you have Pro again they're back straight away, built from your whole history.",
      ),
    ],
    deepLinks: [{ destination: "planAccess" }],
    related: ["free-and-pro", "check-your-plan", "export-your-data"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "cancel-any-time",
    title: "Can I cancel any time?",
    summary:
      "Yes: if you subscribe on the Overload website, you can cancel from Plan & Billing at any time and keep Pro until the period ends.",
    topic: "account",
    questions: [
      "can i cancel any time",
      "how do i cancel pro",
      "cancel my subscription",
      "stop my renewal",
    ],
    synonyms: ["cancel", "subscription", "renewal", "billing", "unsubscribe"],
    body: [
      p(
        "Yes. If you subscribe on the Overload website, open **Settings → Plan & Billing** and manage your subscription there. You can cancel at any time.",
      ),
      p(
        "After you cancel, you won't be charged for another renewal. You keep Pro until the end of the period you've paid for, and then your account moves to Free.",
      ),
      p(
        "Nothing you logged is lost: going back to Free never deletes or locks anything.",
      ),
    ],
    deepLinks: [{ destination: "planAccess" }],
    related: ["back-to-free", "subscribe-on-iphone", "free-and-pro"],
    audience: "all",
    platforms: WEB,
    lastReviewed: REVIEWED,
  },
  {
    id: "subscribe-on-iphone",
    title: "Why can't I subscribe in the iPhone app?",
    summary:
      "The iPhone app doesn't sell anything; if you subscribe on the Overload website, Pro works in the app with the same account.",
    topic: "account",
    questions: [
      "why cant i subscribe in the iphone app",
      "buy pro on my iphone",
      "in app purchase",
      "pay for pro on my phone",
    ],
    synonyms: ["app store", "in-app purchase", "subscribe", "pay"],
    body: [
      p(
        "The iPhone app doesn't sell anything. Plans and billing are managed on the Overload website.",
      ),
      p(
        "If you subscribe on the website, Pro is on your account, so it works in the iPhone app too when you sign in with the same email.",
      ),
      p(
        "Everything else, including logging, History and your data, is the same on both.",
      ),
    ],
    deepLinks: [{ destination: "planAccess" }],
    related: ["cancel-any-time", "check-your-plan", "iphone-and-web"],
    audience: "all",
    platforms: WEB,
    lastReviewed: REVIEWED,
  },
  {
    id: "account-details",
    title: "Change your name, username or time zone",
    summary:
      "Settings → Account details holds your name, username and time zone, and shows the email you sign in with.",
    topic: "account",
    questions: [
      "change my username",
      "change my name",
      "change my time zone",
      "change my email",
    ],
    synonyms: ["username", "name", "email", "timezone", "profile"],
    body: [
      p(
        "Open **Settings → Account details** to change your first and last name, your username and your time zone, then save.",
      ),
      p(
        "Your **time zone** decides when your day starts: Today's workout, the greeting and missed days all follow it. The Time zone row in Settings opens Account details too, where the time zone is saved with the rest.",
      ),
      p(
        "Your first and last name are never shown to other people. Your username is how friends find you.",
      ),
      p(
        "Your **email** is shown there but can't be changed in the app. If you need to use a different email, send feedback.",
      ),
    ],
    deepLinks: [{ destination: "accountDetails" }],
    related: ["reset-your-password", "what-friends-can-see", "send-feedback"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "reset-your-password",
    title: "Reset your password",
    summary:
      "Ask for a reset link on the sign-in screen, and Overload emails you a link to set a new password on the website.",
    topic: "account",
    questions: [
      "forgot my password",
      "reset my password",
      "cant sign in",
      "change my password",
    ],
    synonyms: ["forgot", "locked out", "sign in", "login"],
    body: [
      steps([
        "On the sign-in screen, choose **Forgot password?** and enter your email.",
        "Open the link in the email. It works once and expires after an hour.",
        "Set your new password on the Overload website, then sign in with it.",
      ]),
      p(
        "You get the same message whether or not the email has an account, so no one can use it to check who has signed up. Setting a new password signs you out everywhere, including on iPhone.",
      ),
      p(
        "To change a password you know, sign out first, then follow the same steps from the sign-in screen.",
      ),
    ],
    deepLinks: [],
    related: ["account-details", "send-feedback"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "send-feedback",
    title: "Send feedback or ask a question",
    summary:
      "Send feedback goes straight to the person who runs Overload, as a bug, an idea, a question or something else, with an optional screenshot.",
    topic: "account",
    questions: [
      "contact support",
      "report a bug",
      "send an idea",
      "talk to someone about overload",
    ],
    synonyms: ["support", "bug", "question", "contact", "help"],
    body: [
      steps([
        "Open **Send feedback** from Help & guides or Settings.",
        "Choose Bug, Idea, Question or Other, and write your message.",
        "Add a screenshot if it helps, and send.",
      ]),
      p("A person reads every message. Replies aren't sent in the app."),
      p(
        "When Help doesn't answer your question, **Not what you need?** opens this form with your search words in it, for you to edit before sending.",
      ),
    ],
    deepLinks: [{ destination: "feedback" }],
    related: ["what-overload-does", "iphone-and-web"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
];
