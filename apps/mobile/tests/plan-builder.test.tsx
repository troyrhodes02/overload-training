/**
 * Overload 2.0 A4b (OVE-351): the native plan builder. The pure rules; B1's
 * draft and active differences; the occupied-day flows (a draft asks and only
 * an explicit Replace sends `replace: true`; the active block never offers
 * Replace, RD-23); reorder sends the whole order (RD-3) and a 409 loads the
 * latest; a failed save keeps typed values; keyed creates reuse their key on
 * a retry; the RD-31 selection style; and the four icon map entries.
 */
import { useEffect } from "react";
import { ActionSheetIOS, Alert } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { HELP_CONTEXTS } from "@overload/shared/help/contextual";
import type {
  MesocycleWeekDto,
  PlanLibraryBlockDto,
  PlanSessionDto,
} from "@overload/shared/contracts/plan";
import { icons } from "@overload/shared/design/icons";
import { PLAN_BUILDER_COPY } from "@overload/shared/plan/builder-copy";
import { colors } from "@overload/shared/design/tokens";
import { ApiError } from "../src/api/errors";
import { AddSessionScreen } from "../src/plan/AddSessionScreen";
import { BlockScreen } from "../src/plan/BlockScreen";
import {
  BUILDER_HREF,
  conflictOccupant,
  dayChoices,
  finishLine,
  issueTarget,
  prescriptionForm,
  prescriptionRequest,
  routeDay,
  sessionMenu,
  structurePreview,
} from "../src/plan/builder-model";
import { ChooseDayScreen } from "../src/plan/ChooseDayScreen";
import { NewBlockScreen } from "../src/plan/NewBlockScreen";
import { SessionScreen } from "../src/plan/SessionScreen";
import { SetsRepsScreen } from "../src/plan/SetsRepsScreen";
import { PickerChip } from "../src/ui/PickerChip";
import { ThemeProvider, useThemeContext } from "../src/ui/ThemeProvider";
import { ExerciseChoiceList } from "../src/workout/ExerciseChoiceList";
import { Text } from "../src/ui/Text";
import { Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismiss: jest.fn(),
  navigate: jest.fn(),
};
jest.mock("expo-router", () => ({
  Stack: {
    // headerActions (src/ui/stackOptions.ts): render the header's buttons.
    Screen: ({
      options,
    }: {
      options?: {
        unstable_headerLeftItems?: (
          p: object,
        ) => { element?: React.ReactNode }[];
        unstable_headerRightItems?: (
          p: object,
        ) => { element?: React.ReactNode }[];
      };
    }) => (
      <>
        {options?.unstable_headerLeftItems?.({})[0]?.element}
        {options?.unstable_headerRightItems?.({})[0]?.element}
      </>
    ),
  },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));

const TODAY = "2026-12-08";

function block(over: Partial<MesocycleWeekDto> = {}): MesocycleWeekDto {
  return {
    id: "m1",
    name: "Upper / Lower",
    status: "draft",
    splitType: "custom",
    splitLabel: "Custom",
    startDate: null,
    endDate: null,
    lengthWeeks: 5,
    deloadEveryWeeks: 5,
    sessionCount: 3,
    issueCount: 1,
    week: [
      {
        id: "s-up",
        name: "Upper A",
        dayOfWeek: 1,
        exerciseCount: 0,
        archivedCount: 0,
      },
      null,
      null,
      {
        id: "s-lo",
        name: "Lower A",
        dayOfWeek: 4,
        exerciseCount: 4,
        archivedCount: 1,
      },
      null,
      null,
      null,
    ],
    cardio: [
      null,
      { id: "c1", dayOfWeek: 2, type: "Bike", durationMin: 20 },
      null,
      null,
      null,
      null,
      null,
    ],
    unscheduled: [
      {
        id: "s-arms",
        name: "Arms",
        dayOfWeek: null,
        exerciseCount: 3,
        archivedCount: 0,
      },
    ],
    readiness: {
      ready: false,
      issues: [
        { code: "start_date_missing" },
        {
          code: "session_empty",
          sessionId: "s-up",
          sessionName: "Upper A",
          dayOfWeek: 1,
        },
      ],
    } as MesocycleWeekDto["readiness"],
    activeOther: null,
    ...over,
  };
}

const activeBlock = () =>
  block({
    status: "active",
    startDate: "2026-11-30",
    readiness: { ready: true, issues: [] },
  });

function session(over: Partial<PlanSessionDto> = {}): PlanSessionDto {
  const slot = (id: string, name: string, position: number) => ({
    id,
    exerciseId: `e-${id}`,
    exerciseName: name,
    primaryMuscleLabel: "Chest",
    equipmentLabel: "Barbell",
    isCustom: false,
    imageUrl: null,
    isArchived: false,
    plannedSets: 3,
    targetRepMin: 8,
    targetRepMax: 10,
    position,
    requiresExternalWeight: true,
  });
  return {
    id: "s-lo",
    name: "Lower A",
    dayOfWeek: 4,
    mesocycle: { id: "m1", name: "Upper / Lower", status: "active" },
    exercises: [
      slot("se1", "Back Squat", 0),
      slot("se2", "Romanian Deadlift", 1),
      slot("se3", "Leg Press", 2),
    ],
    cardio: null,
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
      let r = routes[`${method} ${path}`];
      // A list answers in turn, its last answer repeating.
      if (Array.isArray(r)) r = r.length > 1 ? r.shift() : r[0];
      if (r === undefined) throw new ApiError("not_found", "nope", 404);
      if (r instanceof Error) throw r;
      return typeof r === "function" ? (r as () => unknown)() : r;
    },
  );
}
const writes = () => calls.filter((c) => c.method !== "GET");
const blockRead = (b: MesocycleWeekDto) => ({
  [`GET /mesocycles/${b.id}`]: {
    today: TODAY,
    block: b,
  } as PlanLibraryBlockDto,
});
const taken = (occupiedBy: string, dayOfWeek: number) =>
  new ApiError("conflict", `${occupiedBy} is there.`, 409, {
    occupiedBy,
    dayOfWeek: String(dayOfWeek),
  });

