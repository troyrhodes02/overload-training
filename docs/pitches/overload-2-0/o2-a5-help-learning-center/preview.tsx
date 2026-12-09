// Overload 2.0 · A5 — UI preview: Help & Learning Center (self-contained).
// Inline Layered token values (packages/shared/src/design/tokens.ts and
// status-colors.ts) and mock data only; no app imports, no network.
//
// Frames, each labelled with its design.md section:
// - iPhone 390 × 844: HC1 Help home (light, dark), HC2 search with a best
//   match and with no results, HC3 topic, HC4 article (signed in, with the
//   lifter's own block and lift; and "Check your plan and access" with the
//   one unlinked billing sentence iPhone Help allows),
//   CX1 the recommendation sheet over the workout, CX2 the article inside the
//   sheet, CX3 a short contextual sheet (RIR), INV1 the 2.0 invitation on
//   Today (light, dark), TR1 a "What moved" coach mark on You's "?".
// - Web phone 390 × 844: HC1 in the app (tab bar, You selected) and PW1 the
//   public /help.
// - Web desktop 1440 × 900: HC5 three panes with an article (light, dark),
//   the home state, search, PW1 public /help with the contact card, PW2 a
//   public article, CX1 as a centred dialog over the workout, CX4 the Plan &
//   Billing Questions block.
//
// Decisions carried (spec.md Resolved Decisions): RD-A5-1 one shared
// catalogue; RD-A5-4 deterministic search; RD-A5-6 chips run a search;
// RD-A5-8 the sheet repeats the engine's evidence verbatim; RD-A5-9 the
// article opens inside the sheet in a workout; RD-A5-10 in-app web Help at
// /you/help, public at /help; RD-A5-14 the invitation above the block card;
// RD-A5-15 five tours; RD-A5-12 the invitation is once per account with no
// migration, offered until answered (Not now and ✕ record "skipped"); RD-A5-40
// its caption "We'll only ask once."; RD-A5-43 the two billing articles are
// web-only, so iPhone topic counts exclude them; RD-A5-47 rule counts in words
// from config ("twice in a row"); and OD-15 (a solid accent primary with no
// glow, halo or coloured shadow; a selected item is accentSoft plus accentEdge).
//
// Icons: Lucide glyphs stand in for the mapped SF Symbols on iPhone (icon map
// in packages/shared/src/design/icons.ts; A5 additions in spec §11).
//
// Excluded from type-checking, linting, formatting checks and the production
// build (docs/pitches/**/preview.*).
import { type CSSProperties, type ReactNode } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CirclePlay,
  CircleQuestionMark,
  CircleUserRound,
  Compass,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  NotebookPen,
  Play,
  RotateCcwClock,
  Search,
  Settings,
  Share2,
  Shield,
  Sparkles,
  SquarePen,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Tokens (Layered names; values from the shared token files)

const T = {
  light: {
    canvas: "#eef1f6",
    surface: "#ffffff",
    surfaceTop: "#ffffff",
    surfaceRaised: "#f4f6fa",
    surfaceInset: "#eceff4",
    surfaceStrong: "#e1e5ec",
    segmentSelected: "#ffffff",
    edge: "#0c122014",
    edgeStrong: "#0c12201f",
    cardRing: "#0c12201a",
    inputEdge: "#808999",
    text: "#0c1220",
    textSecondary: "#566074",
    scrim: "#0c122066",
    accent: "#0159fd",
    onAccent: "#ffffff",
    accentText: "#0050e0",
    accentSoft: "#0159fd14",
    accentEdge: "#0159fd80",
    attention: "#a15c00",
    destructiveText: "#b42318",
    deloadText: "#8a5a0b",
    deloadFill: "#fcf1da",
    deloadSegment: "#e0a33a",
    progressText: "#1a7349",
    progressFill: "#e3f3ea",
    recordText: "#0050e0",
    recordFill: "#0159fd14",
    glass: "#ffffffb8",
    glassSolid: "#ffffff",
    glassEdge: "#0c122017",
    scheme: "light",
  },
  dark: {
    canvas: "#090a0d",
    surface: "#14171d",
    surfaceTop: "#20242d",
    surfaceRaised: "#1f232b",
    surfaceInset: "#272c35",
    surfaceStrong: "#30353f",
    segmentSelected: "#30353f",
    edge: "#ffffff14",
    edgeStrong: "#ffffff21",
    cardRing: "#ffffff21",
    inputEdge: "#707989",
    text: "#f2f4f8",
    textSecondary: "#9aa3b2",
    scrim: "#000000a6",
    accent: "#1a66ff",
    onAccent: "#ffffff",
    accentText: "#6a9bff",
    accentSoft: "#1a66ff29",
    accentEdge: "#6a9bff8c",
    attention: "#e0a33a",
    destructiveText: "#f07478",
    deloadText: "#f2bf66",
    deloadFill: "#3a2c10",
    deloadSegment: "#e0a33a",
    progressText: "#73d9a6",
    progressFill: "#173226",
    recordText: "#6a9bff",
    recordFill: "#1a66ff29",
    glass: "#1c1f26b8",
    glassSolid: "#1c1f26",
    glassEdge: "#ffffff1a",
    scheme: "dark",
  },
};
type Th = { [K in keyof typeof T.light]: string };
const L = T.light;
const D = T.dark;

const FONT = "Geist, system-ui, -apple-system, sans-serif";
const NUM: CSSProperties = { fontVariantNumeric: "tabular-nums" };

// ---------------------------------------------------------------------------
// Type roles (design.md §4)

