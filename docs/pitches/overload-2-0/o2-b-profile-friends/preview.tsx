// Overload 2.0 · B — UI preview: Profile & Friends (self-contained).
// Inline Layered token values (packages/shared/src/design/tokens.ts) and mock
// data only; no app imports, no data modules, no network.
//
// Frames, each labelled with its design.md section:
// - iPhone 390 × 844: Y1 your profile on Highlights (light, dark: p3s-me-*),
//   Y1 scrolled on Workouts with the compact bar (p3s-meWorkouts-*), Y1 on
//   Blocks, Y1 loading and counts-failed, Y1 for a new account; F1 Friends
//   (p3s-friends-*); P1 a friend's profile (p3s-friend-*); the relationship
//   states of p3s-states-* frames 1–6 (incoming request, request sent, you
//   blocked, not found, no friends yet, Find people); S1 the send picker.
// - Web phone 390: You above the five-tab bar (p3w-mwYou-*).
// - Web desktop 1440 × 900: Y2 profile and side column (p3w-dProfile-*);
//   F1 + P1 list and profile (p3w-dFriends-*).
//
// Decisions carried (spec.md Resolved Decisions): RD-B-2 a friend's profile is
// the shipped ProfileDto only; RD-B-3 nothing of p3s-friendOptIn-* or the
// proposed highlight switches; RD-B-6 records are best sets (Free), no Pro
// value and no lock on the profile; RD-B-7 the highlight order; RD-B-8
// achievements as quiet rows; RD-B-13 Between you = pending and accepted
// invitations, both directions; RD-B-14 relationship notes never reveal the
// other person's settings; RD-B-15 "waiting", no read receipts; RD-B-17 the
// handle line; RD-B-18 the owner note; RD-B-19 the own avatar's accentEdge
// ring, no glow anywhere (OD-15); RD-B-20 the two rows with zero.
//
// Icons: Lucide glyphs stand in for the mapped SF Symbols on iPhone (icon map
// additions in design.md §13: workouts = calendar-check, achievement = medal,
// ownerOnly = eye-off, sharedTemplate = copy, requested = clock,
// blockedPerson = ban, personNotFound = user-x).
//
// Excluded from type-checking, linting, formatting checks and the production
// build (docs/pitches/**/preview.*).
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  Ban,
  Calendar,
  CalendarCheck,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleQuestionMark,
  CircleUserRound,
  Clock,
  Copy,
  Ellipsis,
  EyeOff,
  Inbox,
  Layers,
  Lock,
  Medal,
  RotateCcwClock,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Star,
  Sun,
  Target,
  UserPlus,
  UserRound,
  UserX,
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
    text: "#0c1220",
    textSecondary: "#566074",
    accent: "#0159fd",
    onAccent: "#ffffff",
    accentText: "#0050e0",
    accentSoft: "#0159fd14",
    accentEdge: "#0159fd80",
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
    text: "#f2f4f8",
    textSecondary: "#9aa3b2",
    accent: "#1a66ff",
    onAccent: "#ffffff",
    accentText: "#6a9bff",
    accentSoft: "#1a66ff29",
    accentEdge: "#6a9bff8c",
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

const card = (t: Th, radius = 20): CSSProperties => ({
  background:
    t.scheme === "dark"
      ? `linear-gradient(180deg, ${t.surfaceTop}, ${t.surface} 96px)`
      : t.surface,
  borderRadius: radius,
  boxShadow: `0 0 0 1px ${t.cardRing}`,
});

// ---------------------------------------------------------------------------
// Shared words (spec §7.1) — mock copies of packages/shared/src/profile/copy.ts

const COPY = {
  counts: { workouts: "Workouts", friends: "Friends", goals: "Goals reached" },
  privateProfile: "Private profile",
  editProfile: "Edit profile",
  findFriends: "Find friends",
  privacy: "Privacy",
  friendRequests: "Friend requests",
  friendsRow: "Friends",
  noRequests: "No requests waiting",
  sharedWithMe: "Shared with me", // shipped SOCIAL_COPY.sharedWithMe (RD-B-49)
  nothingWaiting: "Nothing waiting",
  tabs: ["Highlights", "Blocks", "Workouts"] as const,
  allExercises: "All exercises",
  achievements: "Achievements",
  ownerNoteStrong: "Only you see Highlights, Blocks and Workouts.",
  ownerNoteRest: "Friends see your name, username and bio.",
  highlightsEmpty:
    "Your best set on each lift shows here after your first workout.",
  workoutsEmpty: "Finished workouts show here.",
  blocksEmpty: "No blocks yet.",
  countsFailed: "Couldn't load your counts.",
  betweenYou: "Between you",
  nothingBetween: "Nothing shared between you yet.",
  allInShared: "All in Shared",
  sendWorkout: "Send a workout",
  notAccepting: "That person isn't accepting workouts from you.",
  notFound: "We couldn't find that person.",
  notFoundHelp: "Check the username and try again.",
  searchAgain: "Search again",
  privacyLine: (n: string) => [
    `${n}'s training stays private.`,
    "Friends see a name, username and bio. Workouts, records, plans and gyms are never shown, even to friends.",
  ],
  incomingNote: (n: string) =>
    `${n} wants to be friends. Accepting shares nothing about your training.`,
  blockedNote: (n: string) => [
    "You blocked this account.",
    `${n} can't find you, see your profile or send you anything. ${n} isn't told.`,
  ],
  noFriendsTitle: "No friends yet",
  noFriendsBody:
    "Friends can send each other workouts and blocks. Training always stays private.",
  hiddenNotice: "People can't find you by username right now.",
  hiddenLink: "Change in Profile & privacy",
};

// ---------------------------------------------------------------------------
// Mock data (mock data vocabulary: Sam Rivera, lbs)

const ME = {
  username: "sam_lifts",
  displayName: "Sam Rivera",
  bio: "Upper/lower, four days a week. Chasing a 225 bench.",
  discoverable: false,
  counts: { workouts: 86, friends: 6, goalsReached: 4 },
};

type Highlight = {
  lift: string;
  value: string;
  date: string;
  isNew?: boolean;
  gym?: string;
};
const HIGHLIGHTS: Highlight[] = [
  // RD-B-7: new best sets first, then loaded lifts, then machines, then
  // bodyweight; within each, the most recently trained first.
  { lift: "Romanian Deadlift", value: "225 × 8", date: "Dec 4", isNew: true },
  { lift: "Barbell Bench Press", value: "180 × 8", date: "Dec 3" },
  { lift: "Barbell Back Squat", value: "245 × 6", date: "Dec 1" },
  { lift: "Overhead Press", value: "115 × 6", date: "Nov 20" },
];

const ACHIEVEMENTS = [
  { title: "Barbell Bench Press 225 × 5", date: "Goal reached Dec 2", link: true },
  { title: "Finished Strength Block 1", date: "Nov 15", link: true },
  { title: "Barbell Back Squat 245 × 5", date: "Goal reached Nov 2", link: true },
  { title: "50 workouts", date: "Reached Oct 12", link: false },
  { title: "25 workouts", date: "Reached Sep 14", link: false },
];

