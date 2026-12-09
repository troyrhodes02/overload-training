/**
 * Pitch 21h design P1 / P2 (spec §12 "Mobile"): Plan renders the server's
 * block, week, and sessions; the stepper asks the server for another week;
 * a session opens read-only. Nothing here may write.
 */
import { Appearance } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type {
  PlanBlockDto,
  PlanDayDto,
  PlanOverviewDto,
  PlanSessionDto,
} from "@overload/shared/contracts/plan";
import { ApiError } from "../src/api/errors";
import { PlanScreen } from "../src/plan/PlanScreen";
import { SessionScreen } from "../src/plan/SessionScreen";
import { cadenceLine, dayRow, positionLine } from "../src/plan/plan-model";
import { sessionContextLine } from "../src/plan/session-model";
import { formatPrescription } from "@overload/shared/plan/rep-target";
import { slotAccessibilityLabel, slotDetail } from "../src/plan/builder-model";
import { Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));

const day = (dateIso: string, label: string, over: Partial<PlanDayDto> = {}) =>
  ({
    dateIso,
    dayLabel: label,
    isToday: false,
    sessions: [],
    cardio: [],
    ...over,
  }) as PlanDayDto;

function block(over: Partial<PlanBlockDto> = {}): PlanBlockDto {
  return {
    summary: {
      id: "m1",
      name: "Spring Strength",
      status: "active",
      splitType: "custom",
      splitLabel: "Custom split",
      startDate: "2026-11-02",
      endDate: "2026-12-13",
      lengthWeeks: 6,
      deloadEveryWeeks: 5,
      sessionCount: 2,
      issueCount: 0,
    },
    position: { kind: "running", week: 3, scheduledDeloadWeek: false },
    deloadWeeks: [5],
    template: [
      {
        id: "s-upper",
        name: "Upper A",
        dayOfWeek: 1,
        exerciseCount: 5,
        archivedCount: 0,
        plannedSetCount: 15,
      },
      null,
      {
        id: "s-lower",
        name: "Lower A",
        dayOfWeek: 3,
        exerciseCount: 4,
        archivedCount: 0,
      },
      null,
      null,
      null,
      null,
    ],
    templateCardio: [null, null, null, null, null, null, null],
    unscheduled: [],
    week: {
      weekNumber: 3,
      lengthWeeks: 6,
      rangeLabel: "Mon, Nov 16 – Sun, Nov 22",
      scheduledDeloadWeek: false,
      isCurrentWeek: true,
      days: [
        day("2026-11-16", "Mon, Nov 16", {
          sessions: [
            {
              sessionId: "s-upper",
              sessionName: "Upper A",
              state: "complete",
              loggedSessionId: "ls1",
            },
          ],
        }),
        day("2026-11-17", "Tue, Nov 17"),
        day("2026-11-18", "Wed, Nov 18", {
          isToday: true,
          sessions: [
            {
              sessionId: "s-lower",
              sessionName: "Lower A",
              state: "upcoming",
              loggedSessionId: null,
            },
          ],
          cardio: [
            {
              scheduledFor: "2026-11-18",
              dateIso: "2026-11-18",
              planned: { type: "Bike", durationMin: 20 },
              state: "pending",
              log: null,
              differsFromPlan: false,
              mesocycleId: "m1",
              dateLabel: "Wed, Nov 18",
            },
          ],
        }),
        day("2026-11-19", "Thu, Nov 19"),
        day("2026-11-20", "Fri, Nov 20"),
        day("2026-11-21", "Sat, Nov 21"),
        day("2026-11-22", "Sun, Nov 22"),
      ],
    },
    ...over,
  };
}

const overview = (over: Partial<PlanOverviewDto> = {}): PlanOverviewDto => ({
  today: "2026-11-18",
  block: block(),
  otherBlocks: { drafts: 0, previous: 1 },
  ...over,
});

function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(
    async (path: string, opts?: { method?: string }) => {
      if (opts?.method && opts.method !== "GET")
        throw new Error(`write ${path}`);
      const r = routes[path];
      if (r === undefined) throw new ApiError("not_found", "nope", 404);
      if (r instanceof Error) throw r;
      return r;
    },
  );
}

beforeEach(() => jest.clearAllMocks());

