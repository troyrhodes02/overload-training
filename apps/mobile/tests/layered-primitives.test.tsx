/**
 * Overload 2.0 A1: the Layered native primitives — the card surface (the
 * dark gradient, the card radius and elevation), the ring's words, the type
 * roles, the tag pairs, and the elevation mapping (design.md §2–§5).
 */
import { useEffect } from "react";
import { act, render, screen } from "@testing-library/react-native";
import { colors, elevation, typeScale } from "@overload/shared/design/tokens";
import { Ring } from "../src/ui/Ring";
import { SectionLabel } from "../src/ui/SectionLabel";
import { Chip, Surface } from "../src/ui/Surface";
import { Text } from "../src/ui/Text";
import { buildTheme, elevationStyle, roleStyle } from "../src/ui/theme";
import { ThemeProvider, useThemeContext } from "../src/ui/ThemeProvider";

function Scheme({
  scheme,
  children,
}: {
  scheme: "light" | "dark";
  children: React.ReactNode;
}) {
  const { setPreference } = useThemeContext();
  useEffect(() => setPreference(scheme), [scheme, setPreference]);
  return <>{children}</>;
}

async function renderIn(scheme: "light" | "dark", ui: React.ReactElement) {
  const out = await render(
    <ThemeProvider>
      <Scheme scheme={scheme}>{ui}</Scheme>
    </ThemeProvider>,
  );
  await act(async () => {});
  return out;
}

const flat = (s: unknown): Record<string, unknown> =>
  Array.isArray(s)
    ? Object.assign({}, ...s.map(flat))
    : s && typeof s === "object"
      ? (s as Record<string, unknown>)
      : {};

describe("Surface (the Layered card)", () => {
  it("dark: the card radius, edge and a gradient from surfaceTop", async () => {
    await renderIn(
      "dark",
      <Surface testID="card">
        <Text>Upper B</Text>
      </Surface>,
    );
    const card = screen.getByTestId("card");
    const style = flat(card.props.style);
    expect(style.borderRadius).toBe(20);
    expect(style.backgroundColor).toBe(colors.dark.surface);
    expect(style.borderColor).toBe(colors.dark.cardRing);
    expect(style.shadowOpacity).toBeGreaterThan(0);
    // react-native-svg serializes colors as integers; the gradient is there.
    expect(JSON.stringify(screen.toJSON())).toContain("RNSVGLinearGradient");
    expect(screen.getByText("Upper B")).toBeTruthy();
  });

  it("light: a flat white card, no gradient", async () => {
    await renderIn(
      "light",
      <Surface testID="card">
        <Text>Upper B</Text>
      </Surface>,
    );
    expect(flat(screen.getByTestId("card").props.style).backgroundColor).toBe(
      colors.light.surface,
    );
    expect(JSON.stringify(screen.toJSON())).not.toContain(
      "RNSVGLinearGradient",
    );
  });
});

describe("Surface edge cases (A1 review)", () => {
  it("dark, padded: the gradient covers the whole card (device patch, OVE-339)", async () => {
    await renderIn(
      "dark",
      <Surface testID="card">
        <Text>Upper/Lower — 4 Days</Text>
      </Surface>,
    );
    // The layer is inset to the card's edges, clipped to its inner radius,
    // and never sized in percentages (which Yoga resolved against the
    // padded content box, leaving a 32 pt strip at the right and bottom).
    const layer = screen.getByTestId("card-gradient");
    const l = flat(layer.props.style);
    expect(l).toMatchObject({
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      overflow: "hidden",
      borderRadius: 19,
    });
    expect(l.width).toBeUndefined();
    expect(l.height).toBeUndefined();
    const svg = JSON.stringify(layer.children);
    expect(svg).not.toContain("100%");
    expect(svg).toContain("RNSVGLinearGradient");
  });

  it("unpadded: the outer view casts the shadow, an inner view clips the rows", async () => {
    await renderIn(
      "light",
      <Surface testID="card" padded={false} style={{ marginTop: 8 }}>
        <Text>Row</Text>
      </Surface>,
    );
    const outer = screen.getByTestId("card");
    const o = flat(outer.props.style);
    expect(o.shadowOpacity).toBeGreaterThan(0);
    expect(o.overflow).toBeUndefined();
    expect(o.marginTop).toBe(8);
    const inner = outer.children[0] as unknown as { props: { style: unknown } };
    const i = flat(inner.props.style);
    expect(i.overflow).toBe("hidden");
    expect(i.borderRadius).toBe(20);
    expect(i.borderColor).toBe(colors.light.cardRing);
    expect(i.marginTop).toBeUndefined();
  });

  it("a caller's own fill replaces the dark gradient", async () => {
    await renderIn(
      "dark",
      <Surface testID="card" style={{ backgroundColor: "#1f232b" }}>
        <Text>Editing</Text>
      </Surface>,
    );
    expect(flat(screen.getByTestId("card").props.style).backgroundColor).toBe(
      "#1f232b",
    );
    expect(JSON.stringify(screen.toJSON())).not.toContain(
      "RNSVGLinearGradient",
    );
  });
});

describe("Ring", () => {
  it("shows one line and says it in words", async () => {
    await renderIn(
      "light",
      <Ring value={0.86} label="86%" accessibilityLabel="86 percent of goal" />,
    );
    const ring = screen.getByLabelText("86 percent of goal");
    // One label, said once (A6 RD-A6-30, RD-A6-111): no separate value
    // repeats the number, and the ring is one element for VoiceOver.
    expect(ring.props.accessibilityValue).toBeUndefined();
    expect(ring.props.accessible).toBe(true);
    expect(screen.getByText("86%").props.numberOfLines).toBe(1);
  });
});

describe("type roles and section labels", () => {
  it("a role sets size, line height, Geist weight and tracking", () => {
    expect(roleStyle("display")).toEqual({
      fontSize: 48,
      lineHeight: 56,
      fontFamily: "Geist_500Medium",
      letterSpacing: -1.92,
    });
    expect(roleStyle("label")).toMatchObject({
      fontSize: typeScale.label.size,
      fontFamily: "Geist_600SemiBold",
      textTransform: "uppercase",
    });
  });

  it("a section label is a header in the secondary text color", async () => {
    await renderIn("dark", <SectionLabel>Up next</SectionLabel>);
    const label = screen.getByRole("header", { name: "Up next" });
    expect(flat(label.props.style).color).toBe(colors.dark.textSecondary);
  });
});

describe("tags use the Layered status pairs", () => {
  it.each([
    ["progress", "progressFill", "progressText"],
    ["deload", "deloadFill", "deloadText"],
    ["primary", "accentSoft", "accentText"],
  ] as const)("%s", async (tone, fill, text) => {
    await renderIn("dark", <Chip label="Tag" tone={tone} />);
    const label = screen.getByText("Tag");
    expect(flat(label.props.style).color).toBe(colors.dark[text]);
    expect(JSON.stringify(screen.toJSON())).toContain(colors.dark[fill]);
  });
});

describe("elevationStyle", () => {
  it("maps the token's largest shadow to iOS shadow props", () => {
    const theme = buildTheme("dark");
    const s = elevation.dark.card[0];
    expect(elevationStyle(theme, "card")).toEqual({
      shadowColor: "#000000",
      shadowOpacity: 0xf2 / 255,
      shadowRadius: (s.blur + s.spread) / 2,
      shadowOffset: { width: 0, height: s.y },
    });
  });
});