const BLOCKS = [
  { name: "Strength Block 2", meta: "Week 4 of 6 · Upper/lower · 4 sessions", tag: "Active" },
  { name: "Peaking Block", meta: "4 weeks · not started", tag: "Draft" },
  { name: "Strength Block 1", meta: "Oct 5 – Nov 15 · 6 weeks · 22 workouts", tag: "Archived" },
  { name: "Hypertrophy Base", meta: "Aug 24 – Oct 4 · 6 weeks · 21 workouts", tag: "Archived" },
];

const WORKOUTS = [
  { date: "Fri · Dec 4", name: "Lower A", done: 9, planned: 12 },
  { date: "Thu · Dec 3", name: "Upper A", done: 14, planned: 12 }, // an A3b addition: above the plan (RD-B-47)
  { date: "Tue · Dec 1", name: "Lower B", done: 9, planned: 12 },
  { date: "Mon · Nov 30", name: "Upper B", done: 12, planned: 12 },
  { date: "Fri · Nov 27", name: "Lower A", done: 9, planned: 12 },
  { date: "Thu · Nov 26", name: "Upper A", done: 12, planned: 12 },
  { date: "Tue · Nov 24", name: "Lower B", done: 9, planned: 12 },
  { date: "Mon · Nov 23", name: "Upper B", done: 12, planned: 12 },
  { date: "Sat · Nov 21", name: "Wing-It", done: 7, planned: null },
];

const REQUESTS = [
  { name: "Tess Ng", username: "tess_squats" },
  { name: "Ben", username: "ben_rows" },
];
const SENT = [{ name: "Nina", username: "nina_lifts" }];
const FRIENDS = [
  { name: "Jordan Lee", username: "jordan_lee" },
  { name: "Priya", username: "priya_lifts" },
  { name: "Marcus B.", username: "marcus_b" },
  { name: "Alex", username: "alex_trains" },
  { name: "Kim", username: "kim_pulls" },
  { name: "Lena", username: "lena_lifts" },
];

// The friend's ProfileDto exactly as shipped (RD-B-2): no counts, no records,
// no dates of training, no settings.
const JORDAN = {
  username: "jordan_lee",
  displayName: "Jordan Lee",
  relationship: "friends" as const,
  bio: "Powerlifting, three days a week. Squat first, always.",
  canSend: true, // carried by the shipped DTO; never read or rendered (RD-B-42)
};

// Between you: the viewer's own inbox and outbox filtered to Jordan, pending
// and accepted only (RD-B-13). Dates are invitation dates, never training.
// A person is named by their display name as they wrote it, or @username;
// never a shortened or inferred first name (RD-B-21).
const BETWEEN = [
  { icon: Layers, title: "Hypertrophy Base", sub: "Training block from Jordan Lee · waiting for you", action: "Open" as const },
  { icon: Copy, title: "Push Day", sub: "Workout from Jordan Lee · added Nov 30", action: "chevron" as const },
  { icon: Send, title: "Upper B", sub: "You sent the workout structure · Dec 4 · waiting", action: null },
];

// ---------------------------------------------------------------------------
// Primitives

function Icon({ i: I, t, size = 20, color }: { i: LucideIcon; t: Th; size?: number; color?: string }) {
  return <I aria-hidden size={size} strokeWidth={size <= 16 ? 2 : 1.75} color={color ?? t.textSecondary} />;
}

function Avatar({ t, size, ring }: { t: Th; size: number; ring?: "accent" }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        background: t.surfaceRaised,
        boxShadow: `0 0 0 ${ring ? 1.5 : 1}px ${ring ? t.accentEdge : t.edgeStrong}`,
      }}
    >
      <UserRound aria-hidden size={size * 0.42} strokeWidth={1.5} color={t.textSecondary} />
    </div>
  );
}

function Btn({
  t,
  children,
  kind = "secondary",
  icon,
  full,
  small,
  disabled,
}: {
  t: Th;
  children: ReactNode;
  kind?: "primary" | "secondary" | "soft" | "quiet";
  icon?: LucideIcon;
  full?: boolean;
  small?: boolean;
  disabled?: boolean;
}) {
  // OD-15: primary is a solid fill with no shadow; disabled is surfaceInset
  // with textSecondary.
  const bg = disabled
    ? t.surfaceInset
    : kind === "primary"
      ? t.accent
      : kind === "soft"
        ? t.accentSoft
        : kind === "quiet"
          ? "transparent"
          : t.surfaceRaised;
  const fg = disabled
    ? t.textSecondary
    : kind === "primary"
      ? t.onAccent
      : kind === "soft"
        ? t.accentText
        : t.text;
  return (
    <button
      type="button"
      disabled={disabled}
      style={{
        fontFamily: FONT,
        height: small ? 36 : 44,
        padding: small ? "0 14px" : "0 16px",
        borderRadius: 999,
        border: "none",
        boxShadow: kind === "secondary" && !disabled ? `inset 0 0 0 1px ${t.edgeStrong}` : "none",
        background: bg,
        color: fg,
        fontSize: small ? 14 : 15,
        fontWeight: 600,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        flex: full ? 1 : undefined,
        width: full ? "100%" : undefined,
        cursor: disabled ? "default" : "pointer",
      }}
    >
      {icon ? <Icon i={icon} t={t} size={18} color={fg} /> : null}
      {children}
    </button>
  );
}

function Badge({ t, n }: { t: Th; n: number }) {
  return (
    <span
      style={{
        ...NUM,
        minWidth: 20,
        height: 20,
        padding: "0 6px",
        borderRadius: 20,
        background: t.accent,
        color: t.onAccent,
        fontSize: 12,
        fontWeight: 600,
        display: "inline-grid",
        placeItems: "center",
      }}
    >
      {n}
      <span style={{ position: "absolute", left: -9999 }}> new</span>
    </span>
  );
}

function Tile({ t, i }: { t: Th; i: LucideIcon }) {
  return (
    <span
      style={{
        width: 36,
        height: 36,
        borderRadius: 10,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }}
    >
      <Icon i={i} t={t} size={18} />
    </span>
  );
}

function Row({
  t,
  icon,
  avatar,
  title,
  sub,
  trailing,
  first,
}: {
  t: Th;
  icon?: LucideIcon;
  avatar?: boolean;
  title: ReactNode;
  sub?: ReactNode;
  trailing?: ReactNode;
  first?: boolean;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 60, padding: "8px 14px" }}>
      {avatar ? <Avatar t={t} size={40} /> : icon ? <Tile t={t} i={icon} /> : null}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          alignSelf: "stretch",
          display: "flex",
          alignItems: "center",
          gap: 10,
          borderTop: first ? "none" : `1px solid ${t.edge}`,
          marginTop: -8,
          marginBottom: -8,
          padding: "8px 0",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ ...ty.bodyStrong, color: t.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {title}
          </div>
          {sub ? (
            <div style={{ ...ty.caption, color: t.textSecondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {sub}
            </div>
          ) : null}
        </div>
        {trailing}
      </div>
    </div>
  );
}

function Group({ t, children }: { t: Th; children: ReactNode }) {
  return <div style={{ ...card(t, 18), overflow: "hidden" }}>{children}</div>;
}

