/**
 * Pitch 21k spec §13 "tour-flow", with Overload 2.0 A5's five tours (spec
 * §12, OVE-365): the native tours on the real Expo Router, with the app's own
 * RootNavigator and the real Today, Plan, History, Goals, More, Settings and
 * Help route files, so every anchor here is the one the app renders. Only
 * the native tab bar (UIKit) is a stack stand-in, as in navigation.test.tsx,
 * and measurement is injected (Jest has no layout). The API is a mock that
 * records every request, so the tour's writes, and the absence of any
 * training write, are checked call by call.
 */
import { useEffect } from "react";
import { Alert, AppState, type AppStateStatus } from "react-native";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Stack, router } from "expo-router";
import {
  act,
  fireEvent,
  renderRouter,
  screen,
} from "expo-router/testing-library";
import type { DashboardDto } from "@overload/shared/contracts/logging";
import type { PlannedProgressionDto } from "@overload/shared/contracts/progression";
import type { TodayDto } from "@overload/shared/contracts/views";
import {
  TOUR_LOGGING_NO_START_BODY,
  TOUR_NATIVE_BODIES,
  TOUR_NATIVE_INTRO,
} from "@overload/shared/tour/content";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  LISTED_TOURS,
  tourCardLabel,
  tourDefinition,
  tourLengthWords,
  type TourId,
} from "@overload/shared/tour/tours";
import { ApiError } from "../src/api/errors";
import { createQueryClient, QUERY_KEYS } from "../src/api/queries";
import { RootNavigator } from "../src/app-state/RootNavigator";
import { ThemeProvider } from "../src/ui/ThemeProvider";
import TodayRoute from "../src/app/(tabs)/today/index";
import PlanRoute from "../src/app/(tabs)/plan/index";
import HistoryRoute from "../src/app/(tabs)/history/index";
import GoalsRoute from "../src/app/(tabs)/goals/index";
import MoreRoute from "../src/app/(tabs)/more/index";
import SettingsRoute from "../src/app/(tabs)/more/settings";
import HelpRoute from "../src/app/(tabs)/more/help/index";
import HelpArticleRoute from "../src/app/(tabs)/more/help/[articleId]";
import {
  resetTourAutoStartForTests,
  TourProvider,
  useTour,
  type TourTiming,
} from "../src/tour/TourProvider";
import type { TourMeasure } from "../src/tour/anchors";
import type { Rect } from "../src/tour/types";
import { appConfig, meDto } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
jest.mock("../src/auth/session", () => ({
  useSession: () => ({ signOut: jest.fn() }),
}));
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: "s", Warning: "w" },
  ImpactFeedbackStyle: { Light: "l" },
}));

// Fast, but the same shape as the app's (spec RD-12).
const FAST: TourTiming = {
  pollMs: 10,
  timeoutMs: 120,
  measureMs: 40,
  settleMs: 2,
  retryMs: 50,
  trackMs: 20,
  dismissMs: 30,
};

// ── Measurement: every anchor answers a rect, unless a test says otherwise.
const DEFAULT_RECT: Rect = { x: 16, y: 180, width: 361, height: 44 };
let rects: Record<string, Rect | null> = {};
const measured: string[] = [];
const measure: TourMeasure = async (_node, name) => {
  measured.push(name);
  return name in rects ? rects[name] : DEFAULT_RECT;
};

// ── The API: Today is a pending day (Start workout) unless a test says so.
const pending = (): DashboardDto => ({
  kind: "pending",
  sessionId: "s-push",
  loggedSessionId: null,
  sessionName: "Push",
  scheduledFor: "2026-11-25",
  week: 2,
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
});
let dashboard: DashboardDto | null = pending();
// Today's calls (one per planned exercise), or none at all (the default).
let calls: PlannedProgressionDto[] = [];
const noCall: PlannedProgressionDto = {
  tag: null,
  rirEffect: null,
  gymVariable: false,
  suggestion: null,
  hasTrend: true,
  recommendation: null,
  locked: null,
};
/** A Pro account's call on the bench: add weight, with the reason. */
const PRO_CALL: PlannedProgressionDto = {
  ...noCall,
  tag: "progress",
  suggestion: { lbs: 185, kind: "progress_increment" },
  recommendation: {
    kind: "progress",
    tone: "strong",
    action: "Try 185 lb today (+5 lb)",
    evidence: "8 reps on every set, 2 sessions running",
  },
};
/** A Free account: the call is withheld, with only the Pro note. */
const FREE_CALL: PlannedProgressionDto = {
  ...noCall,
  locked: "progression_insights",
};
const today = (): TodayDto => ({
  today: "2026-11-25",
  greeting: "Good evening, Sam.",
  dashboard: dashboard!,
  plannedProgression: dashboard
    ? calls.map((progression, i) => ({
        exerciseId: (dashboard as { exercises: { exerciseId: string }[] })
          .exercises[i].exerciseId,
        progression,
      }))
    : [],
  sessionSummary: null,
  sessionGoals: [],
  goals: null,
});

