// Overload 2.0 · A4b — UI preview: Native Plan Builder on iPhone
// (self-contained). Inline Layered token values (packages/shared/src/design/
// tokens.ts, status-colors.ts and the native segmentSelected) and mock data
// only; no app imports, no network. iPhone frames at 390 × 844, each labelled:
// P1 (Plan tab with Edit block; the New block empty state), L1, N1 (initial and
// filled), B1 (draft and active, light and dark, both row menus), D1 (draft
// with the start-date sheet; active), C1 (draft and active), the scheduled-day
// conflict on a draft (Replace alert) and on the active block (refusal
// banner), S1 (normal and reorder, light and dark, archived slot, planned
// cardio), X1 (add; replace confirmation), E1 (add with the number pad, edit
// on the active block, validation), PC1, dark N1, X1 and E1 (design.md §15),
// and the edge states (an empty new draft, a save error that keeps typed
// values, long block and session names). Long screens scroll inside their
// frame.
//
// Decisions carried: RD-2 (nothing replaces silently: a draft asks, naming
// both sessions; the active block refuses), RD-10 (no start date in N1; D1
// offers no date, today and six more days), RD-11 (forms are root-stack modals
// with header Cancel and Save; short choices are action sheets and system
// alerts), RD-12 (removing a session or an exercise is authoring, never red;
// only Archive draft uses the destructive text), RD-13 ("block" and
// "session"), RD-15 (new map entries moreActions, moveUp, moveDown, add), and
// OD-15 (the primary is a solid accent fill with no glow or coloured shadow;
// a selected item is accentSoft plus accentEdge; a disabled filled button is
// surfaceInset with textSecondary).
//
// Icons: Lucide glyphs stand in for the mapped SF Symbols — moreActions
// CircleEllipsis → ellipsis.circle, moveUp ChevronUp → chevron.up, moveDown
// ChevronDown → chevron.down, add Plus → plus, edit SquarePen →
// square.and.pencil, addExercise CirclePlus → plus.circle, planLibrary
// Library → books.vertical, private Lock → lock, share Share2 →
// square.and.arrow.up, search, exercises, gyms, swapDay and the five tabs.
// Shipped primitives keep their own system glyphs: the row and back chevrons,
// star.fill (ExerciseChoiceList) and exclamationmark.triangle / info.circle
// (Banner).
//
// Excluded from type-checking, linting, formatting checks and the production
// build (docs/pitches/**/preview.*).
import { Children, useState, type CSSProperties, type ReactNode } from "react";
import {
  BuildingComplex,
  CalendarRange,
  CalendarSync,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleEllipsis,
  CirclePlus,
  CircleUserRound,
  Dumbbell,
  Info,
  Library,
  Lock,
  Plus,
  RotateCcwClock,
  Search,
  Share2,
  SquarePen,
  Star,
  Sun,
  Target,
  TriangleAlert,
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
    deloadSegment: "#d99a2b",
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
    deloadSegment: "#d99a2b",
    glass: "#1c1f26b8",
    glassSolid: "#1c1f26",
    glassEdge: "#ffffff1a",
    scheme: "dark",
  },
};
type Th = { [K in keyof typeof T.light]: string };

const FONT = "Geist, system-ui, -apple-system, sans-serif";

// ---------------------------------------------------------------------------
// Shared words (design.md and spec.md §9.3; PLAN_LIBRARY_COPY for the notes)

const STATE_NOTE = {
  draft: "Draft · not on your schedule until you activate it.",
  active: "Active · this block drives Today and your schedule.",
};
const LOCK_LINE =
  "Active · the start date and training days are fixed. Make those changes in a new block.";
const ACTIVE_DAY_TAKEN =
  "Thursday already has Pull Day 1. This block is active, so its sessions can't move off their days. Choose a free day or Not on the schedule.";
const ADD_ON_ACTIVE = "It counts from today. Earlier weeks stay as they were.";
const NEXT_WORKOUT =
  "Applies from your next workout. A workout already started keeps what it started with.";
const DRAFT_FOOTNOTE =
  "A draft can be saved incomplete. It won't activate until its checklist is clear.";
const SAVE_FAILED = "Couldn't save. Your entries are still here.";
const CARDIO_FOOTNOTE =
  "Changes the plan only. Cardio you've logged stays as recorded.";
const STARTS = [
  "Today",
  "Tomorrow",
  "Thu, Dec 10",
  "Fri, Dec 11",
  "Sat, Dec 12",
  "Sun, Dec 13",
  "Mon, Dec 14",
];

// ---------------------------------------------------------------------------
// Mock data (today is Tuesday, December 8)

type DayData = {
  d: string;
  day: string;
  session?: { name: string; n: number; archived?: number };
  cardio?: string;
};
type BlockData = {
  name: string;
  status: "draft" | "active";
  meta: string[];
  issues: string[];
  week: DayData[];
  unscheduled: { name: string; n: number }[];
  empty?: boolean;
};

const REST = (d: string, day: string, cardio?: string): DayData => ({
  d,
  day,
  cardio,
});

const DRAFT: BlockData = {
  name: "Strength Block 3",
  status: "draft",
  meta: [
    "No start date yet",
    "5 weeks · deload every 5 weeks",
    "Custom · 5 workouts",
  ],
  issues: [
    "Lower B (Fri) has no exercises.",
    "Wide-Grip Lat Pulldown in Pull Day 1 is archived. Replace or remove it.",
  ],
  week: [
    { d: "MON", day: "Monday", session: { name: "Upper A", n: 5 } },
    { d: "TUE", day: "Tuesday", session: { name: "Lower A", n: 4 } },
    REST("WED", "Wednesday", "Incline Walk · 25 min"),
    {
      d: "THU",
      day: "Thursday",
      session: { name: "Pull Day 1", n: 4, archived: 1 },
      cardio: "Bike · 20 min",
    },
    { d: "FRI", day: "Friday", session: { name: "Lower B", n: 0 } },
    REST("SAT", "Saturday"),
    REST("SUN", "Sunday"),
  ],
  unscheduled: [{ name: "Arms (extra)", n: 3 }],
};

const ACTIVE: BlockData = {
  name: "Strength Block 2",
  status: "active",
  meta: [
    "Mon, Nov 16 – Sun, Dec 27",
    "6 weeks · deload every 6 weeks",
    "Custom · 4 workouts",
  ],
  issues: [],
  week: [
    { d: "MON", day: "Monday", session: { name: "Upper A", n: 4 } },
    { d: "TUE", day: "Tuesday", session: { name: "Lower A", n: 4 } },
    REST("WED", "Wednesday", "Incline Walk · 25 min"),
    {
      d: "THU",
      day: "Thursday",
      session: { name: "Pull Day 1", n: 4 },
      cardio: "Bike · 20 min",
    },
    { d: "FRI", day: "Friday", session: { name: "Lower B", n: 3 } },
    REST("SAT", "Saturday"),
    REST("SUN", "Sunday"),
  ],
  unscheduled: [],
};

const EMPTY: BlockData = {
  name: "Upper / Lower",
  status: "draft",
  meta: [
    "No start date yet",
    "5 weeks · deload every 5 weeks",
    "Custom · 0 workouts",
  ],
  issues: ["Put at least one session on the schedule."],
  week: [
    REST("MON", "Monday"),
    REST("TUE", "Tuesday"),
    REST("WED", "Wednesday"),
    REST("THU", "Thursday"),
    REST("FRI", "Friday"),
    REST("SAT", "Saturday"),
    REST("SUN", "Sunday"),
  ],
  unscheduled: [],
  empty: true,
};

const LONG_SESSION =
  "Upper A · Heavy Horizontal Press and Vertical Pull Emphasis";
const LONG: BlockData = {
  name: "Strength Block 3 · Hypertrophy Accumulation, Winter Phase",
  status: "draft",
  meta: [
    "No start date yet",
    "6 weeks · deload every 6 weeks",
    "Custom · 4 workouts",
  ],
  issues: [`${LONG_SESSION} (Mon) has no exercises.`],
  week: [
    { d: "MON", day: "Monday", session: { name: LONG_SESSION, n: 0 } },
    {
      d: "TUE",
      day: "Tuesday",
      session: {
        name: "Lower A · Squat Pattern, Single-Leg Work and Calves",
        n: 5,
      },
    },
    REST("WED", "Wednesday"),
    { d: "THU", day: "Thursday", session: { name: "Pull Day 1", n: 4 } },
    { d: "FRI", day: "Friday", session: { name: "Lower B", n: 4 } },
    REST("SAT", "Saturday"),
    REST("SUN", "Sunday"),
  ],
  unscheduled: [],
};

type Slot = {
  id: string;
  name: string;
  meta: string;
  rx: string;
  archived?: boolean;
};
const PULL_DAY: { name: string; day: string; cardio?: string; slots: Slot[] } =
  {
    name: "Pull Day 1",
    day: "Thursday",
    cardio: "Bike · 20 min",
    slots: [
      {
        id: "dl",
        name: "Barbell Deadlift",
        meta: "Lower Back · Barbell",
        rx: "3 sets · 5 reps",
      },
      {
        id: "lp",
        name: "Wide-Grip Lat Pulldown",
        meta: "Lats · Cable",
        rx: "3 sets · 10–12 reps",
        archived: true,
      },
      {
        id: "row",
        name: "Bent Over Barbell Row",
        meta: "Middle Back · Barbell",
        rx: "4 sets · 6–8 reps",
      },
      {
        id: "curl",
        name: "Barbell Curl",
        meta: "Biceps · Barbell",
        rx: "3 sets · 10–12 reps",
      },
    ],
  };
