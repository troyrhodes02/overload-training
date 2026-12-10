// Overload 2.0 · A6 — UI preview: Entitlement & Accessibility (self-contained).
// Inline Layered token values (packages/shared/src/design/tokens.ts and
// status-colors.ts) and mock data only; no app imports, no network.
//
// Frames, each labelled with its design.md section:
// - Parts sheet (light, dark): N1 the Pro note (web with Explore Pro, iPhone
//   with no link) beside the shipped web inline note it replaces; L1 the lock
//   line (Spotlight, plan import, trend); the locked tiles and segments; F1
//   the plan-check line and the calls-failed line; the focus outline and the
//   skip link; Increase Contrast side by side.
// - iPhone 390 × 844: Today on Free (the note, the Spotlight lock line with a
//   lock), the exercise page on Free (locked tiles and segments, the note),
//   the exercise page after a failed refresh (Pro parts hidden), Plan &
//   access in four states (included for everyone, Free, trial, unknown), and
//   record tiles at an accessibility text size (stacked).
// - Web phone 390 × 844: the workout on Free (the Pro note on the card) and
//   the workout with the plan unknown (one plan-check line, logging intact).
// - Web desktop 1440 × 900: Plan & Billing on Free with "Pro adds" and "Free
//   always includes" stacked in the right column (as p3e-dBilling-* and the
//   shipped 360 column); Plan & Billing with the plan unknown;
//   Today with the plan unknown (the plan-check line in the Spotlight's place).
// - Entitlement states: every plan label and explanation (Free, Monthly,
//   Annual, trial, comp, included for everyone, canceling, past-due grace,
//   unknown), light and dark.
//
// Decisions carried (spec.md Resolved Decisions): RD-A6-2 shared lists in the
// boards' words; RD-A6-3 shared note words; RD-A6-4 sparkles explain, a lock
// withholds; RD-A6-5 the web inline note tinted with sparkles; RD-A6-6 locked
// only from a resolved read; RD-A6-7 unknown is not Free (no label, no lock,
// no note, no cached Pro value); RD-A6-8 its words "Couldn't check your
// plan." / "Logging and your history work as usual."; RD-A6-15 "No ads, ever"
// on the web list only (p3e-access draws three rows); RD-A6-17 the Plan &
// Billing lists in the right column; RD-A6-19 the 2 px outline focus ring
// with 2 px offset; RD-A6-23 Increase Contrast derived from tokens; RD-A6-42
// the History → Exercises calls line; RD-A6-47 the Spotlight lock line keeps
// its raised, ringed box; and OD-15 (no glow).
//
// Icons: Lucide glyphs stand in for the mapped SF Symbols on iPhone (icon map
// in packages/shared/src/design/icons.ts: proNote = sparkles, locked = lock,
// included = check, close = x).
//
// Excluded from type-checking, linting, formatting checks and the production
// build (docs/pitches/**/preview.*).
import { type CSSProperties, type ReactNode } from "react";
import {
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleQuestionMark,
  CircleUserRound,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCcwClock,
  Settings,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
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
    edge: "#0c122014",
    edgeStrong: "#0c12201f",
    cardRing: "#0c12201a",
    inputEdge: "#808999",
    text: "#0c1220",
    textSecondary: "#566074",
    accent: "#0159fd",
    onAccent: "#ffffff",
    accentText: "#0050e0",
    accentSoft: "#0159fd14",
    accentEdge: "#0159fd80",
    attention: "#a15c00",
    deloadText: "#8a5a0b",
    deloadFill: "#fcf1da",
    progressText: "#1a7349",
    progressFill: "#e3f3ea",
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
    edge: "#ffffff14",
    edgeStrong: "#ffffff21",
    cardRing: "#ffffff21",
    inputEdge: "#707989",
    text: "#f2f4f8",
    textSecondary: "#9aa3b2",
    accent: "#1a66ff",
    onAccent: "#ffffff",
    accentText: "#6a9bff",
    accentSoft: "#1a66ff29",
    accentEdge: "#6a9bff8c",
    attention: "#e0a33a",
    deloadText: "#f2bf66",
    deloadFill: "#3a2c10",
    progressText: "#73d9a6",
    progressFill: "#173226",
    glass: "#1c1f26b8",
    glassSolid: "#1c1f26",
    glassEdge: "#ffffff1a",
    scheme: "dark",
  },
};
type Th = { [K in keyof typeof T.light]: string };
const L = T.light;
const D = T.dark;