let outcomeAnswer: () => unknown = () => ({ outcome: "completed" });
function serve() {
  mockApi.request.mockImplementation(
    async (raw: string, opts: { method?: string; body?: unknown } = {}) => {
      const path = raw.replace(/\?fields=core$/, "");
      const key = `${opts.method ?? "GET"} ${path}`;
      if (key === "GET /today" && dashboard) return today();
      if (key === "PUT /me/tour/outcome") return outcomeAnswer();
      if (key === "POST /me/tour/offered") return { spent: true };
      throw new ApiError("not_found", "nope", 404);
    },
  );
}
const writes = () =>
  mockApi.request.mock.calls
    .filter(([, o]) => o?.method && o.method !== "GET")
    .map(([p, o]) => `${o.method} ${p} ${JSON.stringify(o.body ?? null)}`);

// ── Routes: the real screens under the real root navigator.
// The tour's own start, as the More row calls it, for the refusal test.
const probe: {
  start:
    | ((
        mode?: "manual" | "auto",
        tourId?: TourId,
        opts?: { from?: "more" | "today" },
      ) => boolean)
    | null;
} = {
  start: null,
};
function Probe() {
  const { start } = useTour();
  useEffect(() => {
    probe.start = start;
  }, [start]);
  return null;
}
function TabsLayout() {
  return (
    <TourProvider measure={measure} timing={FAST}>
      <Probe />
      <Stack screenOptions={{ headerShown: false }} />
    </TourProvider>
  );
}
function label(text: string) {
  function Screen() {
    const { Text } = jest.requireActual("react-native");
    return <Text>{text}</Text>;
  }
  return Screen;
}
const routes = {
  _layout: () => <RootNavigator signedIn background="#fff" />,
  "(tabs)/_layout": TabsLayout,
  "(tabs)/today/_layout": () => <Stack />,
  "(tabs)/today/index": TodayRoute,
  "(tabs)/plan/_layout": () => <Stack />,
  "(tabs)/plan/index": PlanRoute,
  "(tabs)/history/_layout": () => <Stack />,
  "(tabs)/history/index": HistoryRoute,
  "(tabs)/goals/_layout": () => <Stack />,
  "(tabs)/goals/index": GoalsRoute,
  "(tabs)/goals/new": label("New goal form"),
  "(tabs)/plan/form": label("Half-filled plan form"),
  "(tabs)/more/_layout": () => <Stack />,
  "(tabs)/more/index": MoreRoute,
  "(tabs)/more/settings": SettingsRoute,
  "(tabs)/more/edit-profile": label("Half-filled profile form"),
  "(tabs)/more/help/index": HelpRoute,
  "(tabs)/more/help/[articleId]": HelpArticleRoute,
  "workout/[loggedSessionId]/index": label("The workout"),
};

let client: QueryClient;
let config = appConfig();
let me = meDto();
function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 393, height: 852 },
        insets: { top: 59, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

let appStateListener: ((s: AppStateStatus) => void) | null = null;

beforeEach(() => {
  jest.clearAllMocks();
  rects = {};
  measured.length = 0;
  dashboard = pending();
  calls = [];
  outcomeAnswer = () => ({ outcome: "completed" });
  config = appConfig();
  me = meDto();
  resetTourAutoStartForTests();
  client = createQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    ...defaults,
    queries: {
      ...defaults.queries,
      gcTime: Infinity,
      retry: false,
      staleTime: Infinity,
    },
  });
  serve();
  appStateListener = null;
  jest
    .spyOn(AppState, "addEventListener")
    .mockImplementation((_type, listener) => {
      appStateListener = listener as (s: AppStateStatus) => void;
      return { remove: () => {} } as ReturnType<
        typeof AppState.addEventListener
      >;
    });
});
afterEach(() => jest.restoreAllMocks());

let rendered: Awaited<ReturnType<typeof renderRouter>> | null = null;
async function open(initialUrl = "/more") {
  client.setQueryData(QUERY_KEYS.appConfig, config);
  client.setQueryData(QUERY_KEYS.me, me);
  const r = await renderRouter(routes, { initialUrl, wrapper: Wrapper });
  rendered = r;
  await settle(30);
  return r;
}

