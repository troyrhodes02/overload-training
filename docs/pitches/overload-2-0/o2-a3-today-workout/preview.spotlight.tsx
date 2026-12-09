// Overload 2.0 · A3 Spotlight — UI preview: the Progress Spotlight and goal
// rings (OVE-349; design.md §10, spec.md §11–§16, RD-A3-26 to RD-A3-32).
// Self-contained: inline Layered token values (packages/shared/src/design/
// tokens.ts, status-colors.ts) and mock data only; no app imports, no network.
//
// iPhone frames at 390 × 844, Today scrolled to its PROGRESS section as on
// p3t-todayScroll-*: Pro Progress (light and dark), Hold — trend flat, Deload
// (falling, negative pill), New best set (rule 2, "From your last workout",
// with the previous best), Not enough history, a bodyweight lift (most reps,
// reps sparkline), Free (light and dark; best set and the locked line only,
// as p3e-freeToday-*), Loading, Failed to load, and the goal rings at a large
// Dynamic Type size (font scale 2: "86%" on one line, the ring above the
// text). One desktop frame (1440 × 900) shows the Spotlight at the top of the
// right column, as p3w-dToday-*.
//
// Binding: OD-6 option A — one featured lift, with NO page dots, swipe or
// rotation (the boards' dots are option B; RD-A3-28). OD-15 — no glow
// anywhere: the primary is a solid fill, the sparkline's latest point has no
// halo, and elevation is neutral. The whole card is one link to the lift's
// Exercise history, read as one sentence (the server's accessibilityLabel);
// the sparkline is hidden from assistive technology. Every Pro number (e1RM,
// change, trend, call) is absent on Free, never hidden on the client
// (RD-A3-27). Lucide glyphs stand in for the mapped SF Symbols.
//
// Excluded from type-checking, linting, formatting checks and the production
// build (docs/pitches/**/preview.*).
import type { CSSProperties, ReactNode } from "react";
import {
  CalendarRange,
  CalendarSync,
  ChevronRight,
  CircleQuestionMark,
  CircleUserRound,
  Lock,
  MapPin,
  Minus,
  Play,
  RotateCcwClock,
  Settings,
  SkipForward,
  Sparkles,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Tokens (Layered names; values from the shared token files)

const T = {
  light: {
    scheme: "light",
    canvas: "#eef1f6",
    surface: "#ffffff",
    surfaceTop: "#ffffff",
    surfaceRaised: "#f4f6fa",
    surfaceInset: "#eceff4",
    surfaceStrong: "#e1e5ec",
    edge: "#0c122014",
    edgeStrong: "#0c12201f",
    cardRing: "#0c12201a",
    text: "#0c1220",
    textSecondary: "#566074",
    scrim: "#0c122066",
    accent: "#0159fd",
    onAccent: "#ffffff",
    accentText: "#0050e0",
    accentSoft: "#0159fd14",
    accentEdge: "#0159fd80",
    progressText: "#1a7349",
    progressFill: "#e3f3ea",
    deloadText: "#8a5a0b",
    deloadFill: "#fcf1da",
    deloadSegment: "#d99a2b",
    recordText: "#0050e0",
    recordFill: "#0159fd14",
    glass: "#ffffffb8",
    glassEdge: "#0c122017",
    topLight: "#0159fd4d",
  },
  dark: {
    scheme: "dark",
    canvas: "#090a0d",
    surface: "#14171d",
    surfaceTop: "#20242d",
    surfaceRaised: "#1f232b",
    surfaceInset: "#272c35",
    surfaceStrong: "#30353f",
    edge: "#ffffff14",
    edgeStrong: "#ffffff21",
    cardRing: "#ffffff21",
    text: "#f2f4f8",
    textSecondary: "#9aa3b2",
    scrim: "#000000a6",
    accent: "#1a66ff",
    onAccent: "#ffffff",
    accentText: "#6a9bff",
    accentSoft: "#1a66ff29",
    accentEdge: "#6a9bff8c",
    progressText: "#73d9a6",
    progressFill: "#173226",
    deloadText: "#f2bf66",
    deloadFill: "#3a2c10",
    deloadSegment: "#d99a2b",
    recordText: "#6a9bff",
    recordFill: "#1a66ff29",
    glass: "#1c1f26b8",
    glassEdge: "#ffffff1a",
    topLight: "#a0c3ffcc",
  },
};
type Th = { [K in keyof typeof T.light]: string };

const FONT = "Geist, system-ui, -apple-system, sans-serif";

const card = (t: Th): CSSProperties => ({
  position: "relative",
  background:
    t.scheme === "dark"
      ? `linear-gradient(180deg, ${t.surfaceTop}, ${t.surface} 96px)`
      : t.surface,
  borderRadius: 20,
  boxShadow: `0 0 0 1px ${t.cardRing}`,
});
const label = (t: Th, scale = 1): CSSProperties => ({
  fontSize: 12 * scale,
  lineHeight: `${16 * scale}px`,
  fontWeight: 500,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: t.textSecondary,
});
const secondary = (t: Th, scale = 1): CSSProperties => ({
  fontSize: 14 * scale,
  lineHeight: `${20 * scale}px`,
  color: t.textSecondary,
});
const tabular: CSSProperties = { fontVariantNumeric: "tabular-nums" };

// ---------------------------------------------------------------------------
// Spotlight data (design.md §10.4; the server builds every string)

type Point = { v: number; scheduledDeload?: boolean };
type Spot = {
  source: string;
  name: string;
  newBest?: boolean;
  value?: { big: string; unit?: string; caption: string; previous?: string };
  pill?: { text: string; tone: "up" | "down" | "flat" };
  spark?: Point[];
  call?: {
    tag: "progress" | "deload" | "flat" | null;
    action: string;
    reason: string;
  };
  note?: string;
  locked?: boolean;
  /** SpotlightDto.accessibilityLabel (spotlightSentence). */
  sentence: string;
};

const pts = (vs: number[], deload: number[] = []): Point[] =>
  vs.map((v, i) => ({ v, scheduledDeload: deload.includes(i) }));

const PRO_PROGRESS: Spot = {
  source: "In today's workout",
  name: "Barbell Bench Press",
  value: { big: "228", unit: "lb", caption: "Estimated 1RM" },
  pill: { text: "+18 lb since Oct 19", tone: "up" },
  spark: pts([210, 213, 213, 204, 217, 221, 224, 228], [3]),
  call: {
    tag: "progress",
    action: "Try 185 lb today (+5 lb)",
    reason: "8 reps on every set, 2 sessions running at Northside Strength",
  },
  sentence:
    "Progress spotlight: Barbell Bench Press, estimated 1RM 228 pounds, up 18 since October 19. Progress: try 185 pounds today. Opens exercise history.",
};

const HOLD_FLAT: Spot = {
  source: "In today's workout",
  name: "Incline Dumbbell Press",
  value: { big: "80", unit: "lb", caption: "Estimated 1RM" },
  pill: { text: "No change since Oct 19", tone: "flat" },
  spark: pts([79, 80, 80, 74, 80, 79, 80, 80], [3]),
  call: {
    tag: "flat",
    action: "Stay at 60 lb today",
    reason:
      "Top of the range 2 sessions running, but e1RM hasn't risen over 4 sessions at Northside Strength",
  },
  sentence:
    "Progress spotlight: Incline Dumbbell Press, estimated 1RM 80 pounds, no change since October 19. Hold, trend flat: stay at 60 pounds today. Opens exercise history.",
};

const DELOAD: Spot = {
  source: "In today's workout",
  name: "Standing Military Press",
  value: { big: "128", unit: "lb", caption: "Estimated 1RM" },
  pill: { text: "−9 lb since Oct 19", tone: "down" },
  spark: pts([137, 138, 136, 126, 135, 133, 130, 128], [3]),
  call: {
    tag: "deload",
    action: "Lower the weight today",
    reason: "Last time: 5, 5, 4 of 6–8 at Northside Strength",
  },
  sentence:
    "Progress spotlight: Standing Military Press, estimated 1RM 128 pounds, down 9 since October 19. Deload: lower the weight today. Opens exercise history.",
};

const NEW_BEST: Spot = {
  source: "From your last workout",
  name: "Seated Cable Rows",
  newBest: true,
  value: {
    big: "205 × 8",
    caption: "Best set · Dec 3",
    previous: "Previous best 200 × 8 · Nov 21",
  },
  pill: { text: "+7 lb since Oct 22", tone: "up" },
  spark: pts([252, 253, 255, 255, 257, 256, 257, 259]),
  call: {
    tag: null,
    action: "Stay at 205 lb next time",
    reason:
      "8 on every set last time; progress needs 2 sessions running at Northside Strength",
  },
  sentence:
    "Progress spotlight: Seated Cable Rows, new best set 205 pounds for 8 on December 3, previous best 200 for 8. Estimated 1RM up 7 since October 22. Stay at 205 pounds next time. Opens exercise history.",
};

const INSUFFICIENT: Spot = {
  source: "Last trained Dec 3",
  name: "Barbell Hack Squat",
  note: "Log it in one more session and its trend shows up here.",
  sentence:
    "Progress spotlight: Barbell Hack Squat. Log it in one more session and its trend shows up here. Opens exercise history.",
};

const BODYWEIGHT: Spot = {
  source: "In today's workout",
  name: "Pullups",
  value: { big: "15", unit: "reps", caption: "Most reps" },
  pill: { text: "+3 reps since Oct 19", tone: "up" },
  spark: pts([12, 12, 13, 13, 14, 14, 15, 15]),
  call: {
    tag: "progress",
    action: "Today, go past 15 reps or make it harder",
    reason: "15 reps on every set, 2 sessions running at Northside Strength",
  },
  sentence:
    "Progress spotlight: Pullups, most reps 15, up 3 since October 19. Progress: today, go past 15 reps or make it harder. Opens exercise history.",
};

const FREE: Spot = {
  source: "Last trained Dec 3",
  name: "Barbell Bench Press",
  value: { big: "180 × 8", caption: "Best set · Dec 3" },
  locked: true,
  sentence:
    "Progress spotlight: Barbell Bench Press, best set 180 pounds for 8, December 3. Opens exercise history.",
};

// ---------------------------------------------------------------------------
// Spotlight pieces

function Pill({ t, pill }: { t: Th; pill: NonNullable<Spot["pill"]> }) {
  const look =
    pill.tone === "up"
      ? { background: t.progressFill, color: t.progressText }
      : pill.tone === "down"
        ? { background: t.deloadFill, color: t.deloadText }
        : { background: t.surfaceRaised, color: t.textSecondary };
  return (
    <span
      style={{
        ...look,
        ...tabular,
        flex: "none",
        borderRadius: 999,
        padding: "3px 10px",
        fontSize: 13,
        lineHeight: "18px",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {pill.text}
    </span>
  );
}

/** The shipped call tag (CallTag / ProgressChip): words and icon, never colour alone. */
function CallTag({
  t,
  tag,
}: {
  t: Th;
  tag: "progress" | "deload" | "flat" | "newBest";
}) {
  const spec: Record<string, [LucideIcon, string, string, string]> = {
    progress: [TrendingUp, "Progress", t.progressFill, t.progressText],
    deload: [TrendingDown, "Deload", t.deloadFill, t.deloadText],
    flat: [Minus, "Hold — trend flat", t.deloadFill, t.deloadText],
    // "New best set" is blue (the record pair), never gold.
    newBest: [Trophy, "New best set", t.recordFill, t.recordText],
  };
  const [Icon, words, fill, text] = spec[tag];
  return (
    <span
      style={{
        flex: "none",
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        borderRadius: 999,
        padding: "3px 10px",
        fontSize: 13,
        lineHeight: "18px",
        fontWeight: 600,
        background: fill,
        color: text,
        whiteSpace: "nowrap",
      }}
    >
      <Icon size={13} strokeWidth={2} aria-hidden />
      {words}
    </span>
  );
}

/** The e1RM (or reps) trend: last 8 points, no axes, hollow scheduled-deload points. */
function Sparkline({
  t,
  points,
  width,
  height = 84,
}: {
  t: Th;
  points: Point[];
  width: number;
  height?: number;
}) {
  const pad = 6;
  const vs = points.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const span = hi - lo || 1;
  const xy = points.map((p, i) => [
    pad + (i * (width - pad * 2)) / (points.length - 1),
    height - pad - ((p.v - lo) / span) * (height - pad * 2 - 10) - 4,
  ]);
  const line = xy.map(([x, y]) => `${x},${y}`).join(" ");
  const area = `${xy[0][0]},${height} ${line} ${xy[xy.length - 1][0]},${height}`;
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg width={width} height={height} aria-hidden style={{ display: "block" }}>
      <polygon points={area} fill={t.accentSoft} />
      <polyline
        points={line}
        fill="none"
        stroke={t.accent}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((p, i) =>
        p.scheduledDeload ? (
          <circle
            key={i}
            cx={xy[i][0]}
            cy={xy[i][1]}
            r={3.5}
            fill={t.surface}
            stroke={t.accent}
            strokeWidth={1.5}
          />
        ) : null,
      )}
      {/* The latest point: filled, with no halo (OD-15). */}
      <circle cx={lx} cy={ly} r={4.5} fill={t.accent} />
    </svg>
  );
}

function LockedLine({ t }: { t: Th }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 8,
        alignItems: "flex-start",
        padding: "10px 12px",
        borderRadius: 12,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
        ...secondary(t),
      }}
    >
      <Lock size={15} aria-hidden style={{ flex: "none", marginTop: 2 }} />
      The e1RM trend and today&apos;s call are part of Pro.
    </div>
  );
}

