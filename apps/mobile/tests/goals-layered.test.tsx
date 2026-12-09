/**
 * Overload 2.0 A4 Goals on the iPhone (spec §15 slice 3, RD-A4-14, RD-A4-15;
 * design.md §8 G1–G2): the Goals tab draws GoalCards whose ring grows with the
 * text size and keeps "86%" whole on one line at font scales 1, 1.35 and 3.1,
 * with the card stacking from 1.35; "—" (never 0%) before any performance;
 * long names and archived tags; the calm reached card; the loading, empty and
 * failed states; and the goal detail's 104 ring, which stays at most 1.35×
 * and keeps its percent on one line.
 */
import { render, screen } from "@testing-library/react-native";
import type {
  ActiveGoalDto,
  GoalsOverviewDto,
} from "@overload/shared/contracts/goals";
import { colors } from "@overload/shared/design/tokens";
import { ApiError } from "../src/api/errors";
import { GOAL_CARD_STACK_SCALE } from "../src/goals/GoalCard";
import { GoalsScreen } from "../src/goals/GoalsScreen";
import { GoalScreen } from "../src/goals/GoalScreen";
import { resetCelebrated } from "../src/goals/goal-model";
import { RING_FIXED_MAX_SCALE, ringGeometry } from "../src/ui/Ring";
import { resetNotices } from "../src/ui/notice-store";
import { Providers } from "./harness";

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
const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));
jest.mock("../src/ui/haptics", () => ({
  haptic: {
    light: jest.fn(),
    success: jest.fn(),
    warning: jest.fn(),
    selection: jest.fn(),
  },
}));

function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(async (path: string) => {
    const r = routes[path];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return r;
  });
}

const BENCH: ActiveGoalDto = {
  goalId: "goal-bench",
  exerciseId: "ex-bench",
  exerciseName: "Barbell Bench Press",
  exerciseArchived: false,
  gymId: null,
  gymName: null,
  gymArchived: false,
  targetWeightLbs: 225,
  targetReps: 5,
  targetLabel: "225 lb × 5",
  createdAtIso: "2026-11-02T15:00:00.000Z",
  createdLabel: "Nov 2, 2026",
  percent: 86,
  targetE1rm: 263,
  best: {
    e1rm: 228,
    weightLbs: 180,
    reps: 8,
    dateIso: "2026-12-03",
    dateLabel: "Dec 3",
  },
};
const overview = (over: Partial<GoalsOverviewDto> = {}): GoalsOverviewDto => ({
  reached: [],
  active: [BENCH],
  historyCount: 0,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockFontScale = 1;
  resetNotices();
  resetCelebrated();
});

const flat = (style: unknown): Record<string, unknown> =>
  [style]
    .flat(Infinity)
    .reduce(
      (acc: Record<string, unknown>, s: unknown) =>
        s && typeof s === "object" ? { ...acc, ...s } : acc,
      {},
    ) as Record<string, unknown>;

/** The label as the system draws it (Geist digits ≈ 0.62 em wide). */
function drawnWidth(
  label: { props: { style?: unknown; maxFontSizeMultiplier?: number } },
  text: string,
  fontScale: number,
) {
  const size = flat(label.props.style).fontSize as number;
  const cap = label.props.maxFontSizeMultiplier ?? Infinity;
  return size * Math.min(fontScale, cap) * 0.62 * text.length;
}

async function showGoals(data: GoalsOverviewDto | Error) {
  serve({ "/goals": data });
  await render(
    <Providers>
      <GoalsScreen />
    </Providers>,
  );
}

describe("G1 GoalCards at every text size (RD-A3-32, RD-A4-14)", () => {
  it.each([
    [1, "row"],
    [1.35, "column"],
    [3.1, "column"],
  ])(
    "font scale %s: the ring grows with text, 86%% stays on one line, the card is a %s",
    async (scale, direction) => {
      mockFontScale = scale as number;
      await showGoals(overview());
      const card = await screen.findByTestId("goal-card");
      expect(flat(card.props.style).flexDirection).toBe(direction);
      const g = ringGeometry(56, 4, scale as number, { growWithText: true });
      expect(g.box).toBe(Math.round(56 * (scale as number)));
      expect(flat(screen.getByTestId("ring").props.style)).toMatchObject({
        width: g.box,
        height: g.box,
      });
      const label = screen.getByTestId("ring-label");
      expect(label).toHaveTextContent("86%");
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.maxFontSizeMultiplier).toBe(scale);
      expect(drawnWidth(label, "86%", scale as number)).toBeLessThan(
        g.box - 2 * g.stroke,
      );
      expect(screen.getByLabelText("86 percent of goal")).toBeTruthy();
    },
  );

  it("stacks exactly from the A3 threshold", () => {
    expect(GOAL_CARD_STACK_SCALE).toBe(1.35);
  });

  it("before any performance: '—' and the words, never 0%", async () => {
    await showGoals(
      overview({
        active: [
          {
            ...BENCH,
            percent: null,
            best: null,
            gymName: "Northside Strength",
          },
        ],
      }),
    );
    expect(await screen.findByTestId("ring-label")).toHaveTextContent("—");
    expect(screen.queryByText("0%")).toBeNull();
    expect(
      screen.getByText("No performance recorded yet · Northside Strength"),
    ).toBeTruthy();
  });

  it("a long name keeps one line at default size and wraps once stacked; archived is a tag", async () => {
    const name =
      "Single-Arm Half-Kneeling Landmine Press With Pause At The Bottom";
    const goal = { ...BENCH, exerciseName: name, gymArchived: true };
    await showGoals(overview({ active: [goal] }));
    const label = await screen.findByText(`Goal · ${name}`);
    expect(label.props.numberOfLines).toBe(1);
    expect(screen.getByText("Archived")).toBeTruthy();
    jest.clearAllMocks();
    mockFontScale = 3.1;
    await showGoals(overview({ active: [goal] }));
    const stacked = await screen.findByText(`Goal · ${name}`);
    expect(stacked.props.numberOfLines).toBeUndefined();
  });
});

