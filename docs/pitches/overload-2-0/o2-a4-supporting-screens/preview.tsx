// Overload 2.0 · A4 — UI preview: Supporting screens (self-contained).
// Inline Layered token values (packages/shared/src/design/tokens.ts and
// status-colors.ts) and mock data only; no app imports, no network.
//
// Frames, each labelled with its design.md section:
// - iPhone 390 × 844: H1 History Workouts (light, dark, loading, error), H2
//   Calendar, H3 Exercises (light, dark, search with no match, empty), H4
//   Workout record with a New best set, H5 Exercise page (Pro light and dark,
//   Free, Free with a locked trend segment chosen, no sets yet), P1 Plan with
//   Change this week and Open a shared workout, the Change this week sheet,
//   G1 Goals (light, dark, empty), G2 Goal detail, S1 Settings (light, dark),
//   S2 Plan & access, §10 the summary's New best set card and the card
//   composer, §11 the share sheet, the structure preview and the Shared inbox.
// - Web phone 390 × 844: H1 Workouts, H3 Exercises, S1 Settings, §11 preview.
// - Web desktop 1440 × 900: H1 Workouts list and record, H3 Exercises list and
//   exercise page (Pro light, Free dark), P1 Plan two columns, G1 Goals, S1
//   Settings, S2 Plan & Billing.
//
// Decisions carried (spec.md Resolved Decisions): RD-A4-1 segments Workouts ·
// Calendar · Exercises; RD-A4-3 list meta lines; RD-A4-4 no call tags in the
// Exercises list (New best only); RD-A4-6 one week per page; RD-A4-9 trend
// segments on both clients; RD-A4-14 GoalCards with one-line rings; RD-A4-16
// grouped Settings and the rows that move from You; RD-A4-22 the New best set
// entry to a progress card; RD-A4-24 sharing shows the snapshot only; and
// OD-15 (a solid accent primary with no glow, halo or coloured shadow; a
// selected item is accentSoft plus accentEdge).
//
// Icons: Lucide glyphs stand in for the mapped SF Symbols on iPhone (icon map
// in packages/shared/src/design/icons.ts; new A4 entries listed in spec §8).
//
// Excluded from type-checking, linting, formatting checks and the production
// build (docs/pitches/**/preview.*).
import { type CSSProperties, type ReactNode } from "react";
import {
  Activity,
  ArrowUpDown,
  BadgeCheck,
  BuildingComplex,
  CalendarRange,
  CalendarSync,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleQuestionMark,
  CircleUserRound,
  Clock,
  Compass,
  Copy,
  Download,
  Dumbbell,
  ExternalLink,
  FileText,
  Image,
  Inbox,
  Info,
  Library,
  Link,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Minus,
  Palette,
  RotateCcwClock,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  SquarePen,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  User,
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
  title1: { fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em" },
  title2: { fontSize: 22, fontWeight: 650, letterSpacing: "-0.01em" },
  headline: { fontSize: 17, fontWeight: 600 },
  bodyStrong: { fontSize: 16, fontWeight: 600 },
  body: { fontSize: 16, fontWeight: 400 },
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
// Mock data

const WEEK = [
  {
    wd: "Mon",
    d: "7",
    name: "Upper B",
    meta: "Northside Strength · planned today",
    today: true,
  },
  {
    wd: "Sat",
    d: "5",
    name: "Cardio",
    meta: "Cycling · 30 min",
  },
  {
    wd: "Fri",
    d: "4",
    name: "Lower A",
    meta: "Northside Strength · 9 sets",
    best: true,
  },
  {
    wd: "Thu",
    d: "3",
    name: "Upper A",
    meta: "Northside Strength · 12 sets",
  },
  {
    wd: "Tue",
    d: "1",
    name: "Lower B",
    meta: "Skipped",
    chip: "Skipped",
  },
];

type Lift = {
  name: string;
  meta: string;
  best?: boolean;
  archived?: boolean;
};
const LIFTS: Lift[] = [
  { name: "Romanian Deadlift", meta: "Best 225 × 8 · last Dec 4", best: true },
  { name: "Barbell Back Squat", meta: "Best 265 × 5 · last Dec 4" },
  { name: "Barbell Bench Press", meta: "Best 180 × 8 · last Dec 3" },
  {
    name: "Leverage Chest Press",
    meta: "130 lb at Northside · last Dec 3",
  },
  { name: "Pull-Up", meta: "Most reps 12 · last Dec 3" },
  { name: "Dumbbell Lateral Raise", meta: "Best 25 × 14 · last Nov 30" },
  { name: "Cable Row", meta: "Best 140 × 10 at Northside · last Nov 30" },
  { name: "Hack Squat", meta: "Best 270 × 10 · last Sep 30", archived: true },
];

const TREND = [208, 211, 210, 216, 214, 219, 222, 221, 228];

// ---------------------------------------------------------------------------
// Small primitives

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
  tone = "neutral",
}: {
  t: Th;
  icon: LucideIcon;
  tone?: "neutral" | "destructive";
}) {
  return (
    <span
      aria-hidden
      style={{
        width: 36,
        height: 36,
        borderRadius: 10,
        background: t.surfaceRaised,
        display: "grid",
        placeItems: "center",
        color: tone === "destructive" ? t.destructiveText : t.textSecondary,
        flex: "none",
      }}
    >
      <Icon size={18} strokeWidth={2} />
    </span>
  );
}

function Row(p: {
  t: Th;
  title: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  icon?: LucideIcon;
  lead?: ReactNode;
  trail?: ReactNode;
  chevron?: boolean;
  external?: boolean;
  first?: boolean;
  tone?: "default" | "accent" | "destructive";
  selected?: boolean;
}) {
  const color =
    p.tone === "accent"
      ? p.t.accentText
      : p.tone === "destructive"
        ? p.t.destructiveText
        : p.t.text;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        minHeight: 56,
        padding: "10px 16px",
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
            left: p.icon || p.lead ? 64 : 16,
            height: 1,
            background: p.t.edge,
          }}
        />
      )}
      {p.icon && (
        <IconTile
          t={p.t}
          icon={p.icon}
          tone={p.tone === "destructive" ? "destructive" : "neutral"}
        />
      )}
      {p.lead}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            ...ty.bodyStrong,
            color: p.selected ? p.t.accentText : color,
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
      {p.trail}
      {p.value && (
        <span style={{ ...ty.callout, color: p.t.textSecondary }}>
          {p.value}
        </span>
      )}
      {p.chevron && (
        <ChevronRight size={18} color={p.t.textSecondary} aria-hidden />
      )}
      {p.external && (
        <ExternalLink size={16} color={p.t.textSecondary} aria-hidden />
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
  tone: "record" | "progress" | "deload" | "neutral";
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const map = {
    record: [t.recordFill, t.recordText],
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
        height: 24,
        padding: "0 8px",
        borderRadius: 999,
        background: bg,
        color: fg,
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {Icon && <Icon size={13} strokeWidth={2.4} aria-hidden />}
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
  kind?: "primary" | "secondary" | "quiet" | "destructive";
  children: ReactNode;
  icon?: LucideIcon;
  full?: boolean;
  size?: "md" | "lg";
}) {
  const style: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: size === "lg" ? 56 : 44,
    padding: "0 18px",
    borderRadius: 999,
    fontFamily: FONT,
    fontSize: 16,
    fontWeight: 600,
    border: "none",
    width: full ? "100%" : undefined,
    cursor: "pointer",
  };
  if (kind === "primary")
    Object.assign(style, { background: t.accent, color: t.onAccent });
  if (kind === "secondary")
    Object.assign(style, {
      background: t.surfaceRaised,
      color: t.text,
      boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
    });
  if (kind === "quiet")
    Object.assign(style, { background: "transparent", color: t.accentText });
  if (kind === "destructive")
    Object.assign(style, {
      background: t.surfaceRaised,
      color: t.destructiveText,
    });
  return (
    <button type="button" style={style}>
      {Icon && <Icon size={18} aria-hidden />}
      {children}
    </button>
  );
}

function Segmented({
  t,
  items,
  selected,
  locked = [],
  small,
}: {
  t: Th;
  items: string[];
  selected: number;
  locked?: number[];
  small?: boolean;
}) {
  return (
    <div
      role="tablist"
      style={{
        display: "flex",
        padding: 2,
        borderRadius: 10,
        background: t.surfaceInset,
        height: small ? 32 : 36,
      }}
    >
      {items.map((it, i) => (
        <span
          key={it}
          role="tab"
          aria-selected={i === selected}
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            borderRadius: 8,
            fontSize: 14,
            fontWeight: i === selected ? 600 : 500,
            color: i === selected ? t.text : t.textSecondary,
            background: i === selected ? t.segmentSelected : "transparent",
            boxShadow:
              i === selected && t.scheme === "light"
                ? `0 0 0 1px ${t.edge}`
                : undefined,
          }}
        >
          {locked.includes(i) && <Lock size={12} aria-hidden />}
          {it}
        </span>
      ))}
    </div>
  );
}

function Capsule({
  t,
  icon: Icon,
  label,
  text,
}: {
  t: Th;
  icon?: LucideIcon;
  label: string;
  text?: string;
}) {
  return (
    <span
      aria-label={label}
      style={{
        height: 44,
        minWidth: 44,
        padding: text ? "0 14px" : 0,
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
        color: t.text,
        fontSize: 15,
        fontWeight: 600,
      }}
    >
      {Icon && <Icon size={18} aria-hidden />}
      {text}
    </span>
  );
}