// Increase Contrast (design §4, spec §11.4): derived from the tokens, never a
// new hex. Edges at double alpha, textSecondary 10% toward text, state
// outlines from accentEdge to accent.
const doubleAlpha = (hex: string) => {
  const a = parseInt(hex.slice(7, 9), 16);
  return hex.slice(0, 7) + Math.min(255, a * 2).toString(16).padStart(2, "0");
};
const mix = (a: string, b: string, t: number) => {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    "#" +
    [0, 1, 2]
      .map((i) =>
        Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
};
const highContrast = (t: Th): Th => ({
  ...t,
  edge: doubleAlpha(t.edge),
  edgeStrong: doubleAlpha(t.edgeStrong),
  cardRing: doubleAlpha(t.cardRing),
  textSecondary: mix(t.textSecondary, t.text, 0.1),
  accentEdge: t.accent,
});

const FONT = "Geist, system-ui, -apple-system, sans-serif";
const NUM: CSSProperties = { fontVariantNumeric: "tabular-nums" };

// ---------------------------------------------------------------------------
// Type roles (A1 contract §3)

const ty = {
  title1: { fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em" },
  title2: { fontSize: 22, fontWeight: 600, letterSpacing: "-0.01em" },
  headline: { fontSize: 17, fontWeight: 600 },
  bodyStrong: { fontSize: 16, fontWeight: 600 },
  body: { fontSize: 16, fontWeight: 400, lineHeight: "24px" },
  callout: { fontSize: 15, fontWeight: 400, lineHeight: "21px" },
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
// Shared words (spec §7.1 and §7.2) — mock copies of what packages/shared
// will hold. Every surface below reads these; none types its own.

const PRO_NOTE = {
  todayPlan:
    "Progress, hold, and deload calls, with the weight to try, are part of Pro.",
  exerciseCard:
    "Progress, hold, and deload calls for this lift are part of Pro.",
  dayComplete: "What to do next time on each lift, and why, is part of Pro.",
  exerciseHistory:
    "Strength insights are part of Pro: estimated strength trends, personal-record insights, and progression calls from your history.",
};
const LOCK = {
  spotlight: "The e1RM trend and today's call are part of Pro.",
  planImport: "Importing a written plan is part of Pro.",
  trend: "The e1RM and weight trends are part of Pro.",
  tile: "Part of Pro",
};
const PLAN_CHECK = {
  title: "Couldn't check your plan.",
  body: "Logging and your history work as usual.",
  retry: "Retry",
  calls: "Couldn't load the calls for this workout.",
  todayCalls: "Couldn't load today's calls.",
  insights: "Couldn't load your strength insights.",
  listCalls: "Couldn't load the calls for your exercises.",
  card: "Couldn't load the call for this lift.",
};
const PRO_FEATURES = {
  web: [
    "Progress, hold, and deload calls, with the weight to try and the reason",
    "e1RM trend and stall detection",
    "Rep records and the call each past session led to",
  ],
  // The import line shows only while plan import is switched on (RD-A5-69).
  importWeb: "Import a written plan",
  importApp: "Import a written plan, on the web",
};
const FREE_ALWAYS = {
  both: ["Logging every set", "Your full history", "Your data export"],
  webOnly: "No ads, ever",
};
const BILLING_FOOTNOTE = "Plans and billing are managed on the Overload website.";
const FREE_PRO_PERIOD_NOTE =
  "Pro is currently included for everyone at no charge. Paid subscriptions are temporarily unavailable.";

// The shipped billingCopy labels and explanations (unchanged by A6).
const STATES: {
  id: string;
  label: string;
  explanation: string;
  banner?: string;
}[] = [
  {
    id: "free",
    label: "Free",
    explanation:
      "You have the full training tracker. Pro adds Overload's reading of your training.",
  },
  {
    id: "paid_monthly",
    label: "Pro — Monthly",
    explanation: "Renews monthly on Jan 7. Manage or cancel anytime.",
  },
  {
    id: "paid_annual",
    label: "Pro — Annual",
    explanation: "Renews yearly on Dec 9, 2027. Manage or cancel anytime.",
  },
  {
    id: "trial",
    label: "Pro — trial · 9 days left",
    explanation:
      "You have full Pro during your trial. After it ends you move to Free, with nothing lost.",
  },
  {
    id: "comp",
    label: "Pro — complimentary",
    explanation: "You have complimentary Pro. There's nothing to pay or cancel.",
  },
  {
    id: "included",
    label: "Pro — included for everyone",
    explanation: `${FREE_PRO_PERIOD_NOTE} When this ends, your account returns to its usual plan, with nothing you logged lost.`,
  },
  {
    id: "canceling",
    label: "Pro — cancellation scheduled",
    explanation:
      "Cancellation scheduled. Your subscription ends on Jan 7. You won't be charged for another renewal — you keep Pro until then, after which your account moves to Free.",
  },
  {
    id: "grace",
    label: "Payment problem",
    explanation:
      "We couldn't take your last payment. Update it to keep Pro — nothing is lost either way.",
    banner: "Past due. Pro continues for a 7-day grace period.",
  },
];

// ---------------------------------------------------------------------------
// Parts

function Caption({ children }: { children: ReactNode }) {
  return (
    <figcaption
      style={{
        fontFamily: FONT,
        fontSize: 13,
        color: T.light.textSecondary,
        margin: "0 0 8px",
        maxWidth: 1440,
      }}
    >
      {children}
    </figcaption>
  );
}

/** N1 — the Pro note: tinted, sparkles, ×; Explore Pro on the web only. */
function ProNote({
  t,
  message,
  title,
  web,
}: {
  t: Th;
  message: string;
  title?: string;
  web?: boolean;
}) {
  return (
    <div
      role="note"
      style={{
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
        padding: "12px 6px 12px 14px",
        borderRadius: 14,
        background: t.accentSoft,
        boxShadow: `inset 0 0 0 1px ${t.accentEdge}`,
        color: t.text,
      }}
    >
      <Sparkles
        size={18}
        color={t.accentText}
        aria-hidden
        style={{ flex: "none", marginTop: 2 }}
      />
      <div style={{ flex: 1, ...ty.callout }}>
        {title && <div style={{ ...ty.bodyStrong, marginBottom: 2 }}>{title}</div>}
        {message}
        {web && (
          <>
            {" "}
            <span style={{ color: t.accentText, fontWeight: 600 }}>
              Explore Pro
            </span>
          </>
        )}
      </div>
      <span
        aria-label="Dismiss the Pro note"
        style={{
          width: 44,
          height: 44,
          margin: "-12px 0 -12px 0",
          display: "grid",
          placeItems: "center",
          color: t.textSecondary,
          flex: "none",
        }}
      >
        <X size={18} aria-hidden />
      </span>
    </div>
  );
}

/** The shipped web inline note A6 replaces (for comparison only). */
function ShippedInlineNote({ t, message }: { t: Th; message: string }) {
  return (
    <div
      style={{
        borderTop: `1px solid ${t.edge}`,
        paddingTop: 10,
        ...ty.callout,
        color: t.textSecondary,
        display: "flex",
        gap: 8,
      }}
    >
      <span style={{ flex: 1 }}>
        {message}{" "}
        <span style={{ color: t.accentText, fontWeight: 600 }}>Explore Pro</span>
      </span>
      <X size={16} aria-hidden />
    </div>
  );
}

/**
 * L1 — the lock line: a withheld value; quiet, not dismissible. `boxed` is
 * the Spotlight's shipped raised, ringed box, as p3x-spotlight-* and
 * p3e-freeToday-* draw the lock inside it (RD-A6-47).
 */
function LockLine({
  t,
  children,
  web,
  boxed,
}: {
  t: Th;
  children: ReactNode;
  web?: boolean;
  boxed?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        gap: 8,
        alignItems: "flex-start",
        ...ty.callout,
        color: t.textSecondary,
        ...(boxed
          ? {
              background: t.surfaceRaised,
              borderRadius: 12,
              padding: "10px 12px",
              boxShadow: `inset 0 0 0 1px ${t.edge}`,
            }
          : {}),
      }}
    >
      <Lock size={16} aria-hidden style={{ flex: "none", marginTop: 2 }} />
      <span>
        {children}
        {web && (
          <>
            {" "}
            <span style={{ color: t.accentText, fontWeight: 600 }}>
              Explore Pro
            </span>
          </>
        )}
      </span>
    </div>
  );
}

/** F1 — the plan-check line: no icon, no plan word, a 44 px Retry. */
function PlanCheckFailed({ t, compact }: { t: Th; compact?: boolean }) {
  return (
    <div
      role="status"
      style={{
        padding: 14,
        borderRadius: 14,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        display: "flex",
        flexDirection: compact ? "row" : "column",
        alignItems: compact ? "center" : "flex-start",
        gap: compact ? 12 : 10,
        color: t.text,
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={ty.bodyStrong}>{PLAN_CHECK.title}</div>
        <div style={{ ...ty.callout, color: t.textSecondary }}>
          {PLAN_CHECK.body}
        </div>
      </div>
      <SecondaryButton t={t}>{PLAN_CHECK.retry}</SecondaryButton>
    </div>
  );
}

/** The shipped iPhone calls-failed line (InsightBlock error) and its kin. */
function CallsFailed({ t, text }: { t: Th; text: string }) {
  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        ...ty.callout,
        color: t.textSecondary,
      }}
    >
      <span style={{ flex: 1 }}>{text}</span>
      <span
        style={{
          minHeight: 44,
          display: "flex",
          alignItems: "center",
          padding: "0 8px",
          color: t.accentText,
          fontWeight: 600,
        }}
      >
        Retry
      </span>
    </div>
  );
}

