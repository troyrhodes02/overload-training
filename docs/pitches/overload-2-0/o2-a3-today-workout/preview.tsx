// Overload 2.0 · A3a — UI preview: Today (self-contained).
// Inline tokens and mock data only; no app imports, no network. Shows the
// approved order: mark + date, greeting, Strength Block card, workout card
// with the set ring and quiet actions, then Goals and Recent. The shipped
// code is apps/web/src/components/today/* and apps/mobile/src/today/*.
import { useState } from "react";
import {
  CalendarSync,
  Check,
  MapPin,
  Minus,
  Play,
  SkipForward,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";

const T = {
  dark: {
    canvas: "#090a0d", surface: "#14171d", raised: "#1f232b", inset: "#0e1014",
    edge: "#ffffff14", edgeStrong: "#ffffff21", text: "#f2f4f8", text2: "#9aa3b2",
    primary: "#1a66ff", accentText: "#6a9bff", accentEdge: "#6a9bff8c",
    deload: "#d99a2b", deloadSoft: "#d99a2b29", progressSoft: "#2fbf7a24", progressText: "#58d69a",
  },
  light: {
    canvas: "#eef1f6", surface: "#ffffff", raised: "#f3f5f9", inset: "#e7ebf1",
    edge: "#0b16300f", edgeStrong: "#0b16301f", text: "#0d1117", text2: "#5b6473",
    primary: "#0159fd", accentText: "#0150e3", accentEdge: "#0159fd80",
    deload: "#d99a2b", deloadSoft: "#f6e3c2", progressSoft: "#dcf3e7", progressText: "#13804e",
  },
};

const WEEK = [
  ["Mon", "7", "Upper A"], ["Tue", "8", "Lower A"], ["Wed", "9", "Rest"],
  ["Thu", "10", "Upper B"], ["Fri", "11", "Lower B"], ["Sat", "12", "Rest"], ["Sun", "13", "Rest"],
];
const SEGMENTS = ["past", "past", "past", "current", "future", "deload"] as const;
const LIFTS = [
  { name: "Barbell Bench Press", scheme: "3 × 6–8", tag: "progress", action: "Try 185 lb today (+5 lb)" },
  { name: "Standing Military Press", scheme: "3 × 6–8", tag: "deload", action: "Lower the weight today" },
  { name: "Incline Dumbbell Press", scheme: "3 × 8–12", tag: null, action: "Stay at 60 lb today" },
  { name: "Wide-Grip Lat Pulldown", scheme: "3 × 10–12", tag: "gym", action: "Weight set once the gym is chosen" },
];
const RECENT = [
  ["Lower B", "Fri, Dec 4", "6 sets"], ["Upper B", "Thu, Dec 3", "9 sets"],
  ["Lower A", "Tue, Dec 1", "6 sets"], ["Upper A", "Mon, Nov 30", "12 sets"],
];

function Ring({ done, of, c }: { done: number; of: number; c: typeof T.dark }) {
  const r = 26, C = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: 64, height: 64 }} aria-label={`${done} of ${of} sets logged`}>
      <svg width={64} height={64}>
        <circle cx={32} cy={32} r={r} stroke={c.inset} strokeWidth={5} fill="none" />
        <circle cx={32} cy={32} r={r} stroke={c.primary} strokeWidth={5} fill="none" strokeLinecap="round"
          strokeDasharray={`${C} ${C}`} strokeDashoffset={C * (1 - done / of)} transform="rotate(-90 32 32)" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", lineHeight: 1.1 }}>
        <div><div style={{ fontWeight: 600, fontSize: 19 }}>{done}</div><div style={{ fontSize: 11, color: c.text2 }}>of {of}</div></div>
      </div>
    </div>
  );
}

