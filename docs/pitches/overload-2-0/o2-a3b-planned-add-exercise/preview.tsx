// Overload 2.0 · A3b — UI preview: Add exercise on a planned workout
// (self-contained). Inline tokens and mock data only; no app imports, no
// network. Shows the action row with Add exercise enabled on a planned
// workout, the picker subtitle, and an added, open-ended card with its
// "Added" tag beside a planned card.
import { useState } from "react";
import { ArrowLeftRight, CircleMinus, CirclePlus, Pencil, Plus } from "lucide-react";

const C = {
  canvas: "#090a0d", surface: "#14171d", raised: "#1f232b", edge: "#ffffff14",
  edgeStrong: "#ffffff21", text: "#f2f4f8", text2: "#9aa3b2", primary: "#1a66ff",
  accentText: "#6a9bff",
};

function Tag({ children }: { children: string }) {
  return (
    <span style={{ background: C.raised, color: C.text2, borderRadius: 999, padding: "2px 10px", fontSize: 13, fontWeight: 600 }}>
      {children}
    </span>
  );
}

function Actions({ added }: { added: boolean }) {
  const items = [
    { icon: ArrowLeftRight, label: "Swap", enabled: !added },
    { icon: Pencil, label: "Correct", enabled: false },
    { icon: CircleMinus, label: added ? "Remove" : "Didn't do", enabled: true },
    { icon: CirclePlus, label: "Add exercise", enabled: true },
  ];
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {items.map(({ icon: Icon, label, enabled }) => (
        <button key={label} disabled={!enabled} style={{ flex: 1, minHeight: 52, opacity: enabled ? 1 : 0.4, background: "transparent", color: C.text, border: 0, display: "grid", placeItems: "center", fontSize: 12 }}>
          <Icon size={20} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

function Card({ name, scheme, added }: { name: string; scheme?: string; added?: boolean }) {
  return (
    <section style={{ background: C.surface, border: `1px solid ${C.edgeStrong}`, borderRadius: 20, padding: 16, display: "grid", gap: 10 }}>
      {added ? <Tag>Added</Tag> : null}
      <h2 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>{name}</h2>
      <p style={{ color: C.text2, margin: 0 }}>{scheme ?? "Last time 3 × 12 at 30 lb"}</p>
      {added ? (
        <button style={{ minHeight: 44, borderRadius: 16, border: `1px dashed ${C.edgeStrong}`, background: "transparent", color: C.accentText }}>
          <Plus size={16} aria-hidden /> Add set
        </button>
      ) : null}
      <Actions added={!!added} />
    </section>
  );
}

export default function Preview() {
  const [picker, setPicker] = useState(true);
  return (
    <main style={{ background: C.canvas, color: C.text, minHeight: "100vh", padding: 16, display: "grid", gap: 16, fontFamily: "Geist, system-ui" }}>
      <Card name="Barbell Bench Press" scheme="3 × 6–8 · Try 185 lb today" />
      <Card name="Dumbbell Hammer Curl" added />
      {picker ? (
        <aside style={{ background: C.surface, borderRadius: 20, padding: 16 }}>
          <h3 style={{ margin: 0 }}>Add exercise</h3>
          <p style={{ color: C.text2 }}>Added to this workout only. Your plan stays the same.</p>
          <button onClick={() => setPicker(false)} style={{ minHeight: 44 }}>Close</button>
        </aside>
      ) : null}
    </main>
  );
}