describe("G1 states", () => {
  it("loading draws card-shaped skeletons, never an empty list", async () => {
    mockApi.request.mockImplementation(() => new Promise(() => {}));
    await render(
      <Providers>
        <GoalsScreen />
      </Providers>,
    );
    expect(screen.getAllByLabelText("Loading").length).toBeGreaterThan(0);
    expect(screen.queryByText("No goals yet.")).toBeNull();
  });

  it("empty: one card with the sentence and New goal; no second button", async () => {
    await showGoals(overview({ active: [] }));
    expect(await screen.findByText("No goals yet.")).toBeTruthy();
    expect(
      screen.getByText(
        "Set a weight × reps target for a lift to track it here.",
      ),
    ).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "New goal" })).toHaveLength(1);
  });

  it("a failed load is an error with Retry, never the empty card", async () => {
    await showGoals(new ApiError("network", "offline", 0));
    expect(
      await screen.findByRole("button", { name: /try again/i }),
    ).toBeTruthy();
    expect(screen.queryByText("No goals yet.")).toBeNull();
  });

  it("the reached card is calm: the card surface, an accent check, no tint", async () => {
    await showGoals(
      overview({
        reached: [
          {
            ...BENCH,
            goalId: "goal-squat",
            exerciseName: "Barbell Back Squat",
            targetLabel: "275 lb × 5",
            alreadyReached: false,
            newGoalHref: "/goals/new/ex-squat",
          },
        ],
      }),
    );
    const title = await screen.findByText("Goal reached");
    expect(flat(title.props.style).color).toBe(colors.light.accentText);
    expect(screen.getByText("Barbell Back Squat · 275 lb × 5")).toBeTruthy();
    // No tinted fill: nothing on the screen is drawn in the accent wash.
    type Node = { props?: { style?: unknown }; children?: unknown[] | null };
    const fills: unknown[] = [];
    const walk = (n: unknown) => {
      if (!n || typeof n !== "object") return;
      const node = n as Node;
      fills.push(flat(node.props?.style).backgroundColor);
      (node.children ?? []).forEach(walk);
    };
    walk(screen.toJSON());
    expect(fills.length).toBeGreaterThan(10);
    expect(fills).not.toContain(colors.light.accentSoft);
  });
});

describe("G2 goal detail ring", () => {
  it.each([1, 1.35, 3.1])(
    "font scale %s: the 104 ring stays at most 1.35× and its percent fits on one line",
    async (scale) => {
      mockFontScale = scale;
      serve({ "/goals/goal-bench": { kind: "active", ...BENCH } });
      await render(
        <Providers>
          <GoalScreen goalId="goal-bench" />
        </Providers>,
      );
      const label = await screen.findByTestId("ring-label");
      const g = ringGeometry(104, 7, scale);
      expect(g.scale).toBe(Math.min(scale, RING_FIXED_MAX_SCALE));
      expect(flat(screen.getByTestId("ring").props.style)).toMatchObject({
        width: g.box,
      });
      expect(label).toHaveTextContent("86%");
      expect(label.props.numberOfLines).toBe(1);
      expect(drawnWidth(label, "86%", scale)).toBeLessThan(
        g.box - 2 * g.stroke,
      );
    },
  );

  it("before any performance: '—' and the gym's words", async () => {
    serve({
      "/goals/goal-leg": {
        kind: "active",
        ...BENCH,
        goalId: "goal-leg",
        gymId: "gym-n",
        gymName: "Northside",
        percent: null,
        best: null,
      },
    });
    await render(
      <Providers>
        <GoalScreen goalId="goal-leg" />
      </Providers>,
    );
    expect(await screen.findByTestId("ring-label")).toHaveTextContent("—");
    // Never "0 percent" in speech (review of #488): no value is announced.
    const ring = screen.getByTestId("ring");
    expect(ring.props.accessibilityLabel).toBe("No performance recorded yet");
    expect(ring.props.accessibilityValue).toBeUndefined();
    expect(
      screen.getByText("No performance recorded yet at Northside."),
    ).toBeTruthy();
    expect(screen.queryByText("Best")).toBeNull();
  });
});