function Label({ t, children, trailing }: { t: Th; children: ReactNode; trailing?: ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "4px 4px 8px" }}>
      <span style={{ ...ty.label, color: t.textSecondary }}>{children}</span>
      {trailing ? <span style={{ fontSize: 13.5, fontWeight: 600, color: t.accentText }}>{trailing}</span> : null}
    </div>
  );
}

function Note({ t, icon, strong, rest }: { t: Th; icon: LucideIcon; strong?: string; rest: string }) {
  return (
    <div
      role="note"
      style={{
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
        padding: "12px 14px",
        borderRadius: 14,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edge}`,
        ...ty.callout,
        color: t.textSecondary,
      }}
    >
      <span style={{ paddingTop: 2 }}>
        <Icon i={icon} t={t} size={16} />
      </span>
      <span>
        {strong ? <strong style={{ color: t.text, fontWeight: 600 }}>{strong} </strong> : null}
        {rest}
      </span>
    </div>
  );
}

function Chevron({ t }: { t: Th }) {
  return <Icon i={ChevronRight} t={t} size={16} />;
}

function Tag({ t, children }: { t: Th; children: ReactNode }) {
  return (
    <span
      style={{
        height: 24,
        padding: "0 10px",
        borderRadius: 999,
        background: t.surfaceRaised,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        color: t.textSecondary,
        fontSize: 13,
        fontWeight: 600,
        display: "inline-flex",
        alignItems: "center",
      }}
    >
      {children}
    </span>
  );
}

function Skel({ t, w, h, r = 8 }: { t: Th; w: number | string; h: number; r?: number }) {
  return <div style={{ width: w, height: h, borderRadius: r, background: t.surfaceInset }} />;
}

// ---------------------------------------------------------------------------
// Frames

const TABS: { label: string; icon: LucideIcon }[] = [
  { label: "Today", icon: Sun },
  { label: "History", icon: RotateCcwClock },
  { label: "Plan", icon: CalendarRange },
  { label: "Goals", icon: Target },
  { label: "You", icon: CircleUserRound },
];

function TabBar({ t, active, badge }: { t: Th; active: string; badge?: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: 12,
        right: 12,
        bottom: 22,
        height: 64,
        borderRadius: 32,
        background: t.glass,
        backdropFilter: "blur(20px)",
        boxShadow: `0 0 0 1px ${t.glassEdge}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-around",
      }}
    >
      {TABS.map((tab) => {
        const on = tab.label === active;
        return (
          <div
            key={tab.label}
            style={{
              position: "relative",
              display: "grid",
              justifyItems: "center",
              gap: 2,
              width: 64,
              padding: "6px 0",
              borderRadius: 24,
              background: on ? t.accentSoft : "transparent",
            }}
          >
            <Icon i={tab.icon} t={t} size={20} color={on ? t.accentText : t.textSecondary} />
            <span style={{ fontSize: 11, fontWeight: 600, color: on ? t.accentText : t.textSecondary }}>{tab.label}</span>
            {tab.label === "You" && badge ? (
              <span style={{ position: "absolute", top: 0, right: 10 }}>
                <Badge t={t} n={badge} />
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function Phone({
  t,
  label,
  children,
  tab = "You",
  badge = 3,
  web,
  url = "overloadtraining.app/you",
  top,
}: {
  t: Th;
  label: string;
  children: ReactNode;
  tab?: string;
  badge?: number;
  web?: boolean;
  url?: string;
  top?: ReactNode;
}) {
  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ fontFamily: FONT, fontSize: 13, color: "#566074", marginBottom: 8 }}>{label}</figcaption>
      <div
        style={{
          position: "relative",
          width: 390,
          height: 844,
          borderRadius: 48,
          overflow: "hidden",
          background: t.canvas,
          color: t.text,
          fontFamily: FONT,
          colorScheme: t.scheme as "light" | "dark",
          boxShadow: "0 0 0 10px #111, 0 0 0 11px #333",
        }}
      >
        <div style={{ height: 54, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 30px", fontSize: 16, fontWeight: 600 }}>
          <span style={NUM}>9:41</span>
          <span style={{ width: 120, height: 32, borderRadius: 20, background: "#000" }} />
          <span style={{ fontSize: 12 }}>●●●</span>
        </div>
        {top}
        <div style={{ position: "absolute", top: top ? 110 : 54, left: 0, right: 0, bottom: 0, overflow: "hidden", padding: "6px 16px 120px" }}>
          {children}
        </div>
        <TabBar t={t} active={tab} badge={badge} />
        {web ? (
          <div
            style={{
              position: "absolute",
              left: 12,
              right: 12,
              bottom: 8,
              height: 44,
              borderRadius: 22,
              background: t.surfaceRaised,
              display: "grid",
              placeItems: "center",
              fontSize: 14,
              color: t.text,
            }}
          >
            {url}
          </div>
        ) : null}
      </div>
    </figure>
  );
}

function Desktop({ t, label, active, children }: { t: Th; label: string; active: "Profile" | "Friends"; children: ReactNode }) {
  const nav: { label: string; icon: LucideIcon }[] = TABS;
  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ fontFamily: FONT, fontSize: 13, color: "#566074", marginBottom: 8 }}>{label}</figcaption>
      <div
        style={{
          width: 1440,
          height: 900,
          display: "flex",
          background: t.canvas,
          color: t.text,
          fontFamily: FONT,
          colorScheme: t.scheme as "light" | "dark",
          borderRadius: 12,
          overflow: "hidden",
          boxShadow: "0 0 0 1px #0002",
        }}
      >
        <aside
          style={{
            width: 248,
            padding: "24px 14px",
            borderRight: `1px solid ${t.edge}`,
            background: t.scheme === "dark" ? t.surface : t.surfaceRaised,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div style={{ ...ty.headline, padding: "0 10px 18px" }}>Overload</div>
          {nav.map((n) => {
            const on = n.label === "You";
            return (
              <div key={n.label}>
                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    alignItems: "center",
                    height: 40,
                    padding: "0 10px",
                    borderRadius: 12,
                    background: on ? t.surface : "transparent",
                    boxShadow: on ? `0 0 0 1px ${t.edgeStrong}` : "none",
                    fontSize: 15,
                    fontWeight: on ? 600 : 400,
                  }}
                >
                  <Icon i={n.icon} t={t} size={18} color={on ? t.accentText : t.textSecondary} />
                  {n.label}
                </div>
                {on
                  ? (["Profile", "Friends", "Shared"] as const).map((s) => (
                      <div
                        key={s}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          height: 36,
                          padding: "0 12px 0 44px",
                          fontSize: 14,
                          fontWeight: s === active ? 600 : 400,
                          color: s === active ? t.text : t.textSecondary,
                        }}
                      >
                        {s}
                        {s === "Friends" ? <Badge t={t} n={2} /> : s === "Shared" ? <Badge t={t} n={1} /> : null}
                      </div>
                    ))
                  : null}
              </div>
            );
          })}
          <div style={{ flex: 1 }} />
          <div style={{ display: "flex", gap: 12, alignItems: "center", height: 40, padding: "0 10px", fontSize: 15 }}>
            <Icon i={CircleQuestionMark} t={t} size={18} /> Help & guides
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", height: 40, padding: "0 10px", fontSize: 15 }}>
            <Icon i={Sparkles} t={t} size={18} /> What's New
          </div>
          <div style={{ borderTop: `1px solid ${t.edge}`, marginTop: 8, paddingTop: 12, display: "flex", gap: 10, alignItems: "center", padding: "12px 10px 0" }}>
            <Avatar t={t} size={36} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{ME.displayName}</div>
              <div style={{ fontSize: 12, color: t.textSecondary }}>@{ME.username}</div>
            </div>
            <Icon i={Settings} t={t} size={18} />
          </div>
        </aside>
        <main style={{ flex: 1, padding: "28px 32px", overflow: "hidden" }}>{children}</main>
      </div>
    </figure>
  );
}

// ---------------------------------------------------------------------------
// Y1 — your profile (iPhone and phone web)

function HeaderRow({ t, handle = ME.username, locked = true }: { t: Th; handle?: string | null; locked?: boolean }) {
  const capsule: CSSProperties = {
    width: 44,
    height: 44,
    borderRadius: 22,
    display: "grid",
    placeItems: "center",
    background: t.surface,
    boxShadow: `0 0 0 1px ${t.edgeStrong}`,
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0 14px" }}>
      <div role="heading" aria-level={1} style={{ ...ty.headline, flex: 1, display: "flex", alignItems: "center", gap: 6 }}>
        {handle ? `@${handle}` : "You"}
        {handle && locked ? <Icon i={Lock} t={t} size={14} /> : null}
      </div>
      <span aria-label="Help" style={capsule}>
        <Icon i={CircleQuestionMark} t={t} />
      </span>
      <span aria-label="Settings" style={capsule}>
        <Icon i={Settings} t={t} />
      </span>
    </div>
  );
}

function Counts({ t, counts, inline }: { t: Th; counts: typeof ME.counts | null; inline?: boolean }) {
  const items = counts
    ? [
        [counts.workouts, COPY.counts.workouts],
        [counts.friends, COPY.counts.friends],
        [counts.goalsReached, COPY.counts.goals],
      ]
    : null;
  if (inline) {
    return (
      <div style={{ display: "flex", gap: 22, ...ty.callout, color: t.textSecondary }}>
        {items?.map(([n, l]) => (
          <span key={String(l)}>
            <strong style={{ ...NUM, color: t.text, fontWeight: 600 }}>{n}</strong> {String(l).toLowerCase()}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div style={{ flex: 1, display: "flex", justifyContent: "space-around" }}>
      {items
        ? items.map(([n, l]) => (
            <div key={String(l)} role="link" aria-label={`${n} ${String(l).toLowerCase()}`} style={{ display: "grid", justifyItems: "center", gap: 2 }}>
              <span style={{ ...ty.title2, ...NUM }}>{n}</span>
              <span style={{ ...ty.caption, color: t.textSecondary }}>{l}</span>
            </div>
          ))
        : [0, 1, 2].map((i) => (
            <div key={i} style={{ display: "grid", justifyItems: "center", gap: 6 }}>
              <Skel t={t} w={34} h={24} />
              <Skel t={t} w={60} h={12} />
            </div>
          ))}
    </div>
  );
}

function ProfileHeader({
  t,
  counts = ME.counts,
  countsFailed,
  fresh,
}: {
  t: Th;
  counts?: typeof ME.counts | null;
  countsFailed?: boolean;
  fresh?: boolean;
}) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Avatar t={t} size={88} ring="accent" />
        {countsFailed ? (
          <div style={{ flex: 1, ...ty.callout, color: t.textSecondary }}>
            {COPY.countsFailed}{" "}
            <span style={{ color: t.accentText, fontWeight: 600 }}>Retry</span>
          </div>
        ) : (
          <Counts t={t} counts={counts} />
        )}
      </div>
      <div>
        <div style={ty.title2}>{fresh ? "Riley" : ME.displayName}</div>
        <div style={{ ...ty.callout, color: t.textSecondary }}>
          @{fresh ? "riley_lifts" : ME.username}
          {fresh ? "" : ` · ${COPY.privateProfile}`}
        </div>
      </div>
      {fresh ? null : <div style={ty.callout}>{ME.bio}</div>}
      <div style={{ display: "flex", gap: 10 }}>
        <Btn t={t} icon={SquarePen} full>
          {COPY.editProfile}
        </Btn>
        <Btn t={t} icon={UserPlus} full>
          {COPY.findFriends}
        </Btn>
      </div>
    </div>
  );
}

function InboxRows({ t, empty }: { t: Th; empty?: boolean }) {
  return (
    <Group t={t}>
      <Row
        t={t}
        first
        icon={UserPlus}
        title={empty ? COPY.friendsRow : COPY.friendRequests}
        sub={empty ? COPY.noRequests : "Tess Ng and Ben"}
        trailing={
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {empty ? null : <Badge t={t} n={2} />}
            <Chevron t={t} />
          </span>
        }
      />
      <Row
        t={t}
        icon={Inbox}
        title={COPY.sharedWithMe}
        sub={empty ? COPY.nothingWaiting : "Hypertrophy Base from Jordan Lee"}
        trailing={
          <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {empty ? null : <Badge t={t} n={1} />}
            <Chevron t={t} />
          </span>
        }
      />
    </Group>
  );
}

type TabName = (typeof COPY.tabs)[number];
// RD-B-44: Highlights has its own map entry (star); trophy stays newBestSet's.
const TAB_ICONS: Record<TabName, LucideIcon> = { Highlights: Star, Blocks: Layers, Workouts: CalendarCheck };

function ProfileTabs({ t, active, onChange }: { t: Th; active: TabName; onChange?: (n: TabName) => void }) {
  return (
    <div role="tablist" style={{ display: "flex", borderBottom: `1px solid ${t.edge}` }}>
      {COPY.tabs.map((n) => {
        const on = n === active;
        return (
          <button
            key={n}
            role="tab"
            aria-selected={on}
            type="button"
            onClick={() => onChange?.(n)}
            style={{
              flex: 1,
              height: 46,
              border: "none",
              background: "transparent",
              fontFamily: FONT,
              ...ty.bodyStrong,
              fontSize: 15,
              color: on ? t.text : t.textSecondary,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              boxShadow: on ? `inset 0 -2px 0 ${t.accent}` : "none",
              cursor: "pointer",
            }}
          >
            <Icon i={TAB_ICONS[n]} t={t} size={18} color={on ? t.text : t.textSecondary} />
            {n}
          </button>
        );
      })}
    </div>
  );
}

function HighlightTile({ t, h, wide }: { t: Th; h: Highlight; wide?: boolean }) {
  return (
    <div
      role="link"
      aria-label={`${h.lift}, best set ${h.value.replace(" × ", " pounds for ")} reps, ${h.date}${h.isNew ? ", new best set" : ""}`}
      style={{ ...card(t, 20), padding: wide ? "14px 16px" : "12px 14px", display: "grid", gap: 6 }}
    >
      <span style={{ ...ty.caption, color: t.textSecondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{h.lift}</span>
      <span style={{ ...ty.title1, fontSize: wide ? 26 : 28, ...NUM }}>{h.value}</span>
      <span style={{ ...ty.caption, color: t.textSecondary }}>
        {h.isNew ? <strong style={{ color: t.accentText, fontWeight: 600 }}>New · </strong> : null}
        Best set · {h.date}
      </span>
    </div>
  );
}

function Highlights({ t, empty }: { t: Th; empty?: boolean }) {
  if (empty) {
    return (
      <div style={{ padding: "28px 8px", textAlign: "center", display: "grid", gap: 14, justifyItems: "center" }}>
        <span style={{ ...ty.callout, color: t.textSecondary }}>{COPY.highlightsEmpty}</span>
        <Btn t={t} kind="primary" small>
          Go to Today
        </Btn>
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {HIGHLIGHTS.map((h) => (
          <HighlightTile key={h.lift} t={t} h={h} />
        ))}
      </div>
      <div style={{ textAlign: "right", fontSize: 13.5, fontWeight: 600, color: t.accentText }}>{COPY.allExercises} ›</div>
      <Achievements t={t} />
    </div>
  );
}

function Achievements({ t }: { t: Th }) {
  return (
    <div>
      <Label t={t} trailing="Show all (9)">
        {COPY.achievements}
      </Label>
      <Group t={t}>
        {ACHIEVEMENTS.map((a, i) => (
          <Row key={a.title} t={t} first={i === 0} icon={Medal} title={a.title} sub={a.date} trailing={a.link ? <Chevron t={t} /> : null} />
        ))}
      </Group>
    </div>
  );
}

function BlocksList({ t }: { t: Th }) {
  return (
    <Group t={t}>
      {BLOCKS.map((b, i) => (
        <Row
          key={b.name}
          t={t}
          first={i === 0}
          icon={Layers}
          title={b.name}
          sub={b.meta}
          trailing={
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Tag t={t}>{b.tag}</Tag>
              <Chevron t={t} />
            </span>
          }
        />
      ))}
    </Group>
  );
}

// Shared workoutTile (spec §7.5, RD-B-47): with a plan, max(working, planned)
// dots (12 at most), filled per working set, so sets above the plan fill every
// dot; with no plan (Wing-It, or a planned sum of 0), one filled dot per set.
function workoutTile(working: number, planned: number | null) {
  const plan = planned && planned > 0 ? planned : null;
  const dots = Math.min(12, plan === null ? working : Math.max(working, plan));
  const filled = Math.min(working, dots);
  const label = plan !== null && working > plan ? `${working} sets, ${plan} planned` : `${working} sets`;
  const a11y =
    plan === null ? `${working} sets` : working > plan ? `${working} sets, ${plan} planned` : `${working} of ${plan} planned sets`;
  return { dots, filled, label, a11y };
}

function Dots({ t, done, planned }: { t: Th; done: number; planned: number | null }) {
  const { dots, filled } = workoutTile(done, planned);
  return (
    <div aria-hidden style={{ display: "flex", gap: 3 }}>
      {Array.from({ length: dots }).map((_, i) => (
        <span key={i} style={{ width: 6, height: 6, borderRadius: 6, background: i < filled ? t.accent : t.surfaceInset }} />
      ))}
    </div>
  );
}

function WorkoutGrid({ t, columns = 3 }: { t: Th; columns?: number }) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ ...ty.callout, color: t.textSecondary }}>December · 4 workouts</span>
        <span style={{ display: "flex", gap: 6, alignItems: "center", ...ty.callout, color: t.textSecondary }}>
          <Icon i={Calendar} t={t} size={16} /> Calendar
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 8 }}>
        {WORKOUTS.map((w) => (
          <div
            key={w.date}
            role="link"
            aria-label={`${w.date.replace(" · ", ", ")}, ${w.name}, ${workoutTile(w.done, w.planned).a11y}`}
            style={{ ...card(t, 16), padding: "10px 10px 12px", display: "grid", gap: 10 }}
          >
            <span style={{ ...ty.caption, color: t.textSecondary }}>{w.date}</span>
            <span style={ty.headline}>{w.name}</span>
            <div style={{ display: "grid", gap: 6 }}>
              <Dots t={t} done={w.done} planned={w.planned} />
              <span style={{ ...ty.caption, color: t.textSecondary }}>{workoutTile(w.done, w.planned).label}</span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <Btn t={t} small>
          Show October
        </Btn>
      </div>
    </div>
  );
}

function OwnerNote({ t }: { t: Th }) {
  return <Note t={t} icon={EyeOff} strong={COPY.ownerNoteStrong} rest={COPY.ownerNoteRest} />;
}

function YouScreen({ t, tab: initial = "Highlights", fresh }: { t: Th; tab?: TabName; fresh?: boolean }) {
  const [tab, setTab] = useState<TabName>(initial);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <HeaderRow t={t} handle={fresh ? "riley_lifts" : ME.username} locked={!fresh} />
      <ProfileHeader t={t} counts={fresh ? { workouts: 0, friends: 0, goalsReached: 0 } : ME.counts} fresh={fresh} />
      <InboxRows t={t} empty={fresh} />
      <ProfileTabs t={t} active={tab} onChange={setTab} />
      {tab === "Highlights" ? (
        <Highlights t={t} empty={fresh} />
      ) : tab === "Blocks" ? (
        fresh ? (
          <EmptyLine t={t} text={COPY.blocksEmpty} action="Build a block" />
        ) : (
          <BlocksList t={t} />
        )
      ) : fresh ? (
        <EmptyLine t={t} text={COPY.workoutsEmpty} action="Go to Today" />
      ) : (
        <WorkoutGrid t={t} />
      )}
      <OwnerNote t={t} />
    </div>
  );
}

function EmptyLine({ t, text, action }: { t: Th; text: string; action: string }) {
  return (
    <div style={{ padding: "28px 8px", textAlign: "center", display: "grid", gap: 14, justifyItems: "center" }}>
      <span style={{ ...ty.callout, color: t.textSecondary }}>{text}</span>
      <Btn t={t} kind="primary" small>
        {action}
      </Btn>
    </div>
  );
}

/** p3s-meWorkouts-*: the compact bar once the header scrolls away. */
function CompactBar({ t }: { t: Th }) {
  return (
    <div
      style={{
        height: 56,
        margin: "0 0 0",
        display: "flex",
        alignItems: "center",
        padding: "0 16px",
        background: t.glass,
        backdropFilter: "blur(20px)",
        borderBottom: `1px solid ${t.glassEdge}`,
      }}
    >
      <span style={{ width: 44 }} />
      <span style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center", gap: 8, ...ty.headline }}>
        <Avatar t={t} size={28} ring="accent" />
        {ME.displayName}
      </span>
      <span aria-label="Settings" style={{ width: 44, height: 44, borderRadius: 22, display: "grid", placeItems: "center", background: t.surface, boxShadow: `0 0 0 1px ${t.edgeStrong}` }}>
        <Icon i={Settings} t={t} />
      </span>
    </div>
  );
}

function YouScrolledWorkouts({ t }: { t: Th }) {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <InboxRows t={t} />
      <ProfileTabs t={t} active="Workouts" />
      <WorkoutGrid t={t} />
    </div>
  );
}

function YouLoading({ t }: { t: Th }) {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <HeaderRow t={t} />
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <Skel t={t} w={88} h={88} r={88} />
        <Counts t={t} counts={null} />
      </div>
      <Skel t={t} w={160} h={22} />
      <Skel t={t} w={220} h={14} />
      <div style={{ display: "flex", gap: 10 }}>
        <Skel t={t} w="50%" h={44} r={22} />
        <Skel t={t} w="50%" h={44} r={22} />
      </div>
      <Skel t={t} w="100%" h={120} r={18} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skel key={i} t={t} w="100%" h={96} r={20} />
        ))}
      </div>
    </div>
  );
}

