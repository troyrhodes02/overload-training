/**
 * Pitch 27C design L1 / L2 (spec §6, §7 "Mobile"): the Plan Library groups
 * blocks; a block shows its structure and its lifecycle actions; activating
 * with another block active asks first in the prompt's words, and Keep
 * current plan sends nothing; Use again and Duplicate make a new draft; the
 * You tab, Find people's hidden notice, and Shared with me's link tools.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Alert } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type {
  MesocycleSummaryDto,
  MesocycleWeekDto,
  PlanLibraryBlockDto,
  PlanLibraryDto,
} from "@overload/shared/contracts/plan";
import { ApiError } from "../src/api/errors";
import { BlockScreen } from "../src/plan/BlockScreen";
import { PlanLibraryScreen } from "../src/plan/PlanLibraryScreen";
import { FindPeopleScreen } from "../src/social/FindPeopleScreen";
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

const TODAY = "2026-11-30";

function summary(over: Partial<MesocycleSummaryDto>): MesocycleSummaryDto {
  return {
    id: "m",
    name: "Block",
    status: "draft",
    splitType: "custom",
    splitLabel: "Upper / Lower",
    startDate: null,
    endDate: null,
    lengthWeeks: 6,
    deloadEveryWeeks: 3,
    sessionCount: 2,
    issueCount: 0,
    ...over,
  };
}

const LIBRARY: PlanLibraryDto = {
  today: TODAY,
  active: summary({
    id: "a1",
    name: "Strength Block 2",
    status: "active",
    startDate: "2026-11-02",
    endDate: "2026-12-06",
  }),
  drafts: [
    summary({ id: "d1", name: "Upper/Lower — 4 Days", issueCount: 1 }),
    summary({
      id: "d2",
      name: "Summer Hypertrophy",
      issueCount: 3,
    }),
  ],
  archived: [
    summary({
      id: "x1",
      name: "Strength Block 1",
      status: "archived",
      startDate: "2026-09-28",
      endDate: "2026-11-01",
    }),
  ],
};

function week(over: Partial<MesocycleWeekDto> = {}): MesocycleWeekDto {
  return {
    ...summary({ id: "d1", name: "Upper/Lower — 4 Days" }),
    week: [
      {
        id: "s-up",
        name: "Upper A",
        dayOfWeek: 1,
        exerciseCount: 5,
        archivedCount: 0,
      },
      null,
      null,
      {
        id: "s-lo",
        name: "Lower A",
        dayOfWeek: 4,
        exerciseCount: 4,
        archivedCount: 0,
      },
      null,
      null,
      null,
    ],
    cardio: [
      null,
      null,
      { id: "c1", dayOfWeek: 3, type: "Incline Walk", durationMin: 20 },
      null,
      null,
      null,
      null,
    ],
    unscheduled: [],
    readiness: { ready: false, issues: [{ code: "start_date_missing" }] },
    activeOther: { id: "a1", name: "Strength Block 2" },
    ...over,
  };
}

type Call = {
  path: string;
  method: string;
  body?: unknown;
  headers?: Record<string, string>;
};
let calls: Call[] = [];
function serve(routes: Record<string, unknown>) {
  calls = [];
  mockApi.request.mockImplementation(
    async (
      path: string,
      opts?: {
        method?: string;
        body?: unknown;
        headers?: Record<string, string>;
      },
    ) => {
      const method = opts?.method ?? "GET";
      calls.push({ path, method, body: opts?.body, headers: opts?.headers });
      const r = routes[`${method} ${path}`];
      if (r === undefined) throw new ApiError("not_found", "nope", 404);
      if (r instanceof Error) throw r;
      return typeof r === "function" ? (r as () => unknown)() : r;
    },
  );
}
const writes = () => calls.filter((c) => c.method !== "GET");

let alert: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});
afterEach(() => alert.mockRestore());

/** Press the alert's button by its text. */
async function pressAlert(text: string) {
  const buttons = alert.mock.calls.at(-1)?.[2] as
    { text: string; onPress?: () => void }[] | undefined;
  await act(async () => {
    buttons?.find((b) => b.text === text)?.onPress?.();
  });
}

