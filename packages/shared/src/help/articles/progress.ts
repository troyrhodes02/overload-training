/** Help topic "Progress and deloads" (spec §9), in display order. */
import type { HelpArticle } from "../types";
import {
  EXERCISE_HISTORY_LINK,
  REVIEWED,
  callout,
  h,
  p,
  steps,
} from "./blocks";

export const PROGRESS_ARTICLES: readonly HelpArticle[] = [
  {
    id: "how-calls-work",
    title: "How progress, hold and deload work",
    summary:
      "For each lift, Overload compares your logged sets with your planned rep range and calls Progress, Hold or Deload for next time.",
    topic: "progress",
    questions: [
      "how does overload decide progress hold or deload",
      "how are calls made",
      "when does it tell me to add weight",
      "explain the progression rules",
      "what does hold mean",
    ],
    synonyms: ["call", "progression", "rules", "add weight", "hold", "logic"],
    body: [
      p(
        "Each call is about one lift and comes only from the sets you logged against your plan's rep range. It suggests; it never changes your plan or your weights.",
      ),
      callout(
        "Every planned set reaches the top of your rep range in {{progressSessionsInARow}}. Overload suggests +{{progressIncrementLb}} lb, or more reps or a harder version for a bodyweight lift.",
        { tone: "progress", lead: "Progress." },
      ),
      callout(
        "Anything in between. The weight stays, and the call says what's left to earn the next step.",
        { lead: "Hold." },
      ),
      callout(
        "A set lands below the bottom of your range in {{deloadSessionsInARow}}, and Overload suggests backing off that lift. Short of that, a finished workout with a set below your range, complete or cut short, asks you to reassess the weight instead.",
        { tone: "deload", lead: "Deload." },
      ),
      p(
        "Only complete sessions, with every planned set logged, count toward these, and a planned deload week never does. A lift needs {{minSessions}} complete sessions before its first call. A flat e1RM trend can turn Progress into **Hold — trend flat**, and reps in reserve can hold or release a call.",
      ),
      p(
        "Calls are part of Pro. Edit a past set and every call built on it updates straight away.",
      ),
    ],
    deepLinks: [{ destination: "historyExercises" }],
    related: [
      "why-deload",
      "hold-trend-flat",
      "not-enough-history",
      "rir-and-calls",
    ],
    audience: "pro",
    lastReviewed: REVIEWED,
  },
  {
    id: "why-deload",
    title: "Why did Overload say Deload?",
    summary:
      "A Deload call means one lift has fallen short of its plan for a while; it is about that lift only, and it only suggests.",
    topic: "progress",
    questions: [
      "why did it say deload",
      "why is it telling me to lower the weight",
      "what does the deload call mean",
      "deload vs planned deload week",
      "why a lighter weight for this lift",
    ],
    synonyms: ["lighter", "back off", "lower weight", "fell short", "reduce"],
    body: [
      p(
        "A **Deload** call means one lift has fallen short of its plan for a while. It is about that lift only, and it only suggests; your plan never changes on its own.",
      ),
      h("How the call is made"),
      steps([
        "Overload reads the sets you logged for the lift. For a machine or cable, it reads them at the gym you logged them.",
        "If a set lands below the bottom of your planned rep range in **{{deloadSessionsInARow}}**, the call is Deload. Only complete sessions count, never one in a planned deload week.",
        "Edit a past set and the call updates straight away.",
      ]),
      callout(
        "Every Nth week of your block, as you set it, lightens every lift.",
        {
          tone: "deload",
          lead: "A planned deload week is different.",
          fact: "deloadCadence",
        },
      ),
      p(
        "During a planned deload week the per-lift calls pause, and they pick up again after it.",
      ),
    ],
    deepLinks: [EXERCISE_HISTORY_LINK],
    tour: "fix-logged-workout",
    related: ["how-calls-work", "planned-deload-weeks", "hold-trend-flat"],
    audience: "pro",
    lastReviewed: REVIEWED,
  },
  {
    id: "hold-trend-flat",
    title: "What does “Hold — trend flat” mean?",
    summary:
      "Hold — trend flat means a lift reached the top of its range but its estimated one-rep max hasn't gone up, so Overload holds instead of adding weight.",
    topic: "progress",
    questions: [
      "what does hold trend flat mean",
      "why wont it let me add weight",
      "my lift is stalled",
      "why does it say trend flat",
    ],
    synonyms: ["stall", "plateau", "flat", "stuck", "e1rm"],
    body: [
      p(
        "Normally, reaching the top of your rep range in {{progressSessionsInARow}} means Progress. Overload also watches the lift's **e1RM trend**, an estimate of your one-rep max from each session's best set.",
      ),
      p(
        "If the trend hasn't gone up over the last {{stallWindow}} sessions, adding weight may only repeat the same result, so the call is **Hold — trend flat** instead of Progress.",
      ),
      callout(
        "If the trend is exactly flat and every planned set of the latest session had {{rirToSpare}} or more reps in reserve, you repeated a weight that was easy, and the call goes back to Progress. A trend that went down is never released.",
        { tone: "holdFlat", lead: "Reps in reserve can release it." },
      ),
      p(
        "It's a suggestion like every call. Edit a past set and the call updates straight away.",
      ),
    ],
    deepLinks: [EXERCISE_HISTORY_LINK],
    related: ["how-calls-work", "how-e1rm-is-estimated", "rir-and-calls"],
    audience: "pro",
    lastReviewed: REVIEWED,
  },
  {
    id: "planned-deload-weeks",
    title: "Planned deload weeks",
    summary:
      "A planned deload week lightens every lift on a schedule you set for the block, whatever each lift has been doing.",
    topic: "progress",
    questions: [
      "what is a planned deload week",
      "why is everything lighter this week",
      "how often are deload weeks",
      "change how often deload weeks happen",
    ],
    synonyms: [
      "deload week",
      "scheduled deload",
      "recovery week",
      "lighter week",
      "cadence",
    ],
    body: [
      p(
        "A planned deload week is recovery on a schedule. It lightens every lift in the block, whatever each lift has been doing, and it's separate from a Deload call, which is about one lift.",
      ),
      callout(
        "Every Nth week of your block, as you set it, lightens every lift.",
        {
          tone: "deloadWeek",
          lead: "Your block's cadence.",
          fact: "deloadCadence",
        },
      ),
      p(
        "You choose the cadence when you build the block. By default it's week {{defaultDeloadEvery}}, then every {{defaultDeloadEvery}} weeks after that.",
      ),
      p(
        "During the week, the per-lift calls pause and resume when it ends. With Pro, the workout suggests about {{deloadWeekPercent}}% of your usual working weight, rounded down to the nearest {{loadStepLb}} lb.",
      ),
    ],
    deepLinks: [{ destination: "plan" }],
    related: ["why-deload", "how-calls-work", "edit-your-active-block"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "not-enough-history",
    title: "Why a lift has no call yet",
    summary:
      "Overload makes a lift's first call only after enough complete sessions of it, so a new lift starts with no call.",
    topic: "progress",
    questions: [
      "why is there no call for this lift",
      "no call for my new exercise",
      "not enough history yet",
      "when will i get a progression call",
    ],
    synonyms: ["no call", "new exercise", "first time", "insufficient"],
    body: [
      p(
        "A call compares sessions, so a lift needs history first. It gets its first call once you've logged {{minSessions}} complete sessions of it against your plan; until then its page says how many it has so far.",
      ),
      p(
        "Only complete sessions count: the lift's planned sets, logged. Sessions in a planned deload week, Wing-It workouts and exercises you added to a workout don't count.",
      ),
      p(
        "For a machine or cable, history is kept per gym, so the lift starts again at a new gym.",
      ),
      p("Calls are part of Pro."),
    ],
    deepLinks: [],
    related: ["how-calls-work", "gym-specific-weights"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "rir-and-calls",
    title: "How RIR can change a call",
    summary:
      "Reps in reserve can hold a Progress when a set was at your limit, and release a flat-trend hold when every set had reps to spare.",
    topic: "progress",
    questions: [
      "how does rir affect progression",
      "why did logging rir hold my weight",
      "does reps in reserve change the call",
      "rir zero held me back",
    ],
    synonyms: ["at my limit", "to spare", "autoregulation", "reserve"],
    body: [
      p(
        "RIR is optional, and a set without it counts like any other. When you do log it, it can change a call in two ways.",
      ),
      callout(
        "If you reached the top of your range but a planned set of the latest session was logged at RIR {{rirAtLimit}}, the call is Hold instead of Progress.",
        { lead: "At your limit, the weight holds." },
      ),
      callout(
        "If the e1RM trend is exactly flat and every planned set of the latest session had {{rirToSpare}} or more in reserve, the weight was easy, not stalled, so Hold — trend flat goes back to Progress. A trend that went down is never released, and a single set without RIR means no release.",
        { tone: "progress", lead: "With reps to spare, a flat trend lets go." },
      ),
      p(
        "Your RIR shows on each set in History, and a call's reason names RIR whenever it made the difference.",
      ),
    ],
    deepLinks: [],
    related: ["what-is-rir", "hold-trend-flat", "how-calls-work"],
    audience: "pro",
    lastReviewed: REVIEWED,
  },
  {
    id: "how-e1rm-is-estimated",
    title: "How e1RM is estimated",
    summary:
      "e1RM is an estimate of the most you could lift for a single rep, worked out from a set's weight and reps with the Epley formula.",
    topic: "progress",
    questions: [
      "how is e1rm calculated",
      "what is e1rm",
      "estimated one-rep max formula",
      "how is my max estimated",
    ],
    synonyms: ["1rm", "one rep max", "epley", "estimate", "max"],
    body: [
      p(
        "**e1RM** (estimated one-rep max) turns any set into one comparable number: roughly the most you could lift for a single rep.",
      ),
      p(
        "Overload uses the Epley formula: **{{e1rmFormula}}**. A single rep counts as the weight itself.",
      ),
      p(
        "Each session's point on the trend is its best working set. Bodyweight sets have no load, so they're left out.",
      ),
      p(
        "Goal progress uses the same formula, so a goal and the trend always agree. The e1RM trend is part of Pro; your best set is free.",
      ),
    ],
    deepLinks: [],
    related: [
      "goal-progress",
      "hold-trend-flat",
      "find-a-lifts-records-and-trend",
    ],
    audience: "pro",
    lastReviewed: REVIEWED,
  },
  {
    id: "gym-specific-weights",
    title: "Gym-specific weights",
    summary:
      "Machines and cables can weigh differently from gym to gym, so Overload keeps their weights, calls and records separately at each gym.",
    topic: "progress",
    questions: [
      "why is the machine weight different at another gym",
      "gym specific weight",
      "why does it show a different weight at this gym",
      "same machine different gym",
    ],
    synonyms: ["machine", "cable", "different gym", "baseline", "here"],
    body: [
      p(
        "The number on a machine's stack or a cable column isn't the same everywhere. For **machines and cables**, Overload keeps track of each gym on its own.",
      ),
      p(
        "The weight it offers is what you last lifted on that exercise at that gym. The first time you log it at a new gym, that becomes the starting point there.",
      ),
      p(
        "Calls and records for machines and cables are per gym too, so a light stack at one gym never pulls down your numbers at another.",
      ),
      p(
        "Barbells, dumbbells, plate-loaded machines and bodyweight exercises weigh the same everywhere, so they're shared across gyms.",
      ),
    ],
    deepLinks: [{ destination: "gyms" }],
    related: ["manage-gyms", "not-enough-history", "how-calls-work"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "progress-spotlight",
    title: "The Progress Spotlight on Today",
    summary:
      "The Progress Spotlight on Today features one lift and opens its history: its best set on Free, plus its trend and call with Pro.",
    topic: "progress",
    questions: [
      "what is the progress spotlight",
      "why is this lift featured on today",
      "how does it pick the spotlight lift",
      "spotlight on today",
    ],
    synonyms: ["spotlight", "featured lift", "highlight", "sparkline"],
    body: [
      p(
        "Today features one lift in the **Progress Spotlight**. Tap it to open that lift's history.",
      ),
      p("It picks the lift in this order:"),
      steps([
        "With Pro, a lift in today's workout whose call is Deload or Hold — trend flat.",
        "A lift whose best set was set in your last finished workout.",
        "With Pro, a lift in today's workout whose call is Progress.",
        "Otherwise, the first lift of your last finished workout.",
      ]),
      p(
        "On Free it shows the lift's best set. With Pro it adds the e1RM trend and today's call.",
      ),
    ],
    deepLinks: [{ destination: "today" }],
    related: [
      "find-a-lifts-records-and-trend",
      "new-best-set",
      "how-calls-work",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
];