const LONG_DAY: typeof PULL_DAY = {
  name: LONG_SESSION,
  day: "Monday",
  slots: [
    {
      id: "a",
      name: "Smith Machine Close-Grip Bench Press",
      meta: "Triceps · Machine",
      rx: "4 sets · 6–8 reps",
    },
    {
      id: "b",
      name: "Close-Grip Front Lat Pulldown",
      meta: "Lats · Cable",
      rx: "3 sets · 10–12 reps",
    },
    {
      id: "c",
      name: "Incline Dumbbell Press",
      meta: "Chest · Dumbbell",
      rx: "3 sets · 8–12 reps",
    },
  ],
};

const PICKER: [string, string, boolean, boolean][] = [
  // name, muscle · equipment, favourite, already in this session
  ["Barbell Curl", "Biceps · Barbell", false, true],
  ["Barbell Deadlift", "Lower Back · Barbell", false, true],
  ["Bent Over Barbell Row", "Middle Back · Barbell", false, true],
  ["Cable Crossover", "Chest · Cable", false, false],
  ["Close-Grip Front Lat Pulldown", "Lats · Cable", false, false],
  ["Hammer Curls", "Biceps · Dumbbell", true, false],
  ["One-Arm Dumbbell Row", "Middle Back · Dumbbell", true, false],
  ["Pullups", "Lats · Body Only", false, false],
  ["Seated Cable Rows", "Middle Back · Cable", true, false],
];

const CARDIO_SUGGESTIONS = [
  "Incline Walk",
  "Treadmill",
  "Stair Climber",
  "Bike",
  "Elliptical",
  "Rowing",
  "Outdoor Walk",
];

const countLabel = (n: number) =>
  n === 0 ? "No exercises" : `${n} ${n === 1 ? "exercise" : "exercises"}`;

// ---------------------------------------------------------------------------
// Primitives (mirroring apps/mobile/src/ui)

const card = (t: Th): CSSProperties => ({
  background:
    t.scheme === "dark"
      ? `linear-gradient(180deg, ${t.surfaceTop}, ${t.surface} 96px)`
      : t.surface,
  borderRadius: 20,
  boxShadow: `0 0 0 1px ${t.cardRing}`,
});
const secondary = (t: Th): CSSProperties => ({
  fontSize: 14,
  lineHeight: "20px",
  color: t.textSecondary,
});
const labelStyle = (t: Th): CSSProperties => ({
  fontSize: 12,
  lineHeight: "16px",
  fontWeight: 500,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: t.textSecondary,
});
const capsule = (t: Th, labelled = false): CSSProperties => ({
  height: 44,
  minWidth: 44,
  padding: labelled ? "0 14px" : 0,
  borderRadius: 999,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  background: t.glass,
  boxShadow: `0 0 0 1px ${t.glassEdge}`,
  color: t.accentText,
  fontSize: 15,
  fontWeight: 600,
  whiteSpace: "nowrap",
});

function Phone(p: {
  t: Th;
  name: string;
  caption?: ReactNode;
  tabs?: boolean;
  /** A root-stack modal: the sheet's header (Cancel · title · Save). */
  sheet?: ReactNode;
  overlay?: ReactNode;
  children: ReactNode;
}) {
  const { t } = p;
  const body = (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
        paddingBottom: p.tabs ? 112 : 40,
      }}
    >
      {p.children}
    </div>
  );
  return (
    <figure
      style={{
        margin: 0,
        width: 390,
        display: "grid",
        gap: 10,
        alignContent: "start",
      }}
    >
      <div
        style={{
          position: "relative",
          width: 390,
          height: 844,
          borderRadius: 44,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          background: p.sheet
            ? `linear-gradient(${t.scrim}, ${t.scrim}), ${t.surfaceStrong}`
            : t.canvas,
          color: t.text,
          fontFamily: FONT,
          boxShadow: `0 0 0 1px ${t.edgeStrong}`,
        }}
      >
        <div
          style={{
            height: 54,
            flex: "none",
            display: "flex",
            alignItems: "center",
            padding: "0 36px",
            fontSize: 16,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          9:41
        </div>
        {p.sheet ? (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              marginTop: 8,
              borderRadius: "24px 24px 0 0",
              background: t.canvas,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            {p.sheet}
            {body}
          </div>
        ) : (
          body
        )}
        {p.tabs ? <TabBar t={t} /> : null}
        {p.overlay}
      </div>
      <figcaption
        style={{
          fontSize: 13,
          lineHeight: "19px",
          color: T.light.textSecondary,
        }}
      >
        <strong style={{ color: T.light.text }}>{p.name}</strong>
        {p.caption ? <> — {p.caption}</> : null}
      </figcaption>
    </figure>
  );
}

const TABS: [string, LucideIcon][] = [
  ["Today", Sun],
  ["History", RotateCcwClock],
  ["Plan", CalendarRange],
  ["Goals", Target],
  ["You", CircleUserRound],
];

function TabBar({ t }: { t: Th }) {
  return (
    <nav
      aria-label="Tabs"
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: 24,
        height: 62,
        borderRadius: 999,
        display: "flex",
        alignItems: "center",
        padding: "0 6px",
        background: t.glass,
        backdropFilter: "blur(24px) saturate(180%)",
        // Neutral surface elevation only (OD-15).
        boxShadow: `0 0 0 1px ${t.glassEdge}, 0 18px 40px -18px ${t.scrim}`,
      }}
    >
      {TABS.map(([label, Icon]) => {
        const on = label === "Plan";
        return (
          <span
            key={label}
            aria-current={on ? "page" : undefined}
            style={{
              flex: 1,
              height: 52,
              borderRadius: 999,
              display: "grid",
              placeItems: "center",
              alignContent: "center",
              gap: 2,
              fontSize: 11,
              fontWeight: 500,
              background: on ? t.accentSoft : "transparent",
              color: on ? t.accentText : t.textSecondary,
            }}
          >
            <Icon size={20} strokeWidth={1.75} aria-hidden />
            {label}
          </span>
        );
      })}
    </nav>
  );
}

/** A pushed screen's native header: system back, inline title, header items. */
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
        gridTemplateColumns: "minmax(44px, auto) 1fr minmax(44px, auto)",
        alignItems: "center",
        gap: 8,
        padding: "2px 16px 10px",
      }}
    >
      <span role="button" aria-label="Back" style={capsule(t)}>
        <ChevronLeft size={22} aria-hidden />
      </span>
      <span
        style={{
          textAlign: "center",
          fontSize: 17,
          fontWeight: 600,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {title}
      </span>
      <span style={{ justifySelf: "end", display: "flex", gap: 8 }}>
        {right}
      </span>
    </div>
  );
}

/** A root-stack modal's header (RD-11): Cancel, title, the confirming action. */
function ModalHeader(p: {
  t: Th;
  title: string;
  right?: string;
  rightOn?: boolean;
}) {
  const { t, rightOn = true } = p;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(64px, auto) 1fr minmax(64px, auto)",
        alignItems: "center",
        gap: 8,
        minHeight: 56,
        padding: "8px 16px",
      }}
    >
      <span role="button" style={{ color: t.accentText, fontSize: 17 }}>
        Cancel
      </span>
      <span
        style={{
          textAlign: "center",
          fontSize: 17,
          fontWeight: 600,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {p.title}
      </span>
      <span
        role="button"
        aria-disabled={!rightOn || undefined}
        style={{
          justifySelf: "end",
          fontSize: 17,
          fontWeight: 600,
          color: rightOn ? t.accentText : t.textSecondary,
        }}
      >
        {p.right}
      </span>
    </div>
  );
}

function SectionLabel({
  t,
  children,
  right,
}: {
  t: Th;
  children: ReactNode;
  right?: string;
}) {
  return (
    <div
      style={{
        ...labelStyle(t),
        display: "flex",
        justifyContent: "space-between",
        margin: "24px 20px 8px",
      }}
    >
      <span>{children}</span>
      {right ? (
        <span style={{ fontVariantNumeric: "tabular-nums" }}>{right}</span>
      ) : null}
    </div>
  );
}

function Group({ t, children }: { t: Th; children: ReactNode }) {
  const items = Children.toArray(children);
  return (
    <div style={{ ...card(t), margin: "0 16px", overflow: "hidden" }}>
      {items.map((child, i) => (
        <div key={i} style={{ borderTop: i ? `1px solid ${t.edge}` : "none" }}>
          {child}
        </div>
      ))}
    </div>
  );
}