function SearchField({
  t,
  value,
  placeholder,
}: {
  t: Th;
  value?: string;
  placeholder: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        height: 44,
        padding: "0 12px",
        borderRadius: 12,
        background: t.surfaceInset,
        color: value ? t.text : t.textSecondary,
        ...ty.body,
      }}
    >
      <Search size={18} color={t.textSecondary} aria-hidden />
      <span style={{ flex: 1 }}>{value ?? placeholder}</span>
      {value && <X size={16} color={t.textSecondary} aria-label="Clear" />}
    </div>
  );
}

function ProNote({
  t,
  web,
  children,
}: {
  t: Th;
  web?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        gap: 10,
        padding: 14,
        borderRadius: 16,
        background: t.accentSoft,
        boxShadow: `inset 0 0 0 1px ${t.accentEdge}`,
        color: t.text,
        ...ty.callout,
      }}
    >
      <Sparkles
        size={18}
        color={t.accentText}
        aria-hidden
        style={{ flex: "none", marginTop: 1 }}
      />
      <div style={{ flex: 1 }}>
        {children}
        {web && (
          <div style={{ marginTop: 6, color: t.accentText, fontWeight: 600 }}>
            Explore Pro
          </div>
        )}
      </div>
      <X size={16} color={t.textSecondary} aria-label="Dismiss" />
    </div>
  );
}