/** renderRouter runs on fake timers: let `ms` pass in small steps. */
async function settle(ms: number) {
  for (let t = 0; t < ms; t += 5) {
    await act(async () => {
      jest.advanceTimersByTime(5);
    });
  }
}

const cardTitle = () =>
  screen.getByRole("header", { name: /, step \d+ of \d+$/ });
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole("button", { name }));
  await settle(40);
};
const overlay = () =>
  screen.queryByTestId("tour-overlay", { includeHiddenElements: true });
const spotlit = () =>
  screen.queryByTestId("tour-spotlight", { includeHiddenElements: true });

/**
 * Overload 2.0 A5 (RD-A5-16, RD-A5-19, RD-A5-127): tours replay from Help &
 * guides, pushed on You by its "?". A card there shows the intro over Help;
 * Start tour goes back to You's root before the first step, so the tour
 * still walks the tab roots, and Not now leaves the lifter on Help.
 */
async function openTourIntro(id: TourId = "first-workout") {
  await press("Help");
  await press(tourCardLabel(tourDefinition(id)));
  expect(screen.getByText(TOUR_NATIVE_INTRO.title)).toBeTruthy();
}

async function startTour(id: TourId = "first-workout") {
  await openTourIntro(id);
  await press("Start tour");
}

type Seen = { title: string; path: string; lit: boolean };

/** Walks the running tour to Done, recording each step as it is shown. */
async function walk(): Promise<Seen[]> {
  const seen: Seen[] = [];
  for (let guard = 0; guard < 20; guard++) {
    await settle(200);
    const title = cardTitle();
    seen.push({
      title: title.props.children,
      path: rendered!.getPathname(),
      lit: spotlit() !== null,
    });
    const done = screen.queryByRole("button", { name: "Done" });
    if (done) {
      await press("Done");
      return seen;
    }
    await press("Next");
  }
  throw new Error("The tour never ended");
}

const FIRST_WORKOUT: Seen[] = [
  { title: "Today", path: "/today", lit: true },
  // No week read in this mock: the block card isn't there, so in words.
  { title: "Your block", path: "/today", lit: false },
  { title: "Logging a workout", path: "/today", lit: true },
  // No call on this Today (no calls read): Calls is skipped, as on the web
  // (design §13: Pro accounts with a call; RD-A5-124).
  { title: "Change today", path: "/today", lit: true },
  { title: "In the workout", path: "/today", lit: false },
];