function YouCountsFailed({ t }: { t: Th }) {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <HeaderRow t={t} />
      <ProfileHeader t={t} countsFailed />
      <InboxRows t={t} />
      <ProfileTabs t={t} active="Highlights" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {HIGHLIGHTS.slice(0, 2).map((h) => (
          <HighlightTile key={h.lift} t={t} h={h} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// F1 — Friends, F2 — Find people

function PushedHeader({ t, title, right }: { t: Th; title: string; right?: LucideIcon }) {
  const capsule: CSSProperties = {
    width: 44,
    height: 44,
    borderRadius: 22,
    display: "grid",
    placeItems: "center",
    background: t.surface,
    boxShadow: `0 0 0 1px ${t.edgeStrong}`,
  };
  return (
    <div style={{ display: "flex", alignItems: "center", padding: "2px 0 14px" }}>
      <span aria-label="Back" style={capsule}>
        <Icon i={ChevronLeft} t={t} color={t.text} />
      </span>
      <span style={{ flex: 1, textAlign: "center", ...ty.headline }}>{title}</span>
      {right ? (
        <span style={capsule}>
          <Icon i={right} t={t} color={t.text} />
        </span>
      ) : (
        <span style={{ width: 44 }} />
      )}
    </div>
  );
}

function SearchField({ t, placeholder, value }: { t: Th; placeholder: string; value?: string }) {
  return (
    <div
      style={{
        height: 44,
        borderRadius: 14,
        background: t.surface,
        boxShadow: `inset 0 0 0 1px ${t.edgeStrong}`,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "0 14px",
        ...ty.callout,
        color: value ? t.text : t.textSecondary,
      }}
    >
      <Icon i={Search} t={t} size={18} />
      {value ?? placeholder}
    </div>
  );
}

function FriendsList({ t, selected }: { t: Th; selected?: string }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <SearchField t={t} placeholder="Search friends" />
      <div>
        <Label t={t}>Requests · 2</Label>
        <Group t={t}>
          {REQUESTS.map((p, i) => (
            <Row
              key={p.username}
              t={t}
              first={i === 0}
              avatar
              title={p.name}
              sub={`@${p.username}`}
              trailing={
                <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <Btn t={t} kind="soft" small>
                    Accept
                  </Btn>
                  <span aria-label={`Decline ${p.name}`} style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}>
                    <Icon i={X} t={t} size={18} />
                  </span>
                </span>
              }
            />
          ))}
        </Group>
      </div>
      <div>
        <Label t={t}>Sent</Label>
        <Group t={t}>
          {SENT.map((p) => (
            <Row key={p.username} t={t} first avatar title={p.name} sub={`@${p.username} · Requested`} trailing={<Btn t={t} small>Cancel</Btn>} />
          ))}
        </Group>
      </div>
      <div>
        <Label t={t}>Friends · 6</Label>
        <Group t={t}>
          {FRIENDS.map((p, i) => (
            <div
              key={p.username}
              style={
                p.username === selected
                  ? { background: t.surfaceRaised, boxShadow: `inset 0 0 0 1px ${t.accentEdge}`, borderRadius: 14 }
                  : undefined
              }
            >
              <Row t={t} first={i === 0} avatar title={p.name} sub={`@${p.username}`} trailing={<Chevron t={t} />} />
            </div>
          ))}
        </Group>
      </div>
      <Group t={t}>
        <Row t={t} first icon={Ban} title="Blocked accounts" trailing={<span style={{ display: "flex", gap: 8, alignItems: "center", color: t.textSecondary }}>1 <Chevron t={t} /></span>} />
      </Group>
    </div>
  );
}

function FriendsScreen({ t }: { t: Th }) {
  return (
    <>
      <PushedHeader t={t} title="Friends" right={UserPlus} />
      <FriendsList t={t} />
    </>
  );
}

function NoFriends({ t }: { t: Th }) {
  return (
    <>
      <PushedHeader t={t} title="Friends" right={UserPlus} />
      <div style={{ display: "grid", justifyItems: "center", gap: 12, textAlign: "center", padding: "120px 12px 24px" }}>
        <Tile t={t} i={UserPlus} />
        <div style={ty.headline}>{COPY.noFriendsTitle}</div>
        <div style={{ ...ty.callout, color: t.textSecondary }}>{COPY.noFriendsBody}</div>
        <Btn t={t} kind="primary" icon={UserPlus} small>
          Find people
        </Btn>
      </div>
      <Note t={t} icon={EyeOff} rest={`${COPY.hiddenNotice} ${COPY.hiddenLink}`} />
    </>
  );
}

function FindPeople({ t }: { t: Th }) {
  return (
    <>
      <PushedHeader t={t} title="Find people" />
      <div style={{ display: "grid", gap: 14 }}>
        <SearchField t={t} placeholder="Search by username" value="jor" />
        <div>
          <Label t={t}>Results</Label>
          <Group t={t}>
            <Row t={t} first avatar title="Jordan Lee" sub="@jordan_lee" trailing={<Tag t={t}>Friends</Tag>} />
            <Row t={t} avatar title="Jorge" sub="@jorge_lifts" trailing={<Btn t={t} kind="soft" small icon={UserPlus}>Add</Btn>} />
          </Group>
        </div>
        <span style={{ ...ty.caption, color: t.textSecondary }}>
          Only people who turned on search appear here. Type at least 3 characters.
        </span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// P1 — a friend's profile and its states (p3s-friend-*, p3s-states-*)

type Rel = "friends" | "incoming" | "outgoing" | "blocked";

function PersonProfile({
  t,
  rel,
  name,
  username,
  bio,
  pane,
}: {
  t: Th;
  rel: Rel;
  name: string;
  username: string;
  bio?: string;
  // No canSend prop (RD-B-42): the profile never reads the person's sharing
  // choice. A refusal shows only after a confirmed send (SendPicker refused).
  pane?: boolean;
}) {
  const hint = rel === "friends" ? "Friends" : rel === "incoming" ? "Wants to be friends" : rel === "outgoing" ? "Requested" : null;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {pane ? null : <PushedHeader t={t} title={`@${username}`} right={Ellipsis} />}
      <div style={{ display: "grid", justifyItems: "center", gap: 6, textAlign: "center" }}>
        <Avatar t={t} size={pane ? 96 : 88} />
        <div style={{ ...ty.title2, marginTop: 8 }}>{name}</div>
        <div style={{ ...ty.callout, color: t.textSecondary }}>
          @{username}
          {hint ? ` · ${hint}` : ""}
        </div>
        {bio ? <div style={{ ...ty.callout, maxWidth: 320 }}>{bio}</div> : null}
      </div>
      <div style={{ display: "flex", gap: 10, maxWidth: pane ? 420 : undefined, width: "100%", justifySelf: "center" }}>
        {rel === "friends" ? (
          <>
            <Btn t={t} icon={UserPlus} full>
              Friends <ChevronDown size={14} />
            </Btn>
            <Btn t={t} kind="primary" icon={Send} full>
              {COPY.sendWorkout}
            </Btn>
          </>
        ) : rel === "incoming" ? (
          <>
            <Btn t={t} kind="primary" icon={UserPlus} full>
              Accept
            </Btn>
            <Btn t={t} full>
              Decline
            </Btn>
          </>
        ) : rel === "outgoing" ? (
          <>
            <Btn t={t} icon={Clock} full>
              Requested <ChevronDown size={14} />
            </Btn>
            {/* p3s-states-* frame 2: secondary, and always enabled (RD-B-42). */}
            <Btn t={t} icon={Send} full>
              {COPY.sendWorkout}
            </Btn>
          </>
        ) : (
          <Btn t={t} full>
            Unblock
          </Btn>
        )}
      </div>
      {rel === "incoming" ? <Note t={t} icon={UserPlus} rest={COPY.incomingNote(name)} /> : null}
      {rel === "blocked" ? <Note t={t} icon={Ban} strong={COPY.blockedNote(name)[0]} rest={COPY.blockedNote(name)[1]} /> : null}
      {rel === "friends" ? (
        <>
          <div>
            <Label t={t}>{COPY.betweenYou}</Label>
            <Group t={t}>
              {BETWEEN.map((b, i) => (
                <Row
                  key={b.title}
                  t={t}
                  first={i === 0}
                  icon={b.icon}
                  title={b.title}
                  sub={b.sub}
                  trailing={
                    b.action === "Open" ? (
                      <Btn t={t} kind="soft" small>
                        Open
                      </Btn>
                    ) : b.action === "chevron" ? (
                      <Chevron t={t} />
                    ) : null
                  }
                />
              ))}
            </Group>
            <div style={{ textAlign: "right", fontSize: 13.5, fontWeight: 600, color: t.accentText, marginTop: 8 }}>{COPY.allInShared} ›</div>
          </div>
          <Note t={t} icon={Lock} strong={COPY.privacyLine(name)[0]} rest={COPY.privacyLine(name)[1]} />
        </>
      ) : rel === "outgoing" ? (
        <>
          <div>
            <Label t={t}>{COPY.betweenYou}</Label>
            <div style={{ ...ty.callout, color: t.textSecondary, padding: "0 4px" }}>{COPY.nothingBetween}</div>
          </div>
          <Note t={t} icon={Lock} strong={COPY.privacyLine(name)[0]} rest={COPY.privacyLine(name)[1]} />
        </>
      ) : null}
    </div>
  );
}

function NotFound({ t }: { t: Th }) {
  return (
    <>
      <PushedHeader t={t} title="Profile" />
      <div style={{ display: "grid", justifyItems: "center", gap: 10, textAlign: "center", padding: "160px 16px" }}>
        <Tile t={t} i={UserX} />
        <div style={ty.headline}>{COPY.notFound}</div>
        <div style={{ ...ty.callout, color: t.textSecondary }}>{COPY.notFoundHelp}</div>
        <Btn t={t} small icon={Search}>
          {COPY.searchAgain}
        </Btn>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// S1 — Send a workout picker (form sheet on iPhone)

function SendPicker({ t, refused }: { t: Th; refused?: boolean }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", padding: "4px 0" }}>
        <span style={{ flex: 1, ...ty.headline, textAlign: "center", paddingLeft: 44 }}>Send to Jordan Lee</span>
        <span aria-label="Close" style={{ width: 44, height: 44, borderRadius: 22, display: "grid", placeItems: "center", background: t.surfaceRaised }}>
          <Icon i={X} t={t} size={18} color={t.text} />
        </span>
      </div>
      {/* RD-B-42: the shipped refusal appears only after a confirmed send. */}
      {refused ? (
        <div role="alert" style={{ ...card(t, 14), padding: "12px 14px", ...ty.callout }}>
          {COPY.notAccepting}
        </div>
      ) : null}
      <div>
        <Label t={t}>This block's workouts</Label>
        <Group t={t}>
          <Row t={t} first icon={Copy} title="Upper A" sub="6 exercises" trailing={<Chevron t={t} />} />
          <Row t={t} icon={Copy} title="Lower A" sub="5 exercises" trailing={<Chevron t={t} />} />
        </Group>
      </div>
      <div>
        <Label t={t}>Recent workouts</Label>
        <Group t={t}>
          <Row t={t} first icon={CalendarCheck} title="Lower A" sub="Fri, Dec 4" trailing={<Chevron t={t} />} />
          <Row t={t} icon={CalendarCheck} title="Upper A" sub="Thu, Dec 3" trailing={<Chevron t={t} />} />
        </Group>
      </div>
      <div>
        <Label t={t}>Blocks</Label>
        <Group t={t}>
          <Row t={t} first icon={Layers} title="Strength Block 2" sub="Active · 6 weeks" trailing={<Chevron t={t} />} />
          <Row t={t} icon={Layers} title="Peaking Block" sub="Draft · 4 weeks" trailing={<Chevron t={t} />} />
        </Group>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Y2 — desktop profile (p3w-dProfile-*) and desktop Friends (p3w-dFriends-*)

function DesktopProfile({ t }: { t: Th }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 24, maxWidth: 1130 }}>
      <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <Avatar t={t} size={112} ring="accent" />
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
              <h1 style={{ ...ty.title1, margin: 0 }}>{ME.displayName}</h1>
              <span style={{ ...ty.callout, color: t.textSecondary, display: "inline-flex", gap: 6, alignItems: "center" }}>
                @{ME.username} <Icon i={Lock} t={t} size={14} />
              </span>
            </div>
            <Counts t={t} counts={ME.counts} inline />
            <div style={ty.callout}>{ME.bio}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <Btn t={t} icon={SquarePen} small>
                {COPY.editProfile}
              </Btn>
              <Btn t={t} icon={UserPlus} small>
                {COPY.findFriends}
              </Btn>
              <Btn t={t} icon={ShieldCheck} small>
                {COPY.privacy}
              </Btn>
            </div>
          </div>
        </div>
        <ProfileTabs t={t} active="Highlights" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
          {HIGHLIGHTS.map((h) => (
            <HighlightTile key={h.lift} t={t} h={h} wide />
          ))}
        </div>
        <div>
          <Label t={t}>Blocks</Label>
          <BlocksList t={t} />
        </div>
      </div>
      <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
        <div style={{ ...card(t, 18), padding: "14px 4px 4px" }}>
          <div style={{ padding: "0 12px" }}>
            <Label t={t} trailing="All friends">
              Friend requests
            </Label>
          </div>
          {REQUESTS.map((p, i) => (
            <Row
              key={p.username}
              t={t}
              first={i === 0}
              avatar
              title={p.name}
              sub={`@${p.username}`}
              trailing={
                <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <Btn t={t} kind="soft" small>
                    Accept
                  </Btn>
                  <span aria-label={`Decline ${p.name}`} style={{ width: 44, height: 44, display: "grid", placeItems: "center" }}>
                    <Icon i={X} t={t} size={18} />
                  </span>
                </span>
              }
            />
          ))}
        </div>
        <div style={{ ...card(t, 18), padding: "14px 4px 4px" }}>
          <div style={{ padding: "0 12px" }}>
            <Label t={t} trailing="Inbox">
              Shared with me
            </Label>
          </div>
          <Row t={t} first icon={Layers} title="Hypertrophy Base" sub="Training block from Jordan Lee · waiting for you" trailing={<Btn t={t} kind="soft" small>Open</Btn>} />
        </div>
        <OwnerNote t={t} />
      </div>
    </div>
  );
}

function DesktopFriends({ t }: { t: Th }) {
  return (
    <div style={{ display: "grid", gap: 20, maxWidth: 1130 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ ...ty.title1, margin: 0 }}>Friends</h1>
        <Btn t={t} kind="soft" icon={UserPlus}>
          Find people
        </Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "400px 1fr", gap: 20 }}>
        <div style={{ height: 760, overflow: "hidden" }}>
          <FriendsList t={t} selected="jordan_lee" />
        </div>
        <div style={{ ...card(t, 24), padding: 28, alignSelf: "start" }}>
          <PersonProfile t={t} rel="friends" name={JORDAN.displayName} username={JORDAN.username} bio={JORDAN.bio} pane />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The gallery

function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section style={{ display: "grid", gap: 16 }}>
      <div>
        <h2 style={{ fontFamily: FONT, fontSize: 22, fontWeight: 600, margin: 0 }}>{title}</h2>
        <p style={{ fontFamily: FONT, fontSize: 14, color: "#566074", margin: "6px 0 0", maxWidth: 1100 }}>{note}</p>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 40 }}>{children}</div>
    </section>
  );
}