const ty = {
  title1: { fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em" },
  title2: { fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" },
  headline: { fontSize: 17, fontWeight: 600 },
  bodyStrong: { fontSize: 16, fontWeight: 600 },
  body: { fontSize: 16, fontWeight: 400, lineHeight: "24px" },
  callout: { fontSize: 15, fontWeight: 400 },
  caption: { fontSize: 13, fontWeight: 400 },
  label: {
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
  },
} satisfies Record<string, CSSProperties>;

const card = (t: Th): CSSProperties => ({
  background:
    t.scheme === "dark"
      ? `linear-gradient(180deg, ${t.surfaceTop}, ${t.surface} 96px)`
      : t.surface,
  borderRadius: 20,
  boxShadow: `0 0 0 1px ${t.cardRing}`,
});

// ---------------------------------------------------------------------------
// Mock catalogue: the A5 article list (spec §9), titles verbatim, so the topic
// counts below are the real counts. Minutes are reading-time estimates.

type TopicId =
  | "getting-started"
  | "logging"
  | "progress"
  | "plans"
  | "goals"
  | "sharing"
  | "account"
  | "privacy";

const TOPICS: {
  id: TopicId;
  title: string;
  icon: LucideIcon;
  blurb: string;
}[] = [
  {
    id: "getting-started",
    title: "Getting started",
    icon: CirclePlay,
    blurb: "What Overload does, and where everything lives in 2.0.",
  },
  {
    id: "logging",
    title: "Logging workouts",
    icon: NotebookPen,
    blurb: "Logging sets, fixing mistakes, and workouts without a plan.",
  },
  {
    id: "progress",
    title: "Progress and deloads",
    icon: TrendingUp,
    blurb:
      "How Overload makes its calls, and the weeks it lightens on purpose.",
  },
  {
    id: "plans",
    title: "Plans and blocks",
    icon: CalendarRange,
    blurb: "Building and changing your block, your week and your resources.",
  },
  {
    id: "goals",
    title: "Goals and records",
    icon: Target,
    blurb: "Goals, best sets and every lift's records.",
  },
  {
    id: "sharing",
    title: "Friends and sharing",
    icon: Users,
    blurb: "Friends, sharing a workout's structure, and progress cards.",
  },
  {
    id: "account",
    title: "Account and Pro",
    icon: CircleCheck,
    blurb: "Your account, your plan, and what's in Pro.",
  },
  {
    id: "privacy",
    title: "Privacy and data",
    icon: Shield,
    blurb: "Who can see what, and your data.",
  },
];

const ARTICLES: [string, TopicId, string, number, boolean?][] = [
  ["what-overload-does", "getting-started", "What Overload does", 2],
  [
    "whats-new-in-overload-2",
    "getting-started",
    "What's new in Overload 2.0",
    2,
  ],
  [
    "find-your-way-around",
    "getting-started",
    "Find your way around: the five tabs",
    1,
  ],
  [
    "where-did-exercises-and-gyms-go",
    "getting-started",
    "Where did Exercises and Gyms go?",
    1,
  ],
  [
    "where-did-my-settings-go",
    "getting-started",
    "Where did my settings go?",
    1,
  ],
  [
    "iphone-and-web",
    "getting-started",
    "Use Overload on iPhone and the web",
    2,
  ],
  ["log-your-first-workout", "logging", "Log your first workout", 2],
  ["what-is-rir", "logging", "What is RIR?", 1],
  ["step-sizes", "logging", "Why the + and − steps change by equipment", 1],
  ["move-between-exercises", "logging", "Move between exercises", 1],
  ["swap-an-exercise", "logging", "Swap an exercise before you log", 1],
  ["correct-an-exercise", "logging", "Correct an exercise after logging", 2],
  [
    "why-cant-i-swap-after-logging",
    "logging",
    "Why can't I swap after logging?",
    1,
  ],
  ["didnt-do-an-exercise", "logging", "Mark an exercise you didn't do", 1],
  [
    "add-an-exercise-to-a-workout",
    "logging",
    "Add an exercise to any workout",
    1,
  ],
  ["edit-a-finished-workout", "logging", "Edit a finished workout", 2],
  ["wing-it-workouts", "logging", "Train without a plan: Wing-It", 1],
  ["log-cardio", "logging", "Log cardio", 1],
  ["how-calls-work", "progress", "How progress, hold and deload work", 2, true],
  ["why-deload", "progress", "Why did Overload say Deload?", 2, true],
  [
    "hold-trend-flat",
    "progress",
    "What does “Hold — trend flat” mean?",
    2,
    true,
  ],
  ["planned-deload-weeks", "progress", "Planned deload weeks", 1],
  ["not-enough-history", "progress", "Why a lift has no call yet", 1],
  ["rir-and-calls", "progress", "How RIR can change a call", 2, true],
  ["how-e1rm-is-estimated", "progress", "How e1RM is estimated", 1, true],
  ["gym-specific-weights", "progress", "Gym-specific weights", 2],
  ["progress-spotlight", "progress", "The Progress Spotlight on Today", 1],
  ["build-a-block-on-the-web", "plans", "Build a block on the web", 2],
  ["build-a-block-on-iphone", "plans", "Build a block on iPhone", 2],
  [
    "edit-your-active-block",
    "plans",
    "Edit your active block (what's fixed and why)",
    2,
  ],
  ["fix-the-items-to-finish", "plans", "Fix the items to finish", 1],
  ["swap-or-skip-a-day", "plans", "Swap a day or skip a workout", 1],
  ["change-this-week", "plans", "Change this week from Plan", 1],
  ["missed-days", "plans", "Missed a day: log it late, shift or skip", 2],
  [
    "plan-library",
    "plans",
    "Plan Library: drafts, earlier blocks and activating",
    2,
  ],
  ["import-a-plan", "plans", "Import a plan you wrote", 2, true],
  ["exercise-library", "plans", "Find an exercise or add your own", 1],
  ["manage-gyms", "plans", "Add, rename or archive a gym", 1],
  ["set-a-goal", "goals", "Set a goal", 1],
  ["goal-progress", "goals", "How goal progress is worked out", 1],
  ["goal-reached", "goals", "When you reach a goal", 1],
  [
    "find-a-lifts-records-and-trend",
    "goals",
    "Find a lift's records and trend",
    2,
  ],
  ["new-best-set", "goals", "What counts as a new best set", 1],
  ["history-week-and-calendar", "goals", "Browse History by week or month", 1],
  ["add-friends", "sharing", "Find and add friends", 1],
  ["what-friends-can-see", "sharing", "What friends can see", 1],
  ["share-a-workout", "sharing", "Share a workout or a block", 2],
  [
    "open-a-shared-workout",
    "sharing",
    "Open a shared workout, link or code",
    1,
  ],
  ["make-a-progress-card", "sharing", "Make a progress card", 2],
  [
    "progress-card-from-a-new-best-set",
    "sharing",
    "Make a progress card from a new best set",
    1,
  ],
  ["block-someone", "sharing", "Remove a friend or block someone", 1],
  ["free-and-pro", "account", "What's free and what's in Pro", 2],
  ["check-your-plan", "account", "Check your plan and access", 1],
  [
    "back-to-free",
    "account",
    "What happens to my data if I go back to Free?",
    1,
  ],
  ["cancel-any-time", "account", "Can I cancel any time?", 1],
  [
    "subscribe-on-iphone",
    "account",
    "Why can't I subscribe in the iPhone app?",
    1,
  ],
  [
    "account-details",
    "account",
    "Change your name, username, email or time zone",
    1,
  ],
  ["reset-your-password", "account", "Reset your password", 1],
  ["send-feedback", "account", "Send feedback or ask a question", 1],
  ["profile-privacy", "privacy", "Who can find you and send you workouts", 1],
  [
    "what-overload-keeps",
    "privacy",
    "What Overload keeps, and who can see it",
    2,
  ],
  ["export-your-data", "privacy", "Export your data", 1],
  ["delete-your-account", "privacy", "Delete your account", 1],
];

// Web-only articles (spec RD-A5-43): absent from iPhone Help, search and counts.
const WEB_ONLY = new Set(["cancel-any-time", "subscribe-on-iphone"]);

const countIn = (topic: TopicId, platform: "web" | "ios" = "web") =>
  ARTICLES.filter(
    ([id, tp]) => tp === topic && (platform === "web" || !WEB_ONLY.has(id)),
  ).length;
const inTopic = (topic: TopicId) => ARTICLES.filter(([, tp]) => tp === topic);

const SUGGESTED = [
  "Why did it say deload?",
  "What is RIR?",
  "Change an exercise after logging",
  "Swap today with another day",
];

const TOURS: { title: string; meta: string; icon: LucideIcon }[] = [
  { title: "Your first workout", meta: "60 sec · replay any time", icon: Play },
  {
    title: "Fix a logged workout",
    meta: "45 sec · replay any time",
    icon: SquarePen,
  },
  {
    title: "Plan your week",
    meta: "45 sec · replay any time",
    icon: CalendarRange,
  },
  {
    title: "Share with a friend",
    meta: "40 sec · replay any time",
    icon: Users,
  },
];

// Rule numbers: from packages/shared/src/progression/config.ts in the app.
const DELOAD_SESSIONS = 2;
const INCREMENT = 5;
// timesInARow(PROGRESS_CONSECUTIVE_SESSIONS) and (DELOAD_CONSECUTIVE_SESSIONS):
// the count in words, so a rule sentence needs no typed number (RD-A5-47).
const PROGRESS_IN_A_ROW = "twice in a row";
const DELOAD_IN_A_ROW = "twice in a row";

// ---------------------------------------------------------------------------
// Small primitives (as in the A4 preview)

function Label({
  t,
  children,
  right,
  style,
}: {
  t: Th;
  children: ReactNode;
  right?: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        color: t.textSecondary,
        margin: "24px 4px 8px",
        ...ty.label,
        ...style,
      }}
    >
      <span>{children}</span>
      {right}
    </div>
  );
}

function Group({
  t,
  children,
  style,
}: {
  t: Th;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div style={{ ...card(t), overflow: "hidden", ...style }}>{children}</div>
  );
}

function IconTile({
  t,
  icon: Icon,
  size = 36,
}: {
  t: Th;
  icon: LucideIcon;
  size?: number;
}) {
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
        display: "grid",
        placeItems: "center",
        color: t.textSecondary,
        flex: "none",
      }}
    >
      <Icon size={18} strokeWidth={1.75} />
    </span>
  );
}

function Row(p: {
  t: Th;
  title: ReactNode;
  sub?: ReactNode;
  icon?: LucideIcon;
  chevron?: boolean;
  external?: boolean;
  first?: boolean;
  selected?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        minHeight: p.compact ? 48 : 56,
        padding: p.compact ? "8px 14px" : "10px 16px",
        position: "relative",
        background: p.selected ? p.t.accentSoft : undefined,
        boxShadow: p.selected ? `inset 0 0 0 1px ${p.t.accentEdge}` : undefined,
        borderRadius: p.selected ? 14 : undefined,
      }}
    >
      {!p.first && !p.selected && (
        <span
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            left: p.icon ? 64 : 16,
            height: 1,
            background: p.t.edge,
          }}
        />
      )}
      {p.icon && <IconTile t={p.t} icon={p.icon} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            ...ty.bodyStrong,
            fontWeight: p.compact ? 500 : 600,
            color: p.selected ? p.t.accentText : p.t.text,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: p.compact ? "nowrap" : undefined,
          }}
        >
          {p.title}
        </div>
        {p.sub && (
          <div
            style={{
              ...ty.caption,
              ...NUM,
              color: p.t.textSecondary,
              marginTop: 2,
            }}
          >
            {p.sub}
          </div>
        )}
      </div>
      {p.chevron && (
        <ChevronRight size={18} color={p.t.textSecondary} aria-hidden />
      )}
      {p.external && (
        <ArrowUpRight size={16} color={p.t.textSecondary} aria-hidden />
      )}
    </div>
  );
}

