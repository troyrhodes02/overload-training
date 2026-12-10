/**
 * Overload 2.0 A3 Spotlight on the iPhone (OVE-352; design.md §10,
 * preview.spotlight.tsx, spec §15–§16): the card renders each state from the
 * server's DTO as one link that opens the lift's Exercise history, a Free card
 * has no value, pill, sparkline or call (and no price or link), the section's
 * loading, failed and absent states, and the rings' one-line labels at font
 * scales 1, 1.35 and 3.1 (a goal ring grows with text; the workout ring grows
 * at most 1.35×) with the goal card stacking.
 */
import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { colors } from "@overload/shared/design/tokens";
import type { GoalsOverviewDto } from "@overload/shared/contracts/goals";
import type { SpotlightDto, TodayDto } from "@overload/shared/contracts/views";
import { spotlightSentence } from "@overload/shared/progression/spotlight";
import { assertIphoneWords } from "@overload/shared/billing/iphone-words";
import { SPOTLIGHT_COPY } from "@overload/shared/progression/spotlight-display";
import {
  SpotlightCard,
  sparklinePoints,
  spotlightPressedFace,
  spotlightRoute,
  TodayProgress,
} from "../src/today/Spotlight";
import { GOAL_CARD_STACK_SCALE, TodayGoals } from "../src/today/TodaySections";
import { Ring, RING_FIXED_MAX_SCALE, ringGeometry } from "../src/ui/Ring";
import { Providers } from "./harness";
import { renderedText } from "./support/rendered-text";

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({
    width: 390,
    height: 844,
    scale: 3,
    fontScale: mockFontScale,
  }),
}));
const mockRouter = { push: jest.fn(), navigate: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useFocusEffect: () => {},
}));
let mockGoals: GoalsOverviewDto | undefined;
jest.mock("../src/api/goals", () => ({
  useGoals: () => ({ data: mockGoals }),
}));

const PRO: Omit<SpotlightDto, "accessibilityLabel"> = {
  exerciseId: "e-bench",
  exerciseName: "Barbell Bench Press",
  historyHref: "/exercises/e-bench",
  rule: 3,
  source: { kind: "today", dateIso: "2026-12-07", dateLabel: "Dec 7" },
  state: "progress",
  bodyweight: false,
  bestSet: {
    weightLbs: 180,
    reps: 8,
    dateIso: "2026-12-03",
    dateLabel: "Dec 3",
  },
  previousBest: null,
  value: { amount: 228, unit: "lb", caption: "Estimated 1RM" },
  change: { amount: 18, sinceDateIso: "2026-10-19", sinceLabel: "Oct 19" },
  sparkline: [210, 213, 213, 204, 217, 221, 224, 228].map((value, i) => ({
    value,
    scheduledDeload: i === 3,
  })),
  call: {
    tag: "progress",
    recommendation: {
      kind: "progress",
      tone: "strong",
      action: "Try 185 lb today (+5 lb)",
      evidence: "8 reps on every set, 2 sessions running at Northside Strength",
    },
  },
  locked: null,
};
const make = (over: Partial<SpotlightDto> = {}): SpotlightDto => {
  const d = { ...PRO, ...over };
  return { ...d, accessibilityLabel: spotlightSentence(d) };
};
const FREE = make({
  rule: 4,
  state: "free",
  source: { kind: "recent", dateIso: "2026-12-03", dateLabel: "Dec 3" },
  value: null,
  change: null,
  sparkline: null,
  call: null,
  locked: "progression_insights",
});

async function showCard(s: SpotlightDto) {
  await render(
    <Providers>
      <SpotlightCard spotlight={s} />
    </Providers>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFontScale = 1;
  mockGoals = undefined;
});

