// Overload 2.0 · A2 — UI preview: five-destination navigation (self-contained).
// Inline tokens and mock data only; no app imports, no network. Shows the
// phone-web tab bar with You, the tablet rail and the desktop sidebar with
// Plan's sub-pages. The shipped code is apps/web/src/components/shell/*.
import { useState } from "react";
import {
  BuildingComplex,
  CalendarRange,
  ChevronRight,
  CircleQuestionMark,
  CircleUserRound,
  Dumbbell,
  Inbox,
  Lock,
  RotateCcwClock,
  Settings,
  Sparkles,
  Sun,
  Target,
  UserRound,
  Users,
} from "lucide-react";

const T = {
  dark: {
    canvas: "#090a0d", surface: "#14171d", raised: "#1f232b", edge: "#ffffff14",
    edgeStrong: "#ffffff21", text: "#f2f4f8", text2: "#9aa3b2", accent: "#1a66ff",
    accentText: "#6a9bff", accentSoft: "#1a66ff29", glass: "#1c1f26b8",
  },
  light: {
    canvas: "#eef1f6", surface: "#ffffff", raised: "#f4f6fa", edge: "#0c122014",
    edgeStrong: "#0c12201f", text: "#0c1220", text2: "#566074", accent: "#0159fd",
    accentText: "#0050e0", accentSoft: "#0159fd14", glass: "#ffffffb8",
  },
};

const DEST = [
  { id: "today", label: "Today", Icon: Sun },
  { id: "history", label: "History", Icon: RotateCcwClock },
  { id: "plan", label: "Plan", Icon: CalendarRange },
  { id: "goals", label: "Goals", Icon: Target },
  { id: "you", label: "You", Icon: CircleUserRound },
] as const;

type Theme = typeof T.dark;

function TabBar({ t, current }: { t: Theme; current: string }) {
  return (
    <nav aria-label="Primary" style={{ position: "absolute", left: 12, right: 12, bottom: 12,
      height: 64, borderRadius: 999, background: t.glass, backdropFilter: "blur(24px) saturate(180%)",
      boxShadow: `0 0 0 1px ${t.edge}, 0 18px 40px -18px #000000b3`, display: "flex",
      alignItems: "center", padding: "0 6px" }}>
      {DEST.map(({ id, label, Icon }) => {
        const on = id === current;
        return (
          <a key={id} aria-current={on ? "page" : undefined} style={{ flex: 1, height: 52, borderRadius: 999,
            display: "grid", placeItems: "center", alignContent: "center", gap: 2, fontSize: 12,
            fontWeight: 500, background: on ? t.accentSoft : "transparent",
            color: on ? t.accentText : t.text2, position: "relative" }}>
            <Icon size={20} strokeWidth={1.75} />
            {label}
            {id === "you" ? (
              <span style={{ position: "absolute", top: 4, right: "calc(50% - 22px)", minWidth: 18,
                height: 18, borderRadius: 999, background: t.accent, color: "#fff", fontSize: 11,
                fontWeight: 600, display: "grid", placeItems: "center" }}>2</span>
            ) : null}
          </a>
        );
      })}
    </nav>
  );
}

function PhoneYou({ t }: { t: Theme }) {
  const row = (Icon: typeof Users, label: string, n?: number) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 48, padding: "0 16px",
      borderTop: `1px solid ${t.edge}` }}>
      <Icon size={20} strokeWidth={1.75} color={t.text2} />
      <span style={{ flex: 1 }}>{label}</span>
      {n ? <span style={{ minWidth: 18, height: 18, borderRadius: 999, background: t.accent, color: "#fff",
        fontSize: 11, fontWeight: 600, display: "grid", placeItems: "center" }}>{n}</span> : null}
      <ChevronRight size={16} color={t.text2} />
    </div>
  );
  const capsule = (Icon: typeof Settings, label: string) => (
    <span aria-label={label} style={{ width: 44, height: 44, borderRadius: 999, display: "grid",
      placeItems: "center", border: `1px solid ${t.edgeStrong}`, background: t.surface, color: t.text2 }}>
      <Icon size={20} strokeWidth={1.75} />
    </span>
  );
  return (
    <div style={{ position: "relative", width: 390, height: 844, background: t.canvas, color: t.text,
      padding: 16, display: "grid", gap: 16, alignContent: "start" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 28, fontWeight: 600, letterSpacing: "-0.02em" }}>You</span>
        <span style={{ display: "flex", gap: 8 }}>{capsule(CircleQuestionMark, "Help")}{capsule(Settings, "Settings")}</span>
      </div>
      <div style={{ background: t.surface, borderRadius: 20, boxShadow: `0 0 0 1px ${t.edgeStrong}`,
        padding: 24, display: "grid", justifyItems: "center", gap: 10, textAlign: "center" }}>
        <span style={{ width: 88, height: 88, borderRadius: 999, background: t.raised, display: "grid",
          placeItems: "center", boxShadow: `0 0 0 1px ${t.edgeStrong}`, color: t.text2 }}>
          <UserRound size={44} strokeWidth={1.75} />
        </span>
        <span style={{ fontSize: 22, fontWeight: 600 }}>Sam Ortiz</span>
        <span style={{ color: t.text2, display: "inline-flex", gap: 4, alignItems: "center" }}>
          @sam_lifts <Lock size={14} />
        </span>
        <span style={{ fontSize: 13, color: t.text2 }}>Hidden from search · Friends can send you workouts</span>
        <div style={{ display: "flex", gap: 8, width: "100%" }}>
          <span style={{ flex: 1, height: 44, borderRadius: 999, background: t.raised,
            boxShadow: `0 0 0 1px ${t.edgeStrong}`, display: "grid", placeItems: "center" }}>Edit profile</span>
          <span style={{ flex: 1, height: 44, borderRadius: 999, background: t.accent, color: "#fff",
            fontWeight: 600, display: "grid", placeItems: "center" }}>Find friends</span>
        </div>
      </div>
      <div style={{ background: t.surface, borderRadius: 20, boxShadow: `0 0 0 1px ${t.edgeStrong}`, overflow: "hidden" }}>
        {row(Users, "Friends and requests", 1)}
        {row(Inbox, "Shared with me", 1)}
      </div>
      <span style={{ fontSize: 13, color: t.text2, textAlign: "center" }}>
        Only you see this page. Friends see your name, username and bio, never your training.
      </span>
      <TabBar t={t} current="you" />
    </div>
  );
}