function SecondaryButton({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <span
      style={{
        height: 44,
        padding: "0 18px",
        borderRadius: 999,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        display: "inline-flex",
        alignItems: "center",
        ...ty.bodyStrong,
        fontSize: 15,
        color: t.text,
        flex: "none",
      }}
    >
      {children}
    </span>
  );
}

function PrimaryButton({
  t,
  children,
  wide,
}: {
  t: Th;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <span
      style={{
        height: 52,
        padding: "0 22px",
        borderRadius: 999,
        background: t.accent,
        color: t.onAccent,
        display: wide ? "flex" : "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        ...ty.bodyStrong,
      }}
    >
      {children}
    </span>
  );
}

function RecordTile({
  t,
  label,
  value,
  note,
  locked,
}: {
  t: Th;
  label: string;
  value?: ReactNode;
  note?: string;
  locked?: boolean;
}) {
  return (
    <div
      aria-label={locked ? `${label}, part of Pro` : undefined}
      style={{
        flex: 1,
        minWidth: 0,
        padding: 14,
        borderRadius: 14,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
    >
      <span style={{ ...ty.caption, color: t.textSecondary }}>{label}</span>
      {locked ? (
        <span
          style={{
            ...ty.callout,
            color: t.textSecondary,
            display: "flex",
            gap: 6,
            alignItems: "center",
          }}
        >
          <Lock size={16} aria-hidden />
          {LOCK.tile}
        </span>
      ) : (
        <>
          <span style={{ ...ty.title2, ...NUM }}>{value}</span>
          {note && (
            <span style={{ ...ty.caption, color: t.textSecondary }}>{note}</span>
          )}
        </>
      )}
    </div>
  );
}

function Segments({
  t,
  items,
}: {
  t: Th;
  items: { label: string; locked?: boolean; on?: boolean }[];
}) {
  return (
    <div
      role="tablist"
      aria-label="Trend"
      style={{
        display: "flex",
        padding: 3,
        borderRadius: 12,
        background: t.surfaceInset,
        gap: 2,
      }}
    >
      {items.map((s) => (
        <span
          key={s.label}
          role="tab"
          aria-selected={!!s.on}
          style={{
            flex: 1,
            minHeight: 38,
            borderRadius: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            fontSize: 14,
            fontWeight: s.on ? 600 : 500,
            background: s.on ? t.surface : "transparent",
            boxShadow: s.on ? `0 0 0 1px ${t.cardRing}` : undefined,
            color: s.locked ? t.textSecondary : t.text,
          }}
        >
          {s.locked && <Lock size={12} aria-hidden />}
          {s.label}
        </span>
      ))}
    </div>
  );
}

function SectionLabel({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <div style={{ ...ty.label, color: t.textSecondary, margin: "18px 4px 8px" }}>
      {children}
    </div>
  );
}

function ListRows({
  t,
  rows,
  icon = true,
}: {
  t: Th;
  rows: string[];
  icon?: boolean;
}) {
  return (
    <div style={{ ...card(t), padding: "4px 0" }}>
      {rows.map((r, i) => (
        <div
          key={r}
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            padding: "11px 16px",
            borderTop: i ? `1px solid ${t.edge}` : undefined,
            ...ty.callout,
          }}
        >
          {icon && (
            <Check
              size={18}
              color={t.accentText}
              aria-hidden
              style={{ flex: "none", marginTop: 1 }}
            />
          )}
          {r}
        </div>
      ))}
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
            aria-current={on ? "page" : undefined}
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
  url,
  children,
}: {
  t: Th;
  label: string;
  tab?: string;
  web?: boolean;
  url?: string;
  children: ReactNode;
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
          boxShadow: `0 0 0 1px ${T.light.edgeStrong}`,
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
            {url ?? "overloadtraining.app"}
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
      </div>
    </figure>
  );
}