describe("the Spotlight card", () => {
  it("Pro progress: one link, the server's sentence, opening the lift's history", async () => {
    const s = make();
    await showCard(s);
    const link = screen.getByRole("link");
    expect(link.props.accessibilityLabel).toBe(s.accessibilityLabel);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("Progress spotlight")).toBeTruthy();
    expect(screen.getByText("In today's workout")).toBeTruthy();
    expect(screen.getByTestId("spotlight-figure")).toHaveTextContent("228 lb");
    expect(screen.getByText("Estimated 1RM")).toBeTruthy();
    expect(screen.getByText("+18 lb since Oct 19")).toBeTruthy();
    expect(screen.getByText("Progress")).toBeTruthy();
    expect(screen.getByText("Try 185 lb today (+5 lb)")).toBeTruthy();
    expect(screen.getByText("Exercise history ›")).toBeTruthy();
    // The sparkline is hidden from VoiceOver: the sentence carries it.
    const spark = screen.getByTestId("spotlight-sparkline", {
      includeHiddenElements: true,
    });
    expect(spark.props.accessibilityElementsHidden).toBe(true);
    expect(spark.props.importantForAccessibility).toBe("no-hide-descendants");
    fireEvent.press(link);
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/history/exercise-history/e-bench",
    );
  });

  it("a machine opens its history on the gym it was trained at", async () => {
    expect(
      spotlightRoute({
        exerciseId: "e-press",
        historyHref: "/exercises/e-press?gym=g-1",
      }),
    ).toBe("/history/exercise-history/e-press?scope=g-1");
    expect(
      spotlightRoute({
        exerciseId: "e-press",
        historyHref: "/exercises/e-press?gym=none",
      }),
    ).toBe("/history/exercise-history/e-press?scope=none");
  });

  it("Hold — trend flat and Deload: their tags and signed or worded pills", async () => {
    await showCard(
      make({
        rule: 1,
        state: "hold_flat",
        change: { ...PRO.change!, amount: 0 },
        call: {
          tag: "stalled",
          recommendation: {
            ...PRO.call!.recommendation!,
            kind: "hold",
            action: "Stay at 60 lb today",
          },
        },
      }),
    );
    expect(screen.getByText("Hold — trend flat")).toBeTruthy();
    expect(screen.getByText("No change since Oct 19")).toBeTruthy();
    await screen.unmount();
    await showCard(
      make({
        rule: 1,
        state: "deload",
        change: { ...PRO.change!, amount: -9 },
        call: {
          tag: "deload",
          recommendation: {
            ...PRO.call!.recommendation!,
            kind: "deload",
            action: "Lower the weight today",
          },
        },
      }),
    );
    expect(screen.getByText("Deload")).toBeTruthy();
    expect(screen.getByText("−9 lb since Oct 19")).toBeTruthy();
  });

  it("New best set: the tag, the set, the previous best and the e1RM pill", async () => {
    await showCard(
      make({
        rule: 2,
        state: "new_best",
        source: {
          kind: "last_workout",
          dateIso: "2026-12-03",
          dateLabel: "Dec 3",
        },
        bestSet: {
          weightLbs: 205,
          reps: 8,
          dateIso: "2026-12-03",
          dateLabel: "Dec 3",
        },
        previousBest: {
          weightLbs: 200,
          reps: 8,
          dateIso: "2026-11-21",
          dateLabel: "Nov 21",
        },
        change: { amount: 7, sinceDateIso: "2026-10-22", sinceLabel: "Oct 22" },
      }),
    );
    expect(screen.getByText("From your last workout")).toBeTruthy();
    expect(screen.getByText("New best set")).toBeTruthy();
    expect(screen.getByTestId("spotlight-figure")).toHaveTextContent("205 × 8");
    expect(screen.getByText("Best set · Dec 3")).toBeTruthy();
    expect(screen.getByText("Previous best 200 × 8 · Nov 21")).toBeTruthy();
    expect(screen.getByText("e1RM +7 lb since Oct 22")).toBeTruthy();
  });

  it("Not enough history: the name and one sentence; no tag, pill or sparkline", async () => {
    await showCard(
      make({
        rule: 4,
        state: "insufficient",
        value: null,
        change: null,
        sparkline: null,
        call: null,
      }),
    );
    expect(
      screen.getByText(
        "Log it in one more session and its trend shows up here.",
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId("spotlight-figure")).toBeNull();
    expect(screen.queryByTestId("spotlight-pill")).toBeNull();
    expect(
      screen.queryByTestId("spotlight-sparkline", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
    expect(screen.queryByTestId("spotlight-call")).toBeNull();
  });

  it("Bodyweight: most reps and the reps pill", async () => {
    await showCard(
      make({
        exerciseName: "Pullups",
        bodyweight: true,
        value: { amount: 15, unit: "reps", caption: "Most reps" },
        change: { ...PRO.change!, amount: 3 },
      }),
    );
    expect(screen.getByTestId("spotlight-figure")).toHaveTextContent("15 reps");
    expect(screen.getByText("Most reps")).toBeTruthy();
    expect(screen.getByText("+3 reps since Oct 19")).toBeTruthy();
  });

  it("Free: the best set and the locked line; no value, pill, sparkline, call, price or link", async () => {
    await showCard(FREE);
    expect(screen.getByText("Last trained Dec 3")).toBeTruthy();
    expect(screen.getByTestId("spotlight-figure")).toHaveTextContent("180 × 8");
    expect(screen.getByText("Best set · Dec 3")).toBeTruthy();
    expect(
      screen.getByText("The e1RM trend and today's call are part of Pro."),
    ).toBeTruthy();
    expect(screen.queryByText("Estimated 1RM")).toBeNull();
    expect(screen.queryByTestId("spotlight-pill")).toBeNull();
    expect(
      screen.queryByTestId("spotlight-sparkline", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
    expect(screen.queryByTestId("spotlight-call")).toBeNull();
    expect(screen.queryByText(/\$|Upgrade|Explore Pro/)).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("Free bodyweight: the locked line never mentions e1RM", async () => {
    await showCard(
      make({
        ...FREE,
        exerciseName: "Pullups",
        bodyweight: true,
        bestSet: {
          weightLbs: null,
          reps: 12,
          dateIso: "2026-12-03",
          dateLabel: "Dec 3",
        },
      }),
    );
    expect(screen.getByTestId("spotlight-figure")).toHaveTextContent("12 reps");
    expect(
      screen.getByText("The trend and today's call are part of Pro."),
    ).toBeTruthy();
    expect(screen.queryByText(/e1RM/)).toBeNull();
    expect(screen.queryByTestId("spotlight-pill")).toBeNull();
    expect(screen.queryByTestId("spotlight-call")).toBeNull();
  });

  it("pressed: the card turns surfaceInset (no opacity fade)", async () => {
    for (const c of [colors.light, colors.dark]) {
      expect(spotlightPressedFace(true, c)).toEqual({
        backgroundColor: c.surfaceInset,
      });
      expect(spotlightPressedFace(false, c)).toBeNull();
    }
    await showCard(make());
    const card = screen.getByTestId("spotlight-card");
    expect(StyleSheet.flatten(card.props.style)?.opacity).toBeUndefined();
    // At rest the face is the Surface's own, not the pressed fill.
    const face = StyleSheet.flatten(
      screen.getByTestId("spotlight-surface").props.style,
    );
    expect([colors.light.surfaceInset, colors.dark.surfaceInset]).not.toContain(
      face.backgroundColor,
    );
  });

  it.each([
    [1, "row"],
    [2, "column"],
  ])(
    "font scale %s: the value and pill sit in a %s",
    async (scale, direction) => {
      mockFontScale = scale as number;
      await showCard(make());
      const row = screen.getByTestId("spotlight-pill").parent;
      expect(row?.props.style).toMatchObject({ flexDirection: direction });
    },
  );

  it("the sparkline's latest point sits at the top for a rising trend", async () => {
    const pts = sparklinePoints([210, 220, 228], 300);
    expect(pts[0].x).toBeLessThan(pts[2].x);
    expect(pts[2].y).toBeLessThan(pts[0].y);
  });
});

describe("Today's Progress section", () => {
  const view = (over: Partial<TodayDto> = {}) =>
    ({
      recent: [
        {
          loggedSessionId: "ls-1",
          name: "Upper A",
          gymName: null,
          performedOn: "2026-12-03",
          sets: 12,
        },
      ],
      ...over,
    }) as TodayDto;
  const show = async (
    v: TodayDto,
    full: { data?: TodayDto; isError?: boolean },
    refetch = jest.fn(),
  ) => {
    await render(
      <Providers>
        <TodayProgress
          view={v}
          read={{
            isFetching: false,
            isError: full.isError ?? false,
            isPaused: false,
            hasData: full.data !== undefined,
            isInvalidated: false,
          }}
          full={{ data: full.data, refetch }}
        />
      </Providers>,
    );
    return refetch;
  };

  it("absent with no finished workout, and when the server says null", async () => {
    await show(view({ recent: [] }), {});
    expect(screen.queryByTestId("today-progress")).toBeNull();
    await screen.unmount();
    await show(view(), { data: view({ spotlight: null }) });
    expect(screen.queryByTestId("today-progress")).toBeNull();
  });

  it("a skeleton while the full read loads", async () => {
    await show(view(), {});
    expect(screen.getByText("Progress")).toBeTruthy();
    expect(screen.getByLabelText("Loading progress")).toBeTruthy();
  });

  it("the failed line with a 44-point Retry when the read failed", async () => {
    const refetch = await show(view(), { isError: true });
    expect(
      screen.getByText("Progress isn't available right now."),
    ).toBeTruthy();
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry.props.style).toMatchObject({ minHeight: 44, minWidth: 44 });
    // A6 RD-A6-79: VoiceOver hears what this Retry loads.
    expect(retry.props.accessibilityHint).toBe(SPOTLIGHT_COPY.retryHint);
    assertIphoneWords(renderedText());
    fireEvent.press(retry);
    expect(refetch).toHaveBeenCalled();
  });

  it("the failed line when a full read left the field out", async () => {
    await show(view(), { data: view() });
    expect(
      screen.getByText("Progress isn't available right now."),
    ).toBeTruthy();
    assertIphoneWords(renderedText());
  });

  it("the label, All exercises, then the card", async () => {
    await show(view(), { data: view({ spotlight: make() }) });
    // The section's header (the card's call chip says "Progress" too).
    expect(screen.getByRole("header", { name: "Progress" })).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "All exercises ›" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/history?view=exercises");
    expect(screen.getByRole("link")).toBeTruthy();
  });
});

/**
 * The label as the system draws it: its base size × the font scale, capped by
 * the ring's `maxFontSizeMultiplier`, Geist digits ≈ 0.62 em wide.
 */
function drawnWidth(
  label: { props: { style?: unknown; maxFontSizeMultiplier?: number } },
  text: string,
  fontScale: number,
) {
  const flat = [label.props.style]
    .flat(Infinity)
    .reduce(
      (acc: Record<string, unknown>, s: unknown) =>
        s && typeof s === "object" ? { ...acc, ...s } : acc,
      {},
    );
  const cap = label.props.maxFontSizeMultiplier ?? Infinity;
  return (
    (flat.fontSize as number) * Math.min(fontScale, cap) * 0.62 * text.length
  );
}

describe("rings at every text size (RD-A3-32, OVE-352 review)", () => {
  it.each([1, 1.35, 3.1])(
    "font scale %s: a goal ring grows with text and 86%% stays whole on one line",
    async (scale) => {
      mockFontScale = scale;
      await render(
        <Providers>
          <Ring
            growWithText
            value={0.86}
            label="86%"
            accessibilityLabel="86 percent of goal"
          />
        </Providers>,
      );
      const g = ringGeometry(56, 4, scale, { growWithText: true });
      expect(g.box).toBe(Math.round(56 * scale));
      const ring = screen.getByTestId("ring");
      expect(ring.props.style).toMatchObject({ width: g.box, height: g.box });
      const label = screen.getByTestId("ring-label");
      expect(label).toHaveTextContent("86%");
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.maxFontSizeMultiplier).toBe(scale);
      expect(drawnWidth(label, "86%", scale)).toBeLessThan(
        g.box - 2 * g.stroke,
      );
    },
  );

  it.each([
    [1, 56],
    [1.35, Math.round(56 * 1.35)],
    [3.1, Math.round(56 * RING_FIXED_MAX_SCALE)],
  ])(
    "font scale %s: the workout ring stays at most 1.35× (%s pt) and its count fits",
    async (scale, box) => {
      mockFontScale = scale;
      await render(
        <Providers>
          <Ring
            value={1 / 3}
            label="12"
            sublabel="of 12"
            accessibilityLabel="12 of 12 sets logged"
          />
        </Providers>,
      );
      const g = ringGeometry(56, 4, scale);
      expect(g.box).toBe(box);
      const ring = screen.getByTestId("ring");
      expect(ring.props.style).toMatchObject({ width: box, height: box });
      const inner = box - 2 * g.stroke;
      const value = screen.getByTestId("ring-value");
      const sub = screen.getByTestId("ring-sublabel");
      for (const [el, text] of [
        [value, "12"],
        [sub, "of 12"],
      ] as const) {
        expect(el).toHaveTextContent(text);
        expect(el.props.numberOfLines).toBe(1);
        // Never larger than the box grew: the text can't outgrow its ring.
        expect(el.props.maxFontSizeMultiplier).toBe(g.scale);
        expect(drawnWidth(el, text, scale)).toBeLessThan(inner);
      }
    },
  );

  it.each([1, 1.35, 3.1])(
    "font scale %s: a one-line ring that doesn't grow with text keeps 86%% whole",
    async (scale) => {
      mockFontScale = scale;
      await render(
        <Providers>
          <Ring value={0.86} label="86%" accessibilityLabel="86 percent" />
        </Providers>,
      );
      const g = ringGeometry(56, 4, scale);
      expect(g.scale).toBe(Math.min(scale, RING_FIXED_MAX_SCALE));
      const label = screen.getByTestId("ring-label");
      expect(label.props.numberOfLines).toBe(1);
      expect(drawnWidth(label, "86%", scale)).toBeLessThan(
        g.box - 2 * g.stroke,
      );
    },
  );

  it("never shrinks below its size", async () => {
    expect(ringGeometry(56, 4, 0.8).box).toBe(56);
    expect(ringGeometry(56, 4, 0.8, { growWithText: true }).box).toBe(56);
  });
});

describe("the goal card stacks at large text sizes", () => {
  const goals: GoalsOverviewDto = {
    reached: [],
    historyCount: 0,
    active: [
      {
        goalId: "g-1",
        exerciseId: "e1",
        exerciseName: "Barbell Bench Press",
        exerciseArchived: false,
        gymId: null,
        gymName: null,
        gymArchived: false,
        targetWeightLbs: 225,
        targetReps: 5,
        targetLabel: "225 lb × 5",
        createdAtIso: "2026-10-01T00:00:00.000Z",
        createdLabel: "Oct 1, 2026",
        percent: 86,
        targetE1rm: 263,
        best: {
          e1rm: 228,
          weightLbs: 190,
          reps: 6,
          dateIso: "2026-11-20",
          dateLabel: "Nov 20, 2026",
        },
      },
    ],
  };

  it.each([
    [1, "row"],
    [GOAL_CARD_STACK_SCALE, "column"],
    [2, "column"],
  ])("font scale %s: %s", async (scale, direction) => {
    mockFontScale = scale as number;
    mockGoals = goals;
    await render(
      <Providers>
        <TodayGoals />
      </Providers>,
    );
    const card = screen.getByTestId("today-goal-card");
    const flat = [card.props.style]
      .flat(Infinity)
      .reduce(
        (acc: Record<string, unknown>, s: unknown) =>
          s && typeof s === "object" ? { ...acc, ...s } : acc,
        {},
      );
    expect(flat.flexDirection).toBe(direction);
    expect(screen.getByTestId("ring-label")).toHaveTextContent("86%");
    // Today's goal ring is the one that grows with text.
    expect(screen.getByTestId("ring").props.style).toMatchObject({
      width: Math.round(56 * (scale as number)),
    });
  });
});
