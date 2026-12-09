import {
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  ChevronRight,
  CircleCheck,
  CirclePlay,
  CircleQuestionMark,
  Compass,
  FileText,
  Mail,
  MessageSquare,
  NotebookPen,
  Play,
  Search,
  Share2,
  Shield,
  Sparkles,
  SquarePen,
  Target,
  TrendingUp,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { IconConcept } from "@overload/shared/design/icons";
import type { HelpTopicId } from "@overload/shared/help/types";

/**
 * The Help screens' icons, by their concept in the shared icon map (Overload
 * 2.0 A5 spec §11.3; design.md §4): one concept, one Lucide icon. A test
 * checks each entry against the map's Lucide name, so Help never draws an
 * icon outside it.
 */
export const HELP_ICONS = {
  help: CircleQuestionMark,
  search: Search,
  close: X,
  /** A row that opens an article (the sheet's article row and Related). */
  disclosure: ChevronRight,
  share: Share2,
  feedback: MessageSquare,
  email: Mail,
  helpArticle: FileText,
  openInApp: ArrowUpRight,
  readGuide: BookOpen,
  topicGettingStarted: CirclePlay,
  topicLogging: NotebookPen,
  topicProgress: TrendingUp,
  topicPlans: CalendarRange,
  topicGoals: Target,
  topicSharing: Users,
  topicAccount: CircleCheck,
  topicPrivacy: Shield,
  // The guided tours' discs and the article's Take the tour (A5 PR 5).
  tour: Compass,
  start: Play,
  tourFixWorkout: SquarePen,
  whatsNew: Sparkles,
} as const satisfies Partial<Record<IconConcept, LucideIcon>>;

export type HelpIconConcept = keyof typeof HELP_ICONS;

/** A topic's icon (its concept comes from the shared topic list). */
export const TOPIC_ICONS: Record<HelpTopicId, LucideIcon> = {
  "getting-started": HELP_ICONS.topicGettingStarted,
  logging: HELP_ICONS.topicLogging,
  progress: HELP_ICONS.topicProgress,
  plans: HELP_ICONS.topicPlans,
  goals: HELP_ICONS.topicGoals,
  sharing: HELP_ICONS.topicSharing,
  account: HELP_ICONS.topicAccount,
  privacy: HELP_ICONS.topicPrivacy,
};