function Tag({
  t,
  tone,
  icon: Icon,
  children,
}: {
  t: Th;
  tone: "progress" | "deload" | "neutral";
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const map = {
    progress: [t.progressFill, t.progressText],
    deload: [t.deloadFill, t.deloadText],
    neutral: [t.surfaceInset, t.textSecondary],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        height: 26,
        padding: "0 10px",
        borderRadius: 999,
        background: bg,
        color: fg,
        fontSize: 13,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {Icon && <Icon size={14} strokeWidth={2.2} aria-hidden />}
      {children}
    </span>
  );
}

function Btn({
  t,
  kind = "primary",
  children,
  icon: Icon,
  full,
  size = "md",
}: {
  t: Th;
  kind?: "primary" | "secondary" | "tinted" | "quiet";
  children: ReactNode;
  icon?: LucideIcon;
  full?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const style: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: size === "lg" ? 56 : size === "sm" ? 40 : 44,
    padding: size === "sm" ? "0 14px" : "0 18px",
    borderRadius: 999,
    fontFamily: FONT,
    fontSize: size === "sm" ? 15 : 16,
    fontWeight: 600,
    border: "none",
    width: full ? "100%" : undefined,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };
  // OD-15: a solid fill, no glow, halo or coloured shadow.
  if (kind === "primary")
    Object.assign(style, { background: t.accent, color: t.onAccent });
  if (kind === "secondary")
    Object.assign(style, {
      background: "transparent",
      color: t.text,
      boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
    });
  if (kind === "tinted")
    Object.assign(style, {
      background: t.accentSoft,
      color: t.accentText,
      boxShadow: `inset 0 0 0 1px ${t.accentEdge}`,
    });
  if (kind === "quiet")
    Object.assign(style, {
      background: "transparent",
      color: t.textSecondary,
      padding: "0 8px",
    });
  return (
    <button type="button" style={style}>
      {Icon && <Icon size={size === "sm" ? 16 : 18} aria-hidden />}
      {children}
    </button>
  );
}

function Capsule({
  t,
  icon: Icon,
  label,
  size = 44,
}: {
  t: Th;
  icon: LucideIcon;
  label: string;
  size?: number;
}) {
  return (
    <span
      role="button"
      aria-label={label}
      style={{
        height: size,
        width: size,
        borderRadius: 999,
        display: "inline-grid",
        placeItems: "center",
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
        color: t.text,
        flex: "none",
      }}
    >
      <Icon size={size >= 44 ? 20 : 16} aria-hidden />
    </span>
  );
}

function SearchField({
  t,
  value,
  caret,
}: {
  t: Th;
  value?: string;
  caret?: boolean;
}) {
  return (
    <div
      role="search"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        height: 48,
        padding: "0 14px",
        borderRadius: 14,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${value ? t.accentEdge : t.edgeStrong}`,
        color: value ? t.text : t.textSecondary,
        ...ty.body,
      }}
    >
      <Search size={18} color={t.textSecondary} aria-hidden />
      <span style={{ flex: 1 }}>
        {value ?? "Search help or ask a question"}
        {caret && (
          <span
            style={{
              display: "inline-block",
              width: 2,
              height: 20,
              background: t.accent,
              verticalAlign: "middle",
              marginLeft: 1,
            }}
          />
        )}
      </span>
      {value && <X size={16} color={t.textSecondary} aria-label="Clear" />}
    </div>
  );
}

function Chip({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <span
      role="button"
      style={{
        display: "inline-flex",
        alignItems: "center",
        minHeight: 40,
        padding: "0 14px",
        borderRadius: 999,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        color: t.text,
        ...ty.callout,
      }}
    >
      {children}
    </span>
  );
}

function Chips({ t }: { t: Th }) {
  return (
    <div
      aria-label="Suggested questions"
      style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}
    >
      {SUGGESTED.map((q) => (
        <Chip key={q} t={t}>
          {q}
        </Chip>
      ))}
    </div>
  );
}

function Hl({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <mark
      style={{
        background: t.accentSoft,
        color: t.text,
        borderRadius: 4,
        padding: "0 3px",
      }}
    >
      {children}
    </mark>
  );
}

// ---------------------------------------------------------------------------
// Frames

function Caption({ children }: { children: ReactNode }) {
  return (
    <figcaption
      style={{
        fontFamily: FONT,
        fontSize: 13,
        fontWeight: 600,
        color: "#566074",
        margin: "0 0 8px 4px",
      }}
    >
      {children}
    </figcaption>
  );
}

const TABS: [string, LucideIcon][] = [
  ["Today", Sun],
  ["History", RotateCcwClock],
  ["Plan", CalendarRange],
  ["Goals", Target],
  ["You", CircleUserRound],
];

function TabBar({ t, active, web }: { t: Th; active: string; web?: boolean }) {
  return (
    <nav
      aria-label="Destinations"
      style={{
        position: "absolute",
        left: web ? 0 : 16,
        right: web ? 0 : 16,
        bottom: web ? 0 : 24,
        height: web ? 64 : 62,
        borderRadius: web ? 0 : 999,
        background: t.glass,
        backdropFilter: "blur(24px)",
        boxShadow: web ? `0 -1px 0 ${t.glassEdge}` : `0 0 0 1px ${t.glassEdge}`,
        display: "flex",
        alignItems: "center",
        padding: "0 6px",
        zIndex: 2,
      }}
    >
      {TABS.map(([name, Icon]) => {
        const on = name === active;
        return (
          <span
            key={name}
            style={{
              flex: 1,
              height: 50,
              borderRadius: 999,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              background: on && !web ? t.accentSoft : "transparent",
              color: on ? t.accentText : t.textSecondary,
              fontSize: 10,
              fontWeight: 600,
              position: "relative",
            }}
          >
            <Icon size={21} aria-hidden />
            {name}
          </span>
        );
      })}
    </nav>
  );
}

function StatusBar({ t }: { t: Th }) {
  return (
    <div
      style={{
        height: 47,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 32px",
        fontSize: 15,
        fontWeight: 600,
        color: t.text,
      }}
    >
      <span>9:41</span>
      <span style={{ letterSpacing: 2 }}>▮▮▮ ◔</span>
    </div>
  );
}

function Phone({
  t,
  label,
  tab,
  web,
  url,
  children,
  overlay,
}: {
  t: Th;
  label: string;
  tab?: string;
  web?: boolean;
  url?: string;
  children: ReactNode;
  overlay?: ReactNode;
}) {
  return (
    <figure style={{ margin: 0 }}>
      <Caption>{label}</Caption>
      <div
        style={{
          width: 390,
          height: 844,
          borderRadius: web ? 20 : 44,
          overflow: "hidden",
          position: "relative",
          background: t.canvas,
          color: t.text,
          fontFamily: FONT,
          colorScheme: t.scheme as "light" | "dark",
          boxShadow: "0 0 0 1px #0c12201f",
        }}
      >
        {web ? (
          <div
            style={{
              height: 44,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
              color: t.textSecondary,
              background: t.surfaceRaised,
            }}
          >
            {url ?? "overloadtraining.app/you/help"}
          </div>
        ) : (
          <StatusBar t={t} />
        )}
        <div
          style={{
            position: "absolute",
            top: web ? 44 : 47,
            left: 0,
            right: 0,
            bottom: 0,
            overflowY: "auto",
            padding: `0 16px ${tab ? 120 : 40}px`,
          }}
        >
          {children}
        </div>
        {tab && <TabBar t={t} active={tab} web={web} />}
        {overlay}
      </div>
    </figure>
  );
}

function NavBar({
  t,
  title,
  right,
}: {
  t: Th;
  title: string;
  right?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "56px 1fr 56px",
        alignItems: "center",
        height: 56,
        margin: "0 -4px 8px",
      }}
    >
      <Capsule t={t} icon={ChevronLeft} label="Back" />
      <span
        style={{
          ...ty.headline,
          textAlign: "center",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </span>
      <span style={{ justifySelf: "end" }}>{right}</span>
    </div>
  );
}

const SIDEBAR_SUB: Record<string, string[]> = {
  Plan: ["Plan library", "Exercises", "Gyms"],
  You: ["Profile", "Friends", "Shared"],
};

function Desktop({
  t,
  label,
  active,
  children,
  overlay,
}: {
  t: Th;
  label: string;
  /** A destination name, or "Help & guides" for the bottom item. */
  active: string;
  children: ReactNode;
  overlay?: ReactNode;
}) {
  return (
    <figure style={{ margin: 0 }}>
      <Caption>{label}</Caption>
      <div
        style={{
          width: 1440,
          height: 900,
          borderRadius: 14,
          overflow: "hidden",
          display: "flex",
          position: "relative",
          background: t.canvas,
          color: t.text,
          fontFamily: FONT,
          colorScheme: t.scheme as "light" | "dark",
          boxShadow: "0 0 0 1px #0c12201f",
        }}
      >
        <aside
          style={{
            width: 248,
            flex: "none",
            padding: "24px 14px",
            borderRight: `1px solid ${t.edge}`,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div style={{ ...ty.headline, padding: "0 10px 18px" }}>Overload</div>
          {TABS.map(([name, Icon]) => {
            const on = name === active;
            return (
              <div key={name}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    height: 40,
                    padding: "0 10px",
                    borderRadius: 10,
                    background: on ? t.accentSoft : "transparent",
                    boxShadow: on
                      ? `inset 0 0 0 1px ${t.accentEdge}`
                      : undefined,
                    color: on ? t.accentText : t.text,
                    fontWeight: on ? 600 : 500,
                    fontSize: 15,
                  }}
                >
                  <Icon size={18} aria-hidden />
                  {name}
                </div>
                {on &&
                  SIDEBAR_SUB[name]?.map((s) => (
                    <div
                      key={s}
                      style={{
                        height: 34,
                        display: "flex",
                        alignItems: "center",
                        paddingLeft: 38,
                        fontSize: 14,
                        color: t.textSecondary,
                      }}
                    >
                      {s}
                    </div>
                  ))}
              </div>
            );
          })}
          <div style={{ flex: 1 }} />
          {(
            [
              ["Help & guides", CircleQuestionMark],
              ["What's New", Sparkles],
            ] as [string, LucideIcon][]
          ).map(([name, Icon]) => {
            const on = name === active;
            return (
              <div
                key={name}
                aria-current={on ? "page" : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  height: 40,
                  padding: "0 10px",
                  borderRadius: 10,
                  fontSize: 14,
                  background: on ? t.accentSoft : "transparent",
                  boxShadow: on ? `inset 0 0 0 1px ${t.accentEdge}` : undefined,
                  color: on ? t.accentText : t.textSecondary,
                  fontWeight: on ? 600 : 500,
                }}
              >
                <Icon size={17} aria-hidden />
                {name}
              </div>
            );
          })}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 10px 0",
              marginTop: 8,
              borderTop: `1px solid ${t.edge}`,
              fontSize: 14,
            }}
          >
            <span
              aria-hidden
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                background: t.surfaceInset,
                display: "grid",
                placeItems: "center",
                color: t.textSecondary,
              }}
            >
              <CircleUserRound size={20} />
            </span>
            <span style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>Sam Rivera</div>
              <div style={{ ...ty.caption, color: t.textSecondary }}>
                @sam_lifts
              </div>
            </span>
            <Settings size={18} color={t.textSecondary} aria-label="Settings" />
          </div>
        </aside>
        <main style={{ flex: 1, overflowY: "auto", padding: "32px 32px 48px" }}>
          <div style={{ maxWidth: 1200, margin: "0 auto" }}>{children}</div>
        </main>
        {overlay}
      </div>
    </figure>
  );
}

// ---------------------------------------------------------------------------
// HC1 Help home (design.md §6)

function TourCard({
  t,
  tour,
  wide,
}: {
  t: Th;
  tour: (typeof TOURS)[number];
  wide?: boolean;
}) {
  const Icon = tour.icon;
  return (
    <div
      role="button"
      aria-label={`${tour.title}, ${tour.meta.split(" ·")[0]} tour, replay any time`}
      style={{
        ...card(t),
        width: wide ? undefined : 172,
        flex: "none",
        padding: 16,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        minHeight: 128,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 36,
          height: 36,
          borderRadius: 999,
          background: t.accent,
          color: t.onAccent,
          display: "grid",
          placeItems: "center",
        }}
      >
        <Icon size={17} fill={Icon === Play ? t.onAccent : "none"} />
      </span>
      <div>
        <div style={{ ...ty.bodyStrong, lineHeight: "21px" }}>{tour.title}</div>
        <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 4 }}>
          {tour.meta}
        </div>
      </div>
    </div>
  );
}

function ToursRow({ t }: { t: Th }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 10,
        overflowX: "hidden",
        margin: "0 -16px",
        padding: "0 16px",
      }}
    >
      {TOURS.map((tour) => (
        <TourCard key={tour.title} t={t} tour={tour} />
      ))}
    </div>
  );
}

function TopicGrid({
  t,
  cols = 2,
  platform = "web",
}: {
  t: Th;
  cols?: number;
  platform?: "web" | "ios";
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gap: 10,
      }}
    >
      {TOPICS.map((tp) => (
        <div
          key={tp.id}
          role="link"
          aria-label={`${tp.title}, ${countIn(tp.id, platform)} guides`}
          style={{
            ...card(t),
            padding: 14,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <IconTile t={t} icon={tp.icon} />
          <div>
            <div style={{ ...ty.bodyStrong }}>{tp.title}</div>
            <div
              style={{
                ...ty.caption,
                ...NUM,
                color: t.textSecondary,
                marginTop: 2,
              }}
            >
              {countIn(tp.id, platform)} articles
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function StillStuck({ t, email = true }: { t: Th; email?: boolean }) {
  return (
    <>
      <Label t={t}>Still stuck?</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={MessageSquare}
          title="Send feedback"
          sub="Ask us; a person reads every question"
          chevron
        />
        {email && <Row t={t} icon={Mail} title="Email support" external />}
      </Group>
      {email && (
        <div
          style={{
            ...ty.caption,
            color: t.textSecondary,
            textAlign: "center",
            marginTop: 8,
          }}
        >
          help@overloadtraining.app
        </div>
      )}
    </>
  );
}

function HelpHome({ t, web }: { t: Th; web?: boolean }) {
  return (
    <>
      <NavBar t={t} title="Help & guides" />
      <SearchField t={t} />
      <Chips t={t} />
      <Label t={t}>Guided tours</Label>
      <ToursRow t={t} />
      <Label t={t}>Topics</Label>
      <TopicGrid t={t} platform={web ? "web" : "ios"} />
      <StillStuck t={t} email={!web} />
    </>
  );
}

// ---------------------------------------------------------------------------
// HC2 Search (design.md §7)

function BestMatch({ t }: { t: Th }) {
  return (
    <div style={{ ...card(t), padding: 16 }}>
      <div style={{ ...ty.caption, fontWeight: 600, color: t.accentText }}>
        Logging workouts
      </div>
      <div style={{ ...ty.title2, margin: "4px 0 8px" }}>
        Correct an exercise after logging
      </div>
      <p
        style={{
          ...ty.callout,
          lineHeight: "23px",
          color: t.textSecondary,
          margin: 0,
        }}
      >
        Once a set is <Hl t={t}>logged</Hl>, Swap becomes Correct, the pencil.
        Your <Hl t={t}>logged</Hl> sets move to the <Hl t={t}>exercise</Hl> you
        pick. Weights, reps and times stay exactly as <Hl t={t}>logged</Hl>.
      </p>
      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        <Btn t={t} kind="tinted" size="sm" icon={BookOpen}>
          Read the guide
        </Btn>
        <Btn t={t} kind="secondary" size="sm" icon={ArrowUpRight}>
          Open your workout
        </Btn>
      </div>
    </div>
  );
}

function NotWhatYouNeed({ t }: { t: Th }) {
  return (
    <Group t={t} style={{ marginTop: 12 }}>
      <Row
        t={t}
        first
        icon={MessageSquare}
        title="Not what you need?"
        sub="Ask us; a person reads every question"
        chevron
      />
    </Group>
  );
}

function SearchResults({ t }: { t: Th }) {
  const more = [
    ["Swap an exercise before you log", "Logging workouts"],
    ["Edit a finished workout", "Logging workouts"],
    ["Why can't I swap after logging?", "Logging workouts"],
  ];
  return (
    <>
      <NavBar t={t} title="Help & guides" />
      <SearchField t={t} value="change exercise after logging" caret />
      <Label t={t}>Best match</Label>
      <BestMatch t={t} />
      <Label t={t}>More results</Label>
      <Group t={t}>
        {more.map(([title, topic], i) => (
          <Row
            key={title}
            t={t}
            first={i === 0}
            icon={FileText}
            title={title}
            sub={topic}
            chevron
          />
        ))}
      </Group>
      <NotWhatYouNeed t={t} />
    </>
  );
}

function NoResults({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Help & guides" />
      <SearchField t={t} value="kettlebell swing tempo" />
      <div aria-live="polite" style={{ margin: "28px 4px 4px" }}>
        <div style={{ ...ty.headline }}>
          No guides match “kettlebell swing tempo”.
        </div>
        <div style={{ ...ty.callout, color: t.textSecondary, marginTop: 6 }}>
          Try fewer words, or one of these:
        </div>
      </div>
      <Chips t={t} />
      <NotWhatYouNeed t={t} />
    </>
  );
}

// ---------------------------------------------------------------------------
// HC3 Topic (design.md §8)

function TopicScreen({ t }: { t: Th }) {
  const tp = TOPICS.find((x) => x.id === "progress")!;
  return (
    <>
      <NavBar t={t} title={tp.title} />
      <p
        style={{ ...ty.callout, color: t.textSecondary, margin: "0 4px 16px" }}
      >
        {tp.blurb}
      </p>
      <Group t={t}>
        {inTopic("progress").map(([id, , title, min, pro], i) => (
          <Row
            key={id}
            t={t}
            first={i === 0}
            icon={FileText}
            title={title}
            sub={pro ? `${min} min · Pro` : `${min} min`}
            chevron
          />
        ))}
      </Group>
    </>
  );
}

// ---------------------------------------------------------------------------
// HC4 Article (design.md §9)

function Steps({ t, items }: { t: Th; items: ReactNode[] }) {
  return (
    <ol style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>
      {items.map((it, i) => (
        <li
          key={i}
          style={{ display: "flex", gap: 12, marginBottom: 12, ...ty.body }}
        >
          <span
            aria-hidden
            style={{
              width: 26,
              height: 26,
              flex: "none",
              borderRadius: 999,
              background: t.surfaceRaised,
              boxShadow: `inset 0 0 0 1px ${t.edge}`,
              display: "grid",
              placeItems: "center",
              fontSize: 13,
              fontWeight: 600,
              ...NUM,
            }}
          >
            {i + 1}
          </span>
          <span style={{ color: t.text }}>{it}</span>
        </li>
      ))}
    </ol>
  );
}

function Callout({
  t,
  tag,
  children,
}: {
  t: Th;
  tag?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      role="note"
      style={{
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        borderRadius: 16,
        padding: 14,
        margin: "8px 0 16px",
      }}
    >
      {tag && <div style={{ marginBottom: 8 }}>{tag}</div>}
      <div
        style={{ ...ty.callout, lineHeight: "22px", color: t.textSecondary }}
      >
        {children}
      </div>
    </div>
  );
}

function DeloadArticle({
  t,
  personal,
  inSheet,
  publicPage,
}: {
  t: Th;
  personal?: boolean;
  inSheet?: boolean;
  publicPage?: boolean;
}) {
  return (
    <article>
      {(inSheet || publicPage) && (
        <div style={{ ...ty.caption, fontWeight: 600, color: t.accentText }}>
          Progress and deloads
        </div>
      )}
      <h1 style={{ ...ty.title1, margin: "4px 0 6px", lineHeight: "36px" }}>
        Why did Overload say Deload?
      </h1>
      <div style={{ ...ty.caption, color: t.textSecondary, marginBottom: 14 }}>
        2 min read · Updated for Overload 2.0 · Pro
      </div>
      <p style={{ ...ty.body, margin: "0 0 18px" }}>
        A <b>Deload</b> call means one lift has fallen short of its plan for a
        while. It is about that lift only, and it only suggests; your plan never
        changes on its own.
      </p>
      <h2 style={{ ...ty.headline, margin: "0 0 4px" }}>
        How the call is made
      </h2>
      <Steps
        t={t}
        items={[
          "Overload reads the sets you logged for the lift, at the gym you logged them.",
          <>
            If a set lands below the bottom of your planned rep range for{" "}
            <b>{DELOAD_SESSIONS} sessions running</b>, the call is Deload.
          </>,
          "Edit a past set and the call updates straight away.",
        ]}
      />
      <Callout
        t={t}
        tag={
          <Tag t={t} tone="deload">
            Deload
          </Tag>
        }
      >
        <b style={{ color: t.text }}>A planned deload week is different.</b>{" "}
        {personal
          ? "Every 6th week of Strength Block 2 lightens every lift."
          : "Every Nth week of your block, as you set it, lightens every lift."}{" "}
        During that week the per-lift calls pause.
      </Callout>
      {!inSheet && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Btn t={t} icon={ArrowUpRight}>
            {personal
              ? "See Overhead Press history"
              : "Open History → Exercises"}
          </Btn>
          {!publicPage && (
            <Btn t={t} kind="secondary" icon={Compass}>
              Take the 45-second tour
            </Btn>
          )}
        </div>
      )}
      <Label t={t}>Related</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={FileText}
          title="How progress, hold and deload work"
          sub="Help article · 2 min"
          chevron
        />
        <Row
          t={t}
          icon={FileText}
          title="Planned deload weeks"
          sub="Help article · 1 min"
          chevron
        />
      </Group>
      {!inSheet && (
        <div
          style={{
            ...ty.callout,
            color: t.accentText,
            fontWeight: 600,
            margin: "16px 4px 0",
          }}
        >
          {publicPage ? "Still stuck? Contact us ›" : "Still stuck? Ask us ›"}
        </div>
      )}
    </article>
  );
}

function ArticleScreen({ t }: { t: Th }) {
  return (
    <>
      <NavBar
        t={t}
        title="Progress and deloads"
        right={<Capsule t={t} icon={Share2} label="Share this guide" />}
      />
      <DeloadArticle t={t} personal />
    </>
  );
}

function IphoneBillingArticle({ t }: { t: Th }) {
  // "Check your plan and access" on iPhone (spec RD-A5-43): the two billing
  // articles ("Why can't I subscribe…", "Can I cancel…") are web-only, and the
  // only billing words iPhone Help shows are the 21j sentence, unlinked.
  return (
    <>
      <NavBar
        t={t}
        title="Account and Pro"
        right={<Capsule t={t} icon={Share2} label="Share this guide" />}
      />
      <h1 style={{ ...ty.title1, margin: "4px 0 6px", lineHeight: "36px" }}>
        Check your plan and access
      </h1>
      <div style={{ ...ty.caption, color: t.textSecondary, marginBottom: 14 }}>
        1 min read · Updated for Overload 2.0
      </div>
      <p style={{ ...ty.body, margin: "0 0 14px" }}>
        Settings → Plan & access shows your plan and what it includes, on Free
        or Pro.
      </p>
      <p style={{ ...ty.body, margin: "0 0 14px" }}>
        Everything you log stays yours on either plan: your history, goals and
        export are never locked.
      </p>
      <p style={{ ...ty.body, margin: "0 0 14px", color: t.textSecondary }}>
        Plans and billing are managed on the Overload website.
      </p>
      <Btn t={t} icon={ArrowUpRight}>
        Open Plan & access
      </Btn>
      <Label t={t}>Related</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={FileText}
          title="What's free and what's in Pro"
          sub="Help article · 2 min"
          chevron
        />
        <Row
          t={t}
          icon={FileText}
          title="What happens to my data if I go back to Free?"
          sub="Help article · 1 min"
          chevron
        />
      </Group>
    </>
  );
}

// ---------------------------------------------------------------------------
// CX1–CX3 Contextual help (design.md §12)

function WorkoutBehind({ t }: { t: Th }) {
  return (
    <div style={{ opacity: 1 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "56px 1fr auto",
          alignItems: "center",
          height: 56,
        }}
      >
        <Capsule t={t} icon={ChevronLeft} label="Back" />
        <div style={{ textAlign: "center" }}>
          <div style={{ ...ty.headline }}>Upper B</div>
          <div style={{ ...ty.caption, color: t.textSecondary }}>
            Northside Strength · 6:04 PM
          </div>
        </div>
        <span
          style={{
            height: 44,
            padding: "0 16px",
            borderRadius: 999,
            display: "grid",
            placeItems: "center",
            background: t.surfaceRaised,
            color: t.accentText,
            fontWeight: 600,
          }}
        >
          Finish
        </span>
      </div>
      <div
        style={{
          ...ty.label,
          color: t.textSecondary,
          margin: "8px 4px 10px",
        }}
      >
        Exercise 1 of 4
      </div>
      <div style={{ ...card(t), padding: 16 }}>
        <div style={{ ...ty.title2 }}>Barbell Bench Press</div>
        <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 2 }}>
          Target 3 × 6–8
        </div>
        <div
          style={{
            marginTop: 14,
            padding: 12,
            borderRadius: 16,
            background: t.surfaceRaised,
            boxShadow: `inset 0 0 0 1px ${t.edge}`,
            position: "relative",
          }}
        >
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Tag t={t} tone="progress" icon={TrendingUp}>
              Progress
            </Tag>
            <span style={{ ...ty.bodyStrong }}>Try 185 lb today (+5 lb)</span>
          </div>
          <div
            style={{
              ...ty.caption,
              color: t.textSecondary,
              marginTop: 8,
              paddingRight: 36,
            }}
          >
            8 reps on every set, 2 sessions running at Northside Strength
          </div>
          <span
            aria-label="Why this call?"
            style={{
              position: "absolute",
              right: 4,
              bottom: 4,
              width: 44,
              height: 44,
              display: "grid",
              placeItems: "center",
              color: t.textSecondary,
            }}
          >
            <CircleQuestionMark size={20} />
          </span>
        </div>
      </div>
    </div>
  );
}

function Sheet({
  t,
  children,
  top = 380,
}: {
  t: Th;
  children: ReactNode;
  top?: number;
}) {
  return (
    <>
      <div
        aria-hidden
        style={{ position: "absolute", inset: 0, background: t.scrim }}
      />
      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          top,
          background: t.glassSolid,
          borderRadius: "28px 28px 0 0",
          boxShadow: `0 -1px 0 ${t.glassEdge}`,
          padding: "10px 20px 28px",
          overflowY: "auto",
          zIndex: 3,
        }}
      >
        <div
          aria-hidden
          style={{
            width: 40,
            height: 5,
            borderRadius: 3,
            background: t.surfaceStrong,
            margin: "0 auto 12px",
          }}
        />
        {children}
      </div>
    </>
  );
}

function SheetTitle({
  t,
  title,
  back,
}: {
  t: Th;
  title?: string;
  back?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        marginBottom: 12,
      }}
    >
      {back && <Capsule t={t} icon={ChevronLeft} label="Back" size={36} />}
      <div style={{ flex: 1, ...ty.title2 }}>{title}</div>
      <Capsule t={t} icon={X} label="Close" size={36} />
    </div>
  );
}

function RecommendationSheet({ t }: { t: Th }) {
  return (
    <Sheet t={t}>
      <SheetTitle t={t} title={`Why +${INCREMENT} lb today?`} />
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <Tag t={t} tone="progress" icon={TrendingUp}>
          Progress
        </Tag>
        <span style={{ ...ty.bodyStrong }}>Try 185 lb today (+5 lb)</span>
      </div>
      <p style={{ ...ty.body, margin: "12px 0 4px" }}>
        Your plan says 6–8 reps.{" "}
        <b>8 reps on every set, 2 sessions running at Northside Strength.</b>{" "}
        Reaching the top of your planned range {PROGRESS_IN_A_ROW} is the signal
        to add weight.
      </p>
      <Steps
        t={t}
        items={[
          "Log what you actually do. If 185 is too heavy, type the weight you used.",
          "The next call updates from your logged sets. Nothing changes your plan for you.",
        ]}
      />
      <Group t={t} style={{ margin: "4px 0 16px" }}>
        <Row
          t={t}
          first
          icon={BookOpen}
          title="How progress, hold and deload work"
          sub="Help article · 2 min"
          chevron
        />
      </Group>
      <Btn t={t} full size="lg">
        Back to the set
      </Btn>
    </Sheet>
  );
}

function ArticleInSheet({ t }: { t: Th }) {
  return (
    <Sheet t={t} top={90}>
      <SheetTitle t={t} back />
      <DeloadArticle t={t} personal inSheet />
      <div style={{ height: 12 }} />
      <Btn t={t} full size="lg">
        Back to the set
      </Btn>
    </Sheet>
  );
}

function RirSheet({ t }: { t: Th }) {
  return (
    <Sheet t={t} top={470}>
      <SheetTitle t={t} title="What is RIR?" />
      <p style={{ ...ty.body, margin: "0 0 6px" }}>
        RIR is reps in reserve: how many more reps you could have done with good
        form when you stopped. It is optional.
      </p>
      <Steps
        t={t}
        items={[
          "0 means you couldn't have done another rep.",
          "Leave it blank and nothing is assumed.",
        ]}
      />
      <Btn t={t} kind="tinted" full icon={BookOpen}>
        Read the full guide
      </Btn>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// INV1 Today with the 2.0 invitation (design.md §14)

function Invitation({ t }: { t: Th }) {
  return (
    <div style={{ ...card(t), padding: 16, display: "flex", gap: 12 }}>
      <IconTile t={t} icon={Sparkles} />
      <div style={{ flex: 1 }}>
        <div style={{ ...ty.headline }}>Overload 2.0 is here</div>
        <div style={{ ...ty.callout, color: t.textSecondary, marginTop: 4 }}>
          See what moved in 60 seconds. We'll only ask once.
        </div>
        <div
          style={{
            display: "flex",
            gap: 4,
            marginTop: 14,
            alignItems: "center",
          }}
        >
          <Btn t={t} kind="tinted" size="sm" icon={Play}>
            Take the tour
          </Btn>
          <Btn t={t} kind="quiet" size="sm">
            Not now
          </Btn>
        </div>
      </div>
      <X size={18} color={t.textSecondary} aria-label="Dismiss" />
    </div>
  );
}

function BlockCard({ t }: { t: Th }) {
  const days = [
    ["Mon", "7", "Upper B", true],
    ["Tue", "8", "Lower B"],
    ["Wed", "9", "Rest"],
    ["Thu", "10", "Upper A"],
    ["Fri", "11", "Lower A"],
    ["Sat", "12", "Rest"],
    ["Sun", "13", "Rest"],
  ] as const;
  return (
    <div style={{ ...card(t), padding: 16, marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span style={{ ...ty.label, color: t.text }}>Strength Block 2</span>
        <span style={{ ...ty.callout, color: t.accentText, fontWeight: 600 }}>
          Week 4 of 6
        </span>
      </div>
      <div style={{ display: "flex", gap: 2, marginTop: 12 }}>
        {days.map(([wd, d, n, today]) => (
          <div
            key={wd}
            style={{
              flex: 1,
              textAlign: "center",
              padding: "6px 0",
              borderRadius: 12,
              background: today ? t.accent : "transparent",
              color: today
                ? t.onAccent
                : n === "Rest"
                  ? t.textSecondary
                  : t.text,
            }}
          >
            <div style={{ fontSize: 12 }}>{wd}</div>
            <div style={{ fontSize: 20, fontWeight: 600, ...NUM }}>{d}</div>
            <div style={{ fontSize: 10.5 }}>{n}</div>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginTop: 14,
        }}
      >
        <div style={{ display: "flex", gap: 4 }}>
          {[1, 2, 3, 4, 5, 6].map((w) => (
            <span
              key={w}
              style={{
                width: 22,
                height: 5,
                borderRadius: 3,
                background:
                  w === 6
                    ? t.deloadSegment
                    : w <= 4
                      ? t.accent
                      : t.surfaceStrong,
                opacity: w < 4 ? 0.55 : 1,
              }}
            />
          ))}
        </div>
        <Tag t={t} tone="deload">
          Deload
        </Tag>
        <span style={{ ...ty.caption, color: t.textSecondary }}>
          Week 6 · Mon, Dec 21
        </span>
      </div>
    </div>
  );
}

function TodayInvite({ t }: { t: Th }) {
  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          margin: "10px 0 6px",
          color: t.textSecondary,
          ...ty.callout,
        }}
      >
        <span
          aria-hidden
          style={{
            width: 18,
            height: 18,
            borderRadius: 4,
            background: t.accent,
            transform: "skewX(-18deg)",
          }}
        />
        Monday, December 7
      </div>
      <div style={{ ...ty.title2, fontWeight: 500, marginBottom: 14 }}>
        Good evening, Sam.{" "}
        <span style={{ color: t.textSecondary }}>Upper B is up.</span>
      </div>
      <Invitation t={t} />
      <BlockCard t={t} />
      <div style={{ ...card(t), padding: 16, marginTop: 12 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            color: t.accentText,
            ...ty.callout,
            fontWeight: 600,
          }}
        >
          <MapPin size={16} aria-hidden /> Northside Strength
        </div>
        <div style={{ ...ty.title1, marginTop: 4 }}>Upper B</div>
        <div style={{ ...ty.caption, color: t.textSecondary }}>
          4 exercises · last trained Mon, Nov 30
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// TR1 A tour step (design.md §13)

function YouRootWithCoach({ t }: { t: Th }) {
  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          margin: "8px 0 16px",
        }}
      >
        <span style={{ ...ty.headline }}>@sam_lifts</span>
        <span style={{ display: "flex", gap: 8 }}>
          <span
            style={{
              borderRadius: 999,
              boxShadow: `0 0 0 3px ${t.accent}`,
            }}
          >
            <Capsule t={t} icon={CircleQuestionMark} label="Help & guides" />
          </span>
          <Capsule t={t} icon={Settings} label="Settings" />
        </span>
      </div>
      <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
        <span
          aria-hidden
          style={{
            width: 88,
            height: 88,
            borderRadius: 999,
            background: t.surfaceInset,
            display: "grid",
            placeItems: "center",
            color: t.textSecondary,
          }}
        >
          <CircleUserRound size={40} />
        </span>
        <div>
          <div style={{ ...ty.title2 }}>Sam Rivera</div>
          <div style={{ ...ty.caption, color: t.textSecondary }}>
            @sam_lifts · Private profile
          </div>
        </div>
      </div>
    </>
  );
}

function CoachMark({ t }: { t: Th }) {
  return (
    <>
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          background: t.scrim,
          zIndex: 3,
          clipPath:
            "polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, 272px 52px, 272px 104px, 324px 104px, 324px 52px, 272px 52px)",
        }}
      />
      <div
        role="dialog"
        aria-label="Tour step 6 of 6"
        style={{
          position: "absolute",
          top: 120,
          left: 24,
          right: 24,
          zIndex: 4,
          background: t.glassSolid,
          borderRadius: 20,
          boxShadow: `0 0 0 1px ${t.glassEdge}`,
          padding: 18,
        }}
      >
        <div style={{ ...ty.caption, color: t.textSecondary, ...NUM }}>
          What moved in Overload 2.0 · 6 of 6
        </div>
        <div style={{ ...ty.headline, margin: "6px 0" }}>Help & guides</div>
        <div style={{ ...ty.callout, lineHeight: "22px" }}>
          The ? opens Help & guides: search in your own words, short guides, and
          these tours any time.
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 14,
          }}
        >
          <Btn t={t} kind="quiet" size="sm">
            Back
          </Btn>
          <Btn t={t} size="sm">
            Done
          </Btn>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// HC5 Desktop (design.md §10)

function DesktopTitle({ t }: { t: Th }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
        marginBottom: 20,
      }}
    >
      <h1 style={{ ...ty.title1, margin: 0 }}>Help & guides</h1>
      <div style={{ width: 440 }}>
        <SearchField t={t} />
      </div>
    </div>
  );
}

function TopicPane({ t, selected }: { t: Th; selected?: TopicId }) {
  return (
    <Group t={t} style={{ width: 240, flex: "none", padding: 6 }}>
      {TOPICS.map((tp, i) => (
        <Row
          key={tp.id}
          t={t}
          compact
          first={i === 0}
          selected={tp.id === selected}
          icon={tp.icon}
          title={tp.title}
        />
      ))}
    </Group>
  );
}

function ArticlePane({
  t,
  topic,
  selected,
}: {
  t: Th;
  topic: TopicId;
  selected?: string;
}) {
  return (
    <Group t={t} style={{ width: 300, flex: "none", padding: 6 }}>
      {inTopic(topic).map(([id, , title], i) => (
        <Row
          key={id}
          t={t}
          compact
          first={i === 0}
          selected={id === selected}
          icon={FileText}
          title={title}
          chevron
        />
      ))}
    </Group>
  );
}

function ReadingPane({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <div style={{ ...card(t), flex: 1, padding: "24px 28px", minWidth: 0 }}>
      <div style={{ maxWidth: 680 }}>{children}</div>
    </div>
  );
}

function DesktopHelpArticle({ t }: { t: Th }) {
  return (
    <>
      <DesktopTitle t={t} />
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        <TopicPane t={t} selected="progress" />
        <ArticlePane t={t} topic="progress" selected="why-deload" />
        <ReadingPane t={t}>
          <DeloadArticle t={t} personal inSheet={false} publicPage={false} />
        </ReadingPane>
      </div>
    </>
  );
}

function DesktopHelpHome({ t }: { t: Th }) {
  return (
    <>
      <DesktopTitle t={t} />
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        <TopicPane t={t} />
        <div style={{ width: 300, flex: "none" }}>
          <Label t={t} style={{ marginTop: 0 }}>
            Suggested
          </Label>
          <Group t={t} style={{ padding: 6 }}>
            {[
              "Why did Overload say Deload?",
              "What is RIR?",
              "Correct an exercise after logging",
              "Swap a day or skip a workout",
            ].map((title, i) => (
              <Row
                key={title}
                t={t}
                compact
                first={i === 0}
                icon={FileText}
                title={title}
                chevron
              />
            ))}
          </Group>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Label t={t} style={{ marginTop: 0 }}>
            Guided tours
          </Label>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 10,
            }}
          >
            {TOURS.map((tour) => (
              <TourCard key={tour.title} t={t} tour={tour} wide />
            ))}
          </div>
          <StillStuck t={t} email={false} />
        </div>
      </div>
    </>
  );
}

function DesktopSearch({ t }: { t: Th }) {
  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
          marginBottom: 20,
        }}
      >
        <h1 style={{ ...ty.title1, margin: 0 }}>Help & guides</h1>
        <div style={{ width: 440 }}>
          <SearchField t={t} value="why did it say deload" caret />
        </div>
      </div>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        <TopicPane t={t} />
        <div style={{ width: 300, flex: "none" }}>
          <Label t={t} style={{ marginTop: 0 }}>
            Best match
          </Label>
          <Group t={t} style={{ padding: 6 }}>
            <Row
              t={t}
              compact
              first
              selected
              icon={FileText}
              title="Why did Overload say Deload?"
            />
          </Group>
          <Label t={t}>More results</Label>
          <Group t={t} style={{ padding: 6 }}>
            {[
              "Planned deload weeks",
              "How progress, hold and deload work",
              "What does “Hold — trend flat” mean?",
            ].map((title, i) => (
              <Row
                key={title}
                t={t}
                compact
                first={i === 0}
                icon={FileText}
                title={title}
                chevron
              />
            ))}
          </Group>
        </div>
        <ReadingPane t={t}>
          <DeloadArticle t={t} personal />
        </ReadingPane>
      </div>
    </>
  );
}

function DesktopDialogOverWorkout({ t }: { t: Th }) {
  return (
    <>
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          background: t.scrim,
          zIndex: 3,
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: "absolute",
          zIndex: 4,
          top: 140,
          left: "calc(50% - 156px)",
          width: 560,
          background: t.glassSolid,
          borderRadius: 24,
          boxShadow: `0 0 0 1px ${t.glassEdge}`,
          padding: 24,
        }}
      >
        <SheetTitle t={t} title="Why Deload?" />
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <Tag t={t} tone="deload" icon={TrendingDown}>
            Deload
          </Tag>
          <span style={{ ...ty.bodyStrong }}>Lower the weight today</span>
        </div>
        <p style={{ ...ty.body, margin: "12px 0 4px" }}>
          Your plan says 8–10 reps.{" "}
          <b>A set below 8 reps, 2 sessions running at Northside Strength.</b>{" "}
          Falling below the bottom of your planned range {DELOAD_IN_A_ROW} is
          the signal to back off this lift.
        </p>
        <Steps
          t={t}
          items={[
            "Log what you actually do. The call is a suggestion; your plan doesn't change.",
            "A planned deload week is different: it lightens every lift on a schedule.",
          ]}
        />
        <Group t={t} style={{ margin: "4px 0 16px" }}>
          <Row
            t={t}
            first
            icon={BookOpen}
            title="Why did Overload say Deload?"
            sub="Help article · 2 min"
            chevron
          />
        </Group>
        <Btn t={t} full size="lg">
          Back to the set
        </Btn>
      </div>
    </>
  );
}

function DesktopWorkoutBehind({ t }: { t: Th }) {
  return (
    <div style={{ display: "flex", gap: 24 }}>
      <Group t={t} style={{ width: 300, padding: 6 }}>
        {[
          "Leverage Chest Press",
          "Barbell Bench Press",
          "Seated Cable Rows",
          "Side Lateral Raise",
        ].map((n, i) => (
          <Row
            key={n}
            t={t}
            compact
            first={i === 0}
            selected={i === 0}
            title={n}
          />
        ))}
      </Group>
      <div style={{ flex: 1 }}>
        <h1 style={{ ...ty.title1, margin: "0 0 12px" }}>Upper B</h1>
        <div style={{ ...card(t), padding: 20 }}>
          <div style={{ ...ty.title2 }}>Leverage Chest Press</div>
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 16,
              background: t.surfaceRaised,
              display: "flex",
              gap: 10,
              alignItems: "center",
            }}
          >
            <Tag t={t} tone="deload" icon={TrendingDown}>
              Deload
            </Tag>
            <span style={{ ...ty.bodyStrong, flex: 1 }}>
              Lower the weight today
            </span>
            <CircleQuestionMark size={20} color={t.textSecondary} />
          </div>
        </div>
      </div>
    </div>
  );
}

function BillingQuestions({ t }: { t: Th }) {
  const qs = [
    "What happens to my data if I go back to Free?",
    "Can I cancel any time?",
    "Why can't I subscribe in the iPhone app?",
  ];
  return (
    <>
      <h1 style={{ ...ty.title1, margin: "0 0 20px" }}>Plan & Billing</h1>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        <div
          style={{ flex: 1, display: "flex", flexDirection: "column", gap: 16 }}
        >
          <div style={{ ...card(t), padding: 20 }}>
            <div style={{ ...ty.label, color: t.textSecondary }}>Your plan</div>
            <div style={{ ...ty.title2, marginTop: 6 }}>
              Pro — trial · 9 days left
            </div>
            <div
              style={{ ...ty.callout, color: t.textSecondary, marginTop: 6 }}
            >
              (A4's plan card and Subscribe controls, unchanged.)
            </div>
          </div>
          <div style={{ ...card(t), padding: "16px 20px 8px" }}>
            <div style={{ ...ty.headline, marginBottom: 4 }}>Questions</div>
            {qs.map((q, i) => (
              <div
                key={q}
                style={{
                  borderTop: `1px solid ${t.edge}`,
                  padding: "14px 0",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    ...ty.body,
                  }}
                >
                  {q}
                  <ChevronDown
                    size={18}
                    color={t.textSecondary}
                    style={{
                      transform: i === 0 ? "rotate(180deg)" : undefined,
                    }}
                    aria-hidden
                  />
                </div>
                {i === 0 && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ ...ty.callout, color: t.textSecondary }}>
                      Nothing you logged is deleted or locked. Your history,
                      goals and export stay; only Pro's calls and trends stop
                      showing.
                    </div>
                    <div
                      style={{
                        ...ty.callout,
                        color: t.accentText,
                        fontWeight: 600,
                        marginTop: 8,
                      }}
                    >
                      Read the guide ›
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div
          style={{
            width: 360,
            ...card(t),
            padding: 20,
            color: t.textSecondary,
          }}
        >
          (A4's Pro adds / Free always includes cards, unchanged.)
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// PW1–PW2 Public help (design.md §11)

function PublicFrame({
  t,
  label,
  width,
  url,
  children,
}: {
  t: Th;
  label: string;
  width: number;
  url: string;
  children: ReactNode;
}) {
  const phone = width < 768;
  return (
    <figure style={{ margin: 0 }}>
      <Caption>{label}</Caption>
      <div
        style={{
          width,
          height: phone ? 844 : 900,
          borderRadius: phone ? 20 : 14,
          overflow: "hidden",
          background: t.canvas,
          color: t.text,
          fontFamily: FONT,
          colorScheme: t.scheme as "light" | "dark",
          boxShadow: "0 0 0 1px #0c12201f",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            height: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            color: t.textSecondary,
            background: t.surfaceRaised,
          }}
        >
          {url}
        </div>
        <header
          style={{
            height: 56,
            display: "flex",
            alignItems: "center",
            gap: 20,
            padding: "0 24px",
            borderBottom: `1px solid ${t.edge}`,
          }}
        >
          <span style={{ ...ty.headline }}>Overload</span>
          {!phone &&
            ["Home", "Pricing", "Changelog"].map((l) => (
              <span key={l} style={{ ...ty.callout, color: t.textSecondary }}>
                {l}
              </span>
            ))}
          <span style={{ flex: 1 }} />
          <Btn t={t} kind="secondary" size="sm">
            Sign in
          </Btn>
        </header>
        <div
          style={{ flex: 1, overflowY: "auto", padding: phone ? 16 : "32px 0" }}
        >
          <div style={{ maxWidth: 960, margin: "0 auto" }}>{children}</div>
        </div>
      </div>
    </figure>
  );
}

function ContactCard({ t }: { t: Th }) {
  return (
    <div id="contact" style={{ ...card(t), padding: 20, maxWidth: 520 }}>
      <div style={{ ...ty.headline }}>Get help</div>
      <div
        style={{ ...ty.callout, color: t.textSecondary, margin: "6px 0 10px" }}
      >
        Email the person who runs Overload and they'll get back to you.
      </div>
      <div style={{ ...ty.body, marginBottom: 12 }}>
        help@overloadtraining.app
      </div>
      <Btn t={t} full icon={Mail}>
        Email support
      </Btn>
      <div
        style={{
          ...ty.caption,
          color: t.textSecondary,
          textAlign: "center",
          marginTop: 12,
        }}
      >
        Privacy Policy
      </div>
    </div>
  );
}

function PublicHelp({ t, phone }: { t: Th; phone?: boolean }) {
  return (
    <>
      <h1 style={{ ...ty.title1, margin: "0 0 16px" }}>Help & guides</h1>
      <SearchField t={t} />
      <Chips t={t} />
      <Label t={t}>Topics</Label>
      <TopicGrid t={t} cols={phone ? 2 : 4} />
      <Label t={t}>Contact</Label>
      <ContactCard t={t} />
    </>
  );
}

function PublicArticle({ t }: { t: Th }) {
  return (
    <div style={{ maxWidth: 680 }}>
      <div style={{ ...ty.callout, color: t.textSecondary, marginBottom: 12 }}>
        Help & guides › Progress and deloads
      </div>
      <DeloadArticle t={t} publicPage />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Layout

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section style={{ marginBottom: 64 }}>
      <h2
        style={{
          fontFamily: FONT,
          fontSize: 20,
          fontWeight: 700,
          color: "#0c1220",
          margin: "0 0 4px",
        }}
      >
        {title}
      </h2>
      {note && (
        <p
          style={{
            fontFamily: FONT,
            fontSize: 14,
            color: "#566074",
            margin: "0 0 16px",
            maxWidth: 900,
          }}
        >
          {note}
        </p>
      )}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 32,
          alignItems: "flex-start",
        }}
      >
        {children}
      </div>
    </section>
  );
}

export default function A5HelpLearningCenterPreview() {
  return (
    <main style={{ padding: 40, background: "#f7f8fa", minHeight: "100vh" }}>
      <h1
        style={{
          fontFamily: FONT,
          fontSize: 28,
          fontWeight: 700,
          margin: "0 0 32px",
          color: "#0c1220",
        }}
      >
        Overload 2.0 · A5 Help & Learning Center
      </h1>

      <Section
        title="Help & guides · iPhone"
        note="HC1 home (p3h-help-*): search, suggested questions, Guided tours, the eight topics with their real iPhone counts (Account and Pro 6: two billing articles are web-only), and Still stuck? (Send feedback, Email support when configured). HC2 search (p3h-helpSearch-*) and no results. HC3 topic."
      >
        <Phone t={L} label="HC1 Help home · light" tab="You">
          <HelpHome t={L} />
        </Phone>
        <Phone t={D} label="HC1 Help home · dark" tab="You">
          <HelpHome t={D} />
        </Phone>
        <Phone t={D} label="HC2 Search · best match · dark" tab="You">
          <SearchResults t={D} />
        </Phone>
        <Phone t={L} label="HC2 No results · light" tab="You">
          <NoResults t={L} />
        </Phone>
        <Phone t={L} label="HC3 Topic · light" tab="You">
          <TopicScreen t={L} />
        </Phone>
      </Section>

      <Section
        title="Articles · iPhone"
        note="HC4 (p3h-article-*): the answer first, numbered steps with the rule number from config, the callout with the lifter's own block, the deep link for the lift opened in context, the tour, Related. No glow (OD-15). On iPhone, Account and Pro has no billing article: 'Check your plan and access' carries only the unlinked sentence 'Plans and billing are managed on the Overload website.' (21j RD-15, OD-11, RD-A5-43)."
      >
        <Phone t={D} label="HC4 Article · signed in · dark" tab="You">
          <ArticleScreen t={D} />
        </Phone>
        <Phone t={L} label="HC4 Article · signed in · light" tab="You">
          <ArticleScreen t={L} />
        </Phone>
        <Phone t={L} label="HC4 Check your plan and access · iPhone" tab="You">
          <IphoneBillingArticle t={L} />
        </Phone>
      </Section>

      <Section
        title="Contextual help · iPhone"
        note="CX1 (p3t-workoutHelp-*): the call's tag, action and evidence verbatim, the rule from config, and the article inside the same sheet (CX2): the sheet never leaves the workout, so the article's deep link and tour are hidden there. CX3 a short sheet (RIR)."
      >
        <Phone
          t={D}
          label="CX1 Recommendation sheet · dark"
          overlay={<RecommendationSheet t={D} />}
        >
          <WorkoutBehind t={D} />
        </Phone>
        <Phone
          t={L}
          label="CX1 Recommendation sheet · light"
          overlay={<RecommendationSheet t={L} />}
        >
          <WorkoutBehind t={L} />
        </Phone>
        <Phone
          t={L}
          label="CX2 The article inside the sheet"
          overlay={<ArticleInSheet t={L} />}
        >
          <WorkoutBehind t={L} />
        </Phone>
        <Phone t={D} label="CX3 RIR help · dark" overlay={<RirSheet t={D} />}>
          <WorkoutBehind t={D} />
        </Phone>
      </Section>

      <Section
        title="The 2.0 invitation and tours · iPhone"
        note="INV1 (p3h-invite-*): once per account until answered (RD-A5-12), above the block card; showing it spends nothing; Take the tour, Not now and ✕ end it (Not now and ✕ record the tour outcome 'skipped'). Never while a workout is in progress, a tour is due or running, or a What's New dialog is waiting. Caption 'We'll only ask once.' (RD-A5-40). TR1: a 'What moved in Overload 2.0' coach mark on You's '?'."
      >
        <Phone t={D} label="INV1 Today with the invitation · dark" tab="Today">
          <TodayInvite t={D} />
        </Phone>
        <Phone t={L} label="INV1 Today with the invitation · light" tab="Today">
          <TodayInvite t={L} />
        </Phone>
        <Phone
          t={D}
          label="TR1 What moved · step 6 on You's ? · dark"
          tab="You"
          overlay={<CoachMark t={D} />}
        >
          <YouRootWithCoach t={D} />
        </Phone>
      </Section>

      <Section
        title="Help · phone web"
        note="In the app at /you/help under the five-tab bar (You selected); the public /help in the public frame with the contact card at the bottom."
      >
        <Phone t={L} label="HC1 /you/help · phone web · light" tab="You" web>
          <HelpHome t={L} web />
        </Phone>
        <PublicFrame
          t={D}
          label="PW1 /help · phone · dark"
          width={390}
          url="overloadtraining.app/help"
        >
          <PublicHelp t={D} phone />
        </PublicFrame>
      </Section>

      <Section
        title="Help · desktop"
        note="HC5 (p3w-dHelp-*): topics | articles | reading pane, Help & guides active in the sidebar; the home state (nothing chosen) and search are designed from the board."
      >
        <Desktop t={D} label="HC5 Article · 1440 · dark" active="Help & guides">
          <DesktopHelpArticle t={D} />
        </Desktop>
        <Desktop
          t={L}
          label="HC5 Article · 1440 · light"
          active="Help & guides"
        >
          <DesktopHelpArticle t={L} />
        </Desktop>
        <Desktop t={L} label="HC5 Home · 1440 · light" active="Help & guides">
          <DesktopHelpHome t={L} />
        </Desktop>
        <Desktop t={D} label="HC5 Search · 1440 · dark" active="Help & guides">
          <DesktopSearch t={D} />
        </Desktop>
      </Section>

      <Section
        title="Public web · desktop"
        note="PW1 /help with the contact card (the shipped /support card; /support redirects here) and PW2 an article with general words, no personal facts and no tour."
      >
        <PublicFrame
          t={L}
          label="PW1 /help · 1440 · light"
          width={1440}
          url="overloadtraining.app/help"
        >
          <PublicHelp t={L} />
        </PublicFrame>
        <PublicFrame
          t={D}
          label="PW2 /help/why-deload · 1440 · dark"
          width={1440}
          url="overloadtraining.app/help/why-deload"
        >
          <PublicArticle t={D} />
        </PublicFrame>
      </Section>

      <Section
        title="Contextual help and Questions · desktop"
        note="CX1 as a centred dialog (560) over the workout at ≥768; CX4 the Plan & Billing Questions block (p3e-dBilling-*) that A4 deferred."
      >
        <Desktop
          t={L}
          label="CX1 Workout help dialog · 1440 · light"
          active="Today"
          overlay={<DesktopDialogOverWorkout t={L} />}
        >
          <DesktopWorkoutBehind t={L} />
        </Desktop>
        <Desktop
          t={D}
          label="CX4 Plan & Billing Questions · 1440 · dark"
          active="You"
        >
          <BillingQuestions t={D} />
        </Desktop>
      </Section>
    </main>
  );
}