function Ring({
  t,
  pct,
  size = 56,
}: {
  t: Th;
  pct: number | null;
  size?: number;
}) {
  const stroke = size >= 90 ? 9 : 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span
      role="img"
      aria-label={
        pct === null ? "No performance yet" : `${pct} percent of goal`
      }
      style={{ position: "relative", width: size, height: size, flex: "none" }}
    >
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={t.surfaceInset}
          strokeWidth={stroke}
        />
        {pct !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={t.accent}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${(c * pct) / 100} ${c}`}
          />
        )}
      </svg>
      <span
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          fontSize: size >= 90 ? 24 : 14,
          fontWeight: 700,
          whiteSpace: "nowrap",
          ...NUM,
        }}
      >
        {pct === null ? "—" : `${pct}%`}
      </span>
    </span>
  );
}

function Chart({
  t,
  height = 120,
  locked,
}: {
  t: Th;
  height?: number;
  locked?: boolean;
}) {
  if (locked)
    return (
      <div
        style={{
          height,
          display: "grid",
          placeItems: "center",
          textAlign: "center",
          color: t.textSecondary,
          ...ty.callout,
          padding: "0 24px",
        }}
      >
        <div>
          <Lock size={18} aria-hidden />
          <div style={{ marginTop: 6 }}>
            The e1RM and weight trends are part of Pro.
          </div>
        </div>
      </div>
    );
  const w = 320;
  const min = Math.min(...TREND) - 4;
  const max = Math.max(...TREND) + 4;
  const pts = TREND.map((v, i) => [
    (i / (TREND.length - 1)) * (w - 12) + 6,
    height - ((v - min) / (max - min)) * (height - 16) - 8,
  ]);
  const line = pts.map((p) => p.join(",")).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg
      viewBox={`0 0 ${w} ${height}`}
      width="100%"
      height={height}
      aria-hidden
    >
      <polygon
        points={`6,${height} ${line} ${w - 6},${height}`}
        fill={t.accentSoft}
      />
      <polyline
        points={line}
        fill="none"
        stroke={t.accent}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      {pts.map(([x, y], i) =>
        i === 4 ? (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={4}
            fill={t.surface}
            stroke={t.accent}
            strokeWidth={2}
          />
        ) : null,
      )}
      <circle cx={last[0]} cy={last[1]} r={4.5} fill={t.accent} />
    </svg>
  );
}

function Skel({ t, w, h = 14 }: { t: Th; w: number | string; h?: number }) {
  return (
    <span
      style={{
        display: "block",
        width: w,
        height: h,
        borderRadius: 6,
        background: t.surfaceInset,
      }}
    />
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
  children,
  overlay,
}: {
  t: Th;
  label: string;
  tab?: string;
  web?: boolean;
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
            overload.app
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

const SIDEBAR_SUB: Record<string, string[]> = {
  Plan: ["Plan library", "Exercises", "Gyms"],
  You: ["Profile", "Friends", "Shared"],
};

function Desktop({
  t,
  label,
  active,
  sub,
  children,
}: {
  t: Th;
  label: string;
  active: string;
  sub?: string;
  children: ReactNode;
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
                        color: s === sub ? t.text : t.textSecondary,
                        fontWeight: s === sub ? 600 : 400,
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
          ).map(([name, Icon]) => (
            <div
              key={name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                height: 36,
                padding: "0 10px",
                fontSize: 14,
                color: t.textSecondary,
              }}
            >
              <Icon size={17} aria-hidden />
              {name}
            </div>
          ))}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 10px",
              fontSize: 14,
            }}
          >
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 999,
                background: t.surfaceInset,
                display: "grid",
                placeItems: "center",
                fontWeight: 600,
              }}
            >
              TR
            </span>
            <span style={{ flex: 1 }}>@troy</span>
            <Settings size={18} color={t.textSecondary} aria-label="Settings" />
          </div>
        </aside>
        <main
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "32px 40px 48px",
          }}
        >
          <div style={{ maxWidth: 1200, margin: "0 auto" }}>{children}</div>
        </main>
      </div>
    </figure>
  );
}

function NavBar({
  t,
  title,
  right,
  back = "Back",
}: {
  t: Th;
  title: string;
  right?: ReactNode;
  back?: string;
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr",
        alignItems: "center",
        height: 52,
        margin: "0 -4px 4px",
      }}
    >
      <span aria-label={back}>
        <Capsule t={t} icon={ChevronLeft} label={back} />
      </span>
      <span
        style={{
          ...ty.headline,
          maxWidth: 200,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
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

function TabTitle({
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
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        margin: "8px 0 16px",
      }}
    >
      <h1 style={{ ...ty.title1, margin: 0, color: t.text }}>{title}</h1>
      {right}
    </div>
  );
}

// ---------------------------------------------------------------------------
// H1 History · Workouts

function DateCol({
  t,
  wd,
  d,
  accent,
}: {
  t: Th;
  wd: string;
  d: string;
  accent?: boolean;
}) {
  return (
    <span style={{ width: 40, textAlign: "center", flex: "none" }}>
      <span style={{ display: "block", ...ty.caption, color: t.textSecondary }}>
        {wd}
      </span>
      <span
        style={{
          display: "block",
          ...ty.title2,
          ...NUM,
          color: accent ? t.accentText : t.text,
        }}
      >
        {d}
      </span>
    </span>
  );
}

function WeekRows({ t, selected }: { t: Th; selected?: string }) {
  return (
    <Group t={t}>
      {WEEK.map((r, i) => (
        <Row
          key={r.name + r.d}
          t={t}
          first={i === 0}
          selected={selected === r.name}
          lead={<DateCol t={t} wd={r.wd} d={r.d} accent={r.today} />}
          title={
            <span style={{ color: r.today ? t.accentText : undefined }}>
              {r.name}
            </span>
          }
          sub={r.meta}
          trail={
            r.best ? (
              <Tag t={t} tone="record" icon={Trophy}>
                New best
              </Tag>
            ) : r.chip ? (
              <Tag t={t} tone="neutral">
                {r.chip}
              </Tag>
            ) : undefined
          }
          chevron={!r.chip}
        />
      ))}
    </Group>
  );
}

function HistoryHeader({ t, seg }: { t: Th; seg: number }) {
  return (
    <>
      <TabTitle
        t={t}
        title="History"
        right={<Capsule t={t} icon={Search} label="Search exercises" />}
      />
      <Segmented
        t={t}
        items={["Workouts", "Calendar", "Exercises"]}
        selected={seg}
      />
    </>
  );
}

function WeekHeader({ t }: { t: Th }) {
  return (
    <>
      <Label
        t={t}
        right={
          <span style={{ display: "flex", gap: 8 }}>
            <Capsule t={t} icon={ChevronLeft} label="Previous week" />
            <Capsule t={t} icon={ChevronRight} label="Next week" />
          </span>
        }
      >
        This week
      </Label>
      <div
        style={{
          ...ty.caption,
          color: t.textSecondary,
          margin: "-4px 4px 10px",
        }}
      >
        Strength Block 2 · Week 4 of 6 · Dec 1 – 7
      </div>
    </>
  );
}

function EarlierBlocks({ t }: { t: Th }) {
  return (
    <>
      <Label t={t}>Earlier blocks</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          title="Strength Block 1"
          sub="Oct 19 – Nov 29"
          chevron
        />
        <Row t={t} title="Hypertrophy Base" sub="Sep 7 – Oct 18" chevron />
      </Group>
    </>
  );
}

function HistoryWorkouts({ t }: { t: Th }) {
  return (
    <>
      <HistoryHeader t={t} seg={0} />
      <WeekHeader t={t} />
      <WeekRows t={t} />
      <EarlierBlocks t={t} />
    </>
  );
}

function HistoryLoading({ t }: { t: Th }) {
  return (
    <>
      <HistoryHeader t={t} seg={0} />
      <div style={{ margin: "28px 4px 12px" }}>
        <Skel t={t} w={90} h={12} />
      </div>
      <Group t={t}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              display: "flex",
              gap: 12,
              padding: 16,
              alignItems: "center",
            }}
          >
            <Skel t={t} w={36} h={36} />
            <div style={{ flex: 1, display: "grid", gap: 6 }}>
              <Skel t={t} w="55%" />
              <Skel t={t} w="75%" h={11} />
            </div>
          </div>
        ))}
      </Group>
    </>
  );
}

function ErrorBlock({ t, text }: { t: Th; text: string }) {
  return (
    <div
      style={{ ...card(t), padding: 24, textAlign: "center", marginTop: 24 }}
    >
      <Info size={22} color={t.textSecondary} aria-hidden />
      <div style={{ ...ty.bodyStrong, marginTop: 8 }}>{text}</div>
      <div
        style={{ ...ty.callout, color: t.textSecondary, margin: "4px 0 14px" }}
      >
        Check your connection and try again.
      </div>
      <Btn t={t} kind="secondary">
        Retry
      </Btn>
    </div>
  );
}

function HistoryError({ t }: { t: Th }) {
  return (
    <>
      <HistoryHeader t={t} seg={0} />
      <ErrorBlock t={t} text="History didn't load." />
    </>
  );
}

// ---------------------------------------------------------------------------
// H2 Calendar

function HistoryCalendar({ t }: { t: Th }) {
  const marks: Record<number, "w" | "p" | "s" | "c"> = {
    1: "s",
    3: "w",
    4: "w",
    5: "c",
    7: "p",
    10: "p",
    24: "w",
    26: "w",
    27: "w",
    28: "c",
    30: "w",
  };
  const cells = Array.from({ length: 35 }, (_, i) => i - 0);
  return (
    <>
      <HistoryHeader t={t} seg={1} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          margin: "20px 4px 12px",
        }}
      >
        <span style={{ ...ty.title2 }}>December 2026</span>
        <span style={{ display: "flex", gap: 8 }}>
          <Capsule t={t} icon={ChevronLeft} label="Previous month" />
          <Capsule t={t} icon={ChevronRight} label="Next month" />
        </span>
      </div>
      <div style={{ ...card(t), padding: 12 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: 4,
            textAlign: "center",
            ...ty.caption,
            color: t.textSecondary,
            marginBottom: 6,
          }}
        >
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: 4,
          }}
        >
          {cells.map((i) => {
            const day = i - 0 + 1 <= 31 ? i + 1 : 0;
            const m = marks[day];
            const today = day === 7;
            return (
              <span
                key={i}
                style={{
                  height: 44,
                  borderRadius: 10,
                  background: day ? t.surfaceRaised : "transparent",
                  boxShadow: today ? `inset 0 0 0 2px ${t.accent}` : undefined,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  fontSize: 14,
                  fontWeight: today ? 700 : 500,
                  ...NUM,
                }}
              >
                {day || ""}
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 999,
                    background:
                      m === "w"
                        ? t.accent
                        : m === "p"
                          ? "transparent"
                          : m === "c"
                            ? t.textSecondary
                            : m === "s"
                              ? t.surfaceStrong
                              : "transparent",
                    boxShadow:
                      m === "p" ? `inset 0 0 0 1.5px ${t.accent}` : undefined,
                  }}
                />
              </span>
            );
          })}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          gap: 14,
          flexWrap: "wrap",
          ...ty.caption,
          color: t.textSecondary,
          margin: "10px 4px",
        }}
      >
        <span>● Workout</span>
        <span>○ Planned</span>
        <span>● Cardio</span>
        <span>● Skipped or shifted</span>
      </div>
      <Label t={t}>Thu, Dec 3</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          title="Upper A"
          sub="Northside Strength · 12 sets"
          chevron
        />
      </Group>
    </>
  );
}

// ---------------------------------------------------------------------------
// H3 History · Exercises

function LiftRows({
  t,
  lifts,
  selected,
}: {
  t: Th;
  lifts: Lift[];
  selected?: string;
}) {
  return (
    <Group t={t} style={selected ? { padding: 6 } : undefined}>
      {lifts.map((l, i) => (
        <Row
          key={l.name}
          t={t}
          first={i === 0}
          selected={selected === l.name}
          title={l.name}
          sub={l.meta}
          trail={
            l.best ? (
              <Tag t={t} tone="record" icon={Trophy}>
                New best
              </Tag>
            ) : l.archived ? (
              <Tag t={t} tone="neutral">
                Archived
              </Tag>
            ) : undefined
          }
          chevron
        />
      ))}
    </Group>
  );
}

function SortLine({ t }: { t: Th }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        margin: "14px 4px 10px",
      }}
    >
      <span style={{ ...ty.caption, color: t.textSecondary }}>
        14 exercises · most recent first
      </span>
      <span
        aria-label="Sort: Recent"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          height: 44,
          color: t.accentText,
          fontWeight: 600,
          fontSize: 15,
        }}
      >
        <ArrowUpDown size={15} aria-hidden /> Recent
      </span>
    </div>
  );
}

function HistoryExercises({ t }: { t: Th }) {
  return (
    <>
      <HistoryHeader t={t} seg={2} />
      <div style={{ marginTop: 16 }}>
        <SearchField t={t} placeholder="Search exercises you've logged" />
      </div>
      <SortLine t={t} />
      <LiftRows t={t} lifts={LIFTS} />
    </>
  );
}

function HistoryExercisesNoMatch({ t }: { t: Th }) {
  return (
    <>
      <HistoryHeader t={t} seg={2} />
      <div style={{ marginTop: 16 }}>
        <SearchField t={t} value="rdl" placeholder="" />
      </div>
      <div
        style={{
          textAlign: "center",
          padding: "48px 24px",
          color: t.textSecondary,
          ...ty.callout,
        }}
      >
        No logged exercise matches “rdl”.
        <div style={{ marginTop: 10 }}>
          <Btn t={t} kind="quiet">
            Clear search
          </Btn>
        </div>
      </div>
    </>
  );
}

function HistoryExercisesEmpty({ t }: { t: Th }) {
  return (
    <>
      <HistoryHeader t={t} seg={2} />
      <div
        style={{ ...card(t), padding: 28, textAlign: "center", marginTop: 24 }}
      >
        <Dumbbell size={26} color={t.textSecondary} aria-hidden />
        <div style={{ ...ty.bodyStrong, marginTop: 10 }}>
          No lifts logged yet.
        </div>
        <div style={{ ...ty.callout, color: t.textSecondary, marginTop: 4 }}>
          Log a workout and every lift shows up here.
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// H4 Workout record

function SetLine({ t, n, w, r }: { t: Th; n: number; w: string; r: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        minHeight: 44,
        borderTop: `1px solid ${t.edge}`,
        ...NUM,
      }}
    >
      <span style={{ width: 56, color: t.textSecondary, ...ty.callout }}>
        Set {n}
      </span>
      <span style={{ flex: 1, ...ty.body }}>
        {w} × {r}
      </span>
      <ChevronRight size={16} color={t.textSecondary} aria-hidden />
    </div>
  );
}

function WorkoutRecord({ t }: { t: Th }) {
  return (
    <>
      <NavBar
        t={t}
        title="Upper A"
        right={
          <>
            <Capsule t={t} label="Edit workout" text="Edit" />
            <Capsule t={t} icon={Share2} label="Share" />
          </>
        }
      />
      <div
        style={{ ...ty.caption, color: t.textSecondary, margin: "0 4px 14px" }}
      >
        Thu, Dec 3 · Northside Strength · 12 sets
      </div>
      <div style={{ ...card(t), padding: "14px 16px 10px", marginBottom: 12 }}>
        <Tag t={t} tone="record" icon={Trophy}>
          New best set
        </Tag>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            margin: "8px 0 2px",
          }}
        >
          <span style={{ ...ty.headline, color: t.accentText }}>
            Barbell Bench Press
          </span>
          <ChevronRight size={16} color={t.accentText} aria-hidden />
        </div>
        <div style={{ ...ty.caption, color: t.textSecondary, marginBottom: 6 }}>
          Your best was 180 × 8 on Nov 19
        </div>
        <SetLine t={t} n={1} w="185 lb" r={8} />
        <SetLine t={t} n={2} w="185 lb" r={8} />
        <SetLine t={t} n={3} w="180 lb" r={8} />
        <div style={{ paddingTop: 8 }}>
          <Btn t={t} kind="secondary" icon={Image}>
            Make a progress card
          </Btn>
        </div>
      </div>
      <div style={{ ...card(t), padding: "14px 16px 10px", marginBottom: 12 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 6,
          }}
        >
          <span style={{ ...ty.headline }}>Leverage Chest Press</span>
          <Tag t={t} tone="neutral">
            Added
          </Tag>
        </div>
        <SetLine t={t} n={1} w="130 lb" r={10} />
        <SetLine t={t} n={2} w="130 lb" r={9} />
        <div
          style={{ ...ty.caption, color: t.textSecondary, padding: "8px 0" }}
        >
          2 of 3 planned sets — counts toward your strength trend, not your
          progress check.
        </div>
        <Btn t={t} kind="quiet">
          I meant to do fewer
        </Btn>
      </div>
      <div style={{ ...card(t), padding: "14px 16px 10px", marginBottom: 12 }}>
        <div style={{ ...ty.headline, marginBottom: 6 }}>Pull-Up</div>
        <SetLine t={t} n={1} w="Bodyweight" r={12} />
        <SetLine t={t} n={2} w="Bodyweight" r={10} />
      </div>
      <p style={{ ...ty.caption, color: t.textSecondary, margin: "4px 4px" }}>
        Edit workout corrects exercises and adds sets. Nothing is deleted.
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------
// H5 Exercise page

function RecordTile({
  t,
  label,
  value,
  unit,
  note,
  locked,
}: {
  t: Th;
  label: string;
  value?: string;
  unit?: string;
  note?: string;
  locked?: boolean;
}) {
  return (
    <div style={{ ...card(t), padding: 14, minHeight: 92 }}>
      <div style={{ ...ty.caption, color: t.textSecondary }}>{label}</div>
      {locked ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginTop: 10,
            color: t.textSecondary,
            ...ty.callout,
          }}
        >
          <Lock size={15} aria-hidden /> Part of Pro
        </div>
      ) : (
        <>
          <div style={{ ...ty.title2, ...NUM, marginTop: 6 }}>
            {value}
            {unit && (
              <span
                style={{ ...ty.caption, color: t.textSecondary, marginLeft: 4 }}
              >
                {unit}
              </span>
            )}
          </div>
          {note && (
            <div
              style={{
                ...ty.caption,
                ...NUM,
                color: t.textSecondary,
                marginTop: 2,
              }}
            >
              {note}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ExerciseBody({
  t,
  free,
  web,
  lockedSeg,
  wide,
}: {
  t: Th;
  free?: boolean;
  web?: boolean;
  lockedSeg?: boolean;
  wide?: boolean;
}) {
  return (
    <>
      <div style={{ margin: "4px 4px 0" }}>
        <h2 style={{ ...ty.title2, margin: 0 }}>Barbell Bench Press</h2>
        <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 2 }}>
          Chest · Barbell
        </div>
      </div>
      {!free && (
        <>
          <Label t={t}>Next time</Label>
          <div style={{ ...card(t), padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Tag t={t} tone="progress" icon={TrendingUp}>
                Progress
              </Tag>
              <span style={{ ...ty.bodyStrong }}>Try 190 lb (+5 lb)</span>
            </div>
            <div
              style={{ ...ty.callout, color: t.textSecondary, marginTop: 8 }}
            >
              8 reps on every set, 2 sessions running.
            </div>
          </div>
        </>
      )}
      {free && (
        <div style={{ marginTop: 16 }}>
          <ProNote t={t} web={web}>
            <strong>Strength insights are part of Pro.</strong> See estimated
            strength trends, personal-record insights, and smarter progression
            recommendations based on your training history.
          </ProNote>
        </div>
      )}
      <Label t={t}>Records</Label>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: wide ? "repeat(4, 1fr)" : "1fr 1fr",
          gap: 10,
        }}
      >
        <RecordTile t={t} label="Best set" value="185 × 8" note="Dec 3" />
        <RecordTile
          t={t}
          label="Best e1RM"
          value="234"
          unit="lb"
          note="estimate · Dec 3"
          locked={free}
        />
        <RecordTile
          t={t}
          label="Heaviest"
          value="195"
          unit="lb"
          note="for 5 · Nov 9"
        />
        <RecordTile
          t={t}
          label="Rep records"
          value="5"
          note="135–195 lb"
          locked={free}
        />
      </div>
      {!free && (
        <div
          style={{
            margin: "10px 4px 0",
            color: t.accentText,
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          All rep records ›
        </div>
      )}
      <div
        style={{ ...ty.caption, color: t.textSecondary, margin: "8px 4px 0" }}
      >
        Working sets of finished workouts. Deload weeks don't count.
      </div>
      <Label t={t}>Trend</Label>
      <div style={{ ...card(t), padding: 14 }}>
        <Segmented
          t={t}
          items={["e1RM", "Weight", "Reps"]}
          selected={free ? (lockedSeg ? 0 : 2) : 0}
          locked={free ? [0, 1] : []}
          small
        />
        {!(free && lockedSeg) && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              margin: "12px 2px 4px",
              ...ty.caption,
              color: t.textSecondary,
            }}
          >
            <span>{free ? "Reps (best set)" : "e1RM"}</span>
            <span style={{ ...NUM }}>
              {free ? "Last " : "Current "}
              <strong style={{ color: t.text }}>{free ? "8" : "234 lb"}</strong>
            </span>
          </div>
        )}
        <Chart t={t} locked={free && lockedSeg} />
        {!(free && lockedSeg) && (
          <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 6 }}>
            9 sessions ·{" "}
            {free ? "reps of each session's best set" : "Epley estimate"} · ○
            deload week
          </div>
        )}
      </div>
      <Label t={t}>Sessions</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          title="Dec 3 · Upper A"
          sub="185 × 8, 185 × 8, 180 × 8 · RIR 1"
          trail={
            free ? undefined : (
              <Tag t={t} tone="progress" icon={TrendingUp}>
                Progress
              </Tag>
            )
          }
          chevron
        />
        <Row
          t={t}
          title="Nov 26 · Upper A"
          sub="180 × 8, 180 × 8, 180 × 7"
          chevron
        />
        <Row
          t={t}
          title="Nov 19 · Upper A"
          sub="180 × 8, 180 × 7, 175 × 8 · Deload week"
          chevron
        />
      </Group>
      <Label t={t}>Goals</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          lead={<Ring t={t} pct={86} size={44} />}
          title="225 lb × 5"
          sub="e1RM 234 of 263 lb"
          chevron
        />
      </Group>
      <Label t={t}>About</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          title="About this exercise"
          sub="Chest · also trains Triceps, Shoulders"
          chevron
        />
      </Group>
    </>
  );
}

function ExercisePage({
  t,
  free,
  lockedSeg,
}: {
  t: Th;
  free?: boolean;
  lockedSeg?: boolean;
}) {
  return (
    <>
      <NavBar t={t} title="Barbell Bench Press" />
      <ExerciseBody t={t} free={free} lockedSeg={lockedSeg} />
    </>
  );
}

function MachineScope({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Leverage Chest Press" />
      <div style={{ margin: "4px 4px 12px" }}>
        <h2 style={{ ...ty.title2, margin: 0 }}>Leverage Chest Press</h2>
        <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 2 }}>
          Chest · Machine
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            height: 44,
            padding: "0 14px",
            borderRadius: 999,
            background: t.accentSoft,
            boxShadow: `inset 0 0 0 1px ${t.accentEdge}`,
            color: t.accentText,
            fontWeight: 600,
            fontSize: 15,
          }}
        >
          <MapPin size={16} aria-hidden /> Northside Strength{" "}
          <ChevronDown size={16} aria-hidden />
        </span>
        <span style={{ ...ty.caption, color: t.textSecondary }}>
          Records and trend for this gym
        </span>
      </div>
      <div
        style={{ ...card(t), padding: 28, textAlign: "center", marginTop: 20 }}
      >
        <div style={{ ...ty.bodyStrong }}>No sets logged yet.</div>
        <div style={{ ...ty.callout, color: t.textSecondary, marginTop: 4 }}>
          Log it in a workout and its sessions, records, and trend show up here.
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Desktop History

function DesktopTitle({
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
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 24,
      }}
    >
      <h1 style={{ ...ty.title1, margin: 0 }}>{title}</h1>
      {right}
    </div>
  );
}

function DesktopHistoryWorkouts({ t }: { t: Th }) {
  return (
    <>
      <DesktopTitle
        t={t}
        title="History"
        right={
          <div style={{ width: 380 }}>
            <Segmented
              t={t}
              items={["Workouts", "Calendar", "Exercises"]}
              selected={0}
            />
          </div>
        }
      />
      <div
        style={{ display: "grid", gridTemplateColumns: "380px 1fr", gap: 24 }}
      >
        <div>
          <WeekHeader t={t} />
          <WeekRows t={t} selected="Upper A" />
          <EarlierBlocks t={t} />
        </div>
        <div>
          <div style={{ marginTop: 18 }}>
            <WorkoutRecordDesktop t={t} />
          </div>
        </div>
      </div>
    </>
  );
}

function WorkoutRecordDesktop({ t }: { t: Th }) {
  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 6,
        }}
      >
        <h2 style={{ ...ty.title2, margin: 0 }}>Upper A</h2>
        <span style={{ display: "flex", gap: 8 }}>
          <Btn t={t} kind="secondary" icon={SquarePen}>
            Edit workout
          </Btn>
          <Capsule t={t} icon={Share2} label="Share" />
        </span>
      </div>
      <div style={{ ...ty.caption, color: t.textSecondary, marginBottom: 16 }}>
        Thu, Dec 3 · Northside Strength · 12 sets
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div style={{ ...card(t), padding: "14px 16px 12px" }}>
          <Tag t={t} tone="record" icon={Trophy}>
            New best set
          </Tag>
          <div
            style={{ ...ty.headline, color: t.accentText, margin: "8px 0 2px" }}
          >
            Barbell Bench Press ›
          </div>
          <div
            style={{ ...ty.caption, color: t.textSecondary, marginBottom: 6 }}
          >
            Your best was 180 × 8 on Nov 19
          </div>
          <SetLine t={t} n={1} w="185 lb" r={8} />
          <SetLine t={t} n={2} w="185 lb" r={8} />
          <SetLine t={t} n={3} w="180 lb" r={8} />
          <div style={{ paddingTop: 8 }}>
            <Btn t={t} kind="secondary" icon={Image}>
              Make a progress card
            </Btn>
          </div>
        </div>
        <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
          <div style={{ ...card(t), padding: "14px 16px 12px" }}>
            <div style={{ ...ty.headline, marginBottom: 6 }}>
              Leverage Chest Press
            </div>
            <SetLine t={t} n={1} w="130 lb" r={10} />
            <SetLine t={t} n={2} w="130 lb" r={9} />
          </div>
          <div style={{ ...card(t), padding: "14px 16px 12px" }}>
            <div style={{ ...ty.headline, marginBottom: 6 }}>Pull-Up</div>
            <SetLine t={t} n={1} w="Bodyweight" r={12} />
            <SetLine t={t} n={2} w="Bodyweight" r={10} />
          </div>
        </div>
      </div>
    </>
  );
}

function DesktopHistoryExercises({ t, free }: { t: Th; free?: boolean }) {
  return (
    <>
      <DesktopTitle
        t={t}
        title="History"
        right={
          <div style={{ width: 380 }}>
            <Segmented
              t={t}
              items={["Workouts", "Calendar", "Exercises"]}
              selected={2}
            />
          </div>
        }
      />
      <div
        style={{ display: "grid", gridTemplateColumns: "380px 1fr", gap: 24 }}
      >
        <div>
          <SearchField t={t} placeholder="Search exercises you've logged" />
          <SortLine t={t} />
          <LiftRows t={t} lifts={LIFTS} selected="Barbell Bench Press" />
        </div>
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 8,
              marginBottom: -36,
            }}
          >
            <Btn t={t} kind="secondary" icon={Target}>
              Set a goal
            </Btn>
          </div>
          <ExerciseBody t={t} free={free} web wide />
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// P1 Plan

function PlanRoot({ t, web }: { t: Th; web?: boolean }) {
  return (
    <>
      <TabTitle
        t={t}
        title="Plan"
        right={
          web ? undefined : (
            <Capsule
              t={t}
              icon={SquarePen}
              label="Edit block"
              text="Edit block"
            />
          )
        }
      />
      <div style={{ ...card(t), padding: 18 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            ...ty.label,
            color: t.textSecondary,
          }}
        >
          <span>Strength Block 2</span>
          <span>Week 4 of 6</span>
        </div>
        <div style={{ ...ty.title2, marginTop: 8 }}>Upper / Lower</div>
        <div
          style={{
            height: 6,
            borderRadius: 999,
            background: t.surfaceInset,
            margin: "12px 0 8px",
          }}
        >
          <div
            style={{
              width: "62%",
              height: 6,
              borderRadius: 999,
              background: t.accent,
            }}
          />
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            ...ty.caption,
            color: t.textSecondary,
          }}
        >
          <span>Nov 9 – Dec 20 · deload every 6 weeks</span>
          <span style={{ color: t.accentText, fontWeight: 600 }}>
            Share block
          </span>
        </div>
      </div>
      <Label t={t}>This week</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          lead={<DateCol t={t} wd="Mon" d="7" accent />}
          title="Upper B"
          sub="Today"
          chevron
        />
        <Row
          t={t}
          lead={<DateCol t={t} wd="Tue" d="8" />}
          title="Lower B"
          sub="Planned"
          chevron
        />
        <Row
          t={t}
          lead={<DateCol t={t} wd="Thu" d="10" />}
          title="Upper A"
          sub="Planned"
          chevron
        />
      </Group>
      <Label t={t}>Sessions</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={Dumbbell}
          title="Upper A"
          sub="Thu · 5 exercises · 15 sets"
          chevron
        />
        <Row
          t={t}
          icon={Dumbbell}
          title="Upper B"
          sub="Mon · 5 exercises · 14 sets"
          chevron
        />
        <Row
          t={t}
          icon={Dumbbell}
          title="Lower A"
          sub="Fri · 4 exercises · 12 sets"
          chevron
        />
      </Group>
      <Group t={t} style={{ marginTop: 12 }}>
        <Row
          t={t}
          first
          icon={CalendarSync}
          title="Change this week"
          sub="Swap a day or skip a workout"
          chevron
        />
      </Group>
      <Label t={t}>Training resources</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={Dumbbell}
          title="Exercises"
          sub="The library, your own exercises, and each one's history"
          chevron
        />
        <Row
          t={t}
          icon={BuildingComplex}
          title="Gyms"
          sub="Where you train, and machine weights per gym"
          chevron
        />
      </Group>
      <Label t={t}>Plan library</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={Library}
          title="Plan Library"
          sub="1 draft · 2 archived"
          chevron
        />
        <Row
          t={t}
          icon={Download}
          title="Open a shared workout"
          sub="Paste a link or code someone sent you"
          chevron
        />
      </Group>
    </>
  );
}

function ChangeWeekSheet({ t }: { t: Th }) {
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
    <>
      <div style={{ position: "absolute", inset: 0, background: t.scrim }} />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 520,
          borderRadius: "28px 28px 0 0",
          background: t.glassSolid,
          boxShadow: `0 -1px 0 ${t.glassEdge}`,
          padding: "10px 16px 32px",
        }}
      >
        <div
          style={{
            width: 36,
            height: 5,
            borderRadius: 999,
            background: t.surfaceStrong,
            margin: "0 auto 12px",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span style={{ ...ty.headline }}>This week</span>
          <Capsule t={t} icon={X} label="Close" />
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: 6,
            margin: "14px 0",
          }}
        >
          {days.map(([wd, d, , on]) => (
            <span
              key={wd}
              style={{
                height: 60,
                borderRadius: 12,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: d === "10" ? t.accentSoft : t.surfaceRaised,
                boxShadow:
                  d === "10" ? `inset 0 0 0 1px ${t.accentEdge}` : undefined,
                color: on ? t.accentText : t.text,
                fontSize: 12,
                ...NUM,
              }}
            >
              <span style={{ color: t.textSecondary }}>{wd}</span>
              <span style={{ fontSize: 17, fontWeight: 650 }}>{d}</span>
            </span>
          ))}
        </div>
        <div style={{ ...card(t), padding: 16 }}>
          <div style={{ ...ty.caption, color: t.textSecondary }}>
            Thu, Dec 10
          </div>
          <div style={{ ...ty.headline, marginTop: 2 }}>Upper A</div>
          <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 2 }}>
            5 exercises · 15 sets
          </div>
        </div>
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          <Btn t={t} kind="secondary" icon={CalendarSync} full>
            Swap day
          </Btn>
          <Btn t={t} kind="secondary" icon={Minus} full>
            Skip workout
          </Btn>
        </div>
        <div
          style={{
            ...ty.caption,
            color: t.textSecondary,
            textAlign: "center",
            marginTop: 12,
          }}
        >
          Changes apply to this week only.
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// G1 Goals

type GoalMock = {
  ex: string;
  target: string;
  pct: number | null;
  line: string;
  arch?: string;
};
const GOALS: GoalMock[] = [
  {
    ex: "Barbell Bench Press",
    target: "225 lb × 5",
    pct: 86,
    line: "e1RM 234 of 263 lb",
  },
  {
    ex: "Leverage Chest Press",
    target: "180 lb × 10",
    pct: 75,
    line: "e1RM 182 of 240 lb · Northside Strength",
  },
  {
    ex: "Romanian Deadlift",
    target: "275 lb × 8",
    pct: 81,
    line: "e1RM 285 of 348 lb",
  },
  {
    ex: "Barbell Overhead Press",
    target: "135 lb × 5",
    pct: null,
    line: "No performance recorded yet",
  },
];

function GoalCard({ t, g }: { t: Th; g: GoalMock }) {
  return (
    <div
      style={{
        ...card(t),
        padding: 16,
        display: "flex",
        gap: 14,
        alignItems: "center",
      }}
    >
      <Ring t={t} pct={g.pct} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...ty.label, color: t.textSecondary }}>Goal · {g.ex}</div>
        <div style={{ ...ty.title2, ...NUM, marginTop: 2 }}>{g.target}</div>
        <div
          style={{
            ...ty.caption,
            ...NUM,
            color: t.textSecondary,
            marginTop: 2,
          }}
        >
          {g.line}
        </div>
      </div>
      <ChevronRight size={18} color={t.textSecondary} aria-hidden />
    </div>
  );
}

function ReachedCard({ t }: { t: Th }) {
  return (
    <div style={{ ...card(t), padding: 16 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          color: t.accentText,
          ...ty.bodyStrong,
        }}
      >
        <Check size={18} aria-hidden /> Goal reached
      </div>
      <div style={{ ...ty.headline, marginTop: 6 }}>
        Barbell Back Squat · 275 lb × 5
      </div>
      <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 2 }}>
        Reached Dec 4
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <Btn t={t}>Set a new goal</Btn>
        <Btn t={t} kind="quiet">
          Done
        </Btn>
      </div>
    </div>
  );
}

function GoalsRoot({ t }: { t: Th }) {
  return (
    <>
      <TabTitle t={t} title="Goals" />
      <ReachedCard t={t} />
      <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
        {GOALS.map((g) => (
          <GoalCard key={g.ex} t={t} g={g} />
        ))}
      </div>
      <Group t={t} style={{ marginTop: 16 }}>
        <Row t={t} first title="Goal history" value="4" chevron />
      </Group>
      <div style={{ marginTop: 16 }}>
        <Btn t={t} full size="lg">
          New goal
        </Btn>
      </div>
    </>
  );
}

function GoalsEmpty({ t }: { t: Th }) {
  return (
    <>
      <TabTitle t={t} title="Goals" />
      <div style={{ ...card(t), padding: 28, textAlign: "center" }}>
        <Target size={26} color={t.textSecondary} aria-hidden />
        <div style={{ ...ty.bodyStrong, marginTop: 10 }}>No goals yet.</div>
        <div
          style={{
            ...ty.callout,
            color: t.textSecondary,
            margin: "4px 0 16px",
          }}
        >
          Set a weight × reps target for a lift to track it here.
        </div>
        <Btn t={t}>New goal</Btn>
      </div>
    </>
  );
}

function GoalDetail({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Goal" />
      <div style={{ textAlign: "center", padding: "8px 0 4px" }}>
        <div style={{ ...ty.caption, color: t.textSecondary }}>
          Barbell Bench Press · set Nov 2
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            margin: "16px 0",
          }}
        >
          <Ring t={t} pct={86} size={104} />
        </div>
        <div style={{ ...ty.title1, ...NUM }}>225 lb × 5</div>
      </div>
      <Group t={t} style={{ marginTop: 16 }}>
        <Row
          t={t}
          first
          title="Best"
          sub="234 lb e1RM · from 185 × 8 · Dec 3"
        />
        <Row t={t} title="Target" sub="263 lb e1RM" />
      </Group>
      <div style={{ ...ty.caption, color: t.textSecondary, margin: "8px 4px" }}>
        Best session across all gyms. Epley estimate, same as the trend.
      </div>
      <Group t={t} style={{ marginTop: 12 }}>
        <Row
          t={t}
          first
          title={<span style={{ color: t.accentText }}>Exercise history</span>}
          chevron
        />
      </Group>
      <div style={{ marginTop: 20, textAlign: "center" }}>
        <Btn t={t} kind="destructive">
          Archive goal
        </Btn>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// S1 Settings

function SettingsList({ t, web }: { t: Th; web?: boolean }) {
  return (
    <>
      <Label t={t} style={{ marginTop: 8 }}>
        Account
      </Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={User}
          title="Account details"
          sub="Name and email"
          chevron
        />
        <Row
          t={t}
          icon={ShieldCheck}
          title="Profile & privacy"
          sub="Hidden from search · Workouts from friends"
          chevron
        />
        <Row t={t} icon={Clock} title="Time zone" value="Chicago" chevron />
      </Group>
      <Label t={t}>Plan</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={BadgeCheck}
          title={web ? "Plan & Billing" : "Plan & access"}
          sub="Pro — included for everyone"
          chevron
        />
      </Group>
      <Label t={t}>App</Label>
      <Group t={t}>
        {web ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "10px 16px",
            }}
          >
            <IconTile t={t} icon={Palette} />
            <span style={{ ...ty.bodyStrong, flex: 1 }}>Appearance</span>
            <div style={{ width: 210 }}>
              <Segmented
                t={t}
                items={["System", "Light", "Dark"]}
                selected={0}
                small
              />
            </div>
          </div>
        ) : (
          <Row
            t={t}
            first
            icon={Palette}
            title="Appearance"
            value="System"
            chevron
          />
        )}
        <Row t={t} icon={Sparkles} title="What's New" chevron />
        <Row t={t} icon={Compass} title="Take a tour" chevron />
      </Group>
      <Label t={t}>Help</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={CircleQuestionMark}
          title="Help & guides"
          chevron
        />
        <Row t={t} icon={MessageSquare} title="Send feedback" chevron />
      </Group>
      <Label t={t}>Your data</Label>
      <Group t={t}>
        <Row t={t} first icon={Download} title="Export your data" chevron />
        <Row t={t} icon={FileText} title="Privacy Policy" external />
      </Group>
      {!web && (
        <>
          <Label t={t}>About</Label>
          <Group t={t}>
            <Row t={t} first icon={Info} title="About this app" chevron />
            <Row
              t={t}
              icon={Activity}
              title="Diagnostics"
              sub="Development and staging builds only"
              chevron
            />
          </Group>
          <div
            style={{ ...ty.caption, color: t.textSecondary, margin: "8px 4px" }}
          >
            Overload 1.0.0 (5) · staging
          </div>
        </>
      )}
      <Group t={t} style={{ marginTop: 24 }}>
        <Row t={t} first icon={LogOut} title="Sign out" tone="destructive" />
      </Group>
      <Group t={t} style={{ marginTop: 32 }}>
        <Row
          t={t}
          first
          icon={Trash2}
          title="Delete account"
          tone="destructive"
          chevron
        />
      </Group>
    </>
  );
}

function SettingsScreen({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Settings" />
      <SettingsList t={t} />
    </>
  );
}

const PRO_ADDS = [
  "Next-time calls for every lift",
  "Estimated strength (e1RM) and weight trends",
  "Rep records and the call each session led to",
  "Import a written plan (on the web)",
];
const FREE_ALWAYS = [
  "Plan, log and edit every workout",
  "Your full history, goals and records",
  "Export everything, any time",
];

function CheckList({ t, items }: { t: Th; items: string[] }) {
  return (
    <Group t={t}>
      {items.map((it, i) => (
        <Row
          key={it}
          t={t}
          first={i === 0}
          lead={<Check size={18} color={t.accentText} aria-hidden />}
          title={<span style={{ fontWeight: 500 }}>{it}</span>}
        />
      ))}
    </Group>
  );
}

function PlanAccess({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Plan & access" />
      <Label t={t} style={{ marginTop: 8 }}>
        Your plan
      </Label>
      <div style={{ ...card(t), padding: 18 }}>
        <div style={{ ...ty.title2 }}>Pro — included for everyone</div>
        <div style={{ ...ty.callout, color: t.textSecondary, marginTop: 6 }}>
          Pro is currently included for every account. Nothing to set up.
        </div>
      </div>
      <Label t={t}>Included in your plan</Label>
      <CheckList t={t} items={PRO_ADDS} />
      <Label t={t}>Free always includes</Label>
      <CheckList t={t} items={FREE_ALWAYS} />
      <p style={{ ...ty.caption, color: t.textSecondary, margin: "14px 4px" }}>
        Plans and billing are managed on the Overload website.
      </p>
    </>
  );
}

function DesktopSettings({ t }: { t: Th }) {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto" }}>
      <DesktopTitle t={t} title="Settings" />
      <SettingsList t={t} web />
    </div>
  );
}

function DesktopBilling({ t }: { t: Th }) {
  return (
    <>
      <DesktopTitle t={t} title="Plan & Billing" />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 360px",
          gap: 24,
          alignItems: "start",
        }}
      >
        <div>
          <Label t={t} style={{ marginTop: 0 }}>
            Your plan
          </Label>
          <div style={{ ...card(t), padding: 22 }}>
            <div style={{ ...ty.title2 }}>Pro — trial · 9 days left</div>
            <div
              style={{ ...ty.callout, color: t.textSecondary, marginTop: 6 }}
            >
              Your trial ends Dec 18. After that you keep everything on Free.
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginTop: 18,
              }}
            >
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: t.accentSoft,
                  boxShadow: `inset 0 0 0 1px ${t.accentEdge}`,
                }}
              >
                <div style={{ ...ty.bodyStrong }}>Monthly</div>
                <div style={{ ...ty.caption, ...NUM, color: t.textSecondary }}>
                  $4.99 a month
                </div>
              </div>
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: t.surfaceRaised,
                  boxShadow: `inset 0 0 0 1px ${t.edge}`,
                }}
              >
                <div style={{ ...ty.bodyStrong }}>Annual</div>
                <div style={{ ...ty.caption, ...NUM, color: t.textSecondary }}>
                  $39.99 a year
                </div>
              </div>
            </div>
            <div
              style={{
                ...ty.caption,
                color: t.textSecondary,
                margin: "12px 0",
              }}
            >
              Billed after your trial. Cancel any time in Manage billing.
            </div>
            <Btn t={t}>Continue to checkout</Btn>
          </div>
          <div
            style={{
              ...card(t),
              padding: 16,
              marginTop: 12,
              display: "flex",
              gap: 10,
              ...ty.callout,
            }}
          >
            <Info size={18} color={t.textSecondary} aria-hidden />
            <span>
              Verify your email to subscribe.{" "}
              <span style={{ color: t.accentText, fontWeight: 600 }}>
                Send the verification email
              </span>
            </span>
          </div>
        </div>
        <div>
          <Label t={t} style={{ marginTop: 0 }}>
            Pro adds
          </Label>
          <CheckList t={t} items={PRO_ADDS} />
          <Label t={t}>Free always includes</Label>
          <CheckList t={t} items={FREE_ALWAYS} />
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// §10 Progress cards

function SummaryNewBest({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Summary" back="Done" />
      <div style={{ textAlign: "center", padding: "4px 0 16px" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <Ring t={t} pct={100} size={96} />
        </div>
        <div style={{ ...ty.title2, marginTop: 10 }}>Upper A complete</div>
        <div style={{ ...ty.caption, color: t.textSecondary }}>
          Northside Strength · Thu, Dec 3 · 12 sets
        </div>
      </div>
      <div style={{ ...card(t), padding: 16 }}>
        <Tag t={t} tone="record" icon={Trophy}>
          New best set
        </Tag>
        <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 10 }}>
          Barbell Bench Press
        </div>
        <div
          style={{
            fontSize: 40,
            fontWeight: 700,
            ...NUM,
            letterSpacing: "-0.02em",
          }}
        >
          185 × 8
        </div>
        <div style={{ ...ty.caption, color: t.textSecondary }}>
          Your best was 180 × 8 on Nov 19
        </div>
        <div style={{ marginTop: 14 }}>
          <Btn t={t} kind="secondary" icon={Image} full>
            Make a progress card
          </Btn>
        </div>
      </div>
      <Label t={t}>Next time</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          title="Barbell Bench Press"
          sub="Try 190 lb (+5 lb)"
          trail={
            <Tag t={t} tone="progress" icon={TrendingUp}>
              Progress
            </Tag>
          }
        />
        <Row
          t={t}
          title="Cable Row"
          sub="Lower the weight today: 130 lb"
          trail={
            <Tag t={t} tone="deload" icon={TrendingDown}>
              Deload
            </Tag>
          }
        />
        <Row t={t} title="Pull-Up" sub="Stay at bodyweight" />
      </Group>
      <div style={{ display: "grid", gap: 10, marginTop: 20 }}>
        <Btn t={t} kind="secondary" icon={Image} full>
          Make a progress card
        </Btn>
        <Btn t={t} kind="secondary" icon={Share2} full>
          Share workout
        </Btn>
      </div>
    </>
  );
}

function Composer({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Progress card" back="Cancel" />
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          margin: "4px 0 12px",
        }}
      >
        <div
          aria-label="Card preview"
          style={{
            width: 180,
            height: 320,
            borderRadius: 18,
            background: "#0b0d12",
            color: "#f2f4f8",
            padding: 16,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            boxShadow: `0 0 0 1px ${t.cardRing}`,
          }}
        >
          <div style={{ fontSize: 9, letterSpacing: "0.12em", opacity: 0.7 }}>
            LOGGED SET
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>
            Barbell Bench Press
          </div>
          <div style={{ display: "flex", gap: 16, marginTop: 10, ...NUM }}>
            <div>
              <div style={{ fontSize: 8, opacity: 0.7 }}>WEIGHT</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>185 lb</div>
            </div>
            <div>
              <div style={{ fontSize: 8, opacity: 0.7 }}>REPS</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>8</div>
            </div>
          </div>
          <div style={{ fontSize: 9, opacity: 0.7, marginTop: 10 }}>
            Dec 3 · OVERLOAD
          </div>
        </div>
      </div>
      <Label t={t}>Template</Label>
      <Segmented t={t} items={["Classic", "Spotlight", "Panel"]} selected={0} />
      <Label t={t}>Background</Label>
      <div style={{ display: "flex", gap: 8 }}>
        {["Dark", "Light", "Photo or video"].map((c, i) => (
          <span
            key={c}
            style={{
              height: 36,
              padding: "0 14px",
              borderRadius: 999,
              display: "inline-flex",
              alignItems: "center",
              fontSize: 14,
              fontWeight: 600,
              background: i === 0 ? t.accentSoft : t.surfaceRaised,
              boxShadow: `inset 0 0 0 1px ${i === 0 ? t.accentEdge : t.edge}`,
              color: i === 0 ? t.accentText : t.text,
            }}
          >
            {c}
          </span>
        ))}
      </div>
      <Label t={t}>Details</Label>
      <Group t={t}>
        {[
          ["Date", true],
          ["Display name", false],
          ["Username", false],
        ].map(([name, on], i) => (
          <Row
            key={name as string}
            t={t}
            first={i === 0}
            title={<span style={{ fontWeight: 500 }}>{name}</span>}
            trail={
              <span
                role="switch"
                aria-checked={on as boolean}
                style={{
                  width: 51,
                  height: 31,
                  borderRadius: 999,
                  background: on ? t.accent : t.surfaceStrong,
                  position: "relative",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: 2,
                    left: on ? 22 : 2,
                    width: 27,
                    height: 27,
                    borderRadius: 999,
                    background: "#ffffff",
                  }}
                />
              </span>
            }
          />
        ))}
      </Group>
      <p style={{ ...ty.caption, color: t.textSecondary, margin: "12px 4px" }}>
        Only what's on the card is in the image. Once shared, it can't be taken
        back.
      </p>
      <Btn t={t} full size="lg" icon={Share2}>
        Share
      </Btn>
    </>
  );
}

// ---------------------------------------------------------------------------
// §11 Sharing

function ShareSheet({ t }: { t: Th }) {
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: t.scrim }} />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 600,
          borderRadius: "28px 28px 0 0",
          background: t.glassSolid,
          padding: "10px 16px 32px",
        }}
      >
        <div
          style={{
            width: 36,
            height: 5,
            borderRadius: 999,
            background: t.surfaceStrong,
            margin: "0 auto 12px",
          }}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ ...ty.headline }}>Share this workout</span>
          <Capsule t={t} icon={X} label="Close" />
        </div>
        <div style={{ marginTop: 12 }}>
          <Tag t={t} tone="neutral">
            Workout structure
          </Tag>
        </div>
        <div style={{ ...ty.title2, marginTop: 8 }}>Upper A</div>
        <div style={{ ...ty.caption, color: t.textSecondary }}>
          5 exercises · 15 sets
        </div>
        <div
          style={{
            ...card(t),
            padding: 14,
            marginTop: 12,
            ...ty.callout,
            color: t.textSecondary,
          }}
        >
          Shares the exercises, their order and set counts. Never your weights,
          reps, RIR or records.
        </div>
        <div
          style={{
            marginTop: 12,
            padding: "12px 14px",
            borderRadius: 12,
            background: t.surfaceRaised,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 15,
            letterSpacing: "0.08em",
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>K7QX-M2PD-4TRA-9WZE-H3</span>
          <Copy size={16} color={t.textSecondary} aria-label="Copy code" />
        </div>
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          <Btn t={t} icon={Send} full>
            Send in Overload
          </Btn>
          <Btn t={t} kind="secondary" icon={Link} full>
            Copy link
          </Btn>
          <Btn t={t} kind="secondary" icon={Share2} full>
            Share via…
          </Btn>
        </div>
        <div style={{ textAlign: "center", marginTop: 12 }}>
          <Btn t={t} kind="destructive">
            Stop sharing
          </Btn>
        </div>
        <div
          style={{
            ...ty.caption,
            color: t.textSecondary,
            textAlign: "center",
            marginTop: 6,
          }}
        >
          Links last 30 days.
        </div>
      </div>
    </>
  );
}

function SharedPreview({ t, web }: { t: Th; web?: boolean }) {
  const ex = [
    ["Barbell Bench Press", "3 sets"],
    ["Leverage Chest Press", "3 sets"],
    ["Pull-Up", "3 sets"],
    ["Cable Row", "3 sets"],
    ["Dumbbell Lateral Raise", "3 sets"],
  ];
  return (
    <>
      {!web && <NavBar t={t} title="Shared workout" />}
      <div style={{ margin: web ? "16px 4px 0" : "4px 4px 0" }}>
        <div style={{ ...ty.label, color: t.textSecondary }}>
          Shared workout
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginTop: 6,
          }}
        >
          <h2 style={{ ...ty.title2, margin: 0 }}>Upper A</h2>
          <Tag t={t} tone="neutral">
            Structure
          </Tag>
        </div>
        <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 4 }}>
          From Jordan (@jordanlifts)
        </div>
        <div style={{ ...ty.callout, color: t.textSecondary, marginTop: 10 }}>
          The exercises and how many sets of each. Record your own workout with
          your own weights.
        </div>
      </div>
      <Label t={t}>Exercises</Label>
      <Group t={t}>
        {ex.map(([n, s], i) => (
          <Row key={n} t={t} first={i === 0} title={n} value={s} />
        ))}
      </Group>
      <div style={{ marginTop: 20 }}>
        <Btn t={t} full size="lg">
          Record my workout
        </Btn>
      </div>
      <div style={{ textAlign: "center", marginTop: 8 }}>
        <Btn t={t} kind="quiet">
          Decline
        </Btn>
      </div>
    </>
  );
}

function SharedInbox({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Shared with me" />
      <Segmented
        t={t}
        items={["Shared with me", "Shared by me"]}
        selected={0}
      />
      <Label t={t}>Pending</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={Dumbbell}
          title="Upper A"
          sub="Structure · from @jordanlifts · Dec 6"
          chevron
        />
        <Row
          t={t}
          icon={Library}
          title="Hypertrophy Base"
          sub="Training block · from @sam · Dec 5"
          chevron
        />
      </Group>
      <Label t={t}>Earlier</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={Dumbbell}
          title="Push Day"
          sub="Template · from @jordanlifts · Added"
          chevron
        />
      </Group>
      <Label t={t}>More ways to share</Label>
      <Group t={t}>
        <Row t={t} first icon={Inbox} title="Open a link or code" chevron />
        <Row t={t} icon={Link} title="Links you've shared" value="3" chevron />
      </Group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Page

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

export default function A4SupportingScreensPreview() {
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
        Overload 2.0 · A4 Supporting screens
      </h1>

      <Section
        title="History · iPhone"
        note="H1 Workouts (one week per page, RD-A4-6), H2 Calendar, H3 Exercises (no call tags; New best only, RD-A4-4) and their states."
      >
        <Phone t={L} label="H1 Workouts · light" tab="History">
          <HistoryWorkouts t={L} />
        </Phone>
        <Phone t={D} label="H1 Workouts · dark" tab="History">
          <HistoryWorkouts t={D} />
        </Phone>
        <Phone t={L} label="H1 Loading" tab="History">
          <HistoryLoading t={L} />
        </Phone>
        <Phone t={D} label="H1 Failed to load · dark" tab="History">
          <HistoryError t={D} />
        </Phone>
        <Phone t={L} label="H2 Calendar · light" tab="History">
          <HistoryCalendar t={L} />
        </Phone>
        <Phone t={L} label="H3 Exercises · light" tab="History">
          <HistoryExercises t={L} />
        </Phone>
        <Phone t={D} label="H3 Exercises · dark" tab="History">
          <HistoryExercises t={D} />
        </Phone>
        <Phone t={L} label="H3 Search with no match" tab="History">
          <HistoryExercisesNoMatch t={L} />
        </Phone>
        <Phone t={D} label="H3 No lifts yet · dark" tab="History">
          <HistoryExercisesEmpty t={D} />
        </Phone>
      </Section>

      <Section
        title="Workout record and exercise page · iPhone"
        note="H4 with a New best set and its card entry (RD-A4-22); H5 Pro and Free (RD-A4-9 trend segments), the locked segment chosen, and a machine with the gym pill and no sets."
      >
        <Phone t={L} label="H4 Workout record · light" tab="History">
          <WorkoutRecord t={L} />
        </Phone>
        <Phone t={D} label="H4 Workout record · dark" tab="History">
          <WorkoutRecord t={D} />
        </Phone>
        <Phone t={L} label="H5 Exercise page · Pro · light" tab="History">
          <ExercisePage t={L} />
        </Phone>
        <Phone t={D} label="H5 Exercise page · Pro · dark" tab="History">
          <ExercisePage t={D} />
        </Phone>
        <Phone t={L} label="H5 Exercise page · Free" tab="History">
          <ExercisePage t={L} free />
        </Phone>
        <Phone t={D} label="H5 Free · e1RM segment chosen · dark" tab="History">
          <ExercisePage t={D} free lockedSeg />
        </Phone>
        <Phone t={L} label="H5 Machine · gym scope · no sets yet" tab="History">
          <MachineScope t={L} />
        </Phone>
      </Section>

      <Section
        title="History · web"
        note="Phone web at 390 (tab bar) and desktop at 1440: list and detail, the selected row in accentSoft with accentEdge."
      >
        <Phone t={L} label="H1 Workouts · web 390" tab="History" web>
          <HistoryWorkouts t={L} />
        </Phone>
        <Phone t={D} label="H3 Exercises · web 390 · dark" tab="History" web>
          <HistoryExercises t={D} />
        </Phone>
        <Desktop
          t={L}
          label="H1 Workouts · desktop 1440 · list and workout record"
          active="History"
          sub="Workouts"
        >
          <DesktopHistoryWorkouts t={L} />
        </Desktop>
        <Desktop
          t={L}
          label="H3 Exercises · desktop 1440 · Pro"
          active="History"
          sub="Exercises"
        >
          <DesktopHistoryExercises t={L} />
        </Desktop>
        <Desktop
          t={D}
          label="H3 Exercises · desktop 1440 · Free · dark"
          active="History"
          sub="Exercises"
        >
          <DesktopHistoryExercises t={D} free />
        </Desktop>
      </Section>

      <Section
        title="Plan"
        note="P1 with the new Change this week and Open a shared workout entries (RD-A4-12); the sheet holds the shipped week controls."
      >
        <Phone t={L} label="P1 Plan · light" tab="Plan">
          <PlanRoot t={L} />
        </Phone>
        <Phone t={D} label="P1 Plan · dark" tab="Plan">
          <PlanRoot t={D} />
        </Phone>
        <Phone
          t={L}
          label="P1 Change this week sheet"
          tab="Plan"
          overlay={<ChangeWeekSheet t={L} />}
        >
          <PlanRoot t={L} />
        </Phone>
        <Desktop
          t={L}
          label="P1 Plan · desktop 1440 · two columns"
          active="Plan"
        >
          <DesktopTitle t={L} title="Plan" right={<Btn t={L}>New block</Btn>} />
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}
          >
            <div>
              <PlanRootDesktopLeft t={L} />
            </div>
            <div>
              <PlanRootDesktopRight t={L} />
            </div>
          </div>
        </Desktop>
      </Section>

      <Section
        title="Goals"
        note="G1 GoalCards with one-line rings replace the flat bars (RD-A4-14); the calm reached card; G2 detail."
      >
        <Phone t={L} label="G1 Goals · light" tab="Goals">
          <GoalsRoot t={L} />
        </Phone>
        <Phone t={D} label="G1 Goals · dark" tab="Goals">
          <GoalsRoot t={D} />
        </Phone>
        <Phone t={L} label="G1 Empty" tab="Goals">
          <GoalsEmpty t={L} />
        </Phone>
        <Phone t={D} label="G2 Goal detail · dark" tab="Goals">
          <GoalDetail t={D} />
        </Phone>
        <Desktop t={D} label="G1 Goals · desktop 1440 · dark" active="Goals">
          <DesktopTitle t={D} title="Goals" right={<Btn t={D}>New goal</Btn>} />
          <ReachedCard t={D} />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
              marginTop: 12,
            }}
          >
            {GOALS.map((g) => (
              <GoalCard key={g.ex} t={D} g={g} />
            ))}
          </div>
        </Desktop>
      </Section>

      <Section
        title="Settings and Plan & access"
        note="S1 grouped list (RD-A4-16): rows move from You into Settings on iPhone; Delete account apart and last. S2 has no price or link on iPhone (OD-11)."
      >
        <Phone t={L} label="S1 Settings · iPhone · light" tab="You">
          <SettingsScreen t={L} />
        </Phone>
        <Phone t={D} label="S1 Settings · iPhone · dark" tab="You">
          <SettingsScreen t={D} />
        </Phone>
        <Phone t={L} label="S2 Plan & access · iPhone" tab="You">
          <PlanAccess t={L} />
        </Phone>
        <Phone t={D} label="S1 Settings · web 390 · dark" tab="You" web>
          <TabTitle t={D} title="Settings" />
          <SettingsList t={D} web />
        </Phone>
        <Desktop t={L} label="S1 Settings · desktop 1440" active="You">
          <DesktopSettings t={L} />
        </Desktop>
        <Desktop
          t={L}
          label="S2 Plan & Billing · desktop 1440 (billing on, trial)"
          active="You"
        >
          <DesktopBilling t={L} />
        </Desktop>
      </Section>

      <Section
        title="Progress cards and sharing"
        note="§10 New best set on the summary and the composer; §11 share sheet, structure preview (exercise names and set counts only, RD-A4-24) and the Shared inbox."
      >
        <Phone t={L} label="§10 Summary · New best set · iPhone">
          <SummaryNewBest t={L} />
        </Phone>
        <Phone t={D} label="§10 Summary · New best set · dark">
          <SummaryNewBest t={D} />
        </Phone>
        <Phone t={D} label="§10 Card composer · dark">
          <Composer t={D} />
        </Phone>
        <Phone
          t={L}
          label="§11 Share sheet · workout structure"
          tab="History"
          overlay={<ShareSheet t={L} />}
        >
          <WorkoutRecord t={L} />
        </Phone>
        <Phone t={L} label="§11 Shared preview · structure · iPhone" tab="You">
          <SharedPreview t={L} />
        </Phone>
        <Phone t={D} label="§11 Shared preview · web 390 · dark" tab="You" web>
          <SharedPreview t={D} web />
        </Phone>
        <Phone t={L} label="§11 Shared with me · iPhone" tab="You">
          <SharedInbox t={L} />
        </Phone>
      </Section>
    </main>
  );
}

function PlanRootDesktopLeft({ t }: { t: Th }) {
  return (
    <>
      <div style={{ ...card(t), padding: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            ...ty.label,
            color: t.textSecondary,
          }}
        >
          <span>Strength Block 2</span>
          <span>Week 4 of 6</span>
        </div>
        <div style={{ ...ty.title2, marginTop: 8 }}>Upper / Lower</div>
        <div
          style={{
            height: 6,
            borderRadius: 999,
            background: t.surfaceInset,
            margin: "12px 0 8px",
          }}
        >
          <div
            style={{
              width: "62%",
              height: 6,
              borderRadius: 999,
              background: t.accent,
            }}
          />
        </div>
        <div style={{ ...ty.caption, color: t.textSecondary }}>
          Nov 9 – Dec 20 · deload every 6 weeks
        </div>
      </div>
      <Label t={t}>This week</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          lead={<DateCol t={t} wd="Mon" d="7" accent />}
          title="Upper B"
          sub="Today"
          chevron
        />
        <Row
          t={t}
          lead={<DateCol t={t} wd="Tue" d="8" />}
          title="Lower B"
          sub="Planned"
          chevron
        />
        <Row
          t={t}
          lead={<DateCol t={t} wd="Thu" d="10" />}
          title="Upper A"
          sub="Planned"
          chevron
        />
        <Row
          t={t}
          lead={<DateCol t={t} wd="Fri" d="11" />}
          title="Lower A"
          sub="Planned"
          chevron
        />
      </Group>
    </>
  );
}

function PlanRootDesktopRight({ t }: { t: Th }) {
  return (
    <>
      <Label t={t} style={{ marginTop: 0 }}>
        Sessions
      </Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={Dumbbell}
          title="Upper A"
          sub="Thu · 5 exercises · 15 sets"
          chevron
        />
        <Row
          t={t}
          icon={Dumbbell}
          title="Upper B"
          sub="Mon · 5 exercises · 14 sets"
          chevron
        />
        <Row
          t={t}
          icon={Dumbbell}
          title="Lower A"
          sub="Fri · 4 exercises · 12 sets"
          chevron
        />
      </Group>
      <Group t={t} style={{ marginTop: 12 }}>
        <Row
          t={t}
          first
          icon={CalendarSync}
          title="Change this week"
          sub="Swap a day or skip a workout"
          chevron
        />
      </Group>
      <Label t={t}>Training resources</Label>
      <Group t={t}>
        <Row t={t} first icon={Dumbbell} title="Exercises" chevron />
        <Row t={t} icon={BuildingComplex} title="Gyms" chevron />
      </Group>
      <Label t={t}>Plan library</Label>
      <Group t={t}>
        <Row
          t={t}
          first
          icon={Library}
          title="Strength Block 3"
          sub="Draft · Ready to activate"
          chevron
        />
        <Row
          t={t}
          icon={Library}
          title="Strength Block 1"
          sub="Archived · Oct 19 – Nov 29"
          chevron
        />
        <Row t={t} icon={Download} title="Open a shared workout" chevron />
        <Row
          t={t}
          icon={FileText}
          title="Import a written plan"
          sub="Pro · text, PDF or photos"
          chevron
        />
      </Group>
    </>
  );
}
