/** Help topic "Plans and blocks" (spec §9), in display order. */
import type { HelpArticle } from "../types";
import { REVIEWED, callout, h, p, steps } from "./blocks";

export const PLANS_ARTICLES: readonly HelpArticle[] = [
  {
    id: "build-a-block-on-the-web",
    title: "Build a block on the web",
    summary:
      "On the website, Plan builds a block: its length and deload cadence, sessions on your training days, and each exercise's sets and reps.",
    topic: "plans",
    questions: [
      "how do i create a plan",
      "build a training block on the website",
      "make a new mesocycle",
      "set up my program",
    ],
    synonyms: ["create plan", "new block", "mesocycle", "split", "routine"],
    body: [
      p(
        "A block (sometimes called a mesocycle) is a run of weeks you train to one plan. You write it; Overload never makes one for you.",
      ),
      steps([
        "Open **Plan** and start a new block.",
        "Name it, and set its length in weeks, how often a deload week comes, and its start date.",
        "Add sessions and put each on a weekday.",
        "Add exercises to each session with their sets and a rep range, like 3 × 8–10, or a single target, like 3 × 10.",
        "Activate it when it's ready.",
      ]),
      p(
        "You can also plan cardio on a session. A draft stays off your schedule until you activate it, and activating asks before replacing the block you're training.",
      ),
    ],
    deepLinks: [{ destination: "plan" }],
    related: [
      "build-a-block-on-iphone",
      "edit-your-active-block",
      "plan-library",
      "fix-the-items-to-finish",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "build-a-block-on-iphone",
    title: "Build a block on iPhone",
    summary:
      "In Plan on iPhone you can build and edit a block: sessions on their days, exercises with sets and reps, planned cardio and the start date.",
    topic: "plans",
    questions: [
      "build a plan on my iphone",
      "create a block in the app",
      "edit my plan on my phone",
      "can i make a program on iphone",
    ],
    synonyms: ["plan builder", "new block", "phone"],
    body: [
      p(
        "The iPhone has the same plan builder as the website, with the same rules.",
      ),
      steps([
        "In **Plan**, create a block and give it a name, a length and a deload cadence.",
        "Add sessions and choose their days.",
        "Add exercises in your order, each with its sets and reps, and any planned cardio.",
        "Set the start date and activate it.",
      ]),
      p(
        "On a draft, putting a session on a day that's taken asks first: **Replace** moves the other session to Not on the schedule, and nothing is deleted.",
      ),
      p("Importing a plan you wrote is on the Overload website."),
    ],
    deepLinks: [{ destination: "plan" }],
    related: [
      "build-a-block-on-the-web",
      "edit-your-active-block",
      "fix-the-items-to-finish",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "edit-your-active-block",
    title: "Edit your active block (what's fixed and why)",
    summary:
      "You can change most of an active block, but its start date and training days stay fixed so the weeks you've trained stay true.",
    topic: "plans",
    questions: [
      "why cant i change the day of a session",
      "why is the start date locked",
      "edit my active plan",
      "change exercises in my current block",
    ],
    synonyms: ["locked", "fixed", "active block", "training days"],
    body: [
      p(
        "An active block drives Today and your schedule. Every logged workout is matched to its session and date, so moving a session's day or the block's start date would turn weeks you've trained into missed days.",
      ),
      callout(
        "The start date and training days are fixed while this block is active.",
        { lead: "Fixed while active." },
      ),
      h("What you can change"),
      p(
        "Exercises, sets and reps: a change applies from your next workout, and a workout already started keeps what it started with.",
      ),
      p(
        "A new session counts from today, and earlier weeks stay as they were. A session with logged workouts can't be removed.",
      ),
      p("To train on different days, make the change in a new block."),
    ],
    deepLinks: [{ destination: "plan" }],
    related: [
      "build-a-block-on-iphone",
      "build-a-block-on-the-web",
      "change-this-week",
      "missed-days",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "fix-the-items-to-finish",
    title: "Fix the items to finish",
    summary:
      "A draft lists what it still needs under To finish, and it can be activated once each item is fixed.",
    topic: "plans",
    questions: [
      "what does to finish mean",
      "why cant i activate my draft",
      "finish items before activating",
      "my block says items to finish",
    ],
    synonyms: ["draft", "activate", "incomplete", "missing"],
    body: [
      p(
        "Before a draft can be activated, it needs everything a schedule needs. Each missing piece is listed under **To finish**, and tapping it takes you to the fix.",
      ),
      p(
        "A draft needs a name and a start date, a length with its deload cadence inside it, at least a scheduled session, and an exercise in every scheduled session. An archived exercise, or sets and reps that aren't complete, also has to be fixed.",
      ),
      p("Activate says how many items are left until the list is empty."),
    ],
    deepLinks: [{ destination: "planLibrary" }],
    related: [
      "plan-library",
      "build-a-block-on-iphone",
      "edit-your-active-block",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "swap-or-skip-a-day",
    title: "Swap a day or skip a workout",
    summary:
      "From Today you can skip a workout ahead of time, train a later one today, or swap two days, and only this week changes.",
    topic: "plans",
    questions: [
      "swap today with another day",
      "skip a workout this week",
      "train tomorrows workout today",
      "move a workout to another day",
      "can i swap with a rest day",
    ],
    synonyms: [
      "swap day",
      "skip workout",
      "reschedule",
      "move workout",
      "rest day",
    ],
    body: [
      p(
        "Workouts sometimes need to move. Today lets you change **this week only**; your plan and next week stay as they are.",
      ),
      p("**Swap day** swaps two days of this week, including with a rest day."),
      p("**Skip workout** skips a planned workout ahead of time."),
      p(
        "On a rest day, Today offers a later workout from this week to train today.",
      ),
      p(
        "Each change asks first. The same choices are in **Plan → Change this week**.",
      ),
    ],
    deepLinks: [{ destination: "today" }],
    related: ["change-this-week", "missed-days", "wing-it-workouts"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "change-this-week",
    title: "Change this week from Plan",
    summary:
      "Plan → Change this week shows this week's days and lets you swap a day or skip a workout, for this week only.",
    topic: "plans",
    questions: [
      "change this week from plan",
      "where is change this week",
      "rearrange this weeks schedule",
      "adjust my week in plan",
    ],
    synonyms: ["schedule", "swap day", "reschedule", "this week"],
    body: [
      p(
        "**Change this week** in Plan makes the same schedule changes as Today, with the whole week in view.",
      ),
      steps([
        "Open **Plan** and tap **Change this week**.",
        "Choose a day, then swap it with another day or skip its workout.",
        "Confirm. Today and your schedule update straight away.",
      ]),
      p(
        "Only this week changes. Next week goes back to your plan, and nothing in your plan is edited.",
      ),
    ],
    deepLinks: [{ destination: "planChangeWeek" }],
    tour: "plan-week",
    related: ["swap-or-skip-a-day", "missed-days", "edit-your-active-block"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "missed-days",
    title: "Missed a day: log it late, shift or skip",
    summary:
      "When a planned workout went untrained, Today asks what happened: log it late, shift the rest of this week, or skip it.",
    topic: "plans",
    questions: [
      "i missed a workout yesterday",
      "what happens if i miss a day",
      "shift my week",
      "log a workout late",
      "skip a missed workout",
    ],
    synonyms: ["missed", "late", "shift", "behind", "yesterday"],
    body: [
      p(
        "If a day of your plan passed without its workout, Today asks what happened. You answer each missed day once.",
      ),
      p(
        "**Log it late** starts that workout for the day you missed, so it's recorded on its own date.",
      ),
      p(
        "**Shift** moves the rest of this week's workouts forward by a day. It applies to this week only; next week goes back to your plan's days.",
      ),
      p("**Skip** records that you didn't train it. Nothing else moves."),
      p(
        "Shifts never add up across weeks, and a day you've answered doesn't ask again.",
      ),
    ],
    deepLinks: [{ destination: "today" }],
    related: [
      "swap-or-skip-a-day",
      "change-this-week",
      "edit-your-active-block",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "plan-library",
    title: "Plan Library: drafts, earlier blocks and activating",
    summary:
      "Plan Library keeps your active block, drafts and archived blocks, and activating a draft asks before replacing the block you're training.",
    topic: "plans",
    questions: [
      "where are my old blocks",
      "activate a draft",
      "what is the plan library",
      "reuse an earlier block",
      "switch to a different plan",
    ],
    synonyms: ["library", "drafts", "archived", "previous plan", "duplicate"],
    body: [
      p(
        "**Plan Library** holds every block: the **active** one that drives Today, **drafts** that aren't on your schedule yet (yours, copies and blocks friends shared), and **archived** blocks you trained before.",
      ),
      steps([
        "To start a draft, open it and tap **Activate**, then choose its start date.",
        "If another block is active, Overload asks first: keep your current plan, or activate the new block. The current block moves to Archived.",
      ]),
      p(
        "An archived block is read-only, and its logged workouts stay in History. **Use again as a draft** copies it into a new draft, and **Duplicate** saves a copy of a block as a draft.",
      ),
    ],
    deepLinks: [{ destination: "planLibrary" }],
    related: [
      "build-a-block-on-the-web",
      "fix-the-items-to-finish",
      "open-a-shared-workout",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "import-a-plan",
    title: "Import a plan you wrote",
    summary:
      "On the Overload website, Import a plan reads a plan you wrote and turns it into a draft block for you to check before anything is saved.",
    topic: "plans",
    questions: [
      "import my existing program",
      "paste my plan from a spreadsheet",
      "upload a workout plan",
      "can i bring in a plan i already have",
    ],
    synonyms: ["import", "paste", "upload", "spreadsheet", "existing program"],
    body: [
      p(
        "If you already have a plan written down, you don't have to type it in again. On the Overload website, **Import a plan** in Plan reads it for you. It's part of Pro.",
      ),
      steps([
        "Paste the plan's text, or upload a file.",
        "Overload reads it and shows the sessions, exercises, sets and reps it found, each matched to an exercise in the library.",
        "Check it. Exercises it couldn't match, or wasn't sure about, are shown for you to choose.",
        "Save it. It arrives as a draft in Plan Library, and your current plan doesn't change.",
      ]),
      p(
        "It only reads what you wrote: it never adds an exercise, a set or a weight that isn't in your plan. If you don't see Import a plan, it isn't available on your account right now.",
      ),
    ],
    deepLinks: [{ destination: "planImport" }],
    related: ["plan-library", "build-a-block-on-the-web", "free-and-pro"],
    audience: "pro",
    lastReviewed: REVIEWED,
  },
  {
    id: "exercise-library",
    title: "Find an exercise or add your own",
    summary:
      "Plan → Exercises lists the exercise library with search and a muscle-group filter, and lets you add a custom exercise of your own.",
    topic: "plans",
    questions: [
      "find an exercise",
      "add a custom exercise",
      "my exercise isnt in the list",
      "search the exercise library",
      "favorite an exercise",
    ],
    synonyms: [
      "custom",
      "create exercise",
      "favorite",
      "muscle group",
      "archive exercise",
    ],
    body: [
      p(
        "Open **Plan → Exercises**. Search by name, or filter by muscle group. Mark the exercises you use as favorites to find them faster.",
      ),
      h("Add your own"),
      steps([
        "Tap add and name the exercise.",
        "Choose its muscle group and equipment. The equipment decides how it loads and whether its weight is kept per gym.",
        "Save it. It's yours alone, and you can use it in plans and workouts straight away.",
      ]),
      p(
        "Archiving a custom exercise hides it from the lists you pick from, but every workout you logged with it stays in History.",
      ),
    ],
    deepLinks: [{ destination: "exercises" }],
    related: [
      "where-did-exercises-and-gyms-go",
      "swap-an-exercise",
      "gym-specific-weights",
    ],
    audience: "all",
    lastReviewed: REVIEWED,
  },
  {
    id: "manage-gyms",
    title: "Add, rename or archive a gym",
    summary:
      "Plan → Gyms keeps the places you train, so workouts and machine weights are recorded at the right gym.",
    topic: "plans",
    questions: [
      "add a gym",
      "rename my gym",
      "delete a gym",
      "archive a gym i dont go to anymore",
    ],
    synonyms: ["rename", "archive", "home gym", "location"],
    body: [
      p(
        "Open **Plan → Gyms** to add a gym, rename one, or archive one you no longer use.",
      ),
      p(
        "You choose a gym when you start a workout. For machines and cables, the gym decides which weights Overload offers, because each gym is kept separately.",
      ),
      p(
        "Archiving takes a gym out of the list you pick from. Workouts logged there keep it, so History and records stay as they were; that's why gyms are archived rather than deleted.",
      ),
    ],
    deepLinks: [{ destination: "gyms" }],
    related: ["gym-specific-weights", "where-did-exercises-and-gyms-go"],
    audience: "all",
    lastReviewed: REVIEWED,
  },
];