describe("plan words", () => {
  it("position, cadence, and other blocks", () => {
    expect(positionLine(block())).toBe("Week 3 of 6");
    expect(
      positionLine(
        block({
          position: { kind: "running", week: 5, scheduledDeloadWeek: true },
        }),
      ),
    ).toBe("Week 5 of 6 · Deload week");
    expect(
      positionLine(
        block({ position: { kind: "upcoming", startsOn: "2026-12-01" } }),
      ),
    ).toBe("Starts Tue, Dec 1");
    expect(
      positionLine(
        block({ position: { kind: "ended", endedOn: "2026-11-30" } }),
      ),
    ).toBe("Ended Mon, Nov 30");
    expect(cadenceLine(block())).toBe("Deload every 5 weeks · week 5");
    expect(cadenceLine(block({ deloadWeeks: [3, 6] }))).toBe(
      "Deload every 5 weeks · weeks 3, 6",
    );
    expect(cadenceLine(block({ deloadWeeks: [] }))).toBe(
      "No deload week in this block",
    );
  });

  it("a day row uses History's words and says rest and today", () => {
    const b = block();
    expect(dayRow(b.week.days[1])).toMatchObject({
      rest: true,
      lines: [],
      accessibilityLabel: "Tue, Nov 17, rest",
    });
    const today = dayRow(b.week.days[2]);
    expect(today.isToday).toBe(true);
    expect(today.lines.map((l) => [l.title, l.chip?.label])).toEqual([
      ["Lower A", "Upcoming"],
      ["Cardio · Bike · 20 min", "Today"],
    ]);
    expect(dayRow(b.week.days[0]).lines[0].chip?.label).toBe("Done");
  });
});