function NavBar({ t, title }: { t: Th; title: string }) {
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
      <span
        aria-label="Back"
        style={{
          width: 40,
          height: 40,
          borderRadius: 999,
          background: t.surfaceRaised,
          display: "grid",
          placeItems: "center",
          margin: 2,
        }}
      >
        <ChevronLeft size={20} aria-hidden />
      </span>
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
      <span />
    </div>
  );
}

function Desktop({
  t,
  label,
  active,
  children,
}: {
  t: Th;
  label: string;
  active: string;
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
          boxShadow: `0 0 0 1px ${T.light.edgeStrong}`,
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
              <div
                key={name}
                aria-current={on ? "page" : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  height: 44,
                  padding: "0 10px",
                  borderRadius: 10,
                  background: on ? t.accentSoft : "transparent",
                  boxShadow: on ? `inset 0 0 0 1px ${t.accentEdge}` : undefined,
                  color: on ? t.accentText : t.text,
                  fontWeight: on ? 600 : 500,
                  fontSize: 15,
                }}
              >
                <Icon size={18} aria-hidden />
                {name}
              </div>
            );
          })}
          <div style={{ flex: 1 }} />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              height: 44,
              padding: "0 10px",
              fontSize: 14,
              color: t.textSecondary,
            }}
          >
            <CircleQuestionMark size={17} aria-hidden />
            Help & guides
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 10px 0",
              borderTop: `1px solid ${t.edge}`,
              fontSize: 14,
            }}
          >
            <CircleUserRound size={28} color={t.textSecondary} aria-hidden />
            <span style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>Sam Rivera</div>
              <div style={{ ...ty.caption, color: t.textSecondary }}>
                @sam_lifts
              </div>
            </span>
            <Settings size={18} color={t.textSecondary} aria-label="Settings" />
          </div>
        </aside>
        <main
          id="main"
          tabIndex={-1}
          style={{ flex: 1, overflowY: "auto", padding: "32px 32px 48px" }}
        >
          <div style={{ maxWidth: 1100, margin: "0 auto" }}>{children}</div>
        </main>
      </div>
    </figure>
  );
}