describe("each tour runs start to finish (A5 spec §12)", () => {
  it.each([
    ["first-workout", FIRST_WORKOUT],
    [
      "fix-logged-workout",
      [
        { title: "History", path: "/history", lit: true },
        // No finished workout in this mock: explained in words.
        { title: "Open a workout", path: "/history", lit: false },
        { title: "Edit workout", path: "/history", lit: false },
        { title: "Correct", path: "/history", lit: false },
      ],
    ],
    [
      "plan-week",
      [
        { title: "Plan", path: "/plan", lit: true },
        // No plan in this mock: the block card and its week row are absent.
        { title: "Your block", path: "/plan", lit: false },
        { title: "Change this week", path: "/plan", lit: false },
        { title: "Training resources", path: "/plan", lit: true },
      ],
    ],
    [
      "share-friend",
      [
        { title: "You", path: "/more", lit: true },
        { title: "Friends", path: "/more", lit: true },
        { title: "Shared with you", path: "/more", lit: true },
        { title: "Sharing a workout", path: "/more", lit: false },
        { title: "Profile & privacy", path: "/more", lit: true },
      ],
    ],
  ] as [TourId, Seen[]][])(
    "%s from its Help card: back to You first, its steps on their tabs, Done records completed once and returns to You",
    async (id, expected) => {
      const r = await open();
      await press("Help");
      expect(r.getPathname()).toBe("/more/help");
      await press(tourCardLabel(tourDefinition(id)));
      // The intro opens over Help (RD-A5-127)...
      expect(r.getPathname()).toBe("/more/help");
      await press("Start tour");
      // ...and Start tour went back to You's root first (RD-A5-16).
      expect(r.getPathname()).not.toMatch(/^\/more\/help/);
      expect(await walk()).toEqual(expected);
      expect(overlay()).toBeNull();
      expect(r.getPathname()).toBe("/more");
      expect(writes()).toEqual([
        'PUT /me/tour/outcome {"outcome":"completed"}',
      ]);
    },
  );

  it("What moved in Overload 2.0 starts by id (the invitation's way in, PR 6) and walks Today, History, Plan and You", async () => {
    const r = await open();
    let started = false;
    await act(async () => {
      started = probe.start!("manual", "whats-moved");
    });
    await settle(30);
    expect(started).toBe(true);
    await press("Start tour");
    expect(await walk()).toEqual([
      { title: "Today", path: "/today", lit: true },
      { title: "Getting around", path: "/today", lit: false },
      { title: "History", path: "/history", lit: true },
      { title: "Training resources", path: "/plan", lit: true },
      { title: "Settings", path: "/more", lit: true },
      { title: "Help & guides", path: "/more", lit: true },
    ]);
    expect(r.getPathname()).toBe("/more");
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"completed"}']);
  });

  it("an article's Take the tour starts its tour from You's root (What's new → What moved)", async () => {
    const r = await open();
    await act(async () => router.push("/more/help/whats-new-in-overload-2"));
    await settle(30);
    const def = tourDefinition("whats-moved");
    await press(HELP_COPY.takeTour(tourLengthWords(def)));
    expect(r.getPathname()).toBe("/more/help/whats-new-in-overload-2");
    await press("Start tour");
    await settle(200);
    expect(cardTitle().props.children).toBe("Today");
    expect(
      screen.getByText(/What moved in Overload 2\.0 · 1 of 6/i),
    ).toBeTruthy();
  });

  it("the Overload 2.0 invitation's Take the tour runs What moved from Today and returns there (A5 PR 6)", async () => {
    me = meDto({ tour: { autoStart: false, overload2Invitation: true } });
    const r = await open("/today");
    expect(screen.getByTestId("overload2-invitation")).toBeTruthy();
    await press("Take the tour");
    // The shipped intro, over Today; the card is gone while the tour runs.
    expect(screen.getByText(TOUR_NATIVE_INTRO.title)).toBeTruthy();
    expect(screen.queryByTestId("overload2-invitation")).toBeNull();
    expect(r.getPathname()).toBe("/today");
    await press("Start tour");
    expect(await walk()).toEqual([
      { title: "Today", path: "/today", lit: true },
      { title: "Getting around", path: "/today", lit: false },
      { title: "History", path: "/history", lit: true },
      { title: "Training resources", path: "/plan", lit: true },
      { title: "Settings", path: "/more", lit: true },
      { title: "Help & guides", path: "/more", lit: true },
    ]);
    // Back on Today, where it started; its outcome spends the invitation.
    expect(r.getPathname()).toBe("/today");
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"completed"}']);
    // The run began, so the card is gone for this visit, even while `me`
    // (here still eligible) has yet to say otherwise (RD-A5-136).
    expect(screen.queryByTestId("overload2-invitation")).toBeNull();
  });

  it("the invitation's tour skipped mid-way records skipped and returns to Today; Not now on its intro records nothing", async () => {
    me = meDto({ tour: { autoStart: false, overload2Invitation: true } });
    const r = await open("/today");
    await press("Take the tour");
    expect(screen.queryByTestId("overload2-invitation")).toBeNull();
    await press(TOUR_NATIVE_INTRO.dismiss);
    expect(overlay()).toBeNull();
    expect(writes()).toEqual([]);
    expect(r.getPathname()).toBe("/today");
    // The run never began: the card is back on Today at once (RD-A5-136).
    expect(screen.getByTestId("overload2-invitation")).toBeTruthy();
    // A manual start from Today, as the card makes it, then Skip.
    await act(async () => {
      probe.start!("manual", "whats-moved", { from: "today" });
    });
    await settle(30);
    await press("Start tour");
    await settle(200);
    await press("Next");
    await settle(200);
    await press("Next");
    await settle(200);
    expect(cardTitle().props.children).toBe("History");
    expect(r.getPathname()).toBe("/history");
    await press("Skip tour");
    expect(overlay()).toBeNull();
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"skipped"}']);
    expect(r.getPathname()).toBe("/today");
  });

  it("each step names its tour and place: 'Your first workout · 1 of 6'", async () => {
    await open();
    await startTour();
    expect(screen.getByText("Your first workout · 1 of 6")).toBeTruthy();
    expect(cardTitle().props.accessibilityHint).toBe(
      "Highlighting the Today greeting",
    );
  });

  it("shows the shared words and the native adaptations", async () => {
    await open();
    await startTour("first-workout");
    await press("Next");
    await settle(200);
    await press("Next");
    expect(
      screen.getByText(
        "Start opens the workout one exercise at a time. On each card you enter the weight and reps you lifted, and Overload uses them to tell you when to progress, hold, or deload.",
      ),
    ).toBeTruthy();
    await press("Skip tour");
    await startTour("plan-week");
    expect(screen.getByText(TOUR_NATIVE_BODIES.plan!)).toBeTruthy();
  });

  it("a Free account skips Calls: its call is withheld, so there is nothing to point at (RD-A5-124)", async () => {
    calls = [FREE_CALL];
    await open();
    await startTour("first-workout");
    const free = await walk();
    expect(free.map((s) => s.title)).toEqual(FIRST_WORKOUT.map((s) => s.title));
    expect(free.map((s) => s.title)).not.toContain("Calls");
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"completed"}']);
  });

  it("a Pro account with a call sees Calls, pointing at the first call line", async () => {
    calls = [PRO_CALL];
    await open();
    await startTour("first-workout");
    expect(await walk()).toEqual([
      ...FIRST_WORKOUT.slice(0, 3),
      { title: "Calls", path: "/today", lit: true },
      ...FIRST_WORKOUT.slice(3),
    ]);
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"completed"}']);
  });

  it("a skipped Calls step leaves the counter: 'Change today' is 4 of 5", async () => {
    await open();
    await startTour("first-workout");
    await press("Next");
    await settle(200);
    await press("Next");
    await settle(200);
    await press("Next");
    await settle(200);
    expect(cardTitle().props.children).toBe("Change today");
    expect(screen.getByText("Your first workout · 4 of 5")).toBeTruthy();
    // Back passes over the skipped step to Logging a workout.
    await press("Back");
    await settle(200);
    expect(cardTitle().props.children).toBe("Logging a workout");
  });

  it("the app is interactive afterwards: no overlay is left to catch touches", async () => {
    const r = await open();
    await startTour();
    await press("Skip tour");
    expect(overlay()).toBeNull();
    await act(async () => router.navigate("/history"));
    await settle(20);
    expect(r.getPathname()).toBe("/history");
  });
});