describe.each(["light", "dark"] as const)("P1 Plan in %s", (scheme) => {
  beforeAll(() => {
    jest.spyOn(Appearance, "getColorScheme").mockReturnValue(scheme);
  });

  it("shows the block, this week, and the sessions", async () => {
    serve({ "/plan": overview() });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    expect(await screen.findByText("Spring Strength")).toBeTruthy();
    expect(screen.getByText("Week 3 of 6")).toBeTruthy();
    expect(screen.getByText("Deload every 5 weeks · week 5")).toBeTruthy();
    expect(screen.getByText("This week")).toBeTruthy();
    expect(screen.getByLabelText("Mon, Nov 16, Upper A, Done")).toBeTruthy();
    expect(
      screen.getByLabelText(
        "Wed, Nov 18, today, Lower A, Upcoming, Cardio · Bike · 20 min, Today",
      ),
    ).toBeTruthy();
    expect(screen.getAllByText("Rest")).toHaveLength(5);
    // A4 (RD-A4-30): each session row says its day, exercises and sets; an
    // older server without the set count reads as shipped.
    expect(
      screen.getByLabelText("Upper A, Mon · 5 exercises · 15 sets"),
    ).toBeTruthy();
    expect(screen.getByLabelText("Lower A, Wed · 4 exercises")).toBeTruthy();
    expect(
      screen.getAllByTestId("icon-tile", { includeHiddenElements: true })
        .length,
    ).toBeGreaterThan(0);
    // A4b RD-19: Edit block in the title row; the web hand-off is gone.
    expect(screen.queryByText("Edit this plan on the web.")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit block" })).toBeTruthy();
    // Pitch 27C: the Plan Library row, from the counts GET /plan carries.
    expect(
      screen.getByRole("button", { name: "Plan Library, 1 archived" }),
    ).toBeTruthy();
    // Only reads were sent.
    for (const [, opts] of mockApi.request.mock.calls)
      expect(opts?.method ?? "GET").toBe("GET");
  });
});

describe("P1 interactions", () => {
  it("the stepper asks the server for another week and keeps the block", async () => {
    const week2 = block({
      week: {
        ...block().week,
        weekNumber: 2,
        isCurrentWeek: false,
        rangeLabel: "Mon, Nov 9 – Sun, Nov 15",
      },
    });
    serve({ "/plan": overview(), "/plan?week=2": overview({ block: week2 }) });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    await screen.findByText("Week 3 of 6");
    await fireEvent.press(
      screen.getByRole("button", { name: "Previous week, week 2" }),
    );
    expect(await screen.findByText("Week 2")).toBeTruthy();
    expect(screen.getByText("Week")).toBeTruthy();
    expect(mockApi.request).toHaveBeenCalledWith(
      "/plan?week=2",
      expect.anything(),
    );
  });

  it("a day or a session row opens the session; a rest day is not a button", async () => {
    serve({ "/plan": overview() });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    await screen.findByText("Spring Strength");
    await fireEvent.press(screen.getByLabelText("Mon, Nov 16, Upper A, Done"));
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/plan/session/s-upper?mesocycleId=m1",
    );
    await fireEvent.press(
      screen.getByLabelText("Upper A, Mon · 5 exercises · 15 sets"),
    );
    expect(mockRouter.push).toHaveBeenCalledTimes(2);
    expect(
      screen.queryByRole("button", { name: "Tue, Nov 17, rest" }),
    ).toBeNull();
  });

  it("Training resources opens Exercises and Gyms in the Plan stack (Overload 2.0 A2)", async () => {
    serve({ "/plan": overview() });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    await screen.findByText("Spring Strength");
    expect(screen.getByText("Training resources")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /^Exercises/ }));
    expect(mockRouter.push).toHaveBeenLastCalledWith("/plan/exercises");
    await fireEvent.press(screen.getByRole("button", { name: /^Gyms/ }));
    expect(mockRouter.push).toHaveBeenLastCalledWith("/plan/gyms");
  });

  it("reads block, This week, Sessions, Training resources, Plan Library; Share is in the block card (OVE-341)", async () => {
    serve({ "/plan": overview() });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    await screen.findByText("Spring Strength");
    // The screen's words and test ids in reading order.
    type Node = {
      props?: { testID?: string };
      children?: (Node | string)[] | null;
    };
    const seen: string[] = [];
    const walk = (n: Node | Node[] | string | null) => {
      if (n === null) return;
      if (typeof n === "string") return void seen.push(n);
      if (Array.isArray(n)) return n.forEach(walk);
      if (n.props?.testID) seen.push(`#${n.props.testID}`);
      (n.children ?? []).forEach(walk);
    };
    walk(screen.toJSON() as Node | Node[] | null);
    const at = (t: string) => {
      const i = seen.findIndex((x) => x.includes(t));
      expect(i).toBeGreaterThan(-1);
      return i;
    };
    const order = [
      at("Spring Strength"),
      at("#share-block"),
      at("This week"),
      at("Sessions"),
      at("Training resources"),
      at("Plan Library"),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The share action is a labeled button inside the card, not a row.
    const share = screen.getByRole("button", { name: "Share block" });
    expect(share.props.accessibilityHint).toBe(
      "Send this block to someone, or share a link",
    );
    expect(screen.getByText("Share")).toBeTruthy();
    await fireEvent.press(share);
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      expect.stringContaining("m1"),
    );
    // The card's words are still read as one element beside the button.
    expect(screen.getByLabelText(/^Spring Strength, active, /)).toBeTruthy();
  });

  it("two sessions on one day are each a button (review #4)", async () => {
    const b = block();
    b.week.days[1] = {
      ...b.week.days[1]!,
      sessions: [
        {
          sessionId: "s-lower",
          sessionName: "Lower A",
          state: "shifted",
          loggedSessionId: null,
        },
        {
          sessionId: "s-upper",
          sessionName: "Upper A",
          state: "upcoming",
          loggedSessionId: null,
        },
      ],
    };
    serve({ "/plan": overview({ block: b }) });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    await screen.findByText("Spring Strength");
    await fireEvent.press(
      screen.getByRole("button", { name: /^Lower A, Shifted, Tue, Nov 17/ }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: /^Upper A, Upcoming, Tue, Nov 17/ }),
    );
    expect(mockRouter.push.mock.calls.map(([h]) => h)).toEqual([
      "/plan/session/s-lower?mesocycleId=m1",
      "/plan/session/s-upper?mesocycleId=m1",
    ]);
  });

  it("no active plan: the empty state names drafts and links to the web", async () => {
    serve({
      "/plan": {
        today: "2026-11-18",
        block: null,
        otherBlocks: { drafts: 2, previous: 0 },
      },
    });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    expect(await screen.findByText("No active plan")).toBeTruthy();
    expect(
      screen.getByText(
        "You have 2 drafts in your Plan Library. Activate one to train it.",
      ),
    ).toBeTruthy();
    // Pitch 27C: drafts are activated on the phone now, from the library.
    await fireEvent.press(
      screen.getByRole("button", { name: "Open Plan Library" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith("/plan/library");
  });

  it("a failed load is described, never shown as empty", async () => {
    serve({ "/plan": new ApiError("network", "offline") });
    await render(
      <Providers>
        <PlanScreen />
      </Providers>,
    );
    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeTruthy();
    expect(screen.queryByText("No active plan")).toBeNull();
  });
});

const sessionDto = (over: Partial<PlanSessionDto> = {}): PlanSessionDto => ({
  id: "s-upper",
  name: "Upper A",
  dayOfWeek: 1,
  mesocycle: { id: "m1", name: "Spring Strength", status: "active" },
  exercises: [
    {
      id: "se1",
      exerciseId: "e-bench",
      exerciseName: "Barbell Bench Press",
      primaryMuscleLabel: "Chest",
      equipmentLabel: "Barbell",
      isCustom: false,
      imageUrl: "https://img.test/bench.jpg",
      isArchived: false,
      plannedSets: 3,
      targetRepMin: 6,
      targetRepMax: 8,
      position: 0,
      requiresExternalWeight: true,
    },
    {
      id: "se2",
      exerciseId: "e-pull",
      exerciseName: "Pullups",
      primaryMuscleLabel: "Back",
      equipmentLabel: "Bodyweight",
      isCustom: false,
      imageUrl: null,
      isArchived: false,
      plannedSets: 3,
      targetRepMin: 10,
      targetRepMax: 10,
      position: 1,
      requiresExternalWeight: false,
    },
    {
      id: "se3",
      exerciseId: "e-fly",
      exerciseName: "Cable Fly",
      primaryMuscleLabel: "Chest",
      equipmentLabel: "Cable",
      isCustom: true,
      imageUrl: null,
      isArchived: true,
      plannedSets: 3,
      targetRepMin: 12,
      targetRepMax: 15,
      position: 2,
      requiresExternalWeight: true,
    },
  ],
  cardio: { id: "c1", dayOfWeek: 1, type: "Bike", durationMin: 20 },
  ...over,
});

describe("P2 Session", () => {
  it("row words: prescription, bodyweight, archived", () => {
    const [bench, pull, fly] = sessionDto().exercises;
    expect([formatPrescription(bench), slotDetail(bench)]).toEqual([
      "3 sets · 6–8 reps",
      "Chest · Barbell",
    ]);
    expect([formatPrescription(pull), slotDetail(pull)]).toEqual([
      "3 sets · 10 reps",
      "Bodyweight · reps only",
    ]);
    expect(slotAccessibilityLabel(bench)).toBe(
      "Barbell Bench Press, 3 sets, 6 to 8 reps",
    );
    // A4b RD-28: the phone fixes an archived slot itself.
    expect(slotAccessibilityLabel(fly)).toMatch(
      /, archived, replace or remove it$/,
    );
    expect(sessionContextLine(sessionDto(), 3)).toBe("Monday · 3 exercises");
  });

  it("shows the authored exercises in order with the day's cardio; a row opens its sets and reps", async () => {
    serve({ "/mesocycles/m1/sessions/s-upper": sessionDto() });
    await render(
      <Providers>
        <SessionScreen
          mesocycleId="m1"
          sessionId="s-upper"
          exerciseHref={(id) => `/plan/exercise/${id}`}
        />
      </Providers>,
    );
    expect(await screen.findByText("Barbell Bench Press")).toBeTruthy();
    expect(screen.getByText("3 sets · 6–8 reps")).toBeTruthy();
    expect(screen.getByText("Bodyweight · reps only")).toBeTruthy();
    expect(screen.getByText("Archived")).toBeTruthy();
    expect(screen.getByText("Replace or remove it.")).toBeTruthy();
    expect(screen.getByText("Bike · 20 min")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Barbell Bench Press, 3 sets, 6 to 8 reps",
      }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/plan-exercise?mesocycleId=m1&sessionId=s-upper&slot=se1",
    );
  });

  it("an archived block's session stays read-only and opens the exercise", async () => {
    serve({
      "/mesocycles/m1/sessions/s-upper": sessionDto({
        mesocycle: { id: "m1", name: "Spring Strength", status: "archived" },
      }),
    });
    await render(
      <Providers>
        <SessionScreen
          mesocycleId="m1"
          sessionId="s-upper"
          exerciseHref={(id) => `/plan/exercise/${id}`}
        />
      </Providers>,
    );
    expect(await screen.findByText("Barbell Bench Press")).toBeTruthy();
    expect(screen.getByText(/This is the plan\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add exercise" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reorder" })).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Barbell Bench Press, 3 sets, 6 to 8 reps",
      }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/plan/exercise/e-bench");
  });

  it("a link without its block is not found, with no request (review #8)", async () => {
    serve({});
    await render(
      <Providers>
        <SessionScreen mesocycleId="" sessionId="s-upper" exerciseHref={null} />
      </Providers>,
    );
    expect(
      await screen.findByText("This session isn't in your plan anymore"),
    ).toBeTruthy();
    expect(mockApi.request).not.toHaveBeenCalled();
  });

  it("a session gone from the plan says so, with a way back", async () => {
    serve({});
    await render(
      <Providers>
        <SessionScreen mesocycleId="m1" sessionId="gone" exerciseHref={null} />
      </Providers>,
    );
    expect(
      await screen.findByText("This session isn't in your plan anymore"),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Plan" }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });
});