export default function Preview() {
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [sel, setSel] = useState(0);
  const c = T[mode];
  const card = { background: c.surface, border: `1px solid ${c.edge}`, borderRadius: 20, padding: 16 };
  return (
    <div style={{ background: c.canvas, color: c.text, minHeight: "100vh", padding: 16, fontFamily: "Geist, system-ui", maxWidth: 420 }}>
      <button onClick={() => setMode(mode === "dark" ? "light" : "dark")} style={{ marginBottom: 12 }}>Toggle {mode}</button>
      {/* 1. Brand row */}
      <div style={{ display: "flex", gap: 10, alignItems: "center", color: c.text2 }}>
        <span style={{ width: 20, height: 20, borderRadius: 6, background: c.primary }} /> Monday, December 7
      </div>
      {/* 2. Greeting */}
      <h1 style={{ fontSize: 22, lineHeight: "30px", fontWeight: 400, margin: "8px 0 16px" }}>
        Good evening, Sam. <span style={{ color: c.text2 }}>Upper A is up.</span>
      </h1>
      {/* 3. Strength Block card */}
      <section style={{ ...card, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ fontSize: 12, letterSpacing: 1, color: c.text2 }}>STRENGTH BLOCK 2</span>
          <span style={{ color: c.accentText, fontWeight: 600 }}>Week 4 of 6</span>
        </div>
        <div role="tablist" style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
          {WEEK.map(([wd, n, s], i) => (
            <button key={wd} role="tab" aria-selected={sel === i} onClick={() => setSel(i)}
              style={{ all: "unset", textAlign: "center", padding: "6px 0", borderRadius: 16,
                background: i === 0 ? c.primary : "transparent", color: i === 0 ? "#fff" : s === "Rest" ? c.text2 : c.text,
                boxShadow: sel === i && i !== 0 ? `inset 0 0 0 2px ${c.accentEdge}` : undefined }}>
              <div style={{ fontSize: 12 }}>{wd}</div>
              <div style={{ fontSize: 19, fontWeight: s === "Rest" ? 400 : 600 }}>{n}</div>
              <div style={{ fontSize: 11.5, whiteSpace: "nowrap", overflow: "hidden" }}>{s}</div>
            </button>
          ))}
        </div>
        <hr style={{ border: 0, borderTop: `1px dashed ${c.edgeStrong}`, margin: 0 }} />
        <div style={{ display: "flex", gap: 4 }}>
          {SEGMENTS.map((s, i) => (
            <span key={i} style={{ flex: 1, height: 6, borderRadius: 3,
              background: s === "deload" ? c.deload : s === "current" ? c.primary : s === "past" ? c.primary + "8c" : c.inset }} />
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, color: c.text2 }}>
          <span style={{ background: c.deloadSoft, color: c.deload, borderRadius: 999, padding: "2px 10px", fontWeight: 600 }}>Deload</span>
          Week 6 · Mon, Dec 21
        </div>
      </section>
      {/* 4. Workout card */}
      <section style={{ ...card, marginTop: 16, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ color: c.accentText, display: "flex", gap: 6, alignItems: "center" }}><MapPin size={14} /> Northside Strength</div>
            <div style={{ fontSize: 28, lineHeight: "34px", fontWeight: 600 }}>Upper A</div>
            <div style={{ fontSize: 13, color: c.text2 }}>4 exercises · last trained Mon, Nov 30</div>
          </div>
          <Ring done={4} of={12} c={c} />
        </div>
        {LIFTS.map((l) => (
          <div key={l.name} style={{ borderTop: `1px solid ${c.edge}`, paddingTop: 10, display: "grid", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <strong style={{ fontWeight: 500 }}>{l.name}</strong><span style={{ color: c.text2, fontSize: 13 }}>{l.scheme}</span>
            </div>
            {l.tag === "progress" || l.tag === "deload" ? (
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ borderRadius: 999, padding: "2px 10px", fontSize: 13,
                  background: l.tag === "progress" ? c.progressSoft : c.deloadSoft,
                  color: l.tag === "progress" ? c.progressText : c.deload }}>
                  {l.tag === "progress" ? <TrendingUp size={12} /> : <TrendingDown size={12} />} {l.tag === "progress" ? "Progress" : "Deload"}
                </span>
                <strong style={{ fontWeight: 500 }}>{l.action}</strong>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: c.text2 }}>{l.tag === "gym" ? <MapPin size={12} /> : <Minus size={0} />} {l.action}</div>
            )}
          </div>
        ))}
        <button style={{ all: "unset", textAlign: "center", background: c.primary, color: "#fff", borderRadius: 999, padding: "14px 0", fontWeight: 600 }}>
          <Play size={16} /> Start workout
        </button>
        <div style={{ display: "flex", justifyContent: "center", gap: 16, color: c.text2, fontSize: 14 }}>
          <span><CalendarSync size={15} /> Swap day</span><span><SkipForward size={15} /> Skip workout</span><span><Zap size={15} /> Wing-It</span>
        </div>
      </section>
      {/* 6. Goals */}
      <div style={{ display: "flex", justifyContent: "space-between", margin: "24px 4px 8px", fontSize: 12, letterSpacing: 1, color: c.text2 }}>
        GOALS <span style={{ color: c.accentText, letterSpacing: 0 }}>All goals</span>
      </div>
      <div style={{ ...card, display: "flex", gap: 12, alignItems: "center" }}>
        <Ring done={82} of={100} c={c} />
        <div><div style={{ fontSize: 12, color: c.text2 }}>Goal · Barbell Bench Press</div><div style={{ fontWeight: 600 }}>225 lb × 5</div>
          <div style={{ fontSize: 13, color: c.text2 }}>e1RM 215 of 262 lb</div></div>
      </div>
      {/* 7. Recent */}
      <div style={{ display: "flex", justifyContent: "space-between", margin: "24px 4px 8px", fontSize: 12, letterSpacing: 1, color: c.text2 }}>
        RECENT <span style={{ color: c.accentText, letterSpacing: 0 }}>History</span>
      </div>
      <div style={{ ...card, padding: 0 }}>
        {RECENT.map(([n, d, s], i) => (
          <div key={n} style={{ display: "flex", justifyContent: "space-between", padding: "12px 16px", borderTop: i ? `1px solid ${c.edge}` : 0 }}>
            <div><div style={{ fontWeight: 500 }}>{n}</div><div style={{ fontSize: 13, color: c.text2 }}>Northside Strength</div></div>
            <div style={{ textAlign: "right", fontSize: 13, color: c.text2 }}><div>{d}</div><div>{s}</div></div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 12, color: c.text2 }}><Check size={12} /> Desktop: Goals and Recent move to a right column (22–24 rem).</p>
    </div>
  );
}