/**
 * The Spotlight card: one link to the lift's Exercise history. `wide` is the
 * desktop right column (the pill sits under the caption, as p3w-dToday-*).
 */
function SpotlightCard({
  t,
  s,
  width = 358,
  wide,
}: {
  t: Th;
  s: Spot;
  width?: number;
  wide?: boolean;
}) {
  const inner = width - 32;
  return (
    <a
      href="#exercise-history"
      aria-label={s.sentence}
      style={{
        ...card(t),
        display: "grid",
        gap: 10,
        padding: 16,
        color: t.text,
        textDecoration: "none",
        overflow: "hidden",
      }}
    >
      {/* topLight: the hero card's 1 px top line (a line, not a glow). */}
      <span
        aria-hidden
        style={{
          position: "absolute",
          top: 0,
          left: 24,
          right: 24,
          height: 1,
          background: `linear-gradient(90deg, transparent, ${t.topLight}, transparent)`,
        }}
      />
      <div
        style={{ display: "flex", justifyContent: "space-between", gap: 12 }}
      >
        <span style={label(t)}>Progress spotlight</span>
        <span style={{ ...secondary(t), fontSize: 13, lineHeight: "16px" }}>
          {s.source}
        </span>
      </div>
      {s.newBest ? (
        <div>
          <CallTag t={t} tag="newBest" />
        </div>
      ) : null}
      <div style={{ fontSize: 20, lineHeight: "26px", fontWeight: 600 }}>
        {s.name}
      </div>

      {s.note ? (
        <div style={{ ...secondary(t), fontSize: 15, lineHeight: "21px" }}>
          {s.note}
        </div>
      ) : null}

      {s.value ? (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: wide ? "wrap" : "nowrap",
          }}
        >
          <div style={{ display: "grid", gap: 2 }}>
            <span
              style={{
                ...tabular,
                fontSize: 44,
                lineHeight: "48px",
                fontWeight: 600,
                letterSpacing: "-0.02em",
              }}
            >
              {s.value.big}
              {s.value.unit ? (
                <span
                  style={{
                    fontSize: 15,
                    fontWeight: 500,
                    color: t.textSecondary,
                    marginLeft: 4,
                    letterSpacing: 0,
                  }}
                >
                  {s.value.unit}
                </span>
              ) : null}
            </span>
            <span style={{ ...secondary(t), fontSize: 13, lineHeight: "18px" }}>
              {s.value.caption}
            </span>
            {s.value.previous ? (
              <span
                style={{ ...secondary(t), fontSize: 13, lineHeight: "18px" }}
              >
                {s.value.previous}
              </span>
            ) : null}
            {wide && s.pill ? (
              <span style={{ marginTop: 6 }}>
                <Pill t={t} pill={s.pill} />
              </span>
            ) : null}
          </div>
          {!wide && s.pill ? (
            <span style={{ marginTop: 10 }}>
              <Pill t={t} pill={s.pill} />
            </span>
          ) : null}
        </div>
      ) : null}

      {s.spark ? <Sparkline t={t} points={s.spark} width={inner} /> : null}

      {s.call ? (
        <div style={{ display: "grid", gap: 6 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            {s.call.tag ? <CallTag t={t} tag={s.call.tag} /> : null}
            <span style={{ fontSize: 16, lineHeight: "22px", fontWeight: 600 }}>
              {s.call.action}
            </span>
          </div>
          <span style={secondary(t)}>{s.call.reason}</span>
        </div>
      ) : null}

      {s.locked ? <LockedLine t={t} /> : null}

      {/* No page dots (OD-6 option A): one featured lift, no swipe, no rotation. */}
      <div
        style={{
          borderTop: `1px solid ${t.edge}`,
          marginTop: 2,
          paddingTop: 10,
          minHeight: 34,
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: 4,
          color: t.accentText,
          fontSize: 15,
          fontWeight: 500,
        }}
      >
        Exercise history <ChevronRight size={16} aria-hidden />
      </div>
    </a>
  );
}