function Row(p: {
  t: Th;
  title: ReactNode;
  sub?: ReactNode;
  value?: string;
  lead?: ReactNode;
  trail?: ReactNode;
  tone?: "default" | "attention" | "accent";
  subTone?: "attention";
  strong?: boolean;
  chevron?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  const { t } = p;
  const color = p.disabled
    ? t.textSecondary
    : p.tone === "attention"
      ? t.attention
      : p.tone === "accent"
        ? t.accentText
        : t.text;
  return (
    <div
      role="button"
      aria-label={p.label}
      aria-disabled={p.disabled || undefined}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        minHeight: 52,
        padding: "10px 12px 10px 16px",
      }}
    >
      {p.lead}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 16,
            lineHeight: "22px",
            fontWeight: p.strong === false ? 400 : 500,
            color,
          }}
        >
          {p.title}
        </div>
        {p.sub ? (
          <div
            style={{
              ...secondary(t),
              marginTop: 2,
              color: p.subTone === "attention" ? t.attention : t.textSecondary,
            }}
          >
            {p.sub}
          </div>
        ) : null}
      </div>
      {p.value ? (
        <span style={{ ...secondary(t), fontSize: 16 }}>{p.value}</span>
      ) : null}
      {p.trail}
      {p.chevron === false ? null : (
        <ChevronRight
          size={18}
          color={t.textSecondary}
          aria-hidden
          style={{ flex: "none" }}
        />
      )}
    </div>
  );
}

function Btn(p: {
  t: Th;
  kind?: "primary" | "secondary" | "quiet" | "destructive";
  disabled?: boolean;
  icon?: LucideIcon;
  compact?: boolean;
  children: ReactNode;
}) {
  const { t, kind = "primary", icon: Icon } = p;
  const look: Record<string, CSSProperties> = {
    // A solid accent fill. No glow, no coloured shadow (OD-15).
    primary: { background: t.accent, color: t.onAccent },
    secondary: {
      background: t.surfaceRaised,
      color: t.text,
      boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
    },
    quiet: { background: "transparent", color: t.accentText, fontWeight: 500 },
    // Only "Archive draft" (design §3): a text button in destructiveText.
    destructive: {
      background: "transparent",
      color: t.destructiveText,
      fontWeight: 500,
    },
  };
  // A disabled filled Button is surfaceInset with textSecondary (OD-15, A1-16).
  const off: CSSProperties =
    p.disabled && (kind === "primary" || kind === "secondary")
      ? {
          background: t.surfaceInset,
          color: t.textSecondary,
          boxShadow: "none",
        }
      : {};
  return (
    <button
      type="button"
      disabled={p.disabled}
      style={{
        all: "unset",
        boxSizing: "border-box",
        width: "100%",
        minHeight: p.compact ? 44 : 52,
        padding: "0 16px",
        borderRadius: 999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        fontSize: 16,
        fontWeight: 600,
        ...look[kind],
        ...off,
      }}
    >
      {Icon ? <Icon size={18} aria-hidden /> : null}
      {p.children}
    </button>
  );
}

/** A chip; selected is accentSoft with accentEdge (OD-15), never a fill. */
function Chip({
  t,
  on,
  children,
}: {
  t: Th;
  on?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      role="button"
      aria-pressed={on || false}
      style={{
        flex: "none",
        minHeight: 44,
        padding: "0 16px",
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        whiteSpace: "nowrap",
        fontSize: 15,
        fontWeight: 500,
        background: on ? t.accentSoft : t.surface,
        color: on ? t.accentText : t.text,
        boxShadow: `inset 0 0 0 1px ${on ? t.accentEdge : t.edgeStrong}`,
      }}
    >
      {children}
    </span>
  );
}

function Tag({
  t,
  tone,
  children,
}: {
  t: Th;
  tone: "muted" | "accent" | "attention";
  children: ReactNode;
}) {
  return (
    <span
      style={{
        flex: "none",
        borderRadius: 999,
        padding: "2px 10px",
        fontSize: 13,
        lineHeight: "18px",
        fontWeight: 600,
        background: tone === "accent" ? t.accentSoft : t.surfaceRaised,
        color:
          tone === "accent"
            ? t.accentText
            : tone === "attention"
              ? t.attention
              : t.textSecondary,
      }}
    >
      {children}
    </span>
  );
}

function Field(p: {
  t: Th;
  label: string;
  value?: string;
  placeholder?: string;
  suffix?: string;
  focused?: boolean;
  error?: string;
  style?: CSSProperties;
}) {
  const { t } = p;
  const edge = p.error
    ? t.destructiveText
    : p.focused
      ? t.accentEdge
      : t.inputEdge;
  return (
    <label
      style={{ display: "grid", gap: 6, alignContent: "start", ...p.style }}
    >
      <span style={labelStyle(t)}>{p.label}</span>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          minHeight: 48,
          padding: "0 14px",
          borderRadius: 12,
          background: t.surfaceRaised,
          border: `${p.focused || p.error ? 2 : 1}px solid ${edge}`,
          fontSize: 17,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span style={{ flex: 1, color: p.value ? t.text : t.textSecondary }}>
          {p.value || p.placeholder}
          {p.focused ? (
            <span
              aria-hidden
              style={{
                display: "inline-block",
                width: 2,
                height: 22,
                marginLeft: p.value ? 1 : 0,
                verticalAlign: "middle",
                background: t.accent,
              }}
            />
          ) : null}
        </span>
        {p.suffix ? (
          <span style={{ color: t.textSecondary, fontSize: 15 }}>
            {p.suffix}
          </span>
        ) : null}
      </span>
      {p.error ? (
        <span
          role="alert"
          style={{ fontSize: 13, lineHeight: "18px", color: t.destructiveText }}
        >
          {p.error}
        </span>
      ) : null}
    </label>
  );
}

function Segmented({
  t,
  options,
  on,
}: {
  t: Th;
  options: string[];
  on: string;
}) {
  return (
    <div
      role="tablist"
      style={{
        display: "flex",
        padding: 2,
        borderRadius: 999,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
      }}
    >
      {options.map((o) => (
        <span
          key={o}
          role="tab"
          aria-selected={o === on}
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 999,
            display: "grid",
            placeItems: "center",
            fontSize: 15,
            fontWeight: 500,
            background: o === on ? t.segmentSelected : "transparent",
            boxShadow: o === on ? `0 0 0 1px ${t.cardRing}` : "none",
            color: o === on ? t.text : t.textSecondary,
          }}
        >
          {o}
        </span>
      ))}
    </div>
  );
}

function Banner({
  t,
  info,
  children,
}: {
  t: Th;
  info?: boolean;
  children: ReactNode;
}) {
  const Icon = info ? Info : TriangleAlert;
  return (
    <div
      role={info ? "status" : "alert"}
      style={{
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
        padding: 12,
        borderRadius: 16,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        fontSize: 15,
        lineHeight: "21px",
      }}
    >
      <Icon
        size={18}
        aria-hidden
        color={info ? t.accentText : t.destructiveText}
        style={{ flex: "none", marginTop: 1 }}
      />
      <span>{children}</span>
    </div>
  );
}

function LockLine({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 8,
        alignItems: "flex-start",
        ...secondary(t),
      }}
    >
      <Lock size={15} aria-hidden style={{ flex: "none", marginTop: 2 }} />
      <span>{children}</span>
    </div>
  );
}

function Pad({ children, gap = 16 }: { children: ReactNode; gap?: number }) {
  return (
    <div style={{ padding: "4px 16px 0", display: "grid", gap }}>
      {children}
    </div>
  );
}

/** A system alert (UIAlertController), over a scrim. */
function Alert(p: {
  t: Th;
  title: string;
  body: string;
  actions: [string, string];
}) {
  const { t } = p;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: t.scrim,
        display: "grid",
        placeItems: "center",
      }}
    >
      <div
        role="alertdialog"
        aria-label={p.title}
        style={{
          width: 286,
          borderRadius: 18,
          overflow: "hidden",
          background: t.glassSolid,
          boxShadow: `0 0 0 1px ${t.glassEdge}`,
          textAlign: "center",
        }}
      >
        <div style={{ padding: "20px 16px 16px", display: "grid", gap: 6 }}>
          <span style={{ fontSize: 17, lineHeight: "22px", fontWeight: 600 }}>
            {p.title}
          </span>
          <span style={{ fontSize: 14, lineHeight: "19px" }}>{p.body}</span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            borderTop: `1px solid ${t.edgeStrong}`,
          }}
        >
          {p.actions.map((a, i) => (
            <span
              key={a}
              role="button"
              style={{
                minHeight: 48,
                display: "grid",
                placeItems: "center",
                fontSize: 17,
                // The confirming action is bold; neither is red (RD-12).
                fontWeight: i === 1 ? 600 : 400,
                color: t.accentText,
                borderLeft: i ? `1px solid ${t.edgeStrong}` : "none",
              }}
            >
              {a}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** A system action sheet (ActionSheetIOS), over a scrim. */
function ActionSheet(p: {
  t: Th;
  title: string;
  message?: string;
  items: string[];
}) {
  const { t } = p;
  const box: CSSProperties = {
    borderRadius: 16,
    overflow: "hidden",
    background: t.glassSolid,
    boxShadow: `0 0 0 1px ${t.glassEdge}`,
  };
  const item: CSSProperties = {
    minHeight: 56,
    display: "grid",
    placeItems: "center",
    fontSize: 19,
    color: t.accentText,
    borderTop: `1px solid ${t.edgeStrong}`,
  };
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: t.scrim,
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        gap: 8,
        padding: "0 8px 34px",
      }}
    >
      <div role="menu" aria-label={p.title} style={box}>
        <div
          style={{
            padding: "14px 16px",
            textAlign: "center",
            display: "grid",
            gap: 2,
          }}
        >
          <span
            style={{ fontSize: 13, fontWeight: 600, color: t.textSecondary }}
          >
            {p.title}
          </span>
          {p.message ? (
            <span style={{ fontSize: 13, color: t.textSecondary }}>
              {p.message}
            </span>
          ) : null}
        </div>
        {p.items.map((i) => (
          <span key={i} role="menuitem" style={item}>
            {i}
          </span>
        ))}
      </div>
      <div style={box}>
        <span
          role="button"
          style={{ ...item, borderTop: "none", fontWeight: 600 }}
        >
          Cancel
        </span>
      </div>
    </div>
  );
}