describe("Help & guides and Settings (RD-A5-19)", () => {
  it("Help lists the four tours, never marked done", async () => {
    await open("/more/help");
    for (const t of LISTED_TOURS) {
      expect(
        screen.getByRole("button", { name: tourCardLabel(t) }),
      ).toBeTruthy();
    }
    expect(
      screen.queryByRole("button", { name: /What moved in Overload 2\.0/ }),
    ).toBeNull();
  });

  it("Settings → Take a tour lands on Help at Guided tours, starting nothing", async () => {
    const r = await open();
    await press("Settings");
    await press("Take a tour");
    expect(r.getPathname()).toBe("/more/help");
    expect(r.getSearchParams()).toEqual({ section: "tours" });
    expect(screen.getByText(HELP_COPY.guidedTours)).toBeTruthy();
    expect(overlay()).toBeNull();
    // A tour from there still goes back to You's root at Start tour,
    // popping Help and Settings only.
    await press(tourCardLabel(tourDefinition("share-friend")));
    expect(r.getPathname()).toBe("/more/help");
    await press("Start tour");
    await settle(200);
    expect(r.getPathname()).toBe("/more");
    expect(cardTitle().props.children).toBe("You");
  });
});

describe("skip, Not now, and replay", () => {
  it("Skip mid-way records skipped once and returns to You", async () => {
    const r = await open();
    // What moved isn't listed in Help: start it the invitation's way.
    await act(async () => {
      probe.start!("manual", "whats-moved");
    });
    await settle(30);
    await press("Start tour");
    await press("Next");
    await press("Next");
    await press("Next"); // on Plan
    await settle(200);
    expect(r.getPathname()).toBe("/plan");
    await press("Skip tour");
    expect(overlay()).toBeNull();
    expect(r.getPathname()).toBe("/more");
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"skipped"}']);
  });

  it("Not now on the intro records nothing and leaves the lifter on Help (RD-A5-127)", async () => {
    const r = await open();
    await openTourIntro();
    // The intro is over Help: nothing has moved yet.
    expect(r.getPathname()).toBe("/more/help");
    await press(TOUR_NATIVE_INTRO.dismiss);
    expect(overlay()).toBeNull();
    expect(r.getPathname()).toBe("/more/help");
    expect(screen.getByText(HELP_COPY.guidedTours)).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  it("Not now from an article's Take the tour leaves the lifter on the article", async () => {
    const r = await open();
    await act(async () => router.push("/more/help/whats-new-in-overload-2"));
    await settle(30);
    const def = tourDefinition("whats-moved");
    await press(HELP_COPY.takeTour(tourLengthWords(def)));
    await press(TOUR_NATIVE_INTRO.dismiss);
    expect(overlay()).toBeNull();
    expect(r.getPathname()).toBe("/more/help/whats-new-in-overload-2");
    // And a later start from there still works.
    await press(HELP_COPY.takeTour(tourLengthWords(def)));
    await press("Start tour");
    await settle(200);
    expect(r.getPathname()).toBe("/today");
    expect(cardTitle().props.children).toBe("Today");
  });

  it("replays after completion and after a skip, each recording its own outcome", async () => {
    await open();
    await startTour("fix-logged-workout");
    await walk();
    await startTour();
    await press("Skip tour");
    await startTour("plan-week");
    await press("Skip tour");
    expect(writes()).toEqual([
      'PUT /me/tour/outcome {"outcome":"completed"}',
      'PUT /me/tour/outcome {"outcome":"skipped"}',
      'PUT /me/tour/outcome {"outcome":"skipped"}',
    ]);
  });

  it("repeated Next and Skip taps make one move and one write", async () => {
    await open();
    await startTour("share-friend");
    const next = screen.getByRole("button", { name: "Next" });
    await fireEvent.press(next);
    await fireEvent.press(next);
    await settle(40);
    expect(cardTitle().props.children).toBe("Friends");
    const skip = screen.getByRole("button", { name: "Skip tour" });
    await fireEvent.press(skip);
    await fireEvent.press(skip);
    await settle(40);
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"skipped"}']);
  });

  it("a failed write never shows an error, and is retried once only when offline", async () => {
    outcomeAnswer = () => {
      throw new ApiError("network", "offline");
    };
    await open();
    await startTour();
    await press("Skip tour");
    await settle(120);
    expect(writes()).toEqual([
      'PUT /me/tour/outcome {"outcome":"skipped"}',
      'PUT /me/tour/outcome {"outcome":"skipped"}',
    ]);
    expect(screen.queryByText(/offline|Couldn't/)).toBeNull();
  });
});

describe("targets that aren't there", () => {
  it("no Start button (a rest day): the logging step points at the day's block with the shared no-Start body", async () => {
    dashboard = {
      kind: "rest",
      week: 2,
      cardio: [],
    } as unknown as DashboardDto;
    await open();
    await startTour();
    await press("Next");
    await settle(200);
    await press("Next");
    expect(cardTitle().props.accessibilityHint).toBe(
      "Highlighting today's plan",
    );
    expect(screen.getByText(TOUR_LOGGING_NO_START_BODY)).toBeTruthy();
  });

  it("Today failed to load (no plan block at all): the logging step explains in words, never a highlight", async () => {
    dashboard = null;
    await open();
    await startTour();
    await press("Next");
    await settle(200);
    await press("Next");
    await settle(200);
    expect(cardTitle().props.children).toBe("Logging a workout");
    expect(spotlit()).toBeNull();
    expect(screen.getByText(TOUR_LOGGING_NO_START_BODY)).toBeTruthy();
    expect(screen.getByText("Find this in the Today tab.")).toBeTruthy();
    // Still advanceable; with no Today there is no call, so Calls is
    // skipped (RD-A5-124): two bounded waits, Calls then Change today.
    await press("Next");
    await settle(400);
    expect(cardTitle().props.children).toBe("Change today");
  });

  it("an anchor that never measures falls back after the bounded wait", async () => {
    rects = { "more-friends": null };
    const r = await open();
    await startTour("share-friend");
    await press("Next");
    await settle(200);
    expect(r.getPathname()).toBe("/more");
    expect(cardTitle().props.children).toBe("Friends");
    expect(spotlit()).toBeNull();
    expect(screen.getByText("Find this in You.")).toBeTruthy();
  });

  it("an anchor that mounts late is found once it is there", async () => {
    rects = { "history-header": null };
    await open();
    await startTour("fix-logged-workout");
    // Locating History: not measurable yet.
    expect(screen.queryByRole("header", { name: /^History, step/ })).toBeNull();
    delete rects["history-header"];
    await settle(60);
    expect(cardTitle().props.children).toBe("History");
    expect(spotlit()).not.toBeNull();
  });

  it("a target off the window is never highlighted", async () => {
    rects = { "plan-header": { x: 16, y: 2000, width: 300, height: 40 } };
    await open();
    await startTour("plan-week");
    await settle(200);
    expect(cardTitle().props.children).toBe("Plan");
    expect(spotlit()).toBeNull();
  });

  it("a tab the lifter left open is not popped: the step is shown in words", async () => {
    const r = await open("/plan");
    await act(async () => router.push("/plan/form"));
    await settle(20);
    expect(screen.getByText("Half-filled plan form")).toBeTruthy();
    await act(async () => router.navigate("/more"));
    await settle(20);
    await startTour("plan-week");
    await settle(200);
    expect(cardTitle().props.children).toBe("Plan");
    expect(screen.getByText("Find this in the Plan tab.")).toBeTruthy();
    expect(r.getPathname()).not.toBe("/plan");
    await press("Skip tour");
    // The form is still there.
    await act(async () => router.navigate("/plan/form"));
    await settle(20);
    expect(screen.getByText("Half-filled plan form")).toBeTruthy();
  });
});

describe("following the target (review fixes)", () => {
  it("the ring follows a target that moves while its step is shown", async () => {
    await open();
    await startTour();
    const before = spotlit()!.props.style.top;
    rects = { "today-header": { ...DEFAULT_RECT, y: DEFAULT_RECT.y + 60 } };
    await settle(120);
    expect(spotlit()!.props.style.top).toBe(before + 60);
  });

  it("a target that disappears while shown gives way to words, never a stale ring", async () => {
    await open();
    await startTour();
    expect(spotlit()).not.toBeNull();
    rects = { "today-header": null };
    await settle(200);
    expect(spotlit()).toBeNull();
    expect(screen.getByText("Find this in the Today tab.")).toBeTruthy();
    expect(cardTitle().props.children).toBe("Today");
  });

  it("names Start or Resume for VoiceOver on the logging step", async () => {
    await open();
    await startTour();
    await press("Next");
    await settle(200);
    await press("Next");
    expect(cardTitle().props.accessibilityHint).toBe(
      "Highlighting the Start or Resume workout button",
    );
  });

  it("the overlay is told to dismiss, then unmounted", async () => {
    await open();
    await startTour();
    await fireEvent.press(screen.getByRole("button", { name: "Skip tour" }));
    await settle(5);
    const modal = screen.queryByTestId("tour-modal", {
      includeHiddenElements: true,
    });
    if (modal) expect(modal.props.visible).toBe(false);
    expect(overlay()).toBeNull();
    await settle(60);
    expect(
      screen.queryByTestId("tour-modal", { includeHiddenElements: true }),
    ).toBeNull();
  });
});

describe("interruptions", () => {
  it("backgrounding ends the run with nothing recorded", async () => {
    await open();
    await startTour();
    await press("Next");
    await act(async () => appStateListener?.("background"));
    await settle(20);
    expect(overlay()).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("an inactive moment (Control Center) does not end it", async () => {
    await open();
    await startTour();
    await act(async () => appStateListener?.("inactive"));
    await settle(20);
    expect(overlay()).not.toBeNull();
  });

  it("a navigation the tour didn't make ends it as skipped", async () => {
    await open();
    await startTour();
    await act(async () => router.navigate("/history"));
    await settle(40);
    expect(overlay()).toBeNull();
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"skipped"}']);
  });

  it("refuses to start while something is over the tabs, and says why", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await open();
    await act(async () => router.push("/workout/ls-1"));
    await settle(20);
    expect(screen.getByText("The workout")).toBeTruthy();
    let started = true;
    await act(async () => {
      started = probe.start!("manual", "plan-week");
    });
    await settle(20);
    expect(started).toBe(false);
    expect(alert).toHaveBeenCalledWith(
      "Finish what you're doing first",
      "Then close the screens above You, and start the tour from Help & guides in You.",
    );
    expect(overlay()).toBeNull();
    // Back on You, with nothing over the tabs, it starts.
    await act(async () => router.back());
    await settle(20);
    await openTourIntro();
    expect(writes()).toEqual([]);
  });

  it("refuses from a You screen that isn't Help (it would pop a form)", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const r = await open();
    await press("Settings");
    let started = true;
    await act(async () => {
      started = probe.start!("manual", "plan-week");
    });
    await settle(20);
    expect(started).toBe(false);
    expect(alert).toHaveBeenCalled();
    expect(r.getPathname()).toBe("/more/settings");
  });
});

describe("refusing on Help itself (RD-A5-126)", () => {
  it("Help opened over a form refuses with words that hold there too, and pops nothing", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const r = await open();
    await act(async () => router.push("/more/edit-profile"));
    await settle(20);
    await act(async () => router.push("/more/help"));
    await settle(30);
    await press(tourCardLabel(tourDefinition("plan-week")));
    expect(alert).toHaveBeenCalledWith(
      "Finish what you're doing first",
      "Then close the screens above You, and start the tour from Help & guides in You.",
    );
    expect(overlay()).toBeNull();
    expect(r.getPathname()).toBe("/more/help");
    await act(async () => router.back());
    await settle(20);
    expect(screen.getByText("Half-filled profile form")).toBeTruthy();
  });
});