function SpotlightSkeleton({ t }: { t: Th }) {
  const bar = (w: number | string, h: number, r = 6): ReactNode => (
    <span
      style={{
        display: "block",
        width: w,
        height: h,
        borderRadius: r,
        background: t.surfaceInset,
      }}
    />
  );
  return (
    <div
      role="status"
      aria-label="Loading progress"
      style={{ ...card(t), padding: 16, display: "grid", gap: 12 }}
    >
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        {bar(132, 12)}
        {bar(96, 12)}
      </div>
      {bar(190, 22)}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <div style={{ display: "grid", gap: 6 }}>
          {bar(110, 44, 10)}
          {bar(84, 12)}
        </div>
        {bar(128, 24, 999)}
      </div>
      {bar("100%", 84, 12)}
      {bar(220, 16)}
      {bar("90%", 12)}
      <div
        style={{
          borderTop: `1px solid ${t.edge}`,
          paddingTop: 10,
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        {bar(120, 14)}
      </div>
    </div>
  );
}

function SpotlightFailed({ t }: { t: Th }) {
  return (
    <div
      role="alert"
      style={{
        ...card(t),
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "6px 8px 6px 16px",
        minHeight: 56,
      }}
    >
      <span style={{ flex: 1, fontSize: 15, lineHeight: "21px" }}>
        Progress isn&apos;t available right now.
      </span>
      <button
        type="button"
        style={{
          all: "unset",
          minHeight: 44,
          padding: "0 14px",
          borderRadius: 999,
          display: "grid",
          placeItems: "center",
          color: t.accentText,
          fontSize: 15,
          fontWeight: 600,
        }}
      >
        Retry
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Goals (the ring keeps "86%" on one line at every text size; RD-A3-32)

type Goal = { pct: number; exercise: string; target: string; meta: string };
const GOALS: Goal[] = [
  {
    pct: 86,
    exercise: "Barbell Bench Press",
    target: "225 lb × 5",
    meta: "e1RM 228 of 263 lb",
  },
  {
    pct: 75,
    exercise: "Leverage Chest Press",
    target: "180 lb × 10",
    meta: "e1RM 182 of 240 lb · Northside Strength",
  },
];

/** The Ring: its box grows with the font scale (56 × fontScale), label nowrap. */
function Ring({ t, pct, scale = 1 }: { t: Th; pct: number; scale?: number }) {
  const size = 56 * scale;
  const stroke = 4 * scale;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span
      role="progressbar"
      aria-valuenow={pct}
      aria-label={`${pct} percent of goal`}
      style={{
        position: "relative",
        width: size,
        height: size,
        flex: "none",
        display: "inline-block",
      }}
    >
      <svg width={size} height={size} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={t.surfaceInset}
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={t.accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - pct / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span
        style={{
          ...tabular,
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          whiteSpace: "nowrap",
          fontSize: 17 * scale,
          fontWeight: 600,
        }}
      >
        <span>
          {pct}
          <span style={{ fontSize: 11 * scale, fontWeight: 500 }}>%</span>
        </span>
      </span>
    </span>
  );
}

function GoalCard({ t, g, scale = 1 }: { t: Th; g: Goal; scale?: number }) {
  const stacked = scale >= 1.35;
  return (
    <div
      role="link"
      style={{
        ...card(t),
        padding: 16,
        display: "flex",
        flexDirection: stacked ? "column" : "row",
        alignItems: stacked ? "flex-start" : "center",
        gap: 14 * Math.min(scale, 1.5),
      }}
    >
      <Ring t={t} pct={g.pct} scale={scale} />
      <div style={{ display: "grid", gap: 2 * scale, minWidth: 0 }}>
        <span style={label(t, scale)}>Goal · {g.exercise}</span>
        <span
          style={{
            ...tabular,
            fontSize: 19 * scale,
            lineHeight: `${25 * scale}px`,
            fontWeight: 600,
          }}
        >
          {g.target}
        </span>
        <span style={secondary(t, scale)}>{g.meta}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Today around the Spotlight (unchanged A3a pieces, shortened)

function SectionHead({
  t,
  title,
  link,
  scale = 1,
}: {
  t: Th;
  title: string;
  link: string;
  scale?: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        margin: "24px 4px 8px",
        minHeight: 24,
      }}
    >
      <span style={label(t, scale)}>{title}</span>
      <span
        style={{ color: t.accentText, fontSize: 15 * scale, fontWeight: 500 }}
      >
        {link}
      </span>
    </div>
  );
}

function Recent({ t }: { t: Th }) {
  const rows = [
    ["Lower A", "Northside Strength", "Fri, Dec 4", "9 sets"],
    ["Upper A", "Northside Strength", "Thu, Dec 3", "12 sets"],
    ["Lower B", "Riverside Fitness", "Tue, Dec 1", "9 sets"],
    ["Upper B", "Northside Strength", "Mon, Nov 30", "12 sets"],
  ];
  return (
    <>
      <SectionHead t={t} title="Recent" link="History" />
      <div style={{ ...card(t), overflow: "hidden" }}>
        {rows.map(([n, g, d, s], i) => (
          <div
            key={n}
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "12px 16px",
              borderTop: i ? `1px solid ${t.edge}` : "none",
            }}
          >
            <div>
              <div style={{ fontWeight: 500 }}>{n}</div>
              <div style={{ ...secondary(t), fontSize: 13 }}>{g}</div>
            </div>
            <div
              style={{
                ...secondary(t),
                ...tabular,
                fontSize: 13,
                textAlign: "right",
              }}
            >
              <div>{d}</div>
              <div>{s}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** The bottom of the Free workout card, as p3e-freeToday-* (unchanged A3a). */
function FreeWorkoutTail({ t }: { t: Th }) {
  const rows: [string, string, LucideIcon, string][] = [
    ["Barbell Bench Press", "3 × 6–8", RotateCcwClock, "Last 180 × 8, 8, 8"],
    ["Leverage Chest Press", "3 × 10–12", MapPin, "130 lb here"],
    ["Seated Cable Rows", "3 × 10–12", MapPin, "120 lb here"],
    ["Side Lateral Raise", "3 × 12–15", RotateCcwClock, "Last 25 × 15, 14, 13"],
  ];
  return (
    <div style={{ ...card(t), padding: 16, display: "grid", gap: 12 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        <div>
          <div
            style={{
              color: t.accentText,
              display: "flex",
              gap: 6,
              alignItems: "center",
              fontSize: 14,
            }}
          >
            <MapPin size={14} aria-hidden /> Northside Strength
          </div>
          <div style={{ fontSize: 28, lineHeight: "34px", fontWeight: 600 }}>
            Upper B
          </div>
        </div>
        <span style={{ ...secondary(t), fontSize: 13 }}>4 exercises</span>
      </div>
      {rows.map(([n, s, Icon, sub]) => (
        <div
          key={n}
          style={{
            borderTop: `1px solid ${t.edge}`,
            paddingTop: 10,
            display: "grid",
            gap: 2,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 500 }}>{n}</span>
            <span style={{ ...secondary(t), ...tabular }}>{s}</span>
          </div>
          <span
            style={{
              ...secondary(t),
              fontSize: 13,
              display: "flex",
              gap: 6,
              alignItems: "center",
            }}
          >
            <Icon size={13} aria-hidden /> {sub}
          </span>
        </div>
      ))}
      <div
        style={{
          display: "flex",
          gap: 10,
          padding: 12,
          borderRadius: 16,
          background: t.accentSoft,
          boxShadow: `inset 0 0 0 1px ${t.edge}`,
          fontSize: 14,
          lineHeight: "20px",
        }}
      >
        <Sparkles
          size={16}
          color={t.accentText}
          aria-hidden
          style={{ flex: "none", marginTop: 2 }}
        />
        Progress, hold, and deload calls, with the weight to try, are part of
        Pro.
      </div>
      {/* A solid accent fill, no glow (OD-15). */}
      <span
        role="button"
        style={{
          minHeight: 52,
          borderRadius: 999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          background: t.accent,
          color: t.onAccent,
          fontWeight: 600,
          fontSize: 17,
        }}
      >
        <Play size={16} fill={t.onAccent} aria-hidden /> Start workout
      </span>
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: 18,
          color: t.textSecondary,
          fontSize: 14,
        }}
      >
        {(
          [
            [CalendarSync, "Swap day"],
            [SkipForward, "Skip workout"],
            [Zap, "Wing-It"],
          ] as [LucideIcon, string][]
        ).map(([Icon, l]) => (
          <span
            key={l}
            style={{
              minHeight: 44,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Icon size={15} aria-hidden /> {l}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Frames

const TABS: [string, LucideIcon][] = [
  ["Today", Sun],
  ["History", RotateCcwClock],
  ["Plan", CalendarRange],
  ["Goals", Target],
  ["You", CircleUserRound],
];

function Mark({ t, size = 20 }: { t: Th; size?: number }) {
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: 6,
        background: t.accent,
        flex: "none",
      }}
    />
  );
}

function Phone({
  t,
  name,
  caption,
  children,
}: {
  t: Th;
  name: string;
  caption?: ReactNode;
  children: ReactNode;
}) {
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
          background: t.canvas,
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
            ...tabular,
          }}
        >
          9:41
        </div>
        {/* Today scrolled: the compact brand row stays on top. */}
        <div
          style={{
            flex: "none",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "6px 20px 10px",
            borderBottom: `1px solid ${t.edge}`,
          }}
        >
          <Mark t={t} />
          <span style={{ fontSize: 17, fontWeight: 600 }}>Today</span>
          <span style={{ marginLeft: "auto", ...secondary(t), fontSize: 15 }}>
            Mon, Dec 7
          </span>
        </div>
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "0 16px 112px",
          }}
        >
          {children}
        </div>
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
          {TABS.map(([l, Icon]) => {
            const on = l === "Today";
            return (
              <span
                key={l}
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
                {l}
              </span>
            );
          })}
        </nav>
      </div>
      <figcaption
        style={{
          fontSize: 13,
          lineHeight: "19px",
          color: T.light.textSecondary,
        }}
      >
        <strong style={{ color: T.light.text }}>{name}</strong>
        {caption ? <> — {caption}</> : null}
      </figcaption>
    </figure>
  );
}

/** Today from the PROGRESS section down, as p3t-todayScroll-*. */
function TodayScroll({
  t,
  spot,
  free,
}: {
  t: Th;
  spot: ReactNode;
  free?: boolean;
}) {
  return (
    <>
      {free ? (
        <div style={{ marginTop: 12 }}>
          <FreeWorkoutTail t={t} />
        </div>
      ) : null}
      <SectionHead t={t} title="Progress" link="All exercises ›" />
      {spot}
      <SectionHead t={t} title="Goals" link="All goals" />
      <div style={{ display: "grid", gap: 12 }}>
        {GOALS.map((g) => (
          <GoalCard key={g.exercise} t={t} g={g} />
        ))}
      </div>
      <Recent t={t} />
    </>
  );
}

function Desktop({ t }: { t: Th }) {
  const nav: [string, LucideIcon][] = TABS;
  return (
    <figure style={{ margin: 0, display: "grid", gap: 10 }}>
      <div
        style={{
          width: 1440,
          height: 900,
          borderRadius: 16,
          overflow: "hidden",
          display: "flex",
          background: t.canvas,
          color: t.text,
          fontFamily: FONT,
          boxShadow: `0 0 0 1px ${t.edgeStrong}`,
        }}
      >
        <aside
          style={{
            width: 248,
            flex: "none",
            borderRight: `1px solid ${t.edge}`,
            padding: 12,
            display: "flex",
            flexDirection: "column",
            color: t.textSecondary,
          }}
        >
          <div
            style={{
              height: 52,
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "0 8px",
              color: t.text,
              fontWeight: 600,
              fontSize: 18,
            }}
          >
            <Mark t={t} size={22} /> Overload
          </div>
          {nav.map(([l, Icon]) => (
            <div
              key={l}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                minHeight: 44,
                padding: "0 12px",
                borderRadius: 12,
                background: l === "Today" ? t.accentSoft : "transparent",
                color: l === "Today" ? t.accentText : t.textSecondary,
                fontSize: 15,
                fontWeight: 500,
              }}
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden /> {l}
            </div>
          ))}
          <div
            style={{
              marginTop: "auto",
              borderTop: `1px solid ${t.edge}`,
              paddingTop: 8,
              display: "grid",
              gap: 4,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                minHeight: 44,
                padding: "0 12px",
              }}
            >
              <CircleQuestionMark size={20} strokeWidth={1.75} aria-hidden />{" "}
              Help & guides
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                minHeight: 44,
                padding: "0 12px",
              }}
            >
              <Settings size={20} strokeWidth={1.75} aria-hidden /> Settings
            </div>
          </div>
        </aside>
        <main
          style={{
            flex: 1,
            padding: "32px 32px",
            display: "flex",
            gap: 32,
            overflow: "hidden",
          }}
        >
          <div
            style={{ flex: 1, display: "grid", gap: 16, alignContent: "start" }}
          >
            <div style={secondary(t)}>Monday, December 7</div>
            <div style={{ fontSize: 32, lineHeight: "40px" }}>
              Good evening, Sam.{" "}
              <span style={{ color: t.textSecondary }}>Upper B is up.</span>
            </div>
            {/* Items 3–4 are unchanged A3a cards, shortened here. */}
            <div style={{ ...card(t), padding: 24, display: "grid", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span
                  style={{
                    ...label(t),
                    color: t.text,
                    fontWeight: 600,
                    fontSize: 15,
                  }}
                >
                  Strength Block 2
                </span>
                <span style={{ color: t.accentText, fontWeight: 600 }}>
                  Week 4 of 6
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: 8,
                }}
              >
                {[
                  "Upper B",
                  "Lower B",
                  "Rest",
                  "Upper A",
                  "Lower A",
                  "Rest",
                  "Rest",
                ].map((s, i) => (
                  <div
                    key={i}
                    style={{
                      height: 72,
                      borderRadius: 14,
                      display: "grid",
                      placeItems: "center",
                      fontSize: 13,
                      background: i === 0 ? t.accent : t.surfaceRaised,
                      color:
                        i === 0
                          ? t.onAccent
                          : s === "Rest"
                            ? t.textSecondary
                            : t.text,
                    }}
                  >
                    {s}
                  </div>
                ))}
              </div>
            </div>
            <div
              style={{
                ...card(t),
                padding: 24,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ color: t.accentText, fontSize: 14 }}>
                  Northside Strength
                </div>
                <div style={{ fontSize: 30, fontWeight: 600 }}>Upper B</div>
                <div style={secondary(t)}>
                  4 exercises · last trained Mon, Nov 30
                </div>
              </div>
              <span
                style={{
                  minHeight: 48,
                  padding: "0 24px",
                  borderRadius: 999,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: t.accent,
                  color: t.onAccent,
                  fontWeight: 600,
                }}
              >
                <Play size={16} fill={t.onAccent} aria-hidden /> Start workout
              </span>
            </div>
            <div style={{ ...secondary(t), fontSize: 13 }}>
              The block and workout cards are unchanged (A3a); shortened here.
            </div>
          </div>
          {/* The right column (22 rem): the Spotlight at its top, then Goals and Recent. */}
          <div
            style={{
              width: 352,
              flex: "none",
              display: "grid",
              gap: 0,
              alignContent: "start",
            }}
          >
            <SpotlightCard t={t} s={PRO_PROGRESS} width={352} wide />
            <SectionHead t={t} title="Goals" link="All goals" />
            <div style={{ display: "grid", gap: 12 }}>
              {GOALS.map((g) => (
                <GoalCard key={g.exercise} t={t} g={g} />
              ))}
            </div>
          </div>
        </main>
      </div>
      <figcaption
        style={{
          fontSize: 13,
          lineHeight: "19px",
          color: T.light.textSecondary,
        }}
      >
        <strong style={{ color: T.light.text }}>
          Desktop · 1440 × 900, light
        </strong>{" "}
        — the Spotlight at the top of the right column, its pill under the
        caption, no page dots. The right column is the 22–24 rem column from
        design §1; Recent continues below the fold.
      </figcaption>
    </figure>
  );
}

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

export default function SpotlightPreview() {
  const L = T.light;
  const D = T.dark;
  const spot = (t: Th, s: Spot) => <SpotlightCard t={t} s={s} />;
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
        Overload 2.0 · A3 Progress Spotlight
      </h1>
      <p style={{ ...secondary(L), maxWidth: 860 }}>
        One featured lift (OD-6 option A): no page dots, no swipe, no rotation.
        The whole card is one link to the lift&apos;s Exercise history. No glow
        anywhere (OD-15). Every phone frame is Today scrolled to its Progress
        section; frames scroll.
      </p>

      <Section
        title="Pro"
        note="Rules 1–4 choose the lift on the server (design §10.2). The source line says which."
      >
        <Phone
          t={L}
          name="1 · Progress, light"
          caption="Rule 3: today's lift with a Progress call. e1RM in display over “Estimated 1RM”, the signed change pill, the last 8 trend points (the scheduled-deload week hollow, the latest filled with no halo), the shipped call line and its reason."
        >
          <TodayScroll t={L} spot={spot(L, PRO_PROGRESS)} />
        </Phone>
        <Phone t={D} name="1 · Progress, dark">
          <TodayScroll t={D} spot={spot(D, PRO_PROGRESS)} />
        </Phone>
        <Phone
          t={L}
          name="2 · Hold — trend flat"
          caption="Rule 1. The neutral pill uses words, not a sign. The call line is the hold sentence and its reason."
        >
          <TodayScroll t={L} spot={spot(L, HOLD_FLAT)} />
        </Phone>
        <Phone
          t={L}
          name="3 · Deload, falling"
          caption="Rule 1. The negative pill in the deload pair and the Deload call show the fall; no new engine value is exposed (RD-A3-29)."
        >
          <TodayScroll t={L} spot={spot(L, DELOAD)} />
        </Phone>
        <Phone
          t={L}
          name="4 · New best set"
          caption="Rule 2, “From your last workout”. The New best set tag (record pair, blue) above the name; the set itself in display over its date and the previous best. Pro adds the pill and sparkline; this lift's call is a plain hold, so it has no tag."
        >
          <TodayScroll t={L} spot={spot(L, NEW_BEST)} />
        </Phone>
        <Phone
          t={L}
          name="5 · Not enough history"
          caption="Rule 4: one session so far. The name and one sentence; no tag, pill or sparkline."
        >
          <TodayScroll t={L} spot={spot(L, INSUFFICIENT)} />
        </Phone>
        <Phone
          t={L}
          name="6 · Bodyweight lift"
          caption="“Most reps” instead of an e1RM; the pill and sparkline use the reps trend."
        >
          <TodayScroll t={L} spot={spot(L, BODYWEIGHT)} />
        </Phone>
      </Section>

      <Section
        title="Free"
        note="Rules 2 and 4 only; the server never computes a call for a Free Spotlight (RD-A3-27)."
      >
        <Phone
          t={L}
          name="7 · Free, light"
          caption="The best set in display over its date, and one quiet locked line. No pill, sparkline, e1RM or call, no price and no link. The workout card above keeps its one Pro note."
        >
          <TodayScroll t={L} free spot={spot(L, FREE)} />
        </Phone>
        <Phone t={D} name="7 · Free, dark">
          <TodayScroll t={D} free spot={spot(D, FREE)} />
        </Phone>
      </Section>

      <Section title="Loading and failure">
        <Phone
          t={L}
          name="8 · Loading"
          caption="A skeleton in the card's shape, with no shimmer under Reduce Motion. The web streams it in a Suspense boundary."
        >
          <TodayScroll t={L} spot={<SpotlightSkeleton t={L} />} />
        </Phone>
        <Phone
          t={L}
          name="9 · Failed to load"
          caption="The field was absent from a full read. One line with Retry; the rest of Today is unaffected, and the card never shows empty."
        >
          <TodayScroll t={L} spot={<SpotlightFailed t={L} />} />
        </Phone>
      </Section>

      <Section title="Goal rings at a large text size (RD-A3-32)">
        <Phone
          t={L}
          name="10 · Goals at font scale 2"
          caption="The ring's box grows with the font scale (56 × 2 = 112 pt), so “86%” stays on one line and never truncates. At 1.35 and above the goal card stacks the ring above its text."
        >
          <SectionHead t={L} title="Goals" link="All goals" scale={2} />
          <div style={{ display: "grid", gap: 12 }}>
            {GOALS.map((g) => (
              <GoalCard key={g.exercise} t={L} g={g} scale={2} />
            ))}
          </div>
        </Phone>
      </Section>

      <Section title="Desktop web">
        <Desktop t={L} />
      </Section>
    </main>
  );
}