let alert: jest.SpyInstance;
let sheet: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  sheet = jest
    .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
    .mockImplementation(() => {});
});
afterEach(() => {
  alert.mockRestore();
  sheet.mockRestore();
});

async function pressAlert(text: string) {
  const buttons = alert.mock.calls.at(-1)?.[2] as
    { text: string; onPress?: () => void }[] | undefined;
  await act(async () => {
    buttons?.find((b) => b.text === text)?.onPress?.();
  });
}
const alertButtons = () =>
  ((alert.mock.calls.at(-1)?.[2] ?? []) as { text: string }[]).map(
    (b) => b.text,
  );

describe("builder model (pure)", () => {
  it("offers Change day and Replace only on a draft (RD-2)", () => {
    expect(sessionMenu("draft", "row").map((i) => i.label)).toEqual([
      "Rename",
      "Change day",
      "Duplicate to…",
      "Remove",
    ]);
    expect(sessionMenu("active", "header").map((i) => i.label)).toEqual([
      "Rename",
      "Duplicate to…",
      "Remove session",
    ]);
    expect(sessionMenu("archived", "row")).toEqual([]);
  });

  it("a draft's taken day asks; the active block's is never offered", () => {
    const draft = dayChoices(block(), { mode: "duplicate", sessionId: "s-up" });
    expect(draft[3]).toMatchObject({ state: "occupied", title: "Lower A" });
    const active = dayChoices(activeBlock(), {
      mode: "duplicate",
      sessionId: "s-up",
    });
    expect(active[3]).toMatchObject({
      state: "taken",
      title: "Has Lower A",
      accessibilityLabel: "Thursday, has Lower A, unavailable",
    });
    expect(active[7]).toMatchObject({ dayOfWeek: null, state: "free" });
    const move = dayChoices(block(), { mode: "move", sessionId: "s-arms" });
    expect(move[7].state).toBe("current");
  });

  it("each checklist item opens its fix", () => {
    expect(issueTarget({ code: "name_missing" })).toEqual({ kind: "details" });
    expect(issueTarget({ code: "nothing_scheduled" })).toEqual({
      kind: "week",
    });
    expect(
      issueTarget({
        code: "exercise_archived",
        sessionId: "s1",
        sessionExerciseId: "se1",
      } as never),
    ).toEqual({ kind: "slot", sessionId: "s1", slotId: "se1" });
    expect(finishLine(0)).toBeNull();
    expect(finishLine(2)).toBe("Finish 2 items first.");
  });

  it("nothing is suggested and a backwards range is an error, never swapped", () => {
    expect(prescriptionForm(null)).toEqual({
      plannedSets: "",
      targetRepMin: "",
      targetRepMax: "",
      mode: "range",
    });
    const parsed = prescriptionRequest({
      plannedSets: "3",
      targetRepMin: "10",
      targetRepMax: "8",
      mode: "range",
    });
    expect(parsed.ok).toBe(false);
    expect(
      prescriptionRequest({
        plannedSets: "4",
        targetRepMin: "5",
        targetRepMax: "",
        mode: "fixed",
      }),
    ).toEqual({
      ok: true,
      value: { plannedSets: 4, targetRepMin: 5, targetRepMax: 5 },
    });
  });

  it("structure previews, routes, and the server's conflict details", () => {
    expect(structurePreview("custom")).toBe("Start empty");
    expect(structurePreview("ppl")).toMatch(/^Mon Push Day 1 · /);
    expect(routeDay("4")).toBe(4);
    expect(routeDay("none")).toBeNull();
    expect(conflictOccupant(taken("Pull Day 1", 4))).toEqual({
      occupant: "Pull Day 1",
      dayOfWeek: 4,
    });
    expect(conflictOccupant(new ApiError("validation_error", "x", 400))).toBe(
      null,
    );
    expect(BUILDER_HREF.addSession("m1", null)).toBe(
      "/plan-session-new?mesocycleId=m1&day=none",
    );
  });
});