describe("L1 Plan Library", () => {
  it("groups Active, Drafts, and Archived; a row opens its block; nothing is written", async () => {
    serve({ "GET /mesocycles": LIBRARY });
    await render(
      <Providers>
        <PlanLibraryScreen />
      </Providers>,
    );
    expect(await screen.findByText("Active")).toBeTruthy();
    expect(screen.getByText("Drafts")).toBeTruthy();
    expect(screen.getByText("Archived")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        // Review NB3: a missing start date is chosen while activating.
        name: "Upper/Lower — 4 Days, draft, Ready to activate",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Summer Hypertrophy, draft, 2 items to finish",
      }),
    ).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: /^Strength Block 1, archived/ }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith("/plan/block/x1");
    expect(writes()).toEqual([]);
  });

  it("an empty library says how to get a block", async () => {
    serve({
      "GET /mesocycles": {
        today: TODAY,
        active: null,
        drafts: [],
        archived: [],
      },
    });
    await render(
      <Providers>
        <PlanLibraryScreen />
      </Providers>,
    );
    expect(await screen.findByText("No blocks yet")).toBeTruthy();
  });
});

function blockRoutes(
  b: MesocycleWeekDto,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const body: PlanLibraryBlockDto = { today: TODAY, block: b };
  return { [`GET /mesocycles/${b.id}`]: body, ...extra };
}

async function renderBlock(id: string) {
  await render(
    <Providers>
      <BlockScreen mesocycleId={id} />
    </Providers>,
  );
  await screen.findByRole("button", { name: /^Share block/ });
}

