/** Help topic "Logging workouts" (spec §9), in display order. */
import type { HelpArticle } from "../types";
import {
  IOS,
  REVIEWED,
  WEB,
  WORKOUT_LINK,
  callout,
  h,
  p,
  steps,
} from "./blocks";

export const LOGGING_ARTICLES: readonly HelpArticle[] = [
  {
    id: "log-your-first-workout",
    title: "Log your first workout",
    summary:
      "Start today's workout from Today, log each set's weight and reps on the exercise card, and finish when you're done.",
    topic: "logging",
    questions: [
      "how do i log a workout",
      "how to start a workout",
      "log a set",
      "how do i record my sets",
      "where do i enter weight and reps",
    ],
    synonyms: ["start", "log set", "record", "enter reps", "first workout"],
    body: [
      p(
        "Your plan decides what's on Today. When a workout is planned, **Start workout** opens it one exercise at a time.",
      ),
      steps([
        "On **Today**, tap **Start workout**.",
        "On the exercise card, enter the weight and the reps you did. A bodyweight exercise asks for reps only.",
        "Tap **Log set**. The next set is ready, with your weight carried over.",
        "Move to the next exercise, and tap **Finish** at the top when you're done.",
      ]),
      p(
        "Reps in reserve is optional; skip it and nothing changes. Tap a logged set to fix a typo.",
      ),
      callout(
        "Exercises you didn't log are marked as not done, and the summary shows your gym, the date and your sets and, with Pro, next time's calls.",
        { lead: "Finish always asks first." },
      ),
    ],
    deepLinks: [WORKOUT_LINK],
    tour: "first-workout",
    related: ["move-between-exercises", "what-is-rir", "step-sizes"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "what-is-rir",
    title: "What is RIR?",
    summary:
      "RIR, reps in reserve, is how many more good reps you could have done when you ended a set, and logging it is optional.",
    topic: "logging",
    questions: [
      "what is rir",
      "what does reps in reserve mean",
      "do i have to fill in rir",
      "what number do i pick for rir",
    ],
    synonyms: [
      "reps in reserve",
      "effort",
      "rpe",
      "how hard",
      "left in the tank",
    ],
    body: [
      p(
        "**Reps in reserve (RIR)** is how many more good reps you could have done when you ended the set. Stopping with nothing left is RIR {{rirAtLimit}}.",
      ),
      p(
        "Pick it under the weight and reps when you log a set. The highest choice means that many or more.",
      ),
      p(
        "It's optional. A set without RIR counts exactly like any other set, and you can add or change it later by tapping the set.",
      ),
      p(
        "With Pro, RIR can change a call in two ways: a set at your limit holds the weight, and sets with reps to spare can release a flat trend. **How RIR can change a call** explains both.",
      ),
    ],
    deepLinks: [],
    related: ["rir-and-calls", "log-your-first-workout", "how-calls-work"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "step-sizes",
    title: "Why the + and − steps change by equipment",
    summary:
      "The − and + buttons under the weight move by a step that suits the equipment, and you can choose another step or type any weight.",
    topic: "logging",
    questions: [
      "why does plus add a different amount",
      "change the weight step",
      "why does the machine go up by more",
      "how much does the plus button add",
    ],
    synonyms: ["increment", "stepper", "plus", "minus", "step chip", "plates"],
    body: [
      p(
        "One tap of **−** or **+** changes the weight by a step chosen for the exercise's equipment. The chip between − and + shows the step, and tapping it offers the others.",
      ),
      h("The steps"),
      p(
        "Barbells, EZ bars and cables: {{barStepOptionsLb}} lb, starting at {{barStepLb}} lb.",
      ),
      p("Dumbbells start at {{dumbbellStepLb}} lb."),
      p(
        "Pin-loaded machines: {{machineStepOptionsLb}} lb, starting at {{machineStepLb}} lb. Plate-loaded machines start at {{plateLoadedStepLb}} lb.",
      ),
      p("Bands and other small loads: {{smallLoadStepOptionsLb}} lb."),
      p("Reps always move by {{repsStep}}."),
      callout(
        "It only changes what one tap does. You can always type any weight, and when Overload says Progress it suggests +{{progressIncrementLb}} lb, whatever the step.",
        { lead: "A step is not a training rule." },
      ),
    ],
    deepLinks: [],
    related: ["log-your-first-workout", "how-calls-work"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "move-between-exercises",
    title: "Move between exercises",
    summary:
      "Swipe the exercise card, or open All exercises to jump to any lift.",
    topic: "logging",
    questions: [
      "how do i go to the next exercise",
      "jump to another exercise",
      "go back to an earlier exercise",
      "see all exercises in the workout",
    ],
    synonyms: [
      "next",
      "previous",
      "swipe",
      "all exercises",
      "overview",
      "order",
    ],
    body: [
      p("In a workout, each exercise has its own card. To move between them:"),
      steps([
        "**Swipe** the card left or right. Start the swipe on the card itself, not on the buttons or the number boxes.",
        "Open **All exercises** to see every exercise and how far along it is, jump to any of them, add an exercise or finish.",
      ]),
      p(
        "On the website, the ← and → keys also move between cards, and on a wider screen so do the arrow buttons beside the exercise count.",
        WEB,
      ),
      p(
        "With VoiceOver, the card offers **Previous exercise** and **Next exercise** as actions.",
        IOS,
      ),
      p(
        "You can log the exercises in any order. Nothing is lost when you move.",
      ),
    ],
    deepLinks: [],
    related: [
      "log-your-first-workout",
      "add-an-exercise-to-a-workout",
      "didnt-do-an-exercise",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "swap-an-exercise",
    title: "Swap an exercise before you log",
    summary:
      "Before you log a set, Swap replaces an exercise in this workout only, and your plan keeps the original.",
    topic: "logging",
    questions: [
      "how do i swap an exercise",
      "the machine is taken can i do something else",
      "replace an exercise in todays workout",
      "swap to a different muscle group",
    ],
    synonyms: [
      "replace",
      "substitute",
      "switch",
      "alternative",
      "equipment busy",
    ],
    body: [
      p(
        "**Swap** changes which exercise you do in this workout, before any set of it is logged. Your plan isn't touched: next time the planned exercise is back.",
      ),
      steps([
        "Tap **Swap** under the exercise card.",
        "The list opens on the planned exercise's muscle group. Search, or switch to any other muscle group.",
        "Choose the exercise. The card now logs to it.",
      ]),
      p(
        "**Correct**, the pencil, sits beside Swap. Once a set is logged, Swap is greyed out and Correct is the one to use, because the sets you logged have to move with the change.",
      ),
      p(
        "In a Wing-It workout, and on an exercise you added, Swap stays greyed out: remove the exercise and add the one you're doing instead.",
      ),
    ],
    deepLinks: [],
    related: [
      "correct-an-exercise",
      "why-cant-i-swap-after-logging",
      "add-an-exercise-to-a-workout",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "correct-an-exercise",
    title: "Correct an exercise after logging",
    summary:
      "Once a set is logged, Correct (the pencil) moves your logged sets to the exercise you really did, with weights, reps and times exactly as logged.",
    topic: "logging",
    questions: [
      "change an exercise after logging",
      "i logged the wrong exercise",
      "fix sets logged under the wrong exercise",
      "move my sets to a different exercise",
    ],
    synonyms: ["wrong exercise", "pencil", "fix", "change exercise", "mistake"],
    body: [
      p(
        "If you logged sets under the wrong exercise, **Correct** moves them to the right one. Nothing about the sets changes: the weights, reps, RIR and times stay exactly as you logged them.",
      ),
      steps([
        "In the workout, tap **Correct**, the pencil, under the exercise card.",
        "Choose the exercise you actually did.",
        "Confirm. The message names both exercises and how many sets move.",
      ]),
      p(
        "The new exercise has to load the same way (both weighted, or both bodyweight), and it can't already be in this workout. Your plan isn't changed.",
      ),
      p(
        "After the workout, open it in History and use **Edit workout** (**Edit** on iPhone) to correct an exercise there.",
      ),
    ],
    deepLinks: [WORKOUT_LINK],
    related: [
      "why-cant-i-swap-after-logging",
      "swap-an-exercise",
      "edit-a-finished-workout",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "why-cant-i-swap-after-logging",
    title: "Why can't I swap after logging?",
    summary:
      "Swap is for before you start an exercise; once a set is logged, Correct moves those sets so your history stays true.",
    topic: "logging",
    questions: [
      "why cant i swap after logging",
      "the swap button is gone",
      "why is swap greyed out",
      "swap disappeared after my first set",
    ],
    synonyms: ["swap missing", "locked", "pencil", "correct"],
    body: [
      p(
        "A swap only changes which exercise this workout uses. Once a set exists, it already belongs to an exercise, and changing the exercise has to move the set with it. So Swap stays under the card, greyed out, and **Correct** beside it is the one to use.",
      ),
      p(
        "That's what **Correct** does. It asks first, names both exercises and the number of sets that move, and keeps every value exactly as logged, so the history of both lifts stays accurate, and so do the calls built on it.",
      ),
    ],
    deepLinks: [],
    related: ["correct-an-exercise", "swap-an-exercise"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "didnt-do-an-exercise",
    title: "Mark an exercise you didn't do",
    summary:
      "Didn't do marks a planned exercise you're skipping in this workout, so it's recorded as not done instead of left open.",
    topic: "logging",
    questions: [
      "skip an exercise in my workout",
      "i didnt do one of the exercises",
      "mark an exercise as not done",
      "undo didnt do",
    ],
    synonyms: ["skip exercise", "not done", "missed exercise", "didn't do"],
    body: [
      p(
        "Tap **Didn't do** under an exercise you're not doing today. The card stays in the workout, marked as not done, and you can undo it from the same card while the workout is open.",
      ),
      p(
        "It works only until a set of that exercise is logged; after that it's greyed out. When you finish, any exercise without a logged set is marked as not done for you.",
      ),
      p(
        "Nothing is guessed: the workout records no sets for it, and your plan stays the same. In a Wing-It workout, and on an exercise you added, the same button reads **Remove** and takes the exercise out of the workout.",
      ),
    ],
    deepLinks: [],
    related: [
      "swap-an-exercise",
      "log-your-first-workout",
      "edit-a-finished-workout",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "add-an-exercise-to-a-workout",
    title: "Add an exercise to any workout",
    summary:
      "Add exercise puts an extra exercise into the workout you're doing, tagged Added, without changing your plan.",
    topic: "logging",
    questions: [
      "add an exercise to my workout",
      "do an extra exercise",
      "add something that isnt in my plan today",
      "add exercise to a planned workout",
    ],
    synonyms: ["extra exercise", "added", "bonus", "accessory"],
    body: [
      p(
        "**Add exercise** works in any workout, planned or Wing-It. Find it under the exercise card or in **All exercises**.",
      ),
      steps([
        "Tap **Add exercise**.",
        "Search, or pick a muscle group, then choose the exercise.",
        "Log its sets like any other.",
      ]),
      p(
        "In a planned workout the exercise is tagged **Added**. It belongs to that workout only: your plan stays the same, and next time it isn't there unless you add it again.",
      ),
      p(
        "Its sets count in the lift's history and records, but not toward its calls, which follow your plan.",
      ),
    ],
    deepLinks: [WORKOUT_LINK],
    related: ["swap-an-exercise", "wing-it-workouts", "move-between-exercises"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "edit-a-finished-workout",
    title: "Edit a finished workout",
    summary:
      "Open a finished workout in History and tap Edit workout to fix weights and reps, add a set you missed or correct an exercise.",
    topic: "logging",
    questions: [
      "edit a finished workout",
      "fix a workout after i finished it",
      "i forgot to log a set",
      "change reps on an old workout",
      "edit a past set",
    ],
    synonyms: [
      "edit workout",
      "change history",
      "typo",
      "forgot",
      "missing set",
    ],
    body: [
      p(
        "A finished workout can still be put right. Nothing changes until you save, and nothing is deleted.",
      ),
      steps([
        "Open **History** and choose the workout.",
        "Tap **Edit workout** (on iPhone, **Edit** at the top).",
        "Change weights or reps, add a set you missed, add an exercise, or correct an exercise logged under the wrong name.",
        "Save your changes.",
      ]),
      p(
        "Edit workout changes the record only: never your plan, and never the workout's date. Calls and records update straight away, because they're always worked out from your logged sets.",
      ),
      p(
        "A workout you never finished shows **Resume workout** in History instead.",
      ),
    ],
    deepLinks: [{ destination: "history" }],
    tour: "fix-logged-workout",
    related: [
      "correct-an-exercise",
      "history-week-and-calendar",
      "how-calls-work",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "wing-it-workouts",
    title: "Train without a plan: Wing-It",
    summary:
      "A Wing-It workout logs training that isn't on your plan: choose a gym, add exercises as you go and finish when you're done.",
    topic: "logging",
    questions: [
      "train without a plan",
      "log a workout that isnt in my plan",
      "what is wing it",
      "log a random workout",
    ],
    synonyms: ["wing it", "unplanned", "freestyle", "no plan", "ad hoc"],
    body: [
      p(
        "Start one from **Today** on any day, even when a workout is planned. While today's planned workout is waiting, the button is **Wing-It**, among the small actions under the workout card. Otherwise, such as with no plan, on a rest day, once the day's workout is finished or while a missed day waits for an answer, Today shows a Wing-It section with **Start Wing-It workout**.",
      ),
      steps([
        "Tap **Wing-It** or **Start Wing-It workout** on Today.",
        "Choose the gym you're at, when asked.",
        "Add each exercise as you get to it, and log its sets.",
        "Finish when you're done.",
      ]),
      p(
        "It's saved to History like any workout, and your plan stays exactly as it is. Its sets count in each lift's history and records, but Wing-It workouts don't feed the calls, which follow your plan's sessions.",
      ),
      p("With no plan at all, Wing-It is how you log."),
    ],
    deepLinks: [{ destination: "today" }],
    related: [
      "add-an-exercise-to-a-workout",
      "log-your-first-workout",
      "swap-or-skip-a-day",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "log-cardio",
    title: "Log cardio",
    summary:
      "Cardio you planned on a weekday of your block shows on Today, where you log its type and how long it took; it never gets a call.",
    topic: "logging",
    questions: [
      "log cardio",
      "record a run",
      "where do i add cardio",
      "track my bike ride",
    ],
    synonyms: ["conditioning", "treadmill", "duration", "walk", "swim"],
    body: [
      p(
        "Cardio is logged against your plan. First plan it: in **Plan**, add cardio to a weekday of your block, with its type and how long.",
      ),
      p(
        "On that day, **Today** shows it with a **Log** button. On a day with only cardio, the button is **Log cardio**, or, when more than one entry is waiting, **Log** followed by that entry's activity. Tap it, check the activity and the minutes, and tap **Save**. It's saved on that day and shows in History.",
      ),
      p(
        "Only cardio planned on a weekday of your active block can be logged, so with no plan, or on a day without planned cardio, there's nothing to log.",
      ),
      p(
        "Cardio is a record only: Overload doesn't make calls, trends or goals from it.",
      ),
    ],
    deepLinks: [{ destination: "today" }],
    related: [
      "wing-it-workouts",
      "build-a-block-on-the-web",
      "history-week-and-calendar",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
];