function Sidebar({ t }: { t: Theme }) {
  const sub = [
    { label: "Plan library", Icon: CalendarRange },
    { label: "Exercises", Icon: Dumbbell, on: true },
    { label: "Gyms", Icon: BuildingComplex },
  ];
  return (
    <aside style={{ width: 248, height: 700, background: t.canvas, color: t.text2,
      borderRight: `1px solid ${t.edge}`, display: "flex", flexDirection: "column", padding: 12 }}>
      <div style={{ height: 52, display: "flex", alignItems: "center", gap: 8, color: t.text,
        fontWeight: 600, fontSize: 18, padding: "0 8px" }}>
        <span style={{ width: 22, height: 22, borderRadius: 6, background: t.accent }} /> Overload
      </div>
      {DEST.map(({ id, label, Icon }) => (
        <div key={id}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, padding: "0 12px",
            borderRadius: 12, background: id === "plan" ? t.accentSoft : "transparent",
            color: id === "plan" ? t.accentText : t.text2, fontSize: 15, fontWeight: 500 }}>
            <Icon size={20} strokeWidth={1.75} /> {label}
          </div>
          {id === "plan" ? (
            <div style={{ margin: "4px 0 8px 24px", paddingLeft: 12, borderLeft: `1px solid ${t.edge}` }}>
              {sub.map((s) => (
                <div key={s.label} style={{ minHeight: 36, display: "flex", alignItems: "center",
                  fontSize: 14, color: s.on ? t.text : t.text2, fontWeight: s.on ? 600 : 400 }}>{s.label}</div>
              ))}
            </div>
          ) : null}
        </div>
      ))}
      <div style={{ marginTop: "auto", borderTop: `1px solid ${t.edge}`, paddingTop: 8, display: "grid", gap: 4 }}>
        {[[CircleQuestionMark, "Help & guides"], [Sparkles, "What's New"]].map(([I, l]) => {
          const Icon = I as typeof Sun;
          return (
            <div key={l as string} style={{ display: "flex", gap: 12, alignItems: "center", minHeight: 44, padding: "0 12px" }}>
              <Icon size={20} strokeWidth={1.75} /> {l as string}
            </div>
          );
        })}
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 4 }}>
          <span style={{ width: 36, height: 36, borderRadius: 999, background: t.raised, display: "grid", placeItems: "center" }}>
            <UserRound size={18} />
          </span>
          <span style={{ flex: 1, lineHeight: 1.2 }}>
            <span style={{ display: "block", color: t.text, fontSize: 14 }}>Sam Ortiz</span>
            <span style={{ fontSize: 12 }}>@sam_lifts</span>
          </span>
          <Settings size={20} strokeWidth={1.75} aria-label="Settings" />
        </div>
      </div>
    </aside>
  );
}

export default function NavigationPreview() {
  const [scheme, setScheme] = useState<"dark" | "light">("dark");
  const t = T[scheme];
  return (
    <div style={{ fontFamily: "Geist, system-ui, sans-serif" }}>
      <div style={{ padding: 8, display: "flex", gap: 8 }}>
        {(["dark", "light"] as const).map((s) => (
          <button key={s} onClick={() => setScheme(s)} style={{ fontWeight: s === scheme ? 700 : 400 }}>{s}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 24, alignItems: "flex-start", padding: 8 }}>
        <PhoneYou t={t} />
        <Sidebar t={t} />
      </div>
    </div>
  );
}
