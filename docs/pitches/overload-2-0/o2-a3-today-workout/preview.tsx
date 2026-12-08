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
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleMinus,
  CirclePlus,
  History,
  ListOrdered,
  Pencil,
  Plus,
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

// ---------------------------------------------------------------------------
// A3 workout (design §9): the workout screen with the inline set editor.
// Header (Back · session and gym · Finish), the pager dots with
// "EXERCISE 1 OF 4" and All exercises, the exercise card (ring, the call
// panel, Last time, the set rows, the editor for the current set with − / step
// chip / + under weight and reps), the four soft actions, Up next, and Log set
// pinned at the bottom. Reps start empty (RD-A3-11); the sample shows them
// typed.
const STEPS = [2.5, 5, 10];

export function WorkoutPreview({ dark = false }: { dark?: boolean }) {
  const c = dark ? T.dark : T.light;
  const [step, setStep] = useState(5);
  const [weight, setWeight] = useState(185);
  const [reps, setReps] = useState(8);
  const [choosing, setChoosing] = useState(false);
  const card = { background: c.surface, border: `1px solid ${c.edgeStrong}`, borderRadius: 20, padding: 16 };
  const pill = { display: "flex", alignItems: "center", gap: 6, background: c.raised, borderRadius: 999, padding: "4px 6px" } as const;
  const round = { width: 44, height: 44, borderRadius: 22, display: "grid", placeItems: "center", color: c.text } as const;
  return (
    <div style={{ background: c.canvas, color: c.text, fontFamily: "Geist, system-ui", padding: 16, width: 390, position: "relative" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ ...round, background: c.surface }} aria-label="Back"><ChevronLeft size={20} /></span>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontWeight: 600 }}>Upper B</div>
          <div style={{ fontSize: 13, color: c.text2 }}>Northside Strength · Thu, Dec 10</div>
        </div>
        <span style={{ background: c.surface, borderRadius: 999, padding: "10px 16px", color: c.accentText, fontWeight: 600 }}>Finish</span>
      </header>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px 4px 8px" }}>
        <span style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, letterSpacing: 1, color: c.text2 }}>
          <span style={{ width: 18, height: 6, borderRadius: 3, background: c.primary }} />
          {[1, 2, 3].map((d) => <span key={d} style={{ width: 6, height: 6, borderRadius: 3, background: c.edgeStrong }} />)}
          EXERCISE 1 OF 4
        </span>
        <span style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14 }}><ListOrdered size={16} /> All exercises</span>
      </div>
      <section style={card}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div><div style={{ fontSize: 22, fontWeight: 600 }}>Barbell Bench Press</div><div style={{ color: c.text2 }}>Target 3 × 6–8</div></div>
          <Ring done={1} of={3} c={c} />
        </div>
        <div style={{ background: c.raised, borderRadius: 16, padding: 12, margin: "12px 0" }}>
          <span style={{ background: c.progressSoft, color: c.progressText, borderRadius: 999, padding: "2px 8px", fontSize: 13 }}><TrendingUp size={12} /> Progress</span>
          <b style={{ marginLeft: 8 }}>Try 185 lb today (+5 lb)</b>
          <div style={{ fontSize: 13, color: c.text2, marginTop: 6 }}>8 reps on every set, 2 sessions running at Northside Strength</div>
        </div>
        <div style={{ fontSize: 13, color: c.text2 }}><History size={13} /> Last time 180 × 8, 8, 8 · Dec 3</div>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0" }}><span style={{ color: c.text2 }}>Set 1</span><span>185 lb × 8</span><span style={{ color: c.accentText }}><Check size={14} /> Done</span></div>
        <div style={{ border: `1px solid ${c.accentEdge}`, borderRadius: 16, padding: 12, background: c.raised }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
            <b style={{ color: c.accentText, letterSpacing: 1 }}>SET 2 · NOW</b><span style={{ color: c.text2 }}>Pre-filled from set 1</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 }}>
            <div style={{ textAlign: "center" }}><span style={{ fontSize: 44, fontWeight: 600 }}>{weight}</span> lb</div>
            <div style={{ textAlign: "center" }}><span style={{ fontSize: 44, fontWeight: 600 }}>{reps}</span> reps</div>
            <div style={pill}>
              <button style={round} onClick={() => setWeight((w) => w - step)} aria-label={`Decrease weight by ${step} pounds`}><Minus size={18} /></button>
              <button onClick={() => setChoosing((v) => !v)} style={{ background: c.surface, borderRadius: 999, padding: "6px 10px", color: c.text }}>± {step} lb <ChevronDown size={12} /></button>
              <button style={round} onClick={() => setWeight((w) => w + step)} aria-label={`Increase weight by ${step} pounds`}><Plus size={18} /></button>
            </div>
            <div style={pill}>
              <button style={round} onClick={() => setReps((r) => Math.max(1, r - 1))} aria-label="One rep fewer"><Minus size={18} /></button>
              <span style={{ flex: 1, textAlign: "center", color: c.text2 }}>± 1 rep</span>
              <button style={round} onClick={() => setReps((r) => r + 1)} aria-label="One rep more"><Plus size={18} /></button>
            </div>
          </div>
          {choosing ? (
            <div role="menu" style={{ ...card, marginTop: 8, padding: 8 }}>
              <div style={{ fontSize: 13, color: c.text2, padding: 8 }}>Step for − and +<br />Barbell: 5 lb suggested</div>
              {STEPS.map((s) => (
                <button key={s} role="menuitemradio" aria-checked={s === step} onClick={() => { setStep(s); setChoosing(false); }}
                  style={{ display: "block", width: "100%", textAlign: "left", padding: 12, borderRadius: 12, background: s === step ? c.raised : "transparent", color: c.text }}>
                  {s} lb {s === step ? <Check size={14} /> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", color: c.text2 }}><span>Set 3</span><span>185 lb × –</span><span>Next</span></div>
      </section>
      <div style={{ display: "flex", justifyContent: "space-around", padding: "12px 0", fontSize: 13 }}>
        <span><ArrowLeftRight size={18} /> Swap</span><span><Pencil size={18} /> Correct</span><span><CircleMinus size={18} /> Didn&apos;t do</span><span><CirclePlus size={18} /> Add exercise</span>
      </div>
      <div style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div><div style={{ fontSize: 12, letterSpacing: 1, color: c.text2 }}>UP NEXT</div><b>Leverage Chest Press</b></div>
        <span style={{ fontSize: 13, color: c.text2 }}>3 × 10–12 · 130 lb here <ChevronRight size={14} /></span>
      </div>
      <button style={{ position: "sticky", bottom: 12, marginTop: 16, width: "100%", height: 56, borderRadius: 999, background: c.primary, color: "#fff", fontWeight: 600, fontSize: 17 }}>
        <Check size={18} /> Log set 2 | {weight} × {reps}
      </button>
      <p style={{ fontSize: 12, color: c.text2 }}>
        Swipe the card body to change exercise (never on the steppers, chip, fields or actions). Desktop: Previous and Next
        buttons, ← → keys, the actions as outlined pills. Add exercise appears on a planned workout with A3b (RD-A3-10).
      </p>
    </div>
  );
}
