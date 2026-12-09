/**
 * The eight Help topics, in the architecture's order (Overload 2.0 A5, design
 * §5, spec §7.2; phase-3-architecture §8). The blurb is the topic page's one
 * line; the icon comes from the shared map.
 */
import type { IconConcept } from "../design/icons";
import type { HelpTopicId } from "./types";

export type HelpTopic = {
  readonly id: HelpTopicId;
  readonly title: string;
  readonly icon: IconConcept;
  readonly blurb: string;
};

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: "getting-started",
    title: "Getting started",
    icon: "topicGettingStarted",
    blurb: "What Overload does, and where everything lives in 2.0.",
  },
  {
    id: "logging",
    title: "Logging workouts",
    icon: "topicLogging",
    blurb: "Logging sets, fixing mistakes, and workouts without a plan.",
  },
  {
    id: "progress",
    title: "Progress and deloads",
    icon: "topicProgress",
    blurb:
      "How Overload makes its calls, and the weeks it lightens on purpose.",
  },
  {
    id: "plans",
    title: "Plans and blocks",
    icon: "topicPlans",
    blurb: "Building and changing your block, your week and your resources.",
  },
  {
    id: "goals",
    title: "Goals and records",
    icon: "topicGoals",
    blurb: "Goals, best sets and every lift's records.",
  },
  {
    id: "sharing",
    title: "Friends and sharing",
    icon: "topicSharing",
    blurb: "Friends, sharing a workout's structure, and progress cards.",
  },
  {
    id: "account",
    title: "Account and Pro",
    icon: "topicAccount",
    blurb: "Your account, your plan, and what's in Pro.",
  },
  {
    id: "privacy",
    title: "Privacy and data",
    icon: "topicPrivacy",
    blurb: "Who can see what, and your data.",
  },
];

/** The topic with `id`, or null. */
export function helpTopic(id: string): HelpTopic | null {
  return HELP_TOPICS.find((t) => t.id === id) ?? null;
}
