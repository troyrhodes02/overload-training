/** Help topic "Goals and records" (spec §9), in display order. */
import type { HelpArticle } from "../types";
import { REVIEWED, p, steps } from "./blocks";

export const GOALS_ARTICLES: readonly HelpArticle[] = [
  {
    id: "set-a-goal",
    title: "Set a goal",
    summary:
      "A goal is a weight and reps target for one lift, with no deadline, and Goals shows how close your best set is.",
    topic: "goals",
    questions: [
      "set a goal",
      "how do i add a goal",
      "create a strength goal",
      "make a goal for a lift",
    ],
    synonyms: ["aim", "new goal", "target weight"],
    body: [
      steps([
        "Open **Goals** and tap **New goal**.",
        "Choose the exercise. For a machine or cable, also choose the gym the goal is measured at.",
        "Enter the target weight and reps, and tap **Set goal**.",
      ]),
      p(
        "Each lift can have one active goal at a time. A goal needs a weight, so a bodyweight-only lift can't have one.",
      ),
      p(
        "Goals have no date. Overload doesn't set deadlines for strength, because a deadline can push you to lift past what you're ready for.",
      ),
    ],
    deepLinks: [{ destination: "newGoal" }],
    related: [
      "goal-progress",
      "goal-reached",
      "find-a-lifts-records-and-trend",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "goal-progress",
    title: "How goal progress is worked out",
    summary:
      "Goal progress compares your best set for the lift with the goal's target, both turned into an estimated one-rep max by the same formula.",
    topic: "goals",
    questions: [
      "how is goal progress calculated",
      "why is my goal at this percentage",
      "goal percent looks wrong",
      "how close am i to my goal",
    ],
    synonyms: ["percent", "percentage", "how close"],
    body: [
      p(
        "A goal and your best set rarely use the same reps, so Overload compares them as estimated one-rep maxes, with the same **e1RM** formula as the trend.",
      ),
      p(
        "Progress is your best set's estimate as a share of the goal's estimate. Sets from finished workouts count, but not those in a planned deload week. For a machine or cable, only sets at the goal's gym count; for any other lift, a set at any gym does.",
      ),
      p(
        "It moves only when you log a better set, and editing a past set updates it straight away. Reaching the full target marks the goal reached.",
      ),
    ],
    deepLinks: [{ destination: "goals" }],
    related: ["set-a-goal", "goal-reached", "how-e1rm-is-estimated"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "goal-reached",
    title: "When you reach a goal",
    summary:
      "When your logged sets reach a goal, Goals shows it as reached, offers a new goal for that lift, and keeps it in Goal history.",
    topic: "goals",
    questions: [
      "what happens when i reach a goal",
      "my goal disappeared",
      "where are my reached goals",
      "share a reached goal",
    ],
    synonyms: ["reached", "completed goal", "achieved", "goal history"],
    body: [
      p(
        "When a set brings a goal to its full target, the goal is reached. Goals shows a **Goal reached** card with **Set a new goal** for the same lift, and the goal moves to **Goal history**.",
      ),
      p(
        "Goals are never deleted by progress. **Goal history** keeps every reached goal, and any you archived yourself.",
      ),
      p(
        "On a reached goal's page, **Share achievement** makes a progress card of it.",
      ),
    ],
    deepLinks: [{ destination: "goals" }],
    related: ["set-a-goal", "goal-progress", "make-a-progress-card"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "find-a-lifts-records-and-trend",
    title: "Find a lift's records and trend",
    summary:
      "History → Exercises lists every lift you've logged; open one to see its sessions, best set, records and trend.",
    topic: "goals",
    questions: [
      "where are my records",
      "see my personal records",
      "find a lifts history",
      "how has my bench changed",
      "exercise history",
    ],
    synonyms: [
      "records",
      "personal best",
      "exercise page",
      "trend",
      "progress over time",
    ],
    body: [
      p(
        "Open **History** and choose **Exercises**. Every lift you've logged is listed with its best set and when you last did it, and you can sort or search the list.",
      ),
      p(
        "Open a lift to see every session of it and its best set. Machines and cables keep their records per gym.",
      ),
      p(
        "With Pro, the page adds the e1RM trend, the best-e1RM and rep records, the call each session led to, and the next call with its reason.",
      ),
      p(
        "A lift's page also opens from the Progress Spotlight, a goal and the workout summary.",
      ),
    ],
    deepLinks: [{ destination: "historyExercises" }],
    related: ["new-best-set", "how-e1rm-is-estimated", "progress-spotlight"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "new-best-set",
    title: "What counts as a new best set",
    summary:
      "A new best set beats every earlier set of that lift by estimated one-rep max, or by reps for a bodyweight lift, so a heavier set with fewer reps can count.",
    topic: "goals",
    questions: [
      "what counts as a new best set",
      "why did it say new best",
      "best set vs heaviest weight",
      "how is my best set chosen",
    ],
    synonyms: ["new best", "personal record", "trophy"],
    body: [
      p(
        "For each lift, Overload picks your **best set** by its estimated one-rep max (e1RM), with the same formula as goals and the trend. That way a lighter set of more reps can beat a heavy single, and the other way round. For a bodyweight lift, the best set is the one with the most reps.",
      ),
      p(
        "When a set beats every earlier one, it's tagged **New best** in History and on the workout summary. The first time you log a lift is never a new best.",
      ),
      p(
        "Only working sets of finished workouts count, never sets in a planned deload week, and machines and cables are compared at the same gym.",
      ),
      p("From a new best set you can make a progress card."),
    ],
    deepLinks: [{ destination: "historyExercises" }],
    related: [
      "find-a-lifts-records-and-trend",
      "progress-card-from-a-new-best-set",
      "how-e1rm-is-estimated",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "history-week-and-calendar",
    title: "Browse History by week or month",
    summary:
      "History shows every workout week by week, all the way back, and Calendar shows a month at a glance.",
    topic: "goals",
    questions: [
      "see last months workouts",
      "history calendar",
      "browse past weeks",
      "find an old workout",
    ],
    synonyms: ["week", "past workouts", "log book", "month view"],
    body: [
      p(
        "**History** opens on **Workouts**: a week at a time, across every block, back to your first logged workout. Step back week by week, or open a block under **Earlier blocks**.",
      ),
      p(
        "Switch to **Calendar** for a month at a glance. Choose a date to see what you did or had planned, and open a logged workout from there.",
      ),
      p("Cardio and Wing-It workouts show on their days too. History is free."),
    ],
    deepLinks: [{ destination: "historyCalendar" }],
    related: [
      "find-a-lifts-records-and-trend",
      "edit-a-finished-workout",
      "log-cardio",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
];