/** A plain board for the parts sheet. */
function Board({
  t,
  label,
  width = 720,
  children,
}: {
  t: Th;
  label: string;
  width?: number;
  children: ReactNode;
}) {
  return (
    <figure style={{ margin: 0 }}>
      <Caption>{label}</Caption>
      <div
        style={{
          width,
          padding: 24,
          borderRadius: 14,
          background: t.canvas,
          color: t.text,
          fontFamily: FONT,
          colorScheme: t.scheme as "light" | "dark",
          boxShadow: `0 0 0 1px ${T.light.edgeStrong}`,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {children}
      </div>
    </figure>
  );
}

function PartLabel({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <div style={{ ...ty.label, color: t.textSecondary, marginTop: 8 }}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The parts sheet (design §4 to §7, §10)

function PartsSheet({ t }: { t: Th }) {
  return (
    <>
      <PartLabel t={t}>N1 Pro note · web (Explore Pro)</PartLabel>
      <ProNote t={t} message={PRO_NOTE.exerciseCard} web />
      <PartLabel t={t}>N1 Pro note · iPhone (no link, no price)</PartLabel>
      <ProNote t={t} message={PRO_NOTE.exerciseCard} />
      <PartLabel t={t}>Shipped web inline note · replaced</PartLabel>
      <div style={{ opacity: 0.85 }}>
        <ShippedInlineNote t={t} message={PRO_NOTE.exerciseCard} />
      </div>
      <PartLabel t={t}>L1 Lock lines (Spotlight boxed; plan import and trend plain)</PartLabel>
      <LockLine t={t} boxed>
        {LOCK.spotlight}
      </LockLine>
      <LockLine t={t} web>
        {LOCK.planImport}
      </LockLine>
      <LockLine t={t}>{LOCK.trend}</LockLine>
      <PartLabel t={t}>Locked tiles and segments (resolved read only)</PartLabel>
      <div style={{ display: "flex", gap: 10 }}>
        <RecordTile t={t} label="Best set" value="205 × 8" note="Nov 28" />
        <RecordTile t={t} label="Best e1RM · estimate" locked />
        <RecordTile t={t} label="Rep records" locked />
      </div>
      <Segments
        t={t}
        items={[
          { label: "e1RM", locked: true },
          { label: "Weight", locked: true },
          { label: "Reps", on: true },
        ]}
      />
      <PartLabel t={t}>F1 Plan unknown · never "Free", no lock, no note</PartLabel>
      <PlanCheckFailed t={t} />
      <PartLabel t={t}>Calls that failed on their own</PartLabel>
      <CallsFailed t={t} text={PLAN_CHECK.card} />
      <CallsFailed t={t} text={PLAN_CHECK.todayCalls} />
      <CallsFailed t={t} text={PLAN_CHECK.listCalls} />
      <PartLabel t={t}>Focus (web): 2 px ring outline, 2 px offset</PartLabel>
      <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
        <span
          style={{
            outline: `2px solid ${t.accent}`,
            outlineOffset: 2,
            borderRadius: 999,
          }}
        >
          <SecondaryButton t={t}>Retry</SecondaryButton>
        </span>
        <span
          style={{
            height: 44,
            padding: "0 16px",
            borderRadius: 999,
            background: t.surfaceRaised,
            display: "inline-flex",
            alignItems: "center",
            ...ty.bodyStrong,
            fontSize: 15,
            outline: `2px solid ${t.accent}`,
            outlineOffset: 2,
            boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
          }}
        >
          Skip to content
        </span>
        <span
          style={{
            ...ty.callout,
            color: t.accentText,
            fontWeight: 600,
            outline: `2px solid ${t.accent}`,
            outlineOffset: 2,
            borderRadius: 4,
          }}
        >
          Explore Pro
        </span>
      </div>
    </>
  );
}

function ContrastPair({ t }: { t: Th }) {
  const h = highContrast(t);
  const sample = (th: Th, name: string) => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ ...ty.caption, color: th.textSecondary }}>{name}</div>
      <div style={{ ...card(th), padding: 14 }}>
        <div style={ty.bodyStrong}>Barbell Bench Press</div>
        <div style={{ ...ty.callout, color: th.textSecondary }}>
          Last time 185 × 8, 8, 7
        </div>
        <div
          style={{
            marginTop: 10,
            padding: "10px 12px",
            borderRadius: 12,
            background: th.accentSoft,
            boxShadow: `inset 0 0 0 1px ${th.accentEdge}`,
            ...ty.callout,
          }}
        >
          Set 2 · current
        </div>
      </div>
    </div>
  );
  return (
    <div style={{ display: "flex", gap: 14 }}>
      {sample(t, "Standard")}
      {sample(h, "Increase Contrast (derived)")}
    </div>
  );
}

// ---------------------------------------------------------------------------
// iPhone screens

function TodayFree({ t }: { t: Th }) {
  return (
    <>
      <div style={{ ...ty.title1, margin: "8px 4px 14px" }}>Good evening, Sam</div>
      <div style={{ ...card(t), padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ ...ty.label, color: t.textSecondary }}>Today · Upper A</div>
        {["Barbell Bench Press · 3 × 6–8", "Overhead Press · 3 × 8–10", "Incline DB Press · 3 × 10–12"].map((x) => (
          <div key={x} style={{ ...ty.callout, display: "flex", justifyContent: "space-between" }}>
            <span>{x}</span>
            <ChevronRight size={16} color={t.textSecondary} aria-hidden />
          </div>
        ))}
        <PrimaryButton t={t} wide>
          Start workout
        </PrimaryButton>
      </div>
      <div style={{ marginTop: 12 }}>
        <ProNote t={t} message={PRO_NOTE.todayPlan} />
      </div>
      <SectionLabel t={t}>Progress</SectionLabel>
      <div style={{ ...card(t), padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ ...ty.caption, color: t.textSecondary }}>Progress spotlight</div>
        <div style={ty.headline}>Barbell Bench Press</div>
        <div style={{ ...ty.callout, color: t.textSecondary }}>
          Best set 205 × 8 · Nov 28
        </div>
        <LockLine t={t} boxed>
          {LOCK.spotlight}
        </LockLine>
      </div>
    </>
  );
}

function ExerciseFree({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Barbell Bench Press" />
      <ProNote t={t} message={PRO_NOTE.exerciseHistory} />
      <SectionLabel t={t}>Records</SectionLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <RecordTile t={t} label="Best set" value="205 × 8" note="Nov 28" />
        <RecordTile t={t} label="Best e1RM · estimate" locked />
        <RecordTile t={t} label="Heaviest weight" value="215 × 3" note="Oct 30" />
        <RecordTile t={t} label="Rep records" locked />
      </div>
      <SectionLabel t={t}>Trend</SectionLabel>
      <div style={{ ...card(t), padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <Segments
          t={t}
          items={[
            { label: "e1RM", locked: true },
            { label: "Weight", locked: true },
            { label: "Reps", on: true },
          ]}
        />
        <Spark t={t} />
        <LockLine t={t}>{LOCK.trend}</LockLine>
      </div>
    </>
  );
}

function ExerciseUnknown({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Barbell Bench Press" />
      <div
        style={{
          padding: "10px 14px",
          borderRadius: 14,
          background: t.surfaceRaised,
          boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
          ...ty.callout,
          color: t.textSecondary,
          marginBottom: 12,
        }}
      >
        Can't reach Overload. Showing what was last loaded.
      </div>
      <div style={{ ...card(t), padding: "4px 14px" }}>
        <CallsFailed t={t} text={PLAN_CHECK.insights} />
      </div>
      <SectionLabel t={t}>Records</SectionLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <RecordTile t={t} label="Best set" value="205 × 8" note="Nov 28" />
        <RecordTile t={t} label="Heaviest weight" value="215 × 3" note="Oct 30" />
      </div>
      <SectionLabel t={t}>Trend</SectionLabel>
      <div style={{ ...card(t), padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <Segments t={t} items={[{ label: "Reps", on: true }]} />
        <Spark t={t} />
      </div>
      <p style={{ ...ty.caption, color: t.textSecondary, margin: "12px 4px" }}>
        No lock, no Pro note, no cached e1RM, rep records or calls.
      </p>
    </>
  );
}

function Spark({ t }: { t: Th }) {
  const pts = [10, 14, 12, 18, 17, 22, 24];
  const path = pts
    .map((y, i) => `${i ? "L" : "M"}${10 + i * 50},${60 - y * 2}`)
    .join(" ");
  return (
    <svg width="100%" height="70" viewBox="0 0 330 70" aria-hidden>
      <path d={path} fill="none" stroke={t.accent} strokeWidth={2.5} />
    </svg>
  );
}

function PlanAccess({
  t,
  state,
}: {
  t: Th;
  state: "included" | "free" | "trial" | "unknown";
}) {
  const s = STATES.find((x) => x.id === state);
  const free = state === "free";
  const unknown = state === "unknown";
  return (
    <>
      <NavBar t={t} title="Plan & access" />
      <div style={{ ...card(t), padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ ...ty.label, color: t.textSecondary }}>Your plan</div>
        {unknown ? (
          <PlanCheckFailed t={t} />
        ) : (
          <>
            <div style={ty.title2}>{s?.label}</div>
            <div style={{ ...ty.callout, color: t.textSecondary }}>
              {s?.explanation}
            </div>
          </>
        )}
      </div>
      <SectionLabel t={t}>
        {unknown ? "Pro includes" : free ? "Pro adds" : "Included in your plan"}
      </SectionLabel>
      <ListRows t={t} rows={[...PRO_FEATURES.web]} />
      <SectionLabel t={t}>Free always includes</SectionLabel>
      <ListRows t={t} rows={FREE_ALWAYS.both} />
      <p style={{ ...ty.caption, color: t.textSecondary, margin: "14px 4px" }}>
        {BILLING_FOOTNOTE}
      </p>
    </>
  );
}

function TilesLargeText({ t }: { t: Th }) {
  return (
    <>
      <NavBar t={t} title="Barbell Bench…" />
      <div style={{ ...ty.caption, color: t.textSecondary, margin: "0 4px 10px" }}>
        Accessibility text size (AX3): tiles stack one per row; numbers never
        truncate.
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: "130%" }}>
        <RecordTile t={t} label="Best set" value="205 × 8" note="Nov 28" />
        <RecordTile t={t} label="Best e1RM · estimate" value="253 lb" note="from 205 × 8" />
        <RecordTile t={t} label="Heaviest weight" value="215 × 3" note="Oct 30" />
        <RecordTile t={t} label="Rep records" value="6" note="185 to 215 lb" />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Web phone: the workout

function WorkoutCard({ t, free }: { t: Th; free?: boolean }) {
  return (
    <div style={{ ...card(t), padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div>
          <div style={ty.headline}>Barbell Bench Press</div>
          <div style={{ ...ty.caption, color: t.textSecondary, display: "flex", gap: 4, alignItems: "center" }}>
            <MapPin size={13} aria-hidden /> Downtown Gym · 3 × 6–8
          </div>
        </div>
        <span style={{ ...ty.caption, color: t.textSecondary, ...NUM }}>1 of 3</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 10,
          padding: 12,
          borderRadius: 14,
          background: t.surfaceInset,
        }}
      >
        {[
          ["185", "lb"],
          ["8", "reps"],
        ].map(([v, u]) => (
          <div key={u} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Minus size={20} aria-label={`Decrease ${u}`} />
            <span style={{ fontSize: 30, fontWeight: 600, ...NUM }}>
              {v} <span style={{ ...ty.caption, color: t.textSecondary }}>{u}</span>
            </span>
            <Plus size={20} aria-label={`Increase ${u}`} />
          </div>
        ))}
      </div>
      <PrimaryButton t={t} wide>
        Log set
      </PrimaryButton>
      {free && <ProNote t={t} message={PRO_NOTE.exerciseCard} web />}
    </div>
  );
}

function WebWorkout({ t, unknown }: { t: Th; unknown?: boolean }) {
  return (
    <>
      <h1 style={{ ...ty.title2, margin: "14px 4px 4px" }}>Upper A</h1>
      <div style={{ ...ty.caption, color: t.textSecondary, margin: "0 4px 12px" }}>
        Week 3 of 6 · 0 of 9 sets
      </div>
      {unknown && (
        <div style={{ marginBottom: 12 }}>
          <PlanCheckFailed t={t} />
        </div>
      )}
      <WorkoutCard t={t} free={!unknown} />
      {unknown && (
        <p style={{ ...ty.caption, color: t.textSecondary, margin: "12px 4px" }}>
          Logging works. No call, no lock and no Pro note on any card.
        </p>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Desktop

function BillingDesktop({ t, unknown }: { t: Th; unknown?: boolean }) {
  const free = STATES[0];
  // p3e-dBilling-* and the shipped page (plan-billing.tsx:222): the plan card
  // and Questions on the left; the two list cards stacked in the 360 right
  // column (RD-A6-17). Two across at 768–1023 and one column below 768.
  return (
    <>
      <h1 style={{ ...ty.title1, margin: "0 0 20px" }}>Plan & Billing</h1>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 360px",
          gap: 24,
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ ...card(t), padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ ...ty.label, color: t.textSecondary }}>Your plan</div>
            {unknown ? (
              <PlanCheckFailed t={t} compact />
            ) : (
              <>
                <div style={ty.title2}>{free.label}</div>
                <div style={{ ...ty.callout, color: t.textSecondary }}>
                  {free.explanation}
                </div>
                <div style={{ ...ty.callout, color: t.textSecondary, marginTop: 6 }}>
                  Pro subscriptions aren't available yet. Everything you log stays
                  free, and we'll let you know when Pro opens.
                </div>
              </>
            )}
          </div>
          <SectionLabel t={t}>Questions</SectionLabel>
          <div style={{ ...card(t), padding: "4px 0" }}>
            {["What's in Free and what's in Pro", "Check your plan and access", "Moving back to Free"].map((q, i) => (
              <div
                key={q}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "12px 16px",
                  borderTop: i ? `1px solid ${t.edge}` : undefined,
                  ...ty.callout,
                }}
              >
                {q}
                <ChevronRight size={16} color={t.textSecondary} aria-hidden />
              </div>
            ))}
          </div>
          {unknown && (
            <p style={{ ...ty.caption, color: t.textSecondary, margin: 0 }}>
              No label, no "Current", no Subscribe and no Manage billing while
              the plan is unknown.
            </p>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <SectionLabel t={t}>{unknown ? "Pro includes" : "Pro adds"}</SectionLabel>
            <ListRows t={t} rows={[...PRO_FEATURES.web]} />
          </div>
          <div>
            <SectionLabel t={t}>Free always includes</SectionLabel>
            <ListRows t={t} rows={[...FREE_ALWAYS.both, FREE_ALWAYS.webOnly]} />
          </div>
        </div>
      </div>
    </>
  );
}

function TodayDesktopUnknown({ t }: { t: Th }) {
  return (
    <>
      <h1 style={{ ...ty.title1, margin: "0 0 20px" }}>Good evening, Sam</h1>
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ ...card(t), padding: 20 }}>
            <div style={{ ...ty.label, color: t.textSecondary }}>Strength block</div>
            <div style={{ ...ty.title2, marginTop: 6 }}>Week 3 of 6</div>
            <div style={{ display: "flex", gap: 4, marginTop: 12 }}>
              {[1, 2, 3, 4, 5, 6].map((w) => (
                <span
                  key={w}
                  style={{
                    flex: 1,
                    height: 6,
                    borderRadius: 3,
                    background: w <= 3 ? t.accent : t.surfaceInset,
                  }}
                />
              ))}
            </div>
          </div>
          <div style={{ ...card(t), padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ ...ty.label, color: t.textSecondary }}>Today · Upper A</div>
            {["Barbell Bench Press · 3 × 6–8", "Overhead Press · 3 × 8–10", "Incline DB Press · 3 × 10–12"].map((x) => (
              <div key={x} style={ty.callout}>
                {x}
              </div>
            ))}
            <PrimaryButton t={t}>Start workout</PrimaryButton>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ ...ty.label, color: t.textSecondary }}>Progress</div>
          <PlanCheckFailed t={t} />
          <div style={{ ...ty.label, color: t.textSecondary, marginTop: 8 }}>Goals</div>
          <div style={{ ...card(t), padding: 16, display: "flex", alignItems: "center", gap: 14 }}>
            <TrendingUp size={20} color={t.accentText} aria-hidden />
            <div style={{ flex: 1 }}>
              <div style={ty.bodyStrong}>Bench 225 × 5</div>
              <div style={{ ...ty.caption, color: t.textSecondary }}>86% of goal</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Entitlement states

function StatesGrid({ t }: { t: Th }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
      {STATES.map((s) => (
        <div key={s.id} style={{ ...card(t), padding: 16, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ ...ty.caption, color: t.textSecondary }}>{s.id}</div>
          <div style={ty.headline}>{s.label}</div>
          {s.banner && (
            <div
              style={{
                padding: "8px 10px",
                borderRadius: 10,
                background: t.deloadFill,
                color: t.deloadText,
                ...ty.caption,
              }}
            >
              {s.banner}
            </div>
          )}
          <div style={{ ...ty.callout, color: t.textSecondary }}>{s.explanation}</div>
          <div style={{ ...ty.caption, color: t.textSecondary, marginTop: 4 }}>
            {s.id === "free" ? "Calls withheld · notes and locks" : "Calls shown · no notes"}
          </div>
        </div>
      ))}
      <div style={{ ...card(t), padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ ...ty.caption, color: t.textSecondary }}>unknown</div>
        <PlanCheckFailed t={t} />
        <div style={{ ...ty.caption, color: t.textSecondary }}>
          No label · Pro parts hidden · no notes
        </div>
      </div>
    </div>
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
    <section style={{ marginBottom: 64 }}>
      <h2
        style={{
          fontFamily: FONT,
          fontSize: 20,
          fontWeight: 700,
          color: T.light.text,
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
            color: T.light.textSecondary,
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

export default function A6EntitlementAccessibilityPreview() {
  return (
    <main style={{ padding: 40, background: T.light.canvas, minHeight: "100vh" }}>
      <h1
        style={{
          fontFamily: FONT,
          fontSize: 28,
          fontWeight: 700,
          margin: "0 0 32px",
          color: T.light.text,
        }}
      >
        Overload 2.0 · A6 Entitlement & Accessibility
      </h1>

      <Section
        title="Parts"
        note="N1 the Pro note (tinted accentSoft + accentEdge, sparkles, ×; Explore Pro on the web only) replaces the shipped untinted web inline note. L1 the lock line marks a withheld value. F1 the plan-check line has no icon and no plan word. The focus outline is 2 px ring with a 2 px offset (contract §9)."
      >
        <Board t={L} label="Parts · light">
          <PartsSheet t={L} />
        </Board>
        <Board t={D} label="Parts · dark">
          <PartsSheet t={D} />
        </Board>
      </Section>

      <Section
        title="Increase Contrast"
        note="Derived at runtime from the shared tokens (contract §8.2): edges at double alpha, textSecondary 10% toward text, the current-set outline from accentEdge to accent. No new token values."
      >
        <Board t={L} label="Standard and Increase Contrast · light" width={620}>
          <ContrastPair t={L} />
        </Board>
        <Board t={D} label="Standard and Increase Contrast · dark" width={620}>
          <ContrastPair t={D} />
        </Board>
      </Section>

      <Section
        title="iPhone on Free"
        note="p3e-freeToday-* and p3e-freeExercise-*: the Pro note with no link or price; the Spotlight's locked line now uses a lock; locked tiles and segments only from a resolved read."
      >
        <Phone t={L} label="Today on Free · light" tab="Today">
          <TodayFree t={L} />
        </Phone>
        <Phone t={D} label="Today on Free · dark" tab="Today">
          <TodayFree t={D} />
        </Phone>
        <Phone t={L} label="Exercise page on Free · light" tab="History">
          <ExerciseFree t={L} />
        </Phone>
        <Phone t={D} label="Exercise page on Free · dark" tab="History">
          <ExerciseFree t={D} />
        </Phone>
      </Section>

      <Section
        title="iPhone when the plan can't be confirmed"
        note="F1: after a failed refresh the exercise page hides its Pro parts (no cached e1RM, rep records, e1RM or weight trend, or calls). Plan & access replaces the label with the plan-check line, and its list reads 'Pro includes'."
      >
        <Phone t={L} label="Exercise page · refresh failed · light" tab="History">
          <ExerciseUnknown t={L} />
        </Phone>
        <Phone t={D} label="Plan & access · plan unknown · dark" tab="You">
          <PlanAccess t={D} state="unknown" />
        </Phone>
      </Section>

      <Section
        title="iPhone Plan & access"
        note="p3e-access-*: the label and explanation are the shipped billingCopy; the lists come from the shared source; the footer is the 21j sentence, unlinked. No price, no purchase link."
      >
        <Phone t={L} label="Included for everyone · light" tab="You">
          <PlanAccess t={L} state="included" />
        </Phone>
        <Phone t={D} label="Free · dark" tab="You">
          <PlanAccess t={D} state="free" />
        </Phone>
        <Phone t={L} label="Trial · light" tab="You">
          <PlanAccess t={L} state="trial" />
        </Phone>
        <Phone t={L} label="Record tiles at an accessibility text size · light" tab="History">
          <TilesLargeText t={L} />
        </Phone>
      </Section>

      <Section
        title="Web phone · the workout"
        note="On Free the card carries the Pro note with Explore Pro. With the plan unknown, the workout renders with logging intact and one plan-check line under the header (it no longer falls to the error page)."
      >
        <Phone t={L} label="Workout on Free · 390 · light" tab="Today" web url="overloadtraining.app/log/…">
          <WebWorkout t={L} />
        </Phone>
        <Phone t={D} label="Workout · plan unknown · 390 · dark" tab="Today" web url="overloadtraining.app/log/…">
          <WebWorkout t={D} unknown />
        </Phone>
      </Section>

      <Section
        title="Web desktop"
        note="p3e-dBilling-*: 'Pro adds' and 'Free always includes' (four rows on the web) stacked in the right column beside the plan card (two across at 768–1023, one column below); Questions (A5) under the plan card. With the plan unknown: no label, no Subscribe or Manage billing. Today: the plan-check line in the Spotlight's place."
      >
        <Desktop t={L} label="Plan & Billing on Free · 1440 · light" active="You">
          <BillingDesktop t={L} />
        </Desktop>
        <Desktop t={D} label="Plan & Billing · plan unknown · 1440 · dark" active="You">
          <BillingDesktop t={D} unknown />
        </Desktop>
        <Desktop t={D} label="Today · plan unknown · 1440 · dark" active="Today">
          <TodayDesktopUnknown t={D} />
        </Desktop>
      </Section>

      <Section
        title="Every entitlement state"
        note="The shipped labels and explanations, unchanged; the iPhone shows them with no link. Unknown shows no label at all."
      >
        <Board t={L} label="States · light" width={1100}>
          <StatesGrid t={L} />
        </Board>
        <Board t={D} label="States · dark" width={1100}>
          <StatesGrid t={D} />
        </Board>
      </Section>
    </main>
  );
}