describe("icon map (RD-15, RD-32)", () => {
  it("adds moreActions, moveUp, moveDown and add", () => {
    expect(icons.moreActions).toEqual({
      lucide: "ellipsis",
      sf: "ellipsis.circle",
    });
    expect(icons.moveUp).toEqual({ lucide: "chevron-up", sf: "chevron.up" });
    expect(icons.moveDown).toEqual({
      lucide: "chevron-down",
      sf: "chevron.down",
    });
    expect(icons.add).toEqual({ lucide: "plus", sf: "plus" });
  });
});

async function renderBlock(b: MesocycleWeekDto) {
  serve(blockRead(b));
  await render(
    <Providers>
      <BlockScreen mesocycleId={b.id} />
    </Providers>,
  );
  await screen.findByRole("button", { name: /^Share block/ });
}

describe("B1 Block", () => {
  it("a draft lists what to finish, adds on a rest day, and offers Change day", async () => {
    await renderBlock(block());
    expect(screen.getByText("Finish 1 item first.")).toBeTruthy();
    expect(screen.queryByText(PLAN_BUILDER_COPY.activeLockLine)).toBeNull();
    expect(screen.getByText("1 archived")).toBeTruthy();
    expect(screen.getByText("Cardio · Bike · 20 min")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Add a session on Tuesday" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/plan-session-new?mesocycleId=m1&day=2",
    );
    await fireEvent.press(screen.getByRole("button", { name: /^Details/ }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/plan-details?mesocycleId=m1",
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "More actions for Lower A" }),
    );
    expect(sheet.mock.calls.at(-1)?.[0].options).toEqual([
      "Rename",
      "Change day",
      "Duplicate to…",
      "Remove",
      "Cancel",
    ]);
    await fireEvent.press(
      screen.getByRole("button", { name: /Opens the fix\.$/ }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/plan/session/s-up?mesocycleId=m1",
    );
    expect(writes()).toEqual([]);
  });

  it("Overload 2.0 A5 CX3: a draft's To finish and the active lock line have their ?", async () => {
    await renderBlock(block());
    expect(
      screen.getByTestId("help-button-plan.toFinish").props.accessibilityLabel,
    ).toBe(HELP_CONTEXTS["plan.toFinish"].label);
    expect(screen.queryByTestId("help-button-plan.lockLine")).toBeNull();
    await fireEvent.press(screen.getByTestId("help-button-plan.toFinish"));
    expect(screen.getByTestId("help-sheet")).toBeTruthy();
    expect(mockRouter.push).not.toHaveBeenCalled();

    await renderBlock(activeBlock());
    expect(
      screen.getByTestId("help-button-plan.lockLine").props.accessibilityLabel,
    ).toBe(HELP_CONTEXTS["plan.lockLine"].label);
    expect(screen.queryByTestId("help-button-plan.toFinish")).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("the active block shows the lock line and never offers Change day", async () => {
    await renderBlock(activeBlock());
    expect(screen.getByText(PLAN_BUILDER_COPY.activeLockLine)).toBeTruthy();
    expect(screen.queryByText("To finish")).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "More actions for Upper A" }),
    );
    expect(sheet.mock.calls.at(-1)?.[0].options).toEqual([
      "Rename",
      "Duplicate to…",
      "Remove",
      "Cancel",
    ]);
    // Still adds on a rest day: it counts from today.
    expect(
      screen.getByRole("button", { name: "Add a session on Tuesday" }),
    ).toBeTruthy();
  });

  it("an archived block is read-only", async () => {
    await renderBlock(block({ status: "archived" }));
    expect(screen.queryByRole("button", { name: /^More actions/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Add a session/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Details/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add cardio" })).toBeNull();
  });

  it("Remove asks in the web's words and sends one keyed delete", async () => {
    await renderBlock(block());
    serve({
      ...blockRead(block()),
      "DELETE /mesocycles/m1/sessions/s-lo": { id: "s-lo", mesocycleId: "m1" },
    });
    await fireEvent.press(
      screen.getByRole("button", { name: "More actions for Lower A" }),
    );
    await act(async () => sheet.mock.calls.at(-1)?.[1](3));
    expect(alert.mock.calls.at(-1)?.[0]).toBe("Remove Lower A?");
    expect(alert.mock.calls.at(-1)?.[1]).toBe(
      PLAN_BUILDER_COPY.removeSessionBody(4, "block"),
    );
    await pressAlert("Remove session");
    const del = writes().find((c) => c.method === "DELETE");
    expect(del?.path).toBe("/mesocycles/m1/sessions/s-lo");
    expect(del?.headers?.["Idempotency-Key"]).toMatch(/^ovl-/);
  });
});

describe("C1 Choose a day: the occupied-day paths", () => {
  async function renderChooser(
    b: MesocycleWeekDto,
    mode: "move" | "duplicate",
  ) {
    await render(
      <Providers>
        <ChooseDayScreen mesocycleId="m1" sessionId="s-arms" mode={mode} />
      </Providers>,
    );
    await screen.findByText(/^Choose a/);
    void b;
  }

  it("a draft asks before replacing; only Replace sends replace: true", async () => {
    serve({
      ...blockRead(block()),
      "PUT /mesocycles/m1/sessions/s-arms/day": {
        id: "s-arms",
        displacedId: "s-lo",
      },
    });
    await renderChooser(block(), "move");
    await fireEvent.press(
      screen.getByRole("button", { name: "Thursday, Lower A" }),
    );
    expect(writes()).toEqual([]);
    expect(alert.mock.calls.at(-1)?.[0]).toBe("Thursday already has Lower A.");
    expect(alert.mock.calls.at(-1)?.[1]).toBe(
      PLAN_BUILDER_COPY.replaceBody("Lower A", "block"),
    );
    expect(alertButtons()).toEqual(["Cancel", "Replace"]);
    await pressAlert("Cancel");
    expect(writes()).toEqual([]);
    await pressAlert("Replace");
    expect(writes()).toEqual([
      expect.objectContaining({
        method: "PUT",
        path: "/mesocycles/m1/sessions/s-arms/day",
        body: { dayOfWeek: 4, replace: true },
      }),
    ]);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });

  it("the active block disables a taken day and never asks to replace", async () => {
    serve(blockRead(activeBlock()));
    await renderChooser(activeBlock(), "duplicate");
    expect(screen.getByText(PLAN_BUILDER_COPY.activeLockLine)).toBeTruthy();
    const thursday = screen.getByRole("button", {
      name: "Thursday, has Lower A, unavailable",
    });
    expect(thursday.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(thursday);
    expect(alert).not.toHaveBeenCalled();
    expect(writes()).toEqual([]);
  });

  it("a race on the active block shows the lock words, with no Replace (RD-23)", async () => {
    serve({
      ...blockRead(activeBlock()),
      "POST /mesocycles/m1/sessions/s-arms/duplicate": taken("Legs", 3),
    });
    await renderChooser(activeBlock(), "duplicate");
    await fireEvent.press(
      screen.getByRole("button", { name: "Wednesday, rest day" }),
    );
    expect(
      await screen.findByText(PLAN_BUILDER_COPY.activeDayTaken(3, "Legs")),
    ).toBeTruthy();
    expect(alert).not.toHaveBeenCalled();
    const sent = writes();
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toEqual({ dayOfWeek: 3, replace: false });
    expect(sent[0].headers?.["Idempotency-Key"]).toMatch(/^ovl-/);
  });

  it("Change day on the active block offers no days at all", async () => {
    serve(blockRead(activeBlock()));
    await render(
      <Providers>
        <ChooseDayScreen mesocycleId="m1" sessionId="s-arms" mode="move" />
      </Providers>,
    );
    expect(
      await screen.findByText(PLAN_BUILDER_COPY.activeDayLocked),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /rest day/ })).toBeNull();
  });
});

describe("A1 Add session", () => {
  async function renderAdd(day: number | null) {
    await render(
      <Providers>
        <AddSessionScreen mesocycleId="m1" day={day} />
      </Providers>,
    );
    const name = await screen.findByLabelText("Name");
    await fireEvent.changeText(name, "Core");
  }

  it("a draft race asks, then resends with replace: true under its own key", async () => {
    serve({
      ...blockRead(block()),
      "POST /mesocycles/m1/sessions": [taken("Push", 2), { id: "s-new" }],
    });
    await renderAdd(2);
    await fireEvent.press(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(alert.mock.calls.at(-1)?.[0]).toBe("Tuesday already has Push.");
    expect(alertButtons()).toEqual(["Cancel", "Replace"]);
    await pressAlert("Replace");
    await waitFor(() => expect(writes()).toHaveLength(2));
    const [first, second] = writes();
    expect(first.body).toEqual({ name: "Core", dayOfWeek: 2, replace: false });
    expect(second.body).toEqual({ name: "Core", dayOfWeek: 2, replace: true });
    expect(first.headers?.["Idempotency-Key"]).not.toBe(
      second.headers?.["Idempotency-Key"],
    );
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith(
        "/plan/session/s-new?mesocycleId=m1",
      ),
    );
  });

  it("on the active block a race shows the lock words and keeps the name", async () => {
    serve({
      ...blockRead(activeBlock()),
      "POST /mesocycles/m1/sessions": taken("Push", 2),
    });
    await renderAdd(2);
    expect(screen.getByText(PLAN_BUILDER_COPY.activeAddNote)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Add" }));
    expect(
      await screen.findByText(PLAN_BUILDER_COPY.activeDayTaken(2, "Push")),
    ).toBeTruthy();
    expect(alert).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Name").props.value).toBe("Core");
    expect(writes()).toHaveLength(1);
  });

  it("a draft's occupied day asks before anything is sent", async () => {
    serve({
      ...blockRead(block()),
      "POST /mesocycles/m1/sessions": { id: "s-new" },
    });
    await renderAdd(4);
    await fireEvent.press(screen.getByRole("button", { name: "Add" }));
    expect(writes()).toEqual([]);
    expect(alert.mock.calls.at(-1)?.[0]).toBe("Thursday already has Lower A.");
    await pressAlert("Replace");
    await waitFor(() =>
      expect(writes()[0]?.body).toEqual({
        name: "Core",
        dayOfWeek: 4,
        replace: true,
      }),
    );
  });
});

describe("S1 reorder (RD-3, RD-27)", () => {
  async function renderSession(over: Partial<PlanSessionDto> = {}) {
    await render(
      <Providers>
        <SessionScreen mesocycleId="m1" sessionId="s-lo" exerciseHref={null} />
      </Providers>,
    );
    await screen.findByText("Back Squat");
    void over;
  }

  it("each step sends the whole new order once; Add exercise hides meanwhile", async () => {
    serve({
      "GET /mesocycles/m1/sessions/s-lo": session(),
      "PUT /mesocycles/m1/sessions/s-lo/exercises/order": {
        id: "s-lo",
        order: ["se2", "se1", "se3"],
      },
    });
    await renderSession();
    expect(screen.getByRole("button", { name: "Add exercise" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Reorder" }));
    expect(screen.queryByRole("button", { name: "Add exercise" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Share session" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Move Back Squat up" }).props
        .accessibilityState?.disabled,
    ).toBe(true);
    await fireEvent.press(
      screen.getByRole("button", { name: "Move Back Squat down" }),
    );
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({
      method: "PUT",
      body: { order: ["se2", "se1", "se3"] },
    });
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Add exercise" })).toBeTruthy();
  });

  it("a 409 loads the latest order with a note", async () => {
    serve({
      "GET /mesocycles/m1/sessions/s-lo": session(),
      "PUT /mesocycles/m1/sessions/s-lo/exercises/order": new ApiError(
        "conflict",
        "The exercises in this session changed. Review and try again.",
        409,
      ),
    });
    await renderSession();
    await fireEvent.press(screen.getByRole("button", { name: "Reorder" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Move Leg Press up" }),
    );
    expect(
      await screen.findByText("This session changed. Showing the latest."),
    ).toBeTruthy();
  });
});

describe("S1 reorder, lost answer (PR review)", () => {
  it("a network failure re-reads and shows the server's order, never a guess", async () => {
    const landed = session({
      exercises: [
        session().exercises[1],
        session().exercises[0],
        session().exercises[2],
      ].map((e, position) => ({ ...e, position })),
    });
    serve({
      // The first read, then the re-read after the write that did land.
      "GET /mesocycles/m1/sessions/s-lo": [session(), landed],
      "PUT /mesocycles/m1/sessions/s-lo/exercises/order": new ApiError(
        "network",
        "offline",
      ),
    });
    await render(
      <Providers>
        <SessionScreen mesocycleId="m1" sessionId="s-lo" exerciseHref={null} />
      </Providers>,
    );
    await screen.findByText("Back Squat");
    await fireEvent.press(screen.getByRole("button", { name: "Reorder" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Move Back Squat down" }),
    );
    expect(
      await screen.findByText("Couldn't save. Your entries are still here."),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        calls.filter((c) => c.method === "GET" && c.path.endsWith("/s-lo")),
      ).toHaveLength(2),
    );
    // Romanian Deadlift is first again: the server's order, not the old one.
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Move Romanian Deadlift up" }).props
          .accessibilityState?.disabled,
      ).toBe(true),
    );
  });
});

describe("E1 Sets & reps", () => {
  async function renderAdd() {
    await render(
      <Providers>
        <SetsRepsScreen
          mesocycleId="m1"
          sessionId="s-lo"
          target={{
            kind: "add",
            exerciseId: "e-hack",
            name: "Hack Squat",
            detail: "Quads · Machine",
          }}
        />
      </Providers>,
    );
    await screen.findByLabelText("Sets");
  }

  it("Add enables once every field has a value, and sends what was typed", async () => {
    serve({
      "GET /mesocycles/m1/sessions/s-lo": session(),
      "POST /mesocycles/m1/sessions/s-lo/exercises": { id: "se9" },
    });
    await renderAdd();
    const add = () => screen.getByRole("button", { name: "Add" });
    expect(add().props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Sets"), "4");
    await fireEvent.changeText(screen.getByLabelText("From"), "8");
    await fireEvent.changeText(screen.getByLabelText("To"), "10");
    expect(add().props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(add());
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({
      exerciseId: "e-hack",
      plannedSets: 4,
      targetRepMin: 8,
      targetRepMax: 10,
    });
    expect(writes()[0].headers?.["Idempotency-Key"]).toMatch(/^ovl-/);
    // Closes this and the picker under it (RD-25).
    await waitFor(() => expect(mockRouter.dismiss).toHaveBeenCalledWith(2));
  });

  it("a failed save keeps the typed values, and a retry reuses the key", async () => {
    serve({
      "GET /mesocycles/m1/sessions/s-lo": session(),
      "POST /mesocycles/m1/sessions/s-lo/exercises": new ApiError(
        "network",
        "offline",
        null,
      ),
    });
    await renderAdd();
    await fireEvent.changeText(screen.getByLabelText("Sets"), "4");
    await fireEvent.changeText(screen.getByLabelText("From"), "8");
    await fireEvent.changeText(screen.getByLabelText("To"), "10");
    await fireEvent.press(screen.getByRole("button", { name: "Add" }));
    expect(
      await screen.findByText("Couldn't save. Your entries are still here."),
    ).toBeTruthy();
    expect(screen.getByLabelText("Sets").props.value).toBe("4");
    expect(screen.getByLabelText("From").props.value).toBe("8");
    expect(screen.getByLabelText("To").props.value).toBe("10");
    await fireEvent.press(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(writes()).toHaveLength(2));
    expect(writes()[1].headers?.["Idempotency-Key"]).toBe(
      writes()[0].headers?.["Idempotency-Key"],
    );
    expect(mockRouter.dismiss).not.toHaveBeenCalled();
  });

  it("a backwards range is an error under the field and sends nothing", async () => {
    serve({ "GET /mesocycles/m1/sessions/s-lo": session() });
    await renderAdd();
    await fireEvent.changeText(screen.getByLabelText("Sets"), "3");
    await fireEvent.changeText(screen.getByLabelText("From"), "12");
    await fireEvent.changeText(screen.getByLabelText("To"), "8");
    await fireEvent.press(screen.getByRole("button", { name: "Add" }));
    expect(
      await screen.findByText(
        "The top of the range can't be below the bottom.",
      ),
    ).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  it("an edit on the active block says when it applies and sends absolute values", async () => {
    serve({
      "GET /mesocycles/m1/sessions/s-lo": session(),
      "PATCH /mesocycles/m1/sessions/s-lo/exercises/se1": { id: "se1" },
    });
    await render(
      <Providers>
        <SetsRepsScreen
          mesocycleId="m1"
          sessionId="s-lo"
          target={{ kind: "edit", slotId: "se1" }}
        />
      </Providers>,
    );
    await screen.findByLabelText("Sets");
    expect(
      screen.getByText(PLAN_BUILDER_COPY.appliesFromNextWorkout),
    ).toBeTruthy();
    const save = () => screen.getByRole("button", { name: "Save" });
    expect(save().props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Sets"), "4");
    await fireEvent.press(save());
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({
      method: "PATCH",
      body: { plannedSets: 4, targetRepMin: 8, targetRepMax: 10 },
    });
    expect(screen.getByText("Remove from session")).toBeTruthy();
  });
});

describe("N1 New block", () => {
  it("Create waits for a structure; it sends no start date and is keyed", async () => {
    serve({ "POST /mesocycles": { id: "m-new" } });
    await render(
      <Providers>
        <NewBlockScreen />
      </Providers>,
    );
    const create = () => screen.getByRole("button", { name: "Create" });
    expect(create().props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Name"), "Upper / Lower");
    await fireEvent.press(
      screen.getByRole("radio", { name: "Custom, Start empty" }),
    );
    await fireEvent.press(create());
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({
      name: "Upper / Lower",
      splitType: "custom",
      lengthWeeks: 5,
      deloadEveryWeeks: 5,
      startDate: null,
    });
    expect(writes()[0].headers?.["Idempotency-Key"]).toMatch(/^ovl-/);
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith("/plan/block/m-new"),
    );
  });
});

describe("RD-31: one selection style, no opacity for unavailable rows", () => {
  function Scheme({ children }: { children: React.ReactNode }) {
    const { setPreference } = useThemeContext();
    useEffect(() => setPreference("dark"), [setPreference]);
    return <>{children}</>;
  }
  const flat = (s: unknown): Record<string, unknown> =>
    Array.isArray(s)
      ? Object.assign({}, ...s.map(flat))
      : s && typeof s === "object"
        ? (s as Record<string, unknown>)
        : {};

  it("a selected picker chip is accentSoft with accentEdge and accent text", async () => {
    await render(
      <ThemeProvider>
        <Scheme>
          <PickerChip label="Chest" selected onPress={() => {}} />
          <PickerChip label="Back" selected={false} onPress={() => {}} />
        </Scheme>
      </ThemeProvider>,
    );
    await act(async () => {});
    const chest = flat(
      screen.getByRole("button", { name: "Chest" }).props.style,
    );
    expect(chest.backgroundColor).toBe(colors.dark.accentSoft);
    expect(chest.borderColor).toBe(colors.dark.accentEdge);
    expect(flat(screen.getByText("Chest").props.style).color).toBe(
      colors.dark.accentText,
    );
    const back = flat(screen.getByRole("button", { name: "Back" }).props.style);
    expect(back.backgroundColor).not.toBe(colors.dark.accentSoft);
  });

  it("an in-session row reads in textSecondary, is disabled, and never fades", async () => {
    const onChoose = jest.fn();
    await render(
      <ThemeProvider>
        <Scheme>
          <ExerciseChoiceList
            intro={<Text>Adding to Lower A.</Text>}
            chips={["all"]}
            selected="all"
            onSelectMuscle={() => {}}
            chipLabel={() => "All"}
            candidates={[
              { id: "e1", name: "Back Squat", isFavorite: false },
              { id: "e2", name: "Hack Squat", isFavorite: true },
            ]}
            onChoose={onChoose}
            emptyGroup={{ title: "None" }}
            hint="Opens sets and reps"
            unavailable={(c) => (c.id === "e1" ? "In this session" : null)}
            detail={() => "Quads · Machine"}
          />
        </Scheme>
      </ThemeProvider>,
    );
    await act(async () => {});
    const row = screen.getByRole("button", {
      name: "Back Squat, in this session, unavailable",
    });
    expect(row.props.accessibilityState?.disabled).toBe(true);
    expect(flat(row.props.style).opacity ?? 1).toBe(1);
    expect(flat(screen.getByText("Back Squat").props.style).color).toBe(
      colors.dark.textSecondary,
    );
    expect(screen.getByText("In this session")).toBeTruthy();
    await fireEvent.press(row);
    expect(onChoose).not.toHaveBeenCalled();
    await fireEvent.press(
      screen.getByRole("button", { name: "Hack Squat, favorite" }),
    );
    expect(onChoose).toHaveBeenCalledWith(
      expect.objectContaining({ id: "e2" }),
    );
  });
});
