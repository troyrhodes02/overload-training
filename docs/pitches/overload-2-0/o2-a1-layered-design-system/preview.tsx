// Overload 2.0 · A1 — UI preview: the Layered foundations (self-contained).
// Inline tokens and mock data only; no app imports, no network. The shipped
// gallery is apps/web/src/app/design-system/page.tsx, pinned by screenshot
// baselines in apps/web/e2e/visual.
import { useState } from "react";
import { Check, MapPin, Play, TrendingDown, TrendingUp, Trophy } from "lucide-react";

const T = {
  dark: {
    canvas: "#090a0d", surface: "#14171d", surfaceTop: "#20242d", raised: "#1f232b",
    inset: "#272c35", edge: "#ffffff14", edgeStrong: "#ffffff21", text: "#f2f4f8",
    text2: "#9aa3b2", accent: "#1a66ff", accentText: "#6a9bff", accentSoft: "#1a66ff29",
    accentEdge: "#6a9bff8c", progText: "#73d9a6", progFill: "#173226",
    delText: "#f2bf66", delFill: "#3a2c10", glass: "#1c1f26b8",
    cardShadow: "inset 0 1px 0 #ffffff0f, 0 0 0 1px #ffffff21, 0 22px 44px -24px #000000f2",
    glow: "0 12px 28px -12px #1a66ffd9",
  },
  light: {
    canvas: "#eef1f6", surface: "#ffffff", surfaceTop: "#ffffff", raised: "#f4f6fa",
    inset: "#eceff4", edge: "#0c122014", edgeStrong: "#0c12201f", text: "#0c1220",
    text2: "#566074", accent: "#0159fd", accentText: "#0050e0", accentSoft: "#0159fd14",
    accentEdge: "#0159fd80", progText: "#1a7349", progFill: "#e3f3ea",
    delText: "#8a5a0b", delFill: "#fcf1da", glass: "#ffffffb8",
    cardShadow: "inset 0 1px 0 #ffffff, 0 0 0 1px #0c12201f, 0 1px 2px #0c12200d, 0 16px 32px -22px #0c122057",
    glow: "0 10px 22px -12px #0159fd99",
  },
};

function Ring({ v, label, size, t }: { v: number; label: string; size: number; t: typeof T.dark }) {
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size, display: "grid", placeItems: "center" }}>
      <svg width={size} height={size} style={{ position: "absolute", transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.edgeStrong} strokeWidth={4} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.accent} strokeWidth={4}
          strokeLinecap="round" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - v)} />
      </svg>
      <span style={{ fontSize: Math.round(size * 0.24), fontWeight: 500, whiteSpace: "nowrap" }}>{label}</span>
    </div>
  );
}

export default function LayeredFoundationsPreview() {
  const [scheme, setScheme] = useState<"dark" | "light">("dark");
  const t = T[scheme];
  const card = {
    background: scheme === "dark" ? `linear-gradient(${t.surfaceTop}, ${t.surface})` : t.surface,
    boxShadow: t.cardShadow, borderRadius: 20, padding: 16,
  };
  const tag = (bg: string, fg: string) => ({
    display: "inline-flex", alignItems: "center", gap: 4, height: 24, padding: "0 10px",
    borderRadius: 999, background: bg, color: fg, fontSize: 13, fontWeight: 600,
  });
  return (
    <div style={{ fontFamily: "Geist, system-ui, sans-serif" }}>
      <div style={{ padding: 8, display: "flex", gap: 8 }}>
        {(["dark", "light"] as const).map((s) => (
          <button key={s} onClick={() => setScheme(s)} style={{ fontWeight: s === scheme ? 700 : 400 }}>{s}</button>
        ))}
      </div>
      <div style={{ width: 390, minHeight: 844, background: t.canvas, color: t.text, padding: 16, display: "grid", gap: 12, alignContent: "start" }}>
        <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.06em", color: t.text2 }}>STRENGTH BLOCK 2</div>
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, color: t.text2 }}>
                <MapPin size={16} strokeWidth={1.75} /> Northside Strength
              </div>
              <div style={{ fontSize: 28, lineHeight: "34px", fontWeight: 600, letterSpacing: "-0.02em" }}>Upper B</div>
              <div style={{ fontSize: 13, color: t.text2 }}>4 exercises · about 55 min</div>
            </div>
            <Ring v={0} label="0 of 12" size={66} t={t} />
          </div>
          <button style={{ marginTop: 14, width: "100%", height: 52, borderRadius: 999, border: 0,
            background: t.accent, color: "#fff", fontSize: 17, fontWeight: 600, boxShadow: t.glow,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Play size={16} /> Start workout
          </button>
        </div>
        <div style={card}>
          <div style={{ fontSize: 22, fontWeight: 600 }}>Barbell Bench Press</div>
          <div style={{ display: "flex", gap: 6, margin: "8px 0" }}>
            <span style={tag(t.progFill, t.progText)}><TrendingUp size={14} /> Progress</span>
            <span style={tag(t.delFill, t.delText)}><TrendingDown size={14} /> Deload</span>
            <span style={tag(t.accentSoft, t.accentText)}><Trophy size={14} /> New best set</span>
          </div>
          <div style={{ background: t.accentSoft, boxShadow: `0 0 0 1px ${t.accentEdge}`, borderRadius: 16, padding: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.06em", color: t.accentText }}>SET 2 · NOW</div>
            <div style={{ display: "flex", gap: 24, fontSize: 48, lineHeight: "56px", fontWeight: 500, letterSpacing: "-0.04em" }}>
              <span>185<small style={{ fontSize: 13, color: t.text2 }}> lb</small></span>
              <span>8<small style={{ fontSize: 13, color: t.text2 }}> reps</small></span>
            </div>
          </div>
        </div>
        <div style={{ ...card, display: "flex", gap: 16, alignItems: "center" }}>
          <Ring v={1 / 3} label="1 of 3" size={56} t={t} />
          <Ring v={0.86} label="86%" size={66} t={t} />
          <Ring v={0.86} label="86%" size={80} t={t} />
        </div>
        <div style={{ height: 64, borderRadius: 999, background: t.glass, backdropFilter: "blur(24px) saturate(180%)",
          boxShadow: `0 0 0 1px ${t.edge}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: t.text2 }}>
          <Check size={20} /> Glass is for floating chrome only
        </div>
      </div>
    </div>
  );
}