export default function ProfileFriendsPreview() {
  return (
    <main style={{ fontFamily: FONT, background: "#f7f8fa", padding: 40, display: "grid", gap: 64 }}>
      <header>
        <h1 style={{ fontSize: 30, fontWeight: 600, margin: 0 }}>Overload 2.0 · B — Profile & Friends</h1>
        <p style={{ fontSize: 15, color: "#566074", maxWidth: 1100 }}>
          Your profile shows your own data to you alone. A friend's profile shows a name, a bio, the controls and what you shared. Nothing here
          is visible to friends that wasn't before B (Phase C owns any change to that).
        </p>
      </header>

      <Section
        title="Y1 · Your profile on iPhone"
        note="p3s-me-*: @handle with lock, ProfileHeader with three counts (links), Edit profile and Find friends, the two rows with badges, Highlights · Blocks · Workouts. Highlights holds up to four best-set tiles (Free) and quiet achievement rows. The own avatar has the accentEdge ring; nothing glows."
      >
        <Phone t={L} label="Highlights · light">
          <YouScreen t={L} />
        </Phone>
        <Phone t={D} label="Highlights · dark">
          <YouScreen t={D} />
        </Phone>
        <Phone t={D} label="Blocks · dark">
          <YouScreen t={D} tab="Blocks" />
        </Phone>
        <Phone t={L} label="Scrolled, Workouts · compact bar · light (p3s-meWorkouts-*)" top={<CompactBar t={L} />}>
          <YouScrolledWorkouts t={L} />
        </Phone>
      </Section>

      <Section
        title="Y1 · States"
        note="Loading keeps the final shape. A failed counts read shows a line with Retry, never zeros. A new account shows zeros, the Friends row with 'No requests waiting', and one-sentence empty states."
      >
        <Phone t={L} label="Loading · light">
          <YouLoading t={L} />
        </Phone>
        <Phone t={D} label="Counts failed · dark">
          <YouCountsFailed t={D} />
        </Phone>
        <Phone t={L} label="New account · light" badge={0}>
          <YouScreen t={L} fresh />
        </Phone>
        <Phone t={D} label="Phone web · dark (p3w-mwYou-*)" web>
          <YouScreen t={D} />
        </Phone>
      </Section>

      <Section
        title="F1 · Friends and F2 · Find people"
        note="p3s-friends-*: the search field filters your own lists on the device. Requests with Accept and ×, Sent with Cancel, Friends, and Blocked accounts. Find people is the shipped username search on its own screen."
      >
        <Phone t={L} label="Friends · light">
          <FriendsScreen t={L} />
        </Phone>
        <Phone t={D} label="Friends · dark">
          <FriendsScreen t={D} />
        </Phone>
        <Phone t={D} label="No friends yet, hidden from search · dark" badge={0}>
          <NoFriends t={D} />
        </Phone>
        <Phone t={D} label="Find people · dark">
          <FindPeople t={D} />
        </Phone>
      </Section>

      <Section
        title="P1 · A friend's profile and every relationship state"
        note="p3s-friend-*, p3s-states-* frames 1–4. The data is the shipped ProfileDto only. Between you is your own inbox and outbox filtered to this person. The incoming-request and not-accepting lines never reveal the other person's settings (RD-B-14). Send a workout is solid, with no glow (OD-15)."
      >
        <Phone t={D} label="Friends · dark">
          <PersonProfile t={D} rel="friends" name={JORDAN.displayName} username={JORDAN.username} bio={JORDAN.bio} />
        </Phone>
        <Phone t={L} label="Friends · light">
          <PersonProfile t={L} rel="friends" name={JORDAN.displayName} username={JORDAN.username} bio={JORDAN.bio} />
        </Phone>
        <Phone t={D} label="Their request · dark">
          <PersonProfile t={D} rel="incoming" name="Tess Ng" username="tess_squats" bio="Squats, mostly." />
        </Phone>
        <Phone t={D} label="Request sent · dark">
          <PersonProfile t={D} rel="outgoing" name="Nina" username="nina_lifts" />
        </Phone>
        <Phone t={D} label="You blocked them · dark">
          <PersonProfile t={D} rel="blocked" name="Ben" username="ben_rows" />
        </Phone>
        <Phone t={L} label="Not found (missing, hidden, suspended, blocking) · light">
          <NotFound t={L} />
        </Phone>
        <Phone t={L} label="S1 Send a workout · light">
          <SendPicker t={L} />
        </Phone>
        <Phone t={D} label="S1 after a refused send · dark">
          <SendPicker t={D} refused />
        </Phone>
      </Section>

      <Section
        title="Desktop"
        note="p3w-dProfile-*: avatar 112, inline counts, Edit profile · Find friends · Privacy, tabs, four tiles in a row and BLOCKS under them, the side column's request and inbox cards and the owner note. p3w-dFriends-*: list and profile, the selected row outlined."
      >
        <Desktop t={L} label="Profile · 1440 · light" active="Profile">
          <DesktopProfile t={L} />
        </Desktop>
        <Desktop t={D} label="Profile · 1440 · dark" active="Profile">
          <DesktopProfile t={D} />
        </Desktop>
        <Desktop t={D} label="Friends · 1440 · dark" active="Friends">
          <DesktopFriends t={D} />
        </Desktop>
        <Desktop t={L} label="Friends · 1440 · light" active="Friends">
          <DesktopFriends t={L} />
        </Desktop>
      </Section>
    </main>
  );
}