describe("zero training data mutations", () => {
  it("runs of every tour and a skip send nothing but the tour's own write", async () => {
    await open();
    for (const t of LISTED_TOURS) {
      await startTour(t.id);
      await walk();
    }
    await startTour();
    await press("Next");
    await press("Skip tour");
    for (const [path, opts] of mockApi.request.mock.calls) {
      const method = (opts as { method?: string } | undefined)?.method ?? "GET";
      if (method !== "GET") expect(path).toBe("/me/tour/outcome");
    }
    // The highlighted Start button can't be pressed through the overlay:
    // no workout was started.
    expect(
      mockApi.request.mock.calls.some(([p]) =>
        String(p).startsWith("/workouts"),
      ),
    ).toBe(false);
  });
});

describe("the automatic first-login tour (gated, RD-15)", () => {
  it("never starts while app-config.tourAutoStart is false or missing", async () => {
    me = meDto({ tour: { autoStart: true } });
    config = appConfig({ tourAutoStart: false });
    await open("/today");
    expect(overlay()).toBeNull();
    const { tourAutoStart: _gone, ...old } = appConfig();
    void _gone;
    config = old as ReturnType<typeof appConfig>;
    await open("/today");
    expect(overlay()).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("with the gate on, a due account gets one run on Today that spends its offer", async () => {
    me = meDto({ tour: { autoStart: true } });
    config = appConfig({ tourAutoStart: true });
    await open("/today");
    expect(screen.getByText(TOUR_NATIVE_INTRO.title)).toBeTruthy();
    expect(writes()).toEqual(["POST /me/tour/offered null"]);
    await press(TOUR_NATIVE_INTRO.dismiss);
    expect(writes()).toEqual([
      "POST /me/tour/offered null",
      'PUT /me/tour/outcome {"outcome":"skipped"}',
    ]);
  });

  it("the first-run tour is Your first workout (RD-A5-18)", async () => {
    me = meDto({ tour: { autoStart: true } });
    config = appConfig({ tourAutoStart: true });
    const r = await open("/today");
    await press("Start tour");
    expect(await walk()).toEqual(FIRST_WORKOUT);
    expect(r.getPathname()).toBe("/more");
    expect(writes()).toEqual([
      "POST /me/tour/offered null",
      'PUT /me/tour/outcome {"outcome":"completed"}',
    ]);
  });

  it("not for an account that isn't due", async () => {
    config = appConfig({ tourAutoStart: true });
    await open("/today");
    expect(overlay()).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("only on Today, and once per launch", async () => {
    config = appConfig({ tourAutoStart: true });
    me = meDto({ tour: { autoStart: true } });
    await open("/more");
    expect(screen.queryByText(TOUR_NATIVE_INTRO.title)).toBeNull();
    await act(async () => router.navigate("/today"));
    await settle(40);
    expect(screen.getByText(TOUR_NATIVE_INTRO.title)).toBeTruthy();
    await press(TOUR_NATIVE_INTRO.dismiss);
    await act(async () => router.navigate("/more"));
    await settle(20);
    await act(async () => router.navigate("/today"));
    await settle(40);
    expect(screen.queryByText(TOUR_NATIVE_INTRO.title)).toBeNull();
    expect(writes()).toEqual([
      "POST /me/tour/offered null",
      'PUT /me/tour/outcome {"outcome":"skipped"}',
    ]);
  });
});

// Last: unmounting by hand leaves Expo Router's global router unusable for
// any later render in this file.
describe("unmount", () => {
  // One test: a manual unmount leaves Expo Router's global router unusable
  // for any later render in this file.
  it("sign-out mid-locate leaves no timer behind, writes nothing, and never retries a write that was in flight", async () => {
    let release: (() => void) | null = null;
    outcomeAnswer = () =>
      new Promise((_resolve, reject) => {
        release = () => reject(new ApiError("network", "offline"));
      });
    rects = { "today-header": null };
    const r = await open();
    // A skip whose write is still in flight (offline)...
    await startTour();
    await press("Skip tour");
    // ...then a replay that is still looking for its first target...
    await startTour();
    expect(overlay()).not.toBeNull();
    // ...when the lifter signs out (the tabs unmount).
    r.unmount();
    await act(async () => release?.());
    await settle(400);
    expect(writes()).toEqual(['PUT /me/tour/outcome {"outcome":"skipped"}']);
  });
});