/** The system number pad with the app's accessory bar (Previous · Next · Done). */
function Keypad({ t }: { t: Th }) {
  const keys: [string, string][] = [
    ["1", ""],
    ["2", "ABC"],
    ["3", "DEF"],
    ["4", "GHI"],
    ["5", "JKL"],
    ["6", "MNO"],
    ["7", "PQRS"],
    ["8", "TUV"],
    ["9", "WXYZ"],
    ["", ""],
    ["0", ""],
    ["⌫", ""],
  ];
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        background: t.surfaceInset,
        paddingBottom: 30,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          height: 44,
          padding: "0 16px",
          background: t.glassSolid,
          borderTop: `1px solid ${t.edge}`,
          fontSize: 16,
        }}
      >
        <span style={{ color: t.textSecondary }}>Previous</span>
        <span style={{ color: t.accentText }}>Next</span>
        <span
          style={{ marginLeft: "auto", color: t.accentText, fontWeight: 600 }}
        >
          Done
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 6,
          padding: 6,
        }}
      >
        {keys.map(([k, s], i) => (
          <span
            key={i}
            style={{
              height: 48,
              borderRadius: 8,
              display: "grid",
              placeItems: "center",
              alignContent: "center",
              background: k && k !== "⌫" ? t.surface : "transparent",
              fontSize: 24,
              lineHeight: "26px",
            }}
          >
            {k}
            {s ? (
              <span
                style={{
                  fontSize: 9,
                  lineHeight: "10px",
                  letterSpacing: "0.12em",
                  fontWeight: 600,
                }}
              >
                {s}
              </span>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function IconTile({ t, icon: Icon }: { t: Th; icon: LucideIcon }) {
  return (
    <span
      aria-hidden
      style={{
        width: 40,
        height: 40,
        flex: "none",
        borderRadius: 12,
        display: "grid",
        placeItems: "center",
        background: t.accentSoft,
        color: t.accentText,
      }}
    >
      <Icon size={20} strokeWidth={1.75} />
    </span>
  );
}

/** moreActions (ellipsis.circle), 44 × 44: the row and header menu. */
function MoreButton({ t, label }: { t: Th; label: string }) {
  return (
    <span
      role="button"
      aria-label={label}
      style={{
        width: 44,
        height: 44,
        flex: "none",
        display: "grid",
        placeItems: "center",
        color: t.accentText,
      }}
    >
      <CircleEllipsis size={22} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

// ---------------------------------------------------------------------------
// P1 Plan tab · L1 Plan Library

function BlockCard({ t }: { t: Th }) {
  const days = [
    ["Mon", "7", "Upper A"],
    ["Tue", "8", "Lower A"],
    ["Wed", "9", "Rest"],
    ["Thu", "10", "Pull Day 1"],
    ["Fri", "11", "Lower B"],
    ["Sat", "12", "Rest"],
    ["Sun", "13", "Rest"],
  ];
  const segments = ["past", "past", "past", "current", "future", "deload"];
  return (
    <div
      style={{
        ...card(t),
        margin: "0 16px",
        padding: 16,
        display: "grid",
        gap: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ ...labelStyle(t), color: t.text, fontWeight: 600 }}>
          Strength Block 2
        </span>
        <span style={{ color: t.accentText, fontWeight: 600, fontSize: 15 }}>
          Week 4 of 6
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: 2,
        }}
      >
        {days.map(([wd, n, s]) => {
          const today = wd === "Tue";
          const rest = s === "Rest";
          return (
            <div
              key={wd}
              style={{
                textAlign: "center",
                padding: "6px 0",
                borderRadius: 14,
                background: today ? t.accent : "transparent",
                color: today ? t.onAccent : rest ? t.textSecondary : t.text,
              }}
            >
              <div style={{ fontSize: 12 }}>{wd}</div>
              <div
                style={{
                  fontSize: 19,
                  fontWeight: rest ? 400 : 600,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {n}
              </div>
              <div
                style={{
                  fontSize: 10.5,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  padding: "0 1px",
                }}
              >
                {s}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ borderTop: `1px dashed ${t.edgeStrong}` }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", gap: 4, flex: 1 }}>
          {segments.map((s, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 3,
                background:
                  s === "deload"
                    ? t.deloadSegment
                    : s === "current"
                      ? t.accent
                      : s === "past"
                        ? t.accentEdge
                        : t.surfaceInset,
              }}
            />
          ))}
        </div>
        <span
          style={{
            background: t.deloadFill,
            color: t.deloadText,
            borderRadius: 999,
            padding: "2px 10px",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Deload
        </span>
        <span style={{ ...secondary(t), fontSize: 13 }}>
          Week 6 · Mon, Dec 21
        </span>
      </div>
    </div>
  );
}

function TabTitle({ t, right }: { t: Th; right?: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "6px 16px 14px 20px",
      }}
    >
      <span style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em" }}>
        Plan
      </span>
      <span style={{ display: "flex", gap: 8 }}>{right}</span>
    </div>
  );
}

function Resources({ t, library }: { t: Th; library: string }) {
  return (
    <>
      <SectionLabel t={t}>Training resources</SectionLabel>
      <Group t={t}>
        <Row
          t={t}
          title="Plan library"
          sub={library}
          lead={<IconTile t={t} icon={Library} />}
        />
        <Row
          t={t}
          title="Exercises"
          sub="The library and your custom exercises"
          lead={<IconTile t={t} icon={Dumbbell} />}
        />
        <Row
          t={t}
          title="Gyms"
          sub="2 gyms"
          lead={<IconTile t={t} icon={BuildingComplex} />}
        />
      </Group>
    </>
  );
}

function PlanTab({ t }: { t: Th }) {
  const sessions = [
    ["Upper A", "Mon · 4 exercises · 13 sets"],
    ["Lower A", "Tue · 4 exercises · 12 sets"],
    ["Pull Day 1", "Thu · 4 exercises · 13 sets"],
    ["Lower B", "Fri · 3 exercises · 9 sets"],
  ];
  return (
    <>
      <TabTitle
        t={t}
        right={
          <>
            <span
              role="button"
              aria-label="Edit block"
              style={capsule(t, true)}
            >
              <SquarePen size={18} aria-hidden /> Edit block
            </span>
            <span role="button" aria-label="Share block" style={capsule(t)}>
              <Share2 size={18} aria-hidden />
            </span>
          </>
        }
      />
      <BlockCard t={t} />
      <SectionLabel t={t}>Sessions</SectionLabel>
      <Group t={t}>
        {sessions.map(([n, s]) => (
          <Row
            key={n}
            t={t}
            title={n}
            sub={s}
            lead={<IconTile t={t} icon={Dumbbell} />}
          />
        ))}
      </Group>
      <div style={{ marginTop: 12 }}>
        <Group t={t}>
          <Row
            t={t}
            title="Change this week"
            sub="Swap a day or skip a workout"
            lead={<IconTile t={t} icon={CalendarSync} />}
          />
        </Group>
      </div>
      <Resources t={t} library="1 draft · 2 archived" />
    </>
  );
}

function PlanTabEmpty({ t }: { t: Th }) {
  return (
    <>
      <TabTitle t={t} />
      <div
        style={{
          ...card(t),
          margin: "0 16px",
          padding: 20,
          display: "grid",
          gap: 8,
        }}
      >
        <span style={{ fontSize: 17, fontWeight: 600 }}>No active plan</span>
        <span style={secondary(t)}>
          Build a block, or add one a friend shares. Activate it, and Today and
          History follow it here.
        </span>
        <div style={{ marginTop: 8 }}>
          <Btn t={t} icon={Plus}>
            New block
          </Btn>
        </div>
      </div>
      <Resources t={t} library="No blocks yet" />
    </>
  );
}

function LibraryScreen({ t }: { t: Th }) {
  return (
    <>
      <NavBar
        t={t}
        title="Plan Library"
        right={
          <span role="button" aria-label="New block" style={capsule(t, true)}>
            <Plus size={18} aria-hidden /> New block
          </span>
        }
      />
      <p style={{ ...secondary(t), margin: "4px 20px 0" }}>
        Every block you&apos;ve kept. Only the active block drives your
        schedule. Activating another always asks first.
      </p>
      <SectionLabel t={t}>Active</SectionLabel>
      <Group t={t}>
        <Row
          t={t}
          title="Strength Block 2"
          sub="Mon, Nov 16 – Sun, Dec 27"
          trail={
            <Tag t={t} tone="accent">
              Active
            </Tag>
          }
        />
      </Group>
      <SectionLabel t={t}>Drafts</SectionLabel>
      <Group t={t}>
        <Row
          t={t}
          title="Strength Block 3"
          sub="2 items to finish"
          subTone="attention"
        />
      </Group>
      <SectionLabel t={t}>Archived</SectionLabel>
      <Group t={t}>
        <Row t={t} title="Strength Block 1" sub="Mon, Oct 5 – Sun, Nov 15" />
        <Row t={t} title="Hypertrophy Base" sub="Mon, Aug 24 – Sun, Oct 4" />
      </Group>
    </>
  );
}

// ---------------------------------------------------------------------------
// N1 New block

const STRUCTURES: [string, string][] = [
  ["Custom", "Start empty"],
  [
    "Push / Pull / Legs",
    "Mon Push Day 1 · Tue Pull Day 1 · Wed Leg Day 1 · Thu Push Day 2 · Fri Pull Day 2 · Sat Leg Day 2",
  ],
  [
    "Arnold Split",
    "Mon Chest & Back 1 · Tue Shoulders & Arms 1 · Wed Legs 1 · Thu Chest & Back 2 · Fri Shoulders & Arms 2 · Sat Legs 2",
  ],
  ["Bro Split", "Mon Chest · Tue Back · Wed Shoulders · Thu Legs · Fri Arms"],
];

function StructureRow({
  t,
  label,
  preview,
  on,
}: {
  t: Th;
  label: string;
  preview: string;
  on: boolean;
}) {
  return (
    <div
      role="radio"
      aria-checked={on}
      style={{
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
        padding: "12px 16px",
        minHeight: 56,
        background: on ? t.accentSoft : "transparent",
        boxShadow: on ? `inset 0 0 0 1px ${t.accentEdge}` : "none",
      }}
    >
      <span
        aria-hidden
        style={{
          width: 22,
          height: 22,
          flex: "none",
          marginTop: 1,
          borderRadius: 999,
          border: `2px solid ${on ? t.accent : t.inputEdge}`,
          display: "grid",
          placeItems: "center",
          boxSizing: "border-box",
        }}
      >
        {on ? (
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: t.accent,
            }}
          />
        ) : null}
      </span>
      <span style={{ display: "grid", gap: 2 }}>
        <span
          style={{
            fontSize: 16,
            lineHeight: "22px",
            fontWeight: 500,
            color: on ? t.accentText : t.text,
          }}
        >
          {label}
        </span>
        <span style={secondary(t)}>{preview}</span>
      </span>
    </div>
  );
}

function NewBlock({ t, filled }: { t: Th; filled?: boolean }) {
  return (
    <>
      <Pad>
        <Field
          t={t}
          label="Name"
          value={filled ? "Strength Block 3" : ""}
          placeholder="e.g. Upper / Lower"
          focused={!filled}
        />
      </Pad>
      <SectionLabel t={t}>Structure</SectionLabel>
      <Group t={t}>
        {STRUCTURES.map(([label, preview]) => (
          <StructureRow
            key={label}
            t={t}
            label={label}
            preview={preview}
            on={!!filled && label === "Push / Pull / Legs"}
          />
        ))}
      </Group>
      <p style={{ ...secondary(t), margin: "8px 20px 0" }}>
        Presets add named, empty sessions.
      </p>
      <div
        style={{
          padding: "20px 16px 0",
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
        }}
      >
        <Field t={t} label="Length" value={filled ? "4" : "5"} suffix="weeks" />
        <Field t={t} label="Deload every" value="5" suffix="weeks" />
      </div>
      {filled ? (
        <p
          style={{
            fontSize: 14,
            lineHeight: "20px",
            color: t.attention,
            margin: "10px 20px 0",
          }}
        >
          A deload every 5 weeks never happens in a 4-week block. Use 4 or
          fewer.
        </p>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// B1 Block

function DayRow({ t, d, canAdd }: { t: Th; d: DayData; canAdd: boolean }) {
  const s = d.session;
  return (
    <div>
      <div
        role={s ? "button" : undefined}
        aria-label={
          s
            ? `${d.day}, ${s.name}, ${countLabel(s.n)}${s.archived ? `, ${s.archived} archived` : ""}`
            : `${d.day}, rest day`
        }
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          minHeight: 60,
          padding: "8px 8px 8px 16px",
        }}
      >
        <span
          style={{ ...labelStyle(t), width: 36, flex: "none", fontWeight: 600 }}
        >
          {d.d}
        </span>
        {s ? (
          <>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{ fontSize: 16, lineHeight: "22px", fontWeight: 500 }}
              >
                {s.name}
              </div>
              <div
                style={{
                  ...secondary(t),
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                {countLabel(s.n)}
                {s.archived ? (
                  <Tag t={t} tone="attention">
                    {s.archived} archived
                  </Tag>
                ) : null}
              </div>
            </div>
            <MoreButton t={t} label={`More actions for ${s.name}`} />
            <ChevronRight
              size={18}
              color={t.textSecondary}
              aria-hidden
              style={{ flex: "none" }}
            />
          </>
        ) : (
          <>
            <span style={{ flex: 1, color: t.textSecondary }}>Rest</span>
            {canAdd ? (
              <span
                role="button"
                aria-label={`Add a session on ${d.day}`}
                style={{
                  minHeight: 44,
                  padding: "0 12px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  color: t.accentText,
                  fontSize: 15,
                  fontWeight: 500,
                }}
              >
                <Plus size={16} aria-hidden /> Session
              </span>
            ) : null}
          </>
        )}
      </div>
      {d.cardio ? (
        <div
          role="button"
          aria-label={`${d.day} planned cardio, ${d.cardio}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            minHeight: 44,
            padding: "0 12px 8px 62px",
            ...secondary(t),
          }}
        >
          <span style={{ flex: 1 }}>Cardio · {d.cardio}</span>
          <ChevronRight size={16} color={t.textSecondary} aria-hidden />
        </div>
      ) : null}
    </div>
  );
}

function BlockActions({ t, b }: { t: Th; b: BlockData }) {
  const draft = b.status === "draft";
  const n = b.issues.length;
  return (
    <div
      style={{
        ...card(t),
        margin: "24px 16px 0",
        padding: 16,
        display: "grid",
        gap: 12,
      }}
    >
      {draft ? (
        <>
          <span style={labelStyle(t)}>Starts</span>
          <div
            style={{
              display: "flex",
              gap: 8,
              overflow: "hidden",
              margin: "0 -16px",
              padding: "0 16px",
            }}
          >
            {STARTS.map((s, i) => (
              <Chip key={s} t={t} on={i === 0}>
                {s}
              </Chip>
            ))}
          </div>
          <Btn t={t} disabled={n > 0}>
            Activate
          </Btn>
          {n ? (
            <span style={{ ...secondary(t), textAlign: "center" }}>
              Finish {n} {n === 1 ? "item" : "items"} first.
            </span>
          ) : null}
        </>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <Btn t={t} kind="secondary" compact>
          Duplicate
        </Btn>
        <Btn t={t} kind="secondary" compact icon={Share2}>
          Share block
        </Btn>
      </div>
      {draft ? (
        <Btn t={t} kind="destructive" compact>
          Archive draft
        </Btn>
      ) : null}
    </div>
  );
}

function BlockScreen({ t, b }: { t: Th; b: BlockData }) {
  const draft = b.status === "draft";
  return (
    <>
      <NavBar t={t} title={b.name} />
      <div
        style={{
          ...card(t),
          margin: "4px 16px 0",
          padding: "16px 16px 0",
          display: "grid",
          gap: 4,
        }}
      >
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <span
            style={{
              flex: 1,
              fontSize: 22,
              lineHeight: "28px",
              fontWeight: 600,
            }}
          >
            {b.name}
          </span>
          <Tag t={t} tone={draft ? "muted" : "accent"}>
            {draft ? "Draft" : "Active"}
          </Tag>
        </div>
        {b.meta.map((m) => (
          <span key={m} style={secondary(t)}>
            {m}
          </span>
        ))}
        <span style={{ fontSize: 14, lineHeight: "20px", marginTop: 4 }}>
          {draft ? STATE_NOTE.draft : STATE_NOTE.active}
        </span>
        <div
          style={{ borderTop: `1px solid ${t.edge}`, margin: "12px -16px 0" }}
        >
          <Row
            t={t}
            title="Details"
            strong={false}
            label="Details: name, start date, length and deload"
          />
        </div>
      </div>
      {!draft ? (
        <div style={{ margin: "12px 20px 0" }}>
          <LockLine t={t}>{LOCK_LINE}</LockLine>
        </div>
      ) : null}
      {draft && b.issues.length ? (
        <>
          <SectionLabel t={t} right={String(b.issues.length)}>
            To finish
          </SectionLabel>
          <Group t={t}>
            {b.issues.map((i) => (
              <Row
                key={i}
                t={t}
                title={i}
                tone="attention"
                strong={false}
                label={`${i} Opens the fix.`}
              />
            ))}
          </Group>
        </>
      ) : null}
      <SectionLabel t={t}>Week</SectionLabel>
      {b.empty ? (
        <p style={{ ...secondary(t), margin: "0 20px 10px" }}>
          No sessions yet. Add one to a day.
        </p>
      ) : null}
      <Group t={t}>
        {b.week.map((d) => (
          <DayRow key={d.d} t={t} d={d} canAdd />
        ))}
      </Group>
      <div style={{ margin: "12px 16px 0" }}>
        <Btn t={t} kind="secondary" compact icon={Plus}>
          Add cardio
        </Btn>
      </div>
      {b.unscheduled.length ? (
        <>
          <SectionLabel t={t}>Not on the schedule</SectionLabel>
          <Group t={t}>
            {b.unscheduled.map((s) => (
              <Row
                key={s.name}
                t={t}
                title={s.name}
                sub={countLabel(s.n)}
                trail={
                  <MoreButton t={t} label={`More actions for ${s.name}`} />
                }
              />
            ))}
          </Group>
        </>
      ) : null}
      <BlockActions t={t} b={b} />
    </>
  );
}

// ---------------------------------------------------------------------------
// D1 Details · C1 Choose a day · A1 Add session

function Details({ t, active }: { t: Th; active?: boolean }) {
  return (
    <>
      <Pad>
        <Field
          t={t}
          label="Name"
          value={active ? "Strength Block 2" : "Strength Block 3"}
        />
      </Pad>
      <SectionLabel t={t}>Start date</SectionLabel>
      <Group t={t}>
        {active ? (
          <Row
            t={t}
            title="Starts"
            strong={false}
            value="Mon, Nov 16"
            chevron={false}
            trail={<Lock size={16} color={t.textSecondary} aria-hidden />}
            label="Starts Monday, November 16. Fixed on the active block."
          />
        ) : (
          <Row t={t} title="Starts" strong={false} value="No start date" />
        )}
      </Group>
      {active ? (
        <div style={{ margin: "10px 20px 0" }}>
          <LockLine t={t}>{LOCK_LINE}</LockLine>
        </div>
      ) : null}
      <div
        style={{
          padding: "20px 16px 0",
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
        }}
      >
        <Field t={t} label="Length" value={active ? "6" : "5"} suffix="weeks" />
        <Field
          t={t}
          label="Deload every"
          value={active ? "8" : "5"}
          suffix="weeks"
          error={
            active
              ? "A deload every 8 weeks never happens in a 6-week block. Use 6 or fewer."
              : undefined
          }
        />
      </div>
      {!active ? (
        <p style={{ ...secondary(t), margin: "16px 20px 0" }}>
          {DRAFT_FOOTNOTE}
        </p>
      ) : null}
    </>
  );
}

const C1_DAYS: [string, string, string | null][] = [
  ["MON", "Monday", "Upper A"],
  ["TUE", "Tuesday", "Lower A"],
  ["WED", "Wednesday", null],
  ["THU", "Thursday", "Pull Day 1"],
  ["FRI", "Friday", "Lower B"],
  ["SAT", "Saturday", null],
  ["SUN", "Sunday", null],
];

function ChooseDay({ t, active }: { t: Th; active?: boolean }) {
  return (
    <>
      <div style={{ margin: "4px 20px 16px", display: "grid", gap: 10 }}>
        {active ? <LockLine t={t}>{LOCK_LINE}</LockLine> : null}
        <span style={secondary(t)}>
          {active
            ? "Choose a free day for the copy of Upper A."
            : "Choose a day for Arms (extra)."}
        </span>
      </div>
      <Group t={t}>
        {C1_DAYS.map(([d, day, occupant]) => {
          const blocked = !!active && !!occupant;
          return (
            <Row
              key={d}
              t={t}
              chevron={false}
              strong={false}
              disabled={blocked}
              title={
                <>
                  <span
                    style={{
                      ...labelStyle(t),
                      fontWeight: 600,
                      color: "inherit",
                      marginRight: 6,
                    }}
                  >
                    {d}
                  </span>
                  ·{" "}
                  {blocked
                    ? `Has ${occupant}`
                    : (occupant ?? (
                        <span style={{ color: t.textSecondary }}>Rest</span>
                      ))}
                </>
              }
              label={
                blocked
                  ? `${day}, has ${occupant}, unavailable`
                  : occupant
                    ? `${day}, ${occupant}`
                    : `${day}, rest day`
              }
            />
          );
        })}
        <Row
          t={t}
          chevron={false}
          strong={false}
          title="Not on the schedule"
          disabled={!active}
          value={active ? undefined : "Current"}
          label={
            active ? "Not on the schedule" : "Not on the schedule, current"
          }
        />
      </Group>
    </>
  );
}

function AddSessionActive({ t }: { t: Th }) {
  return (
    <Pad>
      <Banner t={t}>{ACTIVE_DAY_TAKEN}</Banner>
      <Field t={t} label="Name" value="Core & Conditioning" />
      <div style={{ display: "grid", gap: 6 }}>
        <span style={labelStyle(t)}>Day</span>
        <div style={{ ...card(t), overflow: "hidden" }}>
          <Row t={t} title="Thursday" strong={false} label="Day, Thursday" />
        </div>
      </div>
      <span style={secondary(t)}>{ADD_ON_ACTIVE}</span>
    </Pad>
  );
}

// ---------------------------------------------------------------------------
// S1 Session

function Thumb({ t }: { t: Th }) {
  return (
    <span
      aria-hidden
      style={{
        width: 48,
        height: 48,
        flex: "none",
        borderRadius: 12,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
      }}
    />
  );
}

function SlotRow({ t, s }: { t: Th; s: Slot }) {
  return (
    <Row
      t={t}
      lead={<Thumb t={t} />}
      label={`${s.name}, ${s.rx.replace("·", ",").replace("–", " to ")}${s.archived ? ", archived, replace or remove it" : ""}`}
      title={
        <span
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          {s.name}
          {s.archived ? (
            <Tag t={t} tone="muted">
              Archived
            </Tag>
          ) : null}
        </span>
      }
      sub={
        <>
          <span style={{ display: "block" }}>{s.meta}</span>
          <span
            style={{
              display: "block",
              color: t.text,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {s.rx}
          </span>
          {s.archived ? (
            <span style={{ display: "block", color: t.attention }}>
              Replace or remove it.
            </span>
          ) : null}
        </>
      }
    />
  );
}

function MoveButton({
  t,
  dir,
  name,
  disabled,
  onPress,
}: {
  t: Th;
  dir: "up" | "down";
  name: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const Icon = dir === "up" ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-label={`Move ${name} ${dir}`}
      style={{
        all: "unset",
        width: 44,
        height: 44,
        flex: "none",
        borderRadius: 999,
        display: "grid",
        placeItems: "center",
        background: t.surfaceRaised,
        color: t.accentText,
        // A small control keeps its quieter disabled fade (OD-15).
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? "default" : "pointer",
      }}
    >
      <Icon size={20} aria-hidden />
    </button>
  );
}

function SessionScreen({
  t,
  reorder,
  stale,
  long,
}: {
  t: Th;
  reorder?: boolean;
  stale?: boolean;
  long?: boolean;
}) {
  const data = long ? LONG_DAY : PULL_DAY;
  const [order, setOrder] = useState(data.slots.map((s) => s.id));
  const slots = order.map((id) => data.slots.find((s) => s.id === id)!);
  // moveInOrder (packages/shared/src/plan/order.ts): the whole new order is sent once.
  const move = (i: number, by: -1 | 1) =>
    setOrder((o) => {
      const next = [...o];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  return (
    <>
      <NavBar
        t={t}
        title={data.name}
        right={
          <span role="button" aria-label="Session actions" style={capsule(t)}>
            <CircleEllipsis size={20} strokeWidth={1.75} aria-hidden />
          </span>
        }
      />
      {stale ? (
        <div style={{ margin: "0 16px 8px" }}>
          <Banner t={t} info>
            This session changed. Showing the latest.
          </Banner>
        </div>
      ) : null}
      <div style={{ padding: "4px 20px 10px" }}>
        <div style={{ fontSize: 22, lineHeight: "28px", fontWeight: 600 }}>
          {data.name}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span style={secondary(t)}>
            {data.day} · {countLabel(slots.length)}
          </span>
          <span
            role="button"
            style={{
              minHeight: 44,
              display: "flex",
              alignItems: "center",
              color: t.accentText,
              fontSize: 16,
              fontWeight: reorder ? 600 : 500,
            }}
          >
            {reorder ? "Done" : "Reorder"}
          </span>
        </div>
      </div>
      <Group t={t}>
        {slots.map((s, i) =>
          reorder ? (
            <div
              key={s.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                minHeight: 64,
                padding: "8px 12px 8px 16px",
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{ fontSize: 16, lineHeight: "22px", fontWeight: 500 }}
                >
                  {s.name}
                </div>
                <div
                  style={{
                    ...secondary(t),
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {s.rx}
                  {s.archived ? " · Archived" : ""}
                </div>
              </div>
              <MoveButton
                t={t}
                dir="up"
                name={s.name}
                disabled={i === 0}
                onPress={() => move(i, -1)}
              />
              <MoveButton
                t={t}
                dir="down"
                name={s.name}
                disabled={i === slots.length - 1}
                onPress={() => move(i, 1)}
              />
            </div>
          ) : (
            <SlotRow key={s.id} t={t} s={s} />
          ),
        )}
      </Group>
      {data.cardio ? (
        <>
          <SectionLabel t={t}>Cardio</SectionLabel>
          <Group t={t}>
            <Row
              t={t}
              title={data.cardio}
              strong={false}
              label={`Planned cardio, ${data.cardio}`}
            />
          </Group>
        </>
      ) : null}
      {!reorder ? (
        <div style={{ display: "grid", gap: 10, margin: "24px 16px 0" }}>
          <Btn t={t} kind="secondary" compact icon={Share2}>
            Share session
          </Btn>
          <Btn t={t} icon={CirclePlus}>
            Add exercise
          </Btn>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// X1 Exercise picker · E1 Sets & reps · PC1 Planned cardio

function Picker({ t, replace }: { t: Th; replace?: boolean }) {
  return (
    <>
      <Pad gap={12}>
        <span style={secondary(t)}>
          {replace
            ? "Replacing Wide-Grip Lat Pulldown in Pull Day 1."
            : "Adding to Pull Day 1."}
        </span>
        <Segmented t={t} options={["All", "Favorites"]} on="All" />
      </Pad>
      <div
        style={{
          display: "flex",
          gap: 8,
          overflow: "hidden",
          padding: "12px 16px 0",
        }}
      >
        {["All", "Abdominals", "Biceps", "Chest", "Lats", "Middle Back"].map(
          (m) => (
            <Chip key={m} t={t} on={m === "All"}>
              {m}
            </Chip>
          ),
        )}
      </div>
      <div style={{ padding: "12px 16px 16px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            minHeight: 44,
            padding: "0 12px",
            borderRadius: 12,
            background: t.surfaceRaised,
            color: t.textSecondary,
            fontSize: 16,
          }}
        >
          <Search size={18} aria-hidden /> Search exercises
        </div>
      </div>
      <Group t={t}>
        {PICKER.map(([name, meta, fav, inSession]) => (
          <Row
            key={name}
            t={t}
            chevron={false}
            disabled={inSession}
            lead={
              <span style={{ width: 16, flex: "none" }}>
                {fav ? (
                  <Star
                    size={14}
                    fill={t.textSecondary}
                    color={t.textSecondary}
                    aria-hidden
                  />
                ) : null}
              </span>
            }
            title={name}
            sub={inSession ? "In this session" : meta}
            label={`${name}${fav ? ", favorite" : ""}${inSession ? ", in this session, unavailable" : ""}`}
          />
        ))}
      </Group>
    </>
  );
}

function SetsReps(p: {
  t: Th;
  name: string;
  meta: string;
  sets?: string;
  min?: string;
  max?: string;
  focusSets?: boolean;
  maxError?: string;
  banner?: boolean;
  activeCaption?: boolean;
  edit?: boolean;
}) {
  const { t } = p;
  return (
    <>
      <Pad>
        {p.banner ? <Banner t={t}>{SAVE_FAILED}</Banner> : null}
        <span style={secondary(t)}>{p.meta}</span>
        <Field
          t={t}
          label="Sets"
          value={p.sets}
          placeholder="Sets"
          focused={p.focusSets}
          style={{ width: 140 }}
        />
        <div style={{ display: "grid", gap: 8 }}>
          <span style={labelStyle(t)}>Reps</span>
          <Segmented t={t} options={["Range", "Fixed"]} on="Range" />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto 1fr",
              gap: 10,
              alignItems: "start",
            }}
          >
            <Field t={t} label="From" value={p.min} placeholder="Min" />
            <span
              style={{ paddingTop: 34, color: t.textSecondary, fontSize: 17 }}
            >
              –
            </span>
            <Field
              t={t}
              label="To"
              value={p.max}
              placeholder="Max"
              error={p.maxError}
            />
          </div>
        </div>
        {p.activeCaption ? (
          <span style={secondary(t)}>{NEXT_WORKOUT}</span>
        ) : null}
      </Pad>
      {p.edit ? (
        <div style={{ marginTop: 24 }}>
          <Group t={t}>
            <Row t={t} title="Replace exercise" tone="accent" chevron={false} />
            <Row
              t={t}
              title="Remove from session"
              tone="accent"
              chevron={false}
            />
          </Group>
        </div>
      ) : null}
    </>
  );
}

function PlannedCardio({ t }: { t: Th }) {
  return (
    <>
      <SectionLabel t={t}>Day</SectionLabel>
      <Group t={t}>
        <Row t={t} title="Thursday" strong={false} label="Day, Thursday" />
      </Group>
      <div style={{ padding: "20px 16px 0", display: "grid", gap: 10 }}>
        <Field t={t} label="Activity" value="Bike" />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {CARDIO_SUGGESTIONS.map((c) => (
            <Chip key={c} t={t} on={c === "Bike"}>
              {c}
            </Chip>
          ))}
        </div>
        <Field
          t={t}
          label="Minutes"
          value="20"
          suffix="min"
          style={{ width: 160, marginTop: 6 }}
        />
      </div>
      <p style={{ ...secondary(t), margin: "16px 20px 0" }}>
        {CARDIO_FOOTNOTE}
      </p>
      <div style={{ marginTop: 16 }}>
        <Group t={t}>
          <Row t={t} title="Remove from plan" tone="accent" chevron={false} />
        </Group>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Gallery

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
    <section style={{ marginTop: 48 }}>
      <h2 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 6px" }}>
        {title}
      </h2>
      {note ? (
        <p style={{ ...secondary(T.light), margin: "0 0 16px", maxWidth: 860 }}>
          {note}
        </p>
      ) : null}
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

export default function PlanBuilderPreview() {
  const L = T.light;
  const D = T.dark;
  return (
    <main
      style={{
        background: L.surfaceStrong,
        color: L.text,
        minHeight: "100vh",
        padding: 32,
        fontFamily: FONT,
      }}
    >
      <h1 style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>
        Overload 2.0 · A4b Native Plan Builder
      </h1>
      <p style={{ ...secondary(L), maxWidth: 860 }}>
        iPhone frames at 390 × 844. The plan is the lifter&apos;s own document:
        every number is typed, nothing is suggested, and nothing replaces
        silently. Long screens scroll inside their frame. Today is Tuesday,
        December 8.
      </p>

      <Section title="P1 Plan tab · L1 Plan Library">
        <Phone
          t={L}
          tabs
          name="P1 · Plan tab, active block"
          caption="The Edit block capsule (edit, square.and.pencil) opens B1 for the active block. The web hand-offs are gone. The approved Strength Block card is unchanged."
        >
          <PlanTab t={L} />
        </Phone>
        <Phone
          t={L}
          tabs
          name="P1 · No blocks yet"
          caption="With no drafts the action is New block (N1). With drafts it stays Open Plan Library."
        >
          <PlanTabEmpty t={L} />
        </Phone>
        <Phone
          t={L}
          tabs
          name="L1 · Plan Library"
          caption="A labelled add capsule, New block, opens N1. Draft rows read “2 items to finish” (attention), with no “on the web”."
        >
          <LibraryScreen t={L} />
        </Phone>
      </Section>

      <Section title="N1 New block (root-stack modal)">
        <Phone
          t={L}
          sheet={
            <ModalHeader
              t={L}
              title="New block"
              right="Create"
              rightOn={false}
            />
          }
          name="N1 · Opened"
          caption="No structure is pre-chosen, so Create is disabled. Length and deload pre-fill 5 and 5. No start date here (RD-10)."
        >
          <NewBlock t={L} />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="New block" right="Create" />}
          name="N1 · Filled"
          caption="The chosen structure is accentSoft with accentEdge. A preset previews its named, empty sessions. The deload warning doesn’t block Create."
        >
          <NewBlock t={L} filled />
        </Phone>
      </Section>

      <Section
        title="B1 Block"
        note="Draft: To finish, Change day, Activate. Active: the lock line, no Change day, no replace."
      >
        <Phone
          t={L}
          tabs
          name="B1 · Draft, light"
          caption="To finish lists the server’s issues (minus the start date); each opens its fix. Session rows: count, archived tag, row menu (moreActions, 44 pt), chevron. Rest days offer + Session (add). Cardio sits under its day. Activate is disabled: surfaceInset with textSecondary."
        >
          <BlockScreen t={L} b={DRAFT} />
        </Phone>
        <Phone t={D} tabs name="B1 · Draft, dark">
          <BlockScreen t={D} b={DRAFT} />
        </Phone>
        <Phone
          t={L}
          tabs
          name="B1 · Active, light"
          caption="The lock line (private, lock) follows the header card. No To finish, Activate or Archive draft. Free days still offer + Session."
        >
          <BlockScreen t={L} b={ACTIVE} />
        </Phone>
        <Phone t={D} tabs name="B1 · Active, dark">
          <BlockScreen t={D} b={ACTIVE} />
        </Phone>
        <Phone
          t={L}
          tabs
          name="B1 · Draft row menu"
          caption="Rename · Change day · Duplicate to… · Remove. Remove is a plain action, never red (RD-12)."
          overlay={
            <ActionSheet
              t={L}
              title="Upper A"
              items={["Rename", "Change day", "Duplicate to…", "Remove"]}
            />
          }
        >
          <BlockScreen t={L} b={DRAFT} />
        </Phone>
        <Phone
          t={L}
          tabs
          name="B1 · Active row menu"
          caption="Change day is not offered on the active block."
          overlay={
            <ActionSheet
              t={L}
              title="Upper A"
              items={["Rename", "Duplicate to…", "Remove"]}
            />
          }
        >
          <BlockScreen t={L} b={ACTIVE} />
        </Phone>
      </Section>

      <Section title="D1 Details (root-stack modal)">
        <Phone
          t={L}
          sheet={
            <ModalHeader t={L} title="Details" right="Save" rightOn={false} />
          }
          name="D1 · Draft, start date"
          caption="Start date is an action sheet: No start date (drafts only), Today, Tomorrow and the next five dates. Save stays disabled until something changes."
          overlay={
            <ActionSheet
              t={L}
              title="Start date"
              message="Now: no start date"
              items={["No start date", "Today", "Tomorrow", ...STARTS.slice(2)]}
            />
          }
        >
          <Details t={L} />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Details" right="Save" />}
          name="D1 · Active, after Save"
          caption="The start date is read-only and sent unchanged. On the active block a deload cadence longer than the block is an error under its field, not a warning."
        >
          <Details t={L} active />
        </Phone>
      </Section>

      <Section
        title="C1 Choose a day · the scheduled-day conflict"
        note="Nothing replaces silently. A draft asks and names both sessions. The active block refuses and says why."
      >
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Change day" />}
          name="C1 · Draft"
          caption="Change day for Arms (extra). Its current place is marked Current and can’t be chosen. Occupied days can be chosen; they ask first."
        >
          <ChooseDay t={L} />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Change day" />}
          name="Conflict · Draft: replace?"
          caption="Tapping Thursday. Replace is explicit and says where Pull Day 1 goes. Cancel changes nothing."
          overlay={
            <Alert
              t={L}
              title="Thursday already has Pull Day 1."
              body="Replace it? Pull Day 1 stays in this block under Not on the schedule. Nothing is deleted."
              actions={["Cancel", "Replace"]}
            />
          }
        >
          <ChooseDay t={L} />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Duplicate to…" />}
          name="C1 · Active"
          caption="Duplicate to… on the active block: the lock line on top; occupied days are disabled with “Has …”. Only free days and Not on the schedule."
        >
          <ChooseDay t={L} active />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Add session" right="Add" />}
          name="Conflict · Active: refused"
          caption="Thursday was free when the list loaded; Pull Day 1 was added there on the web before Add. The refusal shows in a Banner, nothing moves, the typed name stays, and the day list refreshes."
        >
          <AddSessionActive t={L} />
        </Phone>
      </Section>

      <Section title="S1 Session">
        <Phone
          t={L}
          tabs
          name="S1 · Draft, light"
          caption="A row opens Sets & reps (E1). The archived slot keeps its prescription, shows the Archived tag and “Replace or remove it.”; its E1 opens with Replace first. The weekday’s planned cardio opens PC1. The header menu (moreActions): Rename · Change day (draft only) · Duplicate to… · Remove session."
        >
          <SessionScreen t={L} />
        </Phone>
        <Phone t={D} tabs name="S1 · Draft, dark">
          <SessionScreen t={D} />
        </Phone>
        <Phone
          t={L}
          tabs
          name="S1 · Reorder, light (interactive)"
          caption="Move up / Move down (moveUp, moveDown), 44 × 44. The first and last rows disable the impossible direction. Each tap sends the whole order once. Share and Add exercise return after Done."
        >
          <SessionScreen t={L} reorder />
        </Phone>
        <Phone
          t={D}
          tabs
          name="S1 · Reorder, dark, stale order"
          caption="A 409 loads the latest order with an info Banner."
        >
          <SessionScreen t={D} reorder stale />
        </Phone>
      </Section>

      <Section title="X1 Exercise picker · E1 Sets & reps · PC1 Planned cardio (root-stack modals)">
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Add exercise" />}
          name="X1 · Add"
          caption="Exercises already in the session read “In this session” and can’t be chosen. Archived exercises are never listed. Choosing opens E1 with empty fields."
        >
          <Picker t={L} />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Replace exercise" />}
          name="X1 · Replace"
          caption="From the archived slot. Sets and reps carry over; both modals close on success."
          overlay={
            <Alert
              t={L}
              title="Replace Wide-Grip Lat Pulldown with Seated Cable Rows?"
              body="Sets and reps stay 3 × 10–12."
              actions={["Cancel", "Replace"]}
            />
          }
        >
          <Picker t={L} replace />
        </Phone>
        <Phone
          t={L}
          sheet={
            <ModalHeader
              t={L}
              title="One-Arm Dumbbell Row"
              right="Add"
              rightOn={false}
            />
          }
          name="E1 · Add"
          caption="Every field starts empty; nothing is suggested. Add is enabled once each field has a value. Number pad with Previous · Next · Done; fields stay above it."
          overlay={<Keypad t={L} />}
        >
          <SetsReps
            t={L}
            name="One-Arm Dumbbell Row"
            meta="Middle Back · Dumbbell"
            focusSets
          />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Barbell Bench Press" right="Save" />}
          name="E1 · Edit, active block"
          caption="The caption says when the change applies. Replace exercise and Remove from session are plain actions (RD-12). Save is enabled because Sets changed."
        >
          <SetsReps
            t={L}
            name="Barbell Bench Press"
            meta="Chest · Barbell"
            sets="4"
            min="6"
            max="8"
            activeCaption
            edit
          />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Barbell Hack Squat" right="Save" />}
          name="E1 · Backwards range"
          caption="Shown after Save. A backwards range is an error under its field and is never swapped (D22)."
        >
          <SetsReps
            t={L}
            name="Barbell Hack Squat"
            meta="Quadriceps · Barbell"
            sets="4"
            min="10"
            max="8"
            maxError="The top of the range can't be below the bottom."
            edit
          />
        </Phone>
        <Phone
          t={L}
          sheet={
            <ModalHeader
              t={L}
              title="Planned cardio"
              right="Save"
              rightOn={false}
            />
          }
          name="PC1 · Edit"
          caption="Day row (days that already have cardio are disabled in its list), activity with the suggestion chips, minutes. Save is disabled until something changes."
        >
          <PlannedCardio t={L} />
        </Phone>
      </Section>

      <Section
        title="Dark: N1, X1, E1"
        note="design.md §15 asks for these forms in both themes."
      >
        <Phone
          t={D}
          sheet={<ModalHeader t={D} title="New block" right="Create" />}
          name="N1 · Filled, dark"
        >
          <NewBlock t={D} filled />
        </Phone>
        <Phone
          t={D}
          sheet={<ModalHeader t={D} title="Add exercise" />}
          name="X1 · Add, dark"
        >
          <Picker t={D} />
        </Phone>
        <Phone
          t={D}
          sheet={
            <ModalHeader
              t={D}
              title="One-Arm Dumbbell Row"
              right="Add"
              rightOn={false}
            />
          }
          name="E1 · Add, dark"
          overlay={<Keypad t={D} />}
        >
          <SetsReps
            t={D}
            name="One-Arm Dumbbell Row"
            meta="Middle Back · Dumbbell"
            focusSets
          />
        </Phone>
        <Phone
          t={D}
          sheet={<ModalHeader t={D} title="Barbell Bench Press" right="Save" />}
          name="E1 · Edit, active block, dark"
        >
          <SetsReps
            t={D}
            name="Barbell Bench Press"
            meta="Chest · Barbell"
            sets="4"
            min="6"
            max="8"
            activeCaption
            edit
          />
        </Phone>
      </Section>

      <Section title="Edge states">
        <Phone
          t={L}
          tabs
          name="Edge · New draft, no sessions"
          caption="One item to finish. “No sessions yet. Add one to a day.” Every day offers + Session."
        >
          <BlockScreen t={L} b={EMPTY} />
        </Phone>
        <Phone
          t={L}
          sheet={<ModalHeader t={L} title="Barbell Hack Squat" right="Save" />}
          name="Edge · Save failed"
          caption="The modal stays open, every typed value stays, the Banner explains, and the warning haptic plays. Save can be tapped again."
        >
          <SetsReps
            t={L}
            name="Barbell Hack Squat"
            meta="Quadriceps · Barbell"
            sets="4"
            min="8"
            max="10"
            banner
            activeCaption
            edit
          />
        </Phone>
        <Phone
          t={L}
          tabs
          name="Edge · Long block and session names"
          caption="Names wrap in the card, the checklist and the rows; the navigation title truncates."
        >
          <BlockScreen t={L} b={LONG} />
        </Phone>
        <Phone
          t={L}
          tabs
          name="Edge · Long session name in S1"
          caption="The full name wraps at the top of S1; long exercise names wrap and prescriptions never truncate."
        >
          <SessionScreen t={L} long />
        </Phone>
      </Section>
    </main>
  );
}