describe("L2 activation (RD-7)", () => {
  it("names both blocks in the prompt's words; Keep current plan changes nothing", async () => {
    serve(blockRoutes(week()));
    await renderBlock("d1");
    expect(screen.getByText("No start date yet")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Activate Upper/Lower — 4 Days" }),
    );
    expect(alert).toHaveBeenCalledWith(
      "Activate this training block?",
      "You're currently training with Strength Block 2.\n\nActivating Upper/Lower — 4 Days will move your current block to Archived.\n\nYour completed workouts and training history will remain intact.",
      [
        { text: "Keep current plan", style: "cancel" },
        { text: "Activate new block", onPress: expect.any(Function) },
      ],
    );
    await pressAlert("Keep current plan");
    expect(writes()).toEqual([]);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("Activate new block sends the confirmed active block, the chosen start, and a key", async () => {
    serve(
      blockRoutes(week(), {
        "POST /mesocycles/d1/activate": { id: "d1", archivedId: "a1" },
      }),
    );
    await renderBlock("d1");
    // Today is chosen by default; pick tomorrow instead.
    await fireEvent.press(screen.getByRole("button", { name: "Tomorrow" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Activate Upper/Lower — 4 Days" }),
    );
    await pressAlert("Activate new block");
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/plan/library"),
    );
    const [w] = writes();
    expect(w).toMatchObject({
      path: "/mesocycles/d1/activate",
      body: { expectedActiveId: "a1", startDate: "2026-12-01" },
    });
    expect(w.headers?.["Idempotency-Key"]).toEqual(expect.any(String));
  });

  it("with nothing active there's no warning: the explicit button activates", async () => {
    serve(
      blockRoutes(week({ activeOther: null }), {
        "POST /mesocycles/d1/activate": { id: "d1", archivedId: null },
      }),
    );
    await renderBlock("d1");
    await fireEvent.press(
      screen.getByRole("button", { name: "Activate Upper/Lower — 4 Days" }),
    );
    expect(alert).not.toHaveBeenCalled();
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({
      expectedActiveId: null,
      startDate: TODAY,
    });
  });

  it("a refusal stays on screen as a banner", async () => {
    serve(
      blockRoutes(week(), {
        "POST /mesocycles/d1/activate": new ApiError(
          "conflict",
          "The active mesocycle changed. Review and try again.",
          409,
        ),
      }),
    );
    await renderBlock("d1");
    await fireEvent.press(
      screen.getByRole("button", { name: "Activate Upper/Lower — 4 Days" }),
    );
    await pressAlert("Activate new block");
    expect(
      await screen.findByText(
        "The active mesocycle changed. Review and try again.",
      ),
    ).toBeTruthy();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("other open items keep Activate off and list what to finish (RD-8; A4b B1)", async () => {
    serve(
      blockRoutes(
        week({
          readiness: {
            ready: false,
            issues: [
              { code: "start_date_missing" },
              { code: "nothing_scheduled" },
            ],
          },
        }),
      ),
    );
    await renderBlock("d1");
    expect(
      screen.getByRole("button", { name: "Activate Upper/Lower — 4 Days" })
        .props.accessibilityState?.disabled,
    ).toBe(true);
    expect(screen.getByText("Finish 1 item first.")).toBeTruthy();
    // A4b B1: the item is listed and opens its fix.
    expect(
      screen.getByRole("button", {
        name: /Opens the fix\.$/,
      }),
    ).toBeTruthy();
    expect(screen.queryByText("Edit on the web")).toBeNull();
  });

  it("shows the block's workouts by weekday, with their counts, and its cardio", async () => {
    serve(blockRoutes(week()));
    await renderBlock("d1");
    await fireEvent.press(
      screen.getByRole("button", { name: /^Monday, Upper A, 5 exercises/ }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/plan/session/s-up?mesocycleId=d1",
    );
    expect(screen.getByText("Cardio · Incline Walk · 20 min")).toBeTruthy();
  });
});

describe("L2 duplicate, use again, archive", () => {
  it("an archived block offers Use again, which makes a new draft and opens it", async () => {
    serve(
      blockRoutes(
        week({
          id: "x1",
          name: "Strength Block 1",
          status: "archived",
          startDate: "2026-09-28",
          endDate: "2026-11-01",
          activeOther: { id: "a1", name: "Strength Block 2" },
        }),
        {
          "POST /mesocycles/x1/duplicate": {
            id: "n1",
            name: "Strength Block 1 Copy",
          },
        },
      ),
    );
    await renderBlock("x1");
    expect(screen.queryByRole("button", { name: /^Activate/ })).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Use again as a draft" }),
    );
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenLastCalledWith("/plan/block/n1"),
    );
    expect(writes()[0].headers?.["Idempotency-Key"]).toEqual(
      expect.any(String),
    );
  });

  it("review NB1: Duplicate again after coming back makes a second copy (a new key)", async () => {
    let n = 0;
    serve(
      blockRoutes(week(), {
        "POST /mesocycles/d1/duplicate": () => ({
          id: `c${++n}`,
          name: "Upper/Lower — 4 Days Copy",
        }),
      }),
    );
    await renderBlock("d1");
    for (const id of ["c1", "c2"]) {
      await fireEvent.press(screen.getByRole("button", { name: "Duplicate" }));
      await waitFor(() =>
        expect(mockRouter.push).toHaveBeenLastCalledWith(`/plan/block/${id}`),
      );
    }
    const keys = writes().map((w) => w.headers?.["Idempotency-Key"]);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("Archive draft asks first; Cancel sends nothing", async () => {
    serve(
      blockRoutes(week(), {
        "POST /mesocycles/d1/archive": { id: "d1" },
      }),
    );
    await renderBlock("d1");
    await fireEvent.press(
      screen.getByRole("button", { name: "Archive draft" }),
    );
    expect(alert.mock.calls.at(-1)?.[0]).toBe("Archive this draft?");
    await pressAlert("Cancel");
    expect(writes()).toEqual([]);
    await pressAlert("Archive draft");
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/plan/library"),
    );
    expect(writes()[0].path).toBe("/mesocycles/d1/archive");
  });

  it("another account's block, or a missing one, reads as not available", async () => {
    serve({});
    await render(
      <Providers>
        <BlockScreen mesocycleId="nope" />
      </Providers>,
    );
    expect(await screen.findByText("This block isn't available.")).toBeTruthy();
  });
});

describe("navigation and privacy (RD-15, RD-16, RD-18)", () => {
  it("the fifth tab is You, with a person icon, in the same slot and route", () => {
    const src = readFileSync(
      join(__dirname, "../src/app/(tabs)/_layout.tsx"),
      "utf8",
    );
    const triggers = [...src.matchAll(/Trigger name="([a-z]+)"/g)].map(
      (m) => m[1],
    );
    expect(triggers).toEqual(["today", "history", "plan", "goals", "more"]);
    expect(src).toContain(
      "<NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>",
    );
    expect(src).toContain('default: "person.crop.circle"');
    expect(src).not.toContain(">More<");
  });

  it("Find people says when you're hidden, and how to change it", async () => {
    serve({
      "GET /me/social": {
        username: "sam_lifts",
        displayName: null,
        bio: null,
        discoverable: false,
        incomingShares: "friends",
      },
    });
    await render(
      <Providers>
        <FindPeopleScreen />
      </Providers>,
    );
    expect(await screen.findByText(/^You're hidden from search/)).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: /Open Profile & privacy/ }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith("/more/profile-social");
  });
});
