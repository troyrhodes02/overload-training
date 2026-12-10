/**
 * Overload 2.0 A5 (OVE-366; spec §5.3, §6.2, §7.6, §15 "iPhone"; design §14,
 * §25; `p3h-invite-*`): "Overload 2.0 is here" on the iPhone's Today. It
 * shows when `GET /me` says the account is eligible and nothing is in the
 * way: never while a workout is in progress, while `me.whatsNew` is set, or
 * while the first-run tour is due with `app-config.tourAutoStart` on (it
 * shows when due with the gate off, RD-A5-42). It writes nothing on render,
 * starts "What moved in Overload 2.0" from Today, and sends the shipped
 * `PUT /me/tour/outcome` with `skipped` on Not now and ✕. The tour itself,
 * end to end from Today, is in tour-flow.test.tsx.
 */
import { Alert } from "react-native";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import type { DashboardTodayDto } from "@overload/shared/contracts/logging";
import type { MeDto } from "@overload/shared/contracts/account";
import type { AppConfigDto } from "@overload/shared/contracts/app-config";
import type { TodayDto } from "@overload/shared/contracts/views";
import { INVITATION_COPY } from "@overload/shared/help/invitation";
import { ApiError } from "../src/api/errors";
import { TodayView } from "../src/today/TodayView";
import { appConfig, meDto, Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  router: { push: jest.fn(), replace: jest.fn(), navigate: jest.fn() },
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
// The tour API as Today sees it (the real provider runs in tour-flow).
const mockTour = {
  start: jest.fn(() => true),
  active: false,
  begun: false,
  invitationAnswered: false,
  answerInvitation: jest.fn(),
};
jest.mock("../src/tour/TourProvider", () => ({
  ...jest.requireActual("../src/tour/TourProvider"),
  useTour: () => mockTour,
}));

const TODAY = "2026-12-09";
const day = (over: Partial<DashboardTodayDto> = {}): DashboardTodayDto => ({
  kind: "pending",
  sessionId: "s-upper-a",
  loggedSessionId: null,
  sessionName: "Upper A",
  scheduledFor: TODAY,
  week: 4,
  scheduledDeloadWeek: false,
  gymName: null,
  exercises: [
    {
      name: "Barbell Bench Press",
      scheme: "3 × 6–8",
      done: false,
      exerciseId: "e1",
      isGymVariable: false,
    },
  ],
  setsLogged: 0,
  cardio: [],
  ...over,
});
const todayDto = (
  dashboard: TodayDto["dashboard"] = day(),
  over: Partial<TodayDto> = {},
): TodayDto => ({
  today: TODAY,
  greeting: "Good evening, Sam. Upper A is up.",
  dashboard,
  plannedProgression: [],
  sessionSummary: null,
  sessionGoals: [],
  goals: null,
  unfinishedWorkouts: [],
  recent: [],
  ...over,
});

let outcome: () => unknown = () => ({ outcome: "skipped" });
function serve(today: TodayDto) {
  mockApi.request.mockImplementation(
    async (raw: string, opts: { method?: string } = {}) => {
      const path = raw.replace(/\?fields=core$/, "");
      const key = `${opts.method ?? "GET"} ${path}`;
      if (key === "GET /today") return today;
      if (key === "PUT /me/tour/outcome") return outcome();
      throw new ApiError("not_found", "nope", 404);
    },
  );
}
const writes = () =>
  mockApi.request.mock.calls
    .filter(([, o]) => o?.method && o.method !== "GET")
    .map(([p, o]) => `${o.method} ${p} ${JSON.stringify(o.body ?? null)}`);

const invited = (over: Partial<MeDto> = {}): MeDto =>
  meDto({ tour: { autoStart: false, overload2Invitation: true }, ...over });

async function show(
  me: MeDto = invited(),
  today: TodayDto = todayDto(),
  config: AppConfigDto = appConfig(),
) {
  serve(today);
  await render(
    <Providers me={me} config={config}>
      <TodayView />
    </Providers>,
  );
  await screen.findByRole("button", { name: /^(Start|Resume) workout$/ });
}
const card = () => screen.queryByTestId("overload2-invitation");

beforeEach(() => {
  jest.clearAllMocks();
  mockTour.active = false;
  mockTour.begun = false;
  mockTour.invitationAnswered = false;
  // An accepted start opens the tour's intro: a run is on screen.
  mockTour.start.mockImplementation(() => {
    mockTour.active = true;
    return true;
  });
  outcome = () => ({ outcome: "skipped" });
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

describe("when the card shows", () => {
  it("shows for an eligible account, above the block, and writes nothing", async () => {
    await show();
    expect(card()).not.toBeNull();
    expect(
      screen.getByRole("header", { name: "Overload 2.0 is here" }),
    ).toBeTruthy();
    expect(
      screen.getByText("See what moved in 60 seconds. We'll only ask once."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Take the tour" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Not now" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: INVITATION_COPY.dismiss }),
    ).toBeTruthy();
    expect(writes()).toEqual([]);
    expect(mockTour.start).not.toHaveBeenCalled();
  });

  it("shows while the first-run tour is due but app-config.tourAutoStart is off (RD-A5-42)", async () => {
    await show(
      invited({ tour: { autoStart: true, overload2Invitation: true } }),
      todayDto(),
      appConfig({ tourAutoStart: false }),
    );
    expect(card()).not.toBeNull();
  });

  it("has no price or purchase words", async () => {
    await show();
    const text = within(screen.getByTestId("overload2-invitation"))
      .queryAllByText(/./)
      .map((n) => String(n.props.children))
      .join(" ");
    expect(text).toContain("Overload 2.0 is here");
    expect(text).not.toMatch(
      /\$|price|checkout|subscri|upgrad|purchas|\bbuy\b/i,
    );
  });
});

describe("when it is hidden", () => {
  it("an account the server didn't invite, or an older server with no field", async () => {
    await show(
      meDto({ tour: { autoStart: false, overload2Invitation: false } }),
    );
    expect(card()).toBeNull();
    await show(meDto({ tour: { autoStart: false } }));
    expect(card()).toBeNull();
  });

  it("today's workout is in progress (Resume)", async () => {
    await show(
      invited(),
      todayDto(day({ kind: "in_progress", loggedSessionId: "ls-1" })),
    );
    expect(card()).toBeNull();
  });

  it("an earlier day's workout is unfinished", async () => {
    await show(
      invited(),
      todayDto(day(), {
        unfinishedWorkouts: [
          {
            loggedSessionId: "ls-old",
            sessionName: "Lower B",
            scheduledFor: "2026-12-08",
            gymName: null,
            setsLogged: 3,
          },
        ],
      }),
    );
    expect(card()).toBeNull();
  });

  it("a What's New dialog is pending (me.whatsNew)", async () => {
    await show(
      invited({
        whatsNew: {
          entries: [
            { id: "2026-12-09-x", date: "2026-12-09", title: "t", body: "b" },
          ],
          throughId: "2026-12-09-x",
        },
      }),
    );
    expect(card()).toBeNull();
  });

  it("the first-run tour is due and the server has the automatic tour on", async () => {
    await show(
      invited({ tour: { autoStart: true, overload2Invitation: true } }),
      todayDto(),
      appConfig({ tourAutoStart: true }),
    );
    expect(card()).toBeNull();
  });

  it("a tour is running", async () => {
    mockTour.active = true;
    await show();
    expect(card()).toBeNull();
  });
});

describe("answering it", () => {
  it("Take the tour starts 'What moved in Overload 2.0' from Today, writes nothing itself, and is hidden while the tour is on screen", async () => {
    await show();
    await fireEvent.press(
      screen.getByRole("button", { name: "Take the tour" }),
    );
    expect(mockTour.start).toHaveBeenCalledTimes(1);
    expect(mockTour.start).toHaveBeenCalledWith("manual", "whats-moved", {
      from: "today",
    });
    expect(writes()).toEqual([]);
    expect(card()).toBeNull();
    // Not answered until the run begins (tour-flow.test.tsx, RD-A5-136).
    expect(mockTour.answerInvitation).not.toHaveBeenCalled();
  });

  it("is hidden once answered in this app session, even while `me` still says eligible (RD-A5-136)", async () => {
    mockTour.invitationAnswered = true;
    await show();
    expect(card()).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("a refused start (something over Today) leaves the card", async () => {
    mockTour.start.mockImplementation(() => false);
    await show();
    await fireEvent.press(
      screen.getByRole("button", { name: "Take the tour" }),
    );
    expect(card()).not.toBeNull();
  });

  it.each(["Not now", INVITATION_COPY.dismiss])(
    "%s sends PUT /me/tour/outcome skipped once, and the card is gone",
    async (name) => {
      await show();
      await fireEvent.press(screen.getByRole("button", { name }));
      expect(card()).toBeNull();
      expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"skipped"}']);
      expect(mockTour.answerInvitation).toHaveBeenCalledTimes(1);
      expect(mockTour.start).not.toHaveBeenCalled();
    },
  );

  it("a failed write is silent and the card stays closed for this visit", async () => {
    outcome = () => {
      throw new ApiError("network", "offline");
    };
    await show();
    await fireEvent.press(screen.getByRole("button", { name: "Not now" }));
    expect(card()).toBeNull();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"skipped"}']);
  });
});
