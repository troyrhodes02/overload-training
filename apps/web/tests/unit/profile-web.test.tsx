/**
 * @jest-environment jsdom
 */
import {
  Suspense,
  act,
  cloneElement,
  isValidElement,
  type ReactNode,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import type { LoggedExerciseListItemDto } from "@overload/shared/contracts/exercise-history";
import type { HistoryMonthDto } from "@overload/shared/contracts/history";
import type { MesocycleSummaryDto } from "@overload/shared/contracts/plan";
import type {
  AchievementDto,
  ProfileSummaryDto,
} from "@overload/shared/contracts/profile";
import type {
  InvitationSummaryDto,
  MySocialDto,
  PersonDto,
} from "@overload/shared/contracts/social";
import { YOU_COPY } from "@overload/shared/social/you";
import { PROFILE_COPY } from "@overload/shared/profile/copy";

/**
 * Overload 2.0 B PR 3 — the web You profile (spec §10.1, §15 "Web"; design
 * §6.1–§6.5, §6.11, §8, §10). The parts render the boards' words and states;
 * the page renders every state from its reads (each read failing on its own,
 * a failed summary never showing zeros, a new and a username-less account);
 * the tabs are a tablist whose choice lives in the URL; and nothing about
 * another account reaches the page beyond the shipped names of the people
 * who sent you requests and invitations.
 */

const mockRefresh = jest.fn();
let mockParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: jest.fn(),
    replace: jest.fn(),
  }),
  useSearchParams: () => mockParams,
  unstable_rethrow: () => {},
}));
jest.mock("next/link", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: ({
      href,
      children,
      ...props
    }: { href: string; children: React.ReactNode } & Record<
      string,
      unknown
    >) => {
      const rest = { ...props };
      delete rest.scroll;
      delete rest.prefetch;
      return createElement("a", { href, ...rest }, children);
    },
  };
});
const mockRelationship = jest.fn();
jest.mock("@/app/(app)/people/actions", () => ({
  relationshipAction: (...a: unknown[]) => mockRelationship(...a),
}));

// The page's reads, each a scoped lib function taking the acting account.
const mockAccount = {
  userId: "00000000-0000-4000-8000-00000000000a",
  timeZone: "America/Chicago",
};
const mockGetMySocial = jest.fn();
const mockSummary = jest.fn();
const mockLibrary = jest.fn();
const mockFriends = jest.fn();
const mockInvitations = jest.fn();
const mockCounts = jest.fn();
const mockMonth = jest.fn();
jest.mock("@/lib/data/account", () => ({
  requireAccount: async () => mockAccount,
}));
jest.mock("@/lib/social/profiles", () => ({
  getMySocial: (...a: unknown[]) => mockGetMySocial(...a),
}));
jest.mock("@/lib/profile/summary", () => ({
  getProfileSummary: (...a: unknown[]) => mockSummary(...a),
}));
jest.mock("@/lib/plan/queries", () => ({
  listMesocyclesForHome: (...a: unknown[]) => mockLibrary(...a),
}));
jest.mock("@/lib/social/friends", () => ({
  listFriends: (...a: unknown[]) => mockFriends(...a),
}));
jest.mock("@/lib/social/invitations", () => ({
  listInvitations: (...a: unknown[]) => mockInvitations(...a),
  getSocialCounts: (...a: unknown[]) => mockCounts(...a),
}));
jest.mock("@/lib/logging/history-month", () => ({
  getHistoryMonth: (...a: unknown[]) => mockMonth(...a),
}));

import YouPage from "@/app/(app)/you/page";
import {
  PROFILE_WORKOUT_MONTHS_MAX,
  readWorkoutMonths,
} from "@/app/(app)/you/reads";
import { YouWorkouts } from "@/app/(app)/you/workouts-section";
import { AchievementsSection } from "@/components/profile/achievements";
import { BlocksList } from "@/components/profile/blocks-list";
import { HighlightTile } from "@/components/profile/highlight-tile";
import { InboxRows } from "@/components/profile/inbox-rows";
import { OwnerNote, RelationshipNote } from "@/components/profile/notes";
import {
  ProfileHeader,
  ProfileTopBar,
} from "@/components/profile/profile-header";
import {
  ProfileTabs,
  ProfileTabsLocal,
  parseProfileTab,
} from "@/components/profile/profile-tabs";
import { SideCards } from "@/components/profile/side-cards";
import {
  WorkoutTile,
  WorkoutsPanel,
  WorkoutsSkeleton,
} from "@/components/profile/workout-grid";

const TODAY = "2026-12-10";

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers({
    now: new Date("2026-12-10T18:00:00Z"),
    doNotFake: [
      "nextTick",
      "setImmediate",
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
    ],
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  jest.clearAllMocks();
  mockParams = new URLSearchParams();
  window.history.replaceState(null, "", "/you");
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
});

function render(ui: ReactNode) {
  act(() => root.render(ui));
}
const $ = (sel: string) => container.querySelector<HTMLElement>(sel);
const $$ = (sel: string) => [...container.querySelectorAll<HTMLElement>(sel)];
const text = () => container.textContent ?? "";
const testId = (id: string) => $(`[data-testid="${id}"]`);
const linkTo = (href: string) => $$(`a[href="${href}"]`);
const activePanel = () => $('[role="tabpanel"][data-state="active"]');
const choose = (tab: HTMLElement) =>
  act(() => {
    tab.dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true, button: 0 }),
    );
  });

// Fixtures ------------------------------------------------------------------

const ME: MySocialDto = {
  username: "sam_lifts",
  displayName: "Sam Rivera",
  bio: "Upper/lower, four days a week.",
  discoverable: false,
  incomingShares: "friends",
};

function person(username: string, displayName: string | null): PersonDto {
  return { username, displayName, relationship: "incoming" };
}

function lift(
  over: Partial<LoggedExerciseListItemDto> & { exerciseId: string },
): LoggedExerciseListItemDto {
  return {
    name: "Lift",
    isArchived: false,
    kind: "loaded",
    lastIso: "2026-12-03",
    bestSet: { weightLbs: 180, reps: 8, dateIso: "2026-12-03" },
    machine: null,
    newBest: false,
    historyHref: `/history/exercises/${over.exerciseId}`,
    ...over,
  };
}

const BENCH = lift({ exerciseId: "e-bench", name: "Barbell Bench Press" });
const RDL = lift({
  exerciseId: "e-rdl",
  name: "Romanian Deadlift",
  newBest: true,
  bestSet: { weightLbs: 225, reps: 8, dateIso: "2026-12-04" },
});
const CHEST = lift({
  exerciseId: "e-chest",
  name: "Leverage Chest Press",
  kind: "machine",
  bestSet: { weightLbs: 150, reps: 10, dateIso: "2026-12-01" },
  machine: {
    gymId: "g1",
    gymName: "Northside Strength",
    workingWeightLbs: 150,
  },
  historyHref: "/history/exercises/e-chest?gym=g1",
});
const PULLUP = lift({
  exerciseId: "e-pull",
  name: "Pull-Up",
  kind: "bodyweight",
  bestSet: { weightLbs: null, reps: 15, dateIso: "2025-11-20" },
});

const MILESTONES: AchievementDto[] = (
  [1000, 500, 250, 100, 50, 25, 10] as const
).map((count, i) => ({
  kind: "workouts" as const,
  count,
  dateIso: `2026-${String(11 - i).padStart(2, "0")}-01`,
}));

const SUMMARY: ProfileSummaryDto = {
  counts: { workouts: 86, friends: 6, goalsReached: 4 },
  achievements: [
    {
      kind: "goal_reached",
      goalId: "goal-1",
      exerciseName: "Barbell Bench Press",
      gymName: null,
      targetWeightLbs: 225,
      targetReps: 5,
      dateIso: "2026-12-02",
    },
    {
      kind: "block_finished",
      mesocycleId: "m-1",
      blockName: "Strength Block 1",
      dateIso: "2026-11-15",
    },
    { kind: "workouts", count: 50, dateIso: "2026-10-12" },
  ],
  blockWorkouts: { "m-1": 22 },
  highlights: [RDL, BENCH, CHEST, PULLUP],
};

function block(
  over: Partial<MesocycleSummaryDto> & { id: string; name: string },
): MesocycleSummaryDto {
  return {
    status: "archived",
    splitType: "custom",
    splitLabel: "Upper/lower",
    startDate: "2026-10-05",
    endDate: "2026-11-15",
    lengthWeeks: 6,
    deloadEveryWeeks: 5,
    sessionCount: 4,
    issueCount: 0,
    ...over,
  };
}
const ACTIVE = block({
  id: "m-2",
  name: "Strength Block 2",
  status: "active",
  startDate: "2026-11-16",
  endDate: "2026-12-27",
});
const ARCHIVED = block({ id: "m-1", name: "Strength Block 1" });
const HOME = { active: ACTIVE, drafts: [], previous: [ARCHIVED] };

function invitation(
  over: Partial<InvitationSummaryDto> & { id: string },
): InvitationSummaryDto {
  return {
    kind: "block",
    title: "Hypertrophy Base",
    summary: "4 workouts · 6 weeks",
    status: "pending",
    person: {
      username: "jordan_lee",
      displayName: "Jordan Lee",
      relationship: "friends",
    },
    createdAt: "2026-12-08T15:00:00.000Z",
    respondedAt: null,
    ...over,
  };
}

type Entry = {
  id: string | null;
  name?: string;
  kind?: "planned" | "wing_it";
  state?: "complete" | "in_progress";
  working?: number;
  planned?: number | null;
};
function month(
  m: string,
  days: Record<string, Entry[]>,
  prevMonth: string | null,
): HistoryMonthDto {
  return {
    month: m,
    monthLabel: m,
    todayIso: TODAY,
    thisMonth: "2026-12",
    isThisMonth: m === "2026-12",
    prevMonth,
    nextMonth: null,
    hasAnyHistory: true,
    days: Object.entries(days).map(([dateIso, entries]) => ({
      dateIso,
      entries: entries.map((e) => ({
        type: "workout" as const,
        loggedSessionId: e.id,
        sessionName: e.name ?? "Upper A",
        kind: e.kind ?? "planned",
        state: e.state ?? "complete",
        blockName: null,
        gymName: null,
        exerciseCount: 4,
        workingSetCount: e.working ?? 9,
        plannedSetCount: e.planned === undefined ? 12 : e.planned,
      })),
    })) as HistoryMonthDto["days"],
  };
}
const DECEMBER = month(
  "2026-12",
  {
    "2026-12-03": [{ id: "w-thu", name: "Upper A", working: 14, planned: 12 }],
    "2026-12-04": [{ id: "w-fri", name: "Lower A", working: 9, planned: 12 }],
    "2026-12-08": [{ id: "w-open", name: "Upper B", state: "in_progress" }],
  },
  "2026-11",
);
const NOVEMBER = month(
  "2026-11",
  {
    "2026-11-21": [
      {
        id: "w-wing",
        name: "Wing-It",
        kind: "wing_it",
        working: 7,
        planned: null,
      },
    ],
  },
  null,
);

function happyReads() {
  mockGetMySocial.mockResolvedValue(ME);
  mockSummary.mockResolvedValue(SUMMARY);
  mockLibrary.mockResolvedValue(HOME);
  mockFriends.mockResolvedValue({
    friends: [],
    incoming: [person("tess_squats", "Tess Ng"), person("ben_rows", null)],
    outgoing: [],
    blocked: [],
  });
  mockInvitations.mockResolvedValue({
    incoming: [
      invitation({
        id: "i-old",
        title: "Older",
        createdAt: "2026-12-01T10:00:00Z",
      }),
      invitation({ id: "i-new" }),
      invitation({ id: "i-done", title: "Done", status: "accepted" }),
    ],
    outgoing: [],
  });
  mockCounts.mockResolvedValue({ incomingRequests: 2, pendingInvitations: 2 });
  mockMonth.mockImplementation(async (_a: unknown, m?: string | null) =>
    m ? NOVEMBER : DECEMBER,
  );
}

/**
 * What Next does on the server for the one async server component inside the
 * page (the Workouts panel, streamed in <Suspense>): await it in place. A
 * client root cannot render an async component, so the test resolves it
 * first; everything else stays exactly as the page returned it.
 */
async function resolveServer(node: unknown): Promise<unknown> {
  if (Array.isArray(node)) {
    const out = await Promise.all(node.map(resolveServer));
    return out.some((v, i) => v !== node[i]) ? out : node;
  }
  if (isValidElement(node)) {
    if (node.type === YouWorkouts) {
      return resolveServer(
        await YouWorkouts(node.props as Parameters<typeof YouWorkouts>[0]),
      );
    }
    const props = node.props as Record<string, unknown>;
    const next = (await resolveServer(props)) as Record<string, unknown>;
    if (next === props) return node;
    // Static children go back as arguments, as JSX passed them (no keys).
    const { children, ...rest } = next;
    return Array.isArray(children)
      ? cloneElement(node, rest, ...children)
      : cloneElement(node, next);
  }
  if (
    node !== null &&
    typeof node === "object" &&
    Object.getPrototypeOf(node) === Object.prototype
  ) {
    const entries = Object.entries(node as Record<string, unknown>);
    const out = await Promise.all(entries.map(([, v]) => resolveServer(v)));
    if (out.every((v, i) => v === entries[i][1])) return node;
    return Object.fromEntries(entries.map(([k], i) => [k, out[i]]));
  }
  return node;
}

async function pageTree(sp: Record<string, string> = {}) {
  // The tabs read the URL's ?tab= (useSearchParams), as the page does.
  mockParams = new URLSearchParams(sp);
  return YouPage({ searchParams: Promise.resolve(sp) });
}

async function renderPage(sp: Record<string, string> = {}) {
  const ui = await resolveServer(await pageTree(sp));
  render(ui as ReactNode);
}

/** Every element of a server tree, props included (panels are props). */
function elementsOf(node: unknown, out: React.ReactElement[] = []) {
  if (Array.isArray(node)) node.forEach((n) => elementsOf(n, out));
  else if (isValidElement(node)) {
    out.push(node);
    elementsOf(node.props, out);
  } else if (
    node !== null &&
    typeof node === "object" &&
    Object.getPrototypeOf(node) === Object.prototype
  ) {
    Object.values(node).forEach((v) => elementsOf(v, out));
  }
  return out;
}

// The parts -------------------------------------------------------------------

describe("ProfileTopBar and ProfileHeader (design §6.1, §6.2, §6.11, §10)", () => {
  it("the handle with its lock, then Help and Settings at 44 px", () => {
    render(<ProfileTopBar me={ME} />);
    const handle = testId("profile-handle")!;
    expect(handle.textContent).toBe(
      `@sam_lifts${PROFILE_COPY.privateProfileLabel}`,
    );
    expect(handle.tagName).toBe("P"); // the name is the h1, not the handle
    expect(linkTo("/you/help")[0].getAttribute("aria-label")).toBe("Help");
    expect(linkTo("/settings")[0].getAttribute("aria-label")).toBe("Settings");
    for (const a of [...linkTo("/you/help"), ...linkTo("/settings")])
      expect(a.className).toContain("size-11");
    // From 768 px the "?" goes (the rail and sidebar carry Help & guides);
    // the gear stays on the rail and goes from 1024, where the sidebar's
    // gear is (`p3w-dProfile-*`, RD-B-78).
    expect(linkTo("/you/help")[0].className).toMatch(/\bmd:hidden\b/);
    expect(linkTo("/settings")[0].className).not.toMatch(/md:hidden/);
    expect(testId("profile-handle")!.parentElement!.className).toMatch(
      /\blg:hidden\b/,
    );
  });

  it("with no username the bar reads You, and no lock", () => {
    render(<ProfileTopBar me={{ ...ME, username: null }} />);
    expect(testId("profile-handle")!.textContent).toBe("You");
  });

  it("the name is the h1; the counts are links read as one phrase each", () => {
    render(<ProfileHeader me={ME} counts={SUMMARY.counts} />);
    const h1 = $$("h1");
    expect(h1).toHaveLength(1);
    expect(h1[0].textContent).toBe("Sam Rivera");
    expect(text()).toContain("@sam_lifts · Private profile");
    // Phone stacked and desktop inline: the same three links, each labelled.
    const labels = $$("ul a").map((a) => a.getAttribute("aria-label"));
    expect(labels).toEqual([
      "86 workouts",
      "6 friends",
      "4 goals reached",
      "86 workouts",
      "6 friends",
      "4 goals reached",
    ]);
    expect(linkTo("/you?tab=workouts#profile-sections")).toHaveLength(2);
    expect(linkTo("/goals/history")).toHaveLength(2);
    // Edit profile and Privacy open Profile & privacy; Find friends, people.
    // Phone: two 44 px buttons; from 768 px, three sm pills with the 44 px
    // hit area, never a height override (RD-B-83).
    const privacy = linkTo("/settings/privacy");
    expect(privacy.map((a) => a.textContent)).toEqual([
      "Edit profile",
      "Edit profile",
      "Privacy",
    ]);
    expect(privacy[0].className).toMatch(/\bh-11\b/);
    for (const a of privacy.slice(1)) {
      expect(a.className).toMatch(/\bh-9\b/);
      expect(a.className).toContain("after:-inset-1");
    }
    for (const a of $$("a")) expect(a.className).not.toMatch(/md:h-9/);
    expect(
      linkTo("/people").some((a) => a.textContent === "Find friends"),
    ).toBe(true);
    // The own avatar's accent ring, never a glow (RD-B-19).
    expect($('[data-ring="accent"]')).not.toBeNull();
  });

  it("a failed summary hides the counts and says so once with Retry, never zeros (RD-B-32, RD-B-82)", () => {
    render(<ProfileHeader me={ME} counts={null} countsFailed />);
    expect(text()).toContain(PROFILE_COPY.countsFailed);
    expect($$('[data-testid="counts-failed"]')).toHaveLength(1);
    expect($$("button").filter((b) => b.textContent === "Retry")).toHaveLength(
      1,
    );
    expect(linkTo("/goals/history")).toHaveLength(0);
    expect(text()).not.toMatch(/\b0\b/);
    act(() => {
      $$("button")
        .find((b) => b.textContent === "Retry")!
        .click();
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("a new account shows its zeros; a username-less one reads Your profile with the username link", () => {
    render(
      <ProfileHeader
        me={{
          username: null,
          displayName: null,
          bio: null,
          discoverable: false,
        }}
        counts={{ workouts: 0, friends: 0, goalsReached: 0 }}
      />,
    );
    expect($("h1")!.textContent).toBe(PROFILE_COPY.noUsernameName);
    const choose = linkTo("/settings/account")[0];
    expect(choose.textContent).toBe(PROFILE_COPY.chooseUsername);
    // A 44 px target around the 20 px line (RD-B-83).
    expect(choose.className).toContain("after:-inset-y-3");
    expect($$("a[aria-label='0 workouts']")).toHaveLength(2);
  });

  it("a findable account with no display name leaves the handle line out", () => {
    render(
      <ProfileHeader
        me={{ ...ME, displayName: null, discoverable: true }}
        counts={SUMMARY.counts}
      />,
    );
    expect($("h1")!.textContent).toBe("@sam_lifts");
    expect(text()).not.toContain("Private profile");
    expect(text().match(/@sam_lifts/g)).toHaveLength(1);
  });
});

describe("InboxRows and SideCards (design §6.1 item 3, §6.2, §8; RD-B-20, RD-B-49)", () => {
  const pending = [invitation({ id: "i-new" })];

  it("Friend requests names two and badges; Shared with me names the newest", () => {
    render(
      <InboxRows
        data={{
          requests: [
            person("tess_squats", "Tess Ng"),
            person("ben_rows", "Ben"),
            person("kim_pulls", null),
          ],
          pending,
          counts: { incomingRequests: 3, pendingInvitations: 1 },
        }}
      />,
    );
    const [friends, shared] = $$("a");
    expect(friends.getAttribute("href")).toBe("/people");
    expect(friends.getAttribute("data-tour")).toBe("you-friends");
    expect(friends.textContent).toBe(
      "Friend requestsTess Ng, Ben and 1 more33 new",
    );
    expect(shared.getAttribute("href")).toBe("/shared");
    expect(shared.getAttribute("data-tour")).toBe("you-shared");
    expect(shared.textContent).toBe(
      "Shared with meHypertrophy Base from Jordan Lee11 new",
    );
  });

  it("with nothing waiting: Friends · No requests waiting, Nothing waiting, no badge", () => {
    render(
      <InboxRows
        data={{
          requests: [],
          pending: [],
          counts: { incomingRequests: 0, pendingInvitations: 0 },
        }}
      />,
    );
    const [friends, shared] = $$("a");
    expect(friends.textContent).toBe("FriendsNo requests waiting");
    expect(shared.textContent).toBe("Shared with meNothing waiting");
  });

  it("a failed read keeps the row's title with no subtitle and no badge", () => {
    render(
      <InboxRows
        data={{
          requests: null,
          pending: null,
          counts: { incomingRequests: 2, pendingInvitations: 1 },
        }}
      />,
    );
    const [friends, shared] = $$("a");
    expect(friends.textContent).toBe("Friend requests");
    expect(shared.textContent).toBe("Shared with me");
  });

  it("the side column: Accept and Decline {name} run the shipped action for that username", async () => {
    mockRelationship.mockResolvedValue({ ok: true, data: {} });
    render(
      <SideCards
        data={{
          requests: [person("tess_squats", "Tess Ng")],
          pending,
          counts: { incomingRequests: 1, pendingInvitations: 1 },
        }}
      />,
    );
    expect(linkTo("/people")[0].textContent).toBe(PROFILE_COPY.allFriends);
    expect(linkTo("/shared")[0].textContent).toBe(PROFILE_COPY.inbox);
    expect(text()).toContain(
      "Training block from Jordan Lee · waiting for you",
    );
    expect(linkTo("/shared/i-new")[0].getAttribute("aria-label")).toBe(
      "Open Hypertrophy Base",
    );
    await act(async () => {
      $$("button")
        .find((b) => b.textContent === "Accept")!
        .click();
    });
    expect(mockRelationship).toHaveBeenLastCalledWith({
      op: "accept",
      username: "tess_squats",
    });
    await act(async () => {
      $('button[aria-label="Decline Tess Ng"]')!.click();
    });
    expect(mockRelationship).toHaveBeenLastCalledWith({
      op: "decline",
      username: "tess_squats",
    });
  });

  it("the side column shows a refusal inline, and its empty sentences", async () => {
    mockRelationship.mockResolvedValue({
      ok: false,
      error: { code: "not_found", message: "We couldn't find that person." },
    });
    render(
      <SideCards
        data={{
          requests: [person("tess_squats", "Tess Ng")],
          pending: [],
          counts: null,
        }}
      />,
    );
    await act(async () => {
      $$("button")
        .find((b) => b.textContent === "Accept")!
        .click();
    });
    expect($('[role="alert"]')!.textContent).toBe(
      "We couldn't find that person.",
    );
    expect(text()).toContain(PROFILE_COPY.nothingWaitingSentence);
  });
});

describe("ProfileTabs (design §6.1 item 4, §10; RD-B-25, RD-B-69)", () => {
  const panels = {
    highlights: <p>highlights-panel</p>,
    blocks: <p>blocks-panel</p>,
    workouts: <p>workouts-panel</p>,
  };

  it("parses ?tab= and falls back to Highlights", () => {
    expect(parseProfileTab("blocks")).toBe("blocks");
    expect(parseProfileTab("workouts")).toBe("workouts");
    expect(parseProfileTab("WORKOUTS")).toBe("highlights");
    expect(parseProfileTab(["blocks"])).toBe("highlights");
    expect(parseProfileTab(undefined)).toBe("highlights");
  });

  it("a labelled tablist of three 44 px tabs with roving focus", async () => {
    render(<ProfileTabsLocal panels={panels} />);
    const list = $('[role="tablist"]')!;
    expect(list.getAttribute("aria-label")).toBe(PROFILE_COPY.tabsLabel);
    const tabs = $$('[role="tab"]');
    expect(tabs.map((t) => t.textContent)).toEqual([
      "Highlights",
      "Blocks",
      "Workouts",
    ]);
    for (const t of tabs) expect(t.className).toContain("min-h-11");
    expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    // Roving focus: the list is the one tab stop and hands focus to the
    // selected tab; the arrows move between tabs and choose.
    expect(list.tabIndex).toBe(0);
    expect(tabs.map((t) => t.tabIndex)).toEqual([-1, -1, -1]);
    expect(activePanel()!.textContent).toBe("highlights-panel");
    // Every panel stays mounted, hidden when not chosen (RD-B-80), so each
    // tab's aria-controls names a panel that is there.
    const panelsInDom = $$('[role="tabpanel"]');
    expect(panelsInDom).toHaveLength(3);
    for (const t of tabs) {
      const panel = document.getElementById(t.getAttribute("aria-controls")!);
      expect(panel?.getAttribute("role")).toBe("tabpanel");
      expect(panel!.getAttribute("aria-labelledby")).toBe(t.id);
    }
    for (const p of panelsInDom.filter(
      (p) => p.getAttribute("data-state") === "inactive",
    ))
      expect(p.className).toContain("data-[state=inactive]:hidden");
    // Radix moves focus on the next task (react#20332), then selects it.
    await act(async () => {
      tabs[0].focus();
      tabs[0].dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(activePanel()!.textContent).toBe("blocks-panel");
  });

  it("a panel keeps its state across tabs: Show all stays open (RD-B-80)", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({
      kind: "workouts" as const,
      count: ([1000, 500, 250, 100, 50, 25, 10] as const)[i],
      dateIso: `2026-${String(11 - i).padStart(2, "0")}-01`,
    }));
    render(
      <ProfileTabsLocal
        panels={{
          ...panels,
          highlights: (
            <AchievementsSection achievements={many} todayIso={TODAY} />
          ),
        }}
      />,
    );
    act(() => {
      $$("button")
        .find((b) => b.textContent === "Show all (7)")!
        .click();
    });
    expect(testId("achievements")!.querySelectorAll("li")).toHaveLength(7);
    const tabs = $$('[role="tab"]');
    choose(tabs[2]);
    expect(activePanel()!.textContent).toBe("workouts-panel");
    choose(tabs[0]);
    expect(testId("achievements")!.querySelectorAll("li")).toHaveLength(7);
    expect($$("button").some((b) => /Show all/.test(b.textContent ?? ""))).toBe(
      false,
    );
  });

  it("the page's tabs read ?tab= and write the choice back in place, keeping through", () => {
    mockParams = new URLSearchParams("tab=workouts&through=2026-10");
    const replace = jest.spyOn(window.history, "replaceState");
    render(<ProfileTabs panels={panels} />);
    expect(activePanel()!.textContent).toBe("workouts-panel");
    expect($("#profile-sections")).not.toBeNull();
    const tabs = $$('[role="tab"]');
    choose(tabs[1]);
    expect(replace).toHaveBeenLastCalledWith(
      null,
      "",
      "/you?tab=blocks&through=2026-10",
    );
    choose(tabs[0]);
    expect(replace).toHaveBeenLastCalledWith(null, "", "/you?through=2026-10");
    replace.mockRestore();
  });
});

describe("Highlights, achievements and blocks (design §6.3, §6.4; RD-B-6, RD-B-46, RD-B-48)", () => {
  it("a tile: the best set, New, and one sentence; no Pro value", () => {
    render(<HighlightTile item={RDL} todayIso={TODAY} />);
    const a = $("a")!;
    expect(a.getAttribute("href")).toBe("/history/exercises/e-rdl");
    expect(a.getAttribute("aria-label")).toBe(
      "Romanian Deadlift, best set 225 pounds for 8 reps, Dec 4, new best set",
    );
    expect(a.textContent).toBe(
      "Romanian Deadlift225 × 8New · Best set · Dec 4",
    );
    expect(text()).not.toMatch(/Pro|lock|Explore/i);
  });

  it("a machine's tile names your own gym; bodyweight reads BW with the year", () => {
    render(
      <>
        <HighlightTile item={CHEST} todayIso={TODAY} />
        <HighlightTile item={PULLUP} todayIso={TODAY} />
      </>,
    );
    const [chest, pull] = $$("a");
    expect(chest.getAttribute("href")).toBe(
      "/history/exercises/e-chest?gym=g1",
    );
    expect(chest.textContent).toContain("at Northside Strength");
    expect(pull.textContent).toBe("Pull-UpBW × 15Best set · Nov 20, 2025");
    expect(pull.getAttribute("aria-label")).toBe(
      "Pull-Up, best set bodyweight for 15 reps, Nov 20, 2025",
    );
  });

  it("achievements: five rows, Show all (N) expands in place and moves focus", () => {
    render(<AchievementsSection achievements={MILESTONES} todayIso={TODAY} />);
    expect($("h2")!.textContent).toBe("Achievements");
    expect($$("li")).toHaveLength(5);
    const show = $$("button").find((b) => b.textContent === "Show all (7)")!;
    expect(show.getAttribute("aria-expanded")).toBe("false");
    act(() => show.click());
    expect($$("li")).toHaveLength(7);
    expect($$("button")).toHaveLength(0);
    // A milestone opens nothing, so focus lands on the section's heading.
    expect(document.activeElement).toBe($("h2"));
  });

  it("achievement rows: the medal tile, title, date line and where each opens", () => {
    render(
      <AchievementsSection
        achievements={SUMMARY.achievements}
        todayIso={TODAY}
      />,
    );
    expect(linkTo("/goals/history")[0].getAttribute("aria-label")).toBe(
      "Barbell Bench Press 225 × 5, goal reached Dec 2",
    );
    expect(linkTo("/plan/m-1")[0].textContent).toBe(
      "Finished Strength Block 1Nov 15",
    );
    expect(text()).toContain("50 workoutsReached Oct 12");
    expect($$("button")).toHaveLength(0);
  });

  it("no achievements: the section is omitted", () => {
    render(<AchievementsSection achievements={[]} todayIso={TODAY} />);
    expect(container.innerHTML).toBe("");
  });

  it("blocks: meta lines with sessions and workouts, tags, and no count when the summary failed", () => {
    render(
      <BlocksList
        blocks={[ACTIVE, ARCHIVED]}
        todayIso={TODAY}
        blockWorkouts={{ "m-1": 22 }}
      />,
    );
    expect(linkTo("/plan/m-2")[0].textContent).toBe(
      "Strength Block 2Week 4 of 6 · Upper/lower · 4 sessionsActive",
    );
    expect(linkTo("/plan/m-1")[0].textContent).toBe(
      "Strength Block 1Oct 5 – Nov 15 · 6 weeks · 22 workoutsArchived",
    );
    render(
      <BlocksList blocks={[ARCHIVED]} todayIso={TODAY} blockWorkouts={null} />,
    );
    expect(linkTo("/plan/m-1")[0].textContent).toBe(
      "Strength Block 1Oct 5 – Nov 15 · 6 weeksArchived",
    );
  });

  it("no blocks: No blocks yet. with Build a block", () => {
    render(<BlocksList blocks={[]} todayIso={TODAY} blockWorkouts={{}} />);
    expect(text()).toContain(PROFILE_COPY.blocksEmpty);
    expect(linkTo("/plan")[0].textContent).toBe(PROFILE_COPY.buildBlock);
  });
});

describe("Workouts (design §6.5, §10; RD-B-12, RD-B-47)", () => {
  it("above the plan: 12 dots all filled, 14 sets, 12 planned", () => {
    render(
      <WorkoutTile
        workout={{
          loggedSessionId: "w-thu",
          dateIso: "2026-12-03",
          sessionName: "Upper A",
          working: 14,
          planned: 12,
        }}
        todayIso={TODAY}
      />,
    );
    const a = $("a")!;
    expect(a.getAttribute("href")).toBe("/history/w-thu");
    expect(a.getAttribute("aria-label")).toBe(
      "Thursday, Dec 3, Upper A, 14 sets, 12 planned",
    );
    const dots = testId("workout-dots")!;
    expect(dots.getAttribute("aria-hidden")).toBe("true");
    expect(dots.children).toHaveLength(12);
    expect(dots.querySelectorAll("[data-filled]")).toHaveLength(12);
    expect(a.textContent).toBe("Thu · Dec 3Upper A14 sets, 12 planned");
  });

  it("below the plan, and Wing-It", () => {
    render(
      <>
        <WorkoutTile
          workout={{
            loggedSessionId: "a",
            dateIso: "2026-12-04",
            sessionName: "Lower A",
            working: 9,
            planned: 12,
          }}
          todayIso={TODAY}
        />
        <WorkoutTile
          workout={{
            loggedSessionId: "b",
            dateIso: "2026-11-21",
            sessionName: "Wing-It",
            working: 7,
            planned: null,
          }}
          todayIso={TODAY}
        />
      </>,
    );
    const [lower, wing] = $$("a");
    expect(lower.getAttribute("aria-label")).toBe(
      "Friday, Dec 4, Lower A, 9 of 12 planned sets",
    );
    const [ld, wd] = $$('[data-testid="workout-dots"]');
    expect(ld.children).toHaveLength(12);
    expect(ld.querySelectorAll("[data-filled]")).toHaveLength(9);
    expect(wing.getAttribute("aria-label")).toBe(
      "Saturday, Nov 21, Wing-It, 7 sets",
    );
    expect(wd.querySelectorAll("[data-filled]")).toHaveLength(7);
  });

  it("a month line with Calendar, an empty month's line, and Show {month}", () => {
    render(
      <WorkoutsPanel
        months={[
          { month: "2026-12", workouts: [] },
          {
            month: "2026-11",
            workouts: [
              {
                loggedSessionId: "w",
                dateIso: "2026-11-21",
                sessionName: "Wing-It",
                working: 7,
                planned: null,
              },
            ],
          },
        ]}
        prevMonth="2026-10"
        neverFinished={false}
        todayIso={TODAY}
        showHref={(m) => `/you?tab=workouts&through=${m}`}
      />,
    );
    expect(text()).toContain("No workouts finished in December yet.");
    expect($("h2")!.textContent).toBe("November · 1 workout");
    expect(linkTo("/history?view=calendar&month=2026-11")[0].textContent).toBe(
      "Calendar",
    );
    expect(linkTo("/you?tab=workouts&through=2026-10")[0].textContent).toBe(
      "Show October",
    );
  });

  it("an earlier year's month carries its year", () => {
    render(
      <WorkoutsPanel
        months={[{ month: "2025-12", workouts: [] }]}
        prevMonth="2025-11"
        neverFinished={false}
        todayIso={TODAY}
        showHref={(m) => m}
      />,
    );
    expect(text()).toContain("No workouts finished in December 2025 yet.");
    expect(linkTo("2025-11")[0].textContent).toBe("Show November 2025");
  });

  it("nothing ever finished: Finished workouts show here. with Go to Today", () => {
    render(
      <WorkoutsPanel
        months={[]}
        prevMonth={null}
        neverFinished
        todayIso={TODAY}
        showHref={(m) => m}
      />,
    );
    expect(text()).toContain(PROFILE_COPY.workoutsEmpty);
    expect(linkTo("/")[0].textContent).toBe(PROFILE_COPY.goToToday);
  });

  it("at the first month (or the cap) there is no Show; an empty month is its line, not the empty state", () => {
    render(
      <WorkoutsPanel
        months={[{ month: "2026-12", workouts: [] }]}
        prevMonth={null}
        neverFinished={false}
        todayIso={TODAY}
        showHref={(m) => m}
      />,
    );
    expect(text()).toBe("No workouts finished in December yet.");
  });

  it("while the months load: a busy skeleton with nothing to read", () => {
    render(<WorkoutsSkeleton />);
    const busy = testId("workouts-loading")!;
    expect(busy.getAttribute("aria-busy")).toBe("true");
    expect(busy.textContent).toBe("");
    for (const c of busy.children)
      expect(c.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("notes (design §4 Notes, §6.1, §6.9; RD-B-14, RD-B-18)", () => {
  it("the owner note is a note region, its first clause bold, the icon hidden", () => {
    render(<OwnerNote />);
    const note = $('[role="note"]')!;
    expect(note.textContent).toBe(
      "Only you see Highlights, Blocks and Workouts. Friends see your name, username and bio.",
    );
    expect(note.querySelector("strong")!.textContent).toBe(
      "Only you see Highlights, Blocks and Workouts. ",
    );
    expect(note.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("relationship notes say nothing about the other account's settings", () => {
    render(
      <>
        <RelationshipNote kind="incoming" name="Tess Ng" />
        <RelationshipNote kind="blocked" name="@nina_lifts" />
      </>,
    );
    expect(text()).toContain(
      "Tess Ng wants to be friends. Accepting shares nothing about your training.",
    );
    expect(text()).toContain("You blocked this account.");
    expect(text()).not.toMatch(/search|accepts workouts/);
  });
});

// The page --------------------------------------------------------------------

describe("the You page (spec §10.1; design §6.1–§6.5, §6.11, §8)", () => {
  it("reads only through the scoped functions, with the session's account", async () => {
    happyReads();
    await renderPage();
    for (const read of [
      mockGetMySocial,
      mockSummary,
      mockLibrary,
      mockFriends,
      mockInvitations,
      mockCounts,
    ]) {
      expect(read).toHaveBeenCalledWith(mockAccount);
    }
    expect(mockMonth).toHaveBeenCalledWith(mockAccount);
  });

  it("renders the header, rows, side cards, tabs and the owner note", async () => {
    happyReads();
    await renderPage();
    expect($$("h1").map((h) => h.textContent)).toEqual(["Sam Rivera"]);
    expect(testId("profile-handle")!.textContent).toContain("@sam_lifts");
    // The two rows (phone), newest pending first, and the side cards.
    expect(text()).toContain("Friend requestsTess Ng and @ben_rows");
    expect(text()).toContain("Shared with meHypertrophy Base from Jordan Lee");
    expect(testId("side-cards")).not.toBeNull();
    expect(linkTo("/shared/i-new")).toHaveLength(1);
    expect(linkTo("/shared/i-old")).toHaveLength(1);
    expect(linkTo("/shared/i-done")).toHaveLength(0);
    // Highlights is selected; its tiles come from the summary.
    expect($('[role="tab"][aria-selected="true"]')!.textContent).toBe(
      "Highlights",
    );
    expect($$('[data-testid="highlight-tile"]')).toHaveLength(4);
    expect(linkTo("/history/exercises")[0].textContent).toBe("All exercises ›");
    expect(testId("highlights-blocks")).not.toBeNull();
    expect(testId("achievements")).not.toBeNull();
    // The owner note under the tabs and in the side column, never A2's.
    expect($$('[data-testid="owner-note"]')).toHaveLength(2);
    expect(text()).not.toContain(YOU_COPY.ownerNote);
    // No plan word, lock or Pro value anywhere on the profile.
    expect(text()).not.toMatch(/\bPro\b|Explore|Upgrade|locked/i);
  });

  it("?tab=workouts selects Workouts: finished workouts newest first, with the dot rows", async () => {
    happyReads();
    await renderPage({ tab: "workouts" });
    expect($('[role="tab"][aria-selected="true"]')!.textContent).toBe(
      "Workouts",
    );
    const tiles = $$('[data-testid="workout-tile"]');
    // The workout still in progress is not a finished workout.
    expect(tiles.map((t) => t.getAttribute("href"))).toEqual([
      "/history/w-fri",
      "/history/w-thu",
    ]);
    expect(text()).toContain("December · 2 workouts");
    expect(linkTo("/you?tab=workouts&through=2026-11")[0].textContent).toBe(
      "Show November",
    );
  });

  it("?through= loads down to it; an invalid or future one is ignored", async () => {
    happyReads();
    await renderPage({ tab: "workouts", through: "2026-11" });
    expect(mockMonth).toHaveBeenCalledWith(mockAccount, "2026-11");
    expect(text()).toContain("November · 1 workout");
    mockMonth.mockClear();
    const future = await readWorkoutMonths(mockAccount as never, "2027-03");
    expect(future.map((m) => m.month)).toEqual(["2026-12"]);
    expect(mockMonth).toHaveBeenCalledTimes(1);
    const invalid = await readWorkoutMonths(mockAccount as never, "nope");
    expect(invalid.map((m) => m.month)).toEqual(["2026-12"]);
  });

  it("each month between is read once, and the first month clamps through", async () => {
    happyReads();
    const OCT = month("2026-10", {}, null);
    mockMonth.mockImplementation(async (_a: unknown, m?: string | null) =>
      !m ? DECEMBER : m === "2026-11" ? NOVEMBER : OCT,
    );
    const months = await readWorkoutMonths(mockAccount as never, "2020-01");
    expect(months.map((m) => m.month)).toEqual([
      "2026-12",
      "2026-11",
      "2026-10",
    ]);
    expect(mockMonth).toHaveBeenCalledTimes(3);
  });

  it("streams the Workouts panel in Suspense: the months never hold up the page (RD-B-79)", async () => {
    happyReads();
    mockMonth.mockImplementation(() => new Promise(() => {}));
    // The page answers while the months are still pending.
    const tree = await pageTree({ tab: "workouts" });
    const all = elementsOf(tree);
    const suspense = all.filter((e) => e.type === Suspense);
    expect(suspense).toHaveLength(1);
    const { fallback, children } = suspense[0].props as {
      fallback: React.ReactElement;
      children: React.ReactElement;
    };
    expect(fallback.type).toBe(WorkoutsSkeleton);
    expect(children.type).toBe(YouWorkouts);
    expect(children.props).toMatchObject({
      account: mockAccount,
      through: undefined,
      todayIso: "2026-12-10",
      finishedWorkouts: 86,
    });
    // The page itself read no month; the panel does, on its own.
    expect(mockMonth).not.toHaveBeenCalled();
  });

  it("caps ?through= at eleven months back, read three at a time (RD-B-76)", async () => {
    happyReads();
    // A calendar that starts in 1900: every month has an earlier one.
    let inFlight = 0;
    let most = 0;
    const asked: (string | null | undefined)[] = [];
    mockMonth.mockImplementation(async (_a: unknown, m?: string | null) => {
      asked.push(m);
      inFlight += 1;
      most = Math.max(most, inFlight);
      await new Promise((r) => setTimeout(r, 1));
      inFlight -= 1;
      const mm = m ?? "2026-12";
      const [y, mo] = mm.split("-").map(Number);
      const prev =
        mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
      return month(mm, { [`${mm}-02`]: [{ id: `w-${mm}` }] }, prev);
    });
    const months = await readWorkoutMonths(mockAccount as never, "1900-01");
    expect(PROFILE_WORKOUT_MONTHS_MAX).toBe(12);
    expect(months).toHaveLength(12);
    expect(months[0].month).toBe("2026-12");
    expect(months[11].month).toBe("2026-01");
    expect(asked).toHaveLength(12);
    expect(asked).toContain("2026-01");
    expect(asked).not.toContain("1900-01");
    expect(most).toBeLessThanOrEqual(3);
    // On the page: twelve month sections and no Show past the cap.
    await renderPage({ tab: "workouts", through: "1900-01" });
    expect($$('[data-testid="workout-tile"]')).toHaveLength(12);
    expect(linkTo("/you?tab=workouts&through=2025-12")).toHaveLength(0);
    expect(text()).not.toMatch(/Show December 2025/);
  });

  it("cardio or an unfinished workout but nothing finished: the empty state (RD-B-81)", async () => {
    happyReads();
    mockSummary.mockResolvedValue({
      ...SUMMARY,
      counts: { workouts: 0, friends: 6, goalsReached: 0 },
      achievements: [],
      highlights: [],
    });
    const CARDIO_NOV = {
      ...month("2026-11", {}, "2026-10"),
      days: [
        {
          dateIso: "2026-11-20",
          entries: [
            {
              type: "cardio",
              id: "c1",
              cardioType: "Run",
              durationMinutes: 20,
            },
          ],
        },
      ],
    } as unknown as HistoryMonthDto;
    const OPEN_DEC = month(
      "2026-12",
      { "2026-12-08": [{ id: "w-open", state: "in_progress" }] },
      "2026-11",
    );
    mockMonth.mockImplementation(async (_a: unknown, m?: string | null) =>
      m ? CARDIO_NOV : OPEN_DEC,
    );
    await renderPage({ tab: "workouts" });
    expect(text()).toContain(PROFILE_COPY.workoutsEmpty);
    expect(text()).not.toMatch(/No workouts finished in|Show November/);
    expect(mockMonth).not.toHaveBeenCalled();
    // With the summary failed, the months decide, and say each month's line
    // rather than claim nothing was ever finished.
    mockSummary.mockRejectedValue(new Error("x"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    await renderPage({ tab: "workouts" });
    expect(text()).toContain("No workouts finished in December yet.");
    expect(text()).toContain("No workouts finished in November yet.");
    expect(text()).toContain("Show October");
    log.mockRestore();
  });

  it("an empty current month loads the previous month at once (RD-B-12)", async () => {
    happyReads();
    const EMPTY_DEC = month("2026-12", {}, "2026-11");
    mockMonth.mockImplementation(async (_a: unknown, m?: string | null) =>
      m ? NOVEMBER : EMPTY_DEC,
    );
    await renderPage({ tab: "workouts" });
    expect(text()).toContain("No workouts finished in December yet.");
    expect(text()).toContain("November · 1 workout");
  });

  it("a failed summary: no counts and no zeros, Highlights' own line, no achievements (RD-B-32)", async () => {
    happyReads();
    mockSummary.mockRejectedValue(new Error("boom"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    await renderPage();
    // One line with Retry for the one read (RD-B-82): the header's; the
    // Highlights panel says what is missing without a second Retry.
    expect($$('[data-testid="counts-failed"]')).toHaveLength(1);
    expect($$("button").filter((b) => b.textContent === "Retry")).toHaveLength(
      1,
    );
    expect(testId("highlights-failed")!.textContent).toBe(
      PROFILE_COPY.highlightsFailed,
    );
    expect(testId("achievements")).toBeNull();
    expect($$("a[aria-label$='workouts']")).toHaveLength(0);
    // An archived block leaves its workout count out rather than show 0.
    expect(text()).toContain("Oct 5 – Nov 15 · 6 weeksArchived");
    // Logged without the account, an id or the message.
    expect(log).toHaveBeenCalledWith("[o2b] read summary Error");
    log.mockRestore();
  });

  it("each other read fails on its own line", async () => {
    happyReads();
    mockLibrary.mockRejectedValue(new Error("x"));
    mockMonth.mockRejectedValue(new Error("x"));
    mockFriends.mockRejectedValue(new Error("x"));
    mockInvitations.mockRejectedValue(new Error("x"));
    mockCounts.mockRejectedValue(new Error("x"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    await renderPage();
    // The rows keep their titles, with no subtitle and no badge.
    const rows = $$("a[data-tour]").filter((a) =>
      ["you-friends", "you-shared"].includes(a.getAttribute("data-tour")!),
    );
    expect(rows.map((a) => a.textContent)).toEqual([
      "Friends",
      "Shared with me",
    ]);
    // The counts still render: the summary answered.
    expect($$("a[aria-label='86 workouts']").length).toBeGreaterThan(0);
    // Blocks and Workouts show their own lines in their panels.
    await renderPage({ tab: "blocks" });
    expect(testId("blocks-failed")!.textContent).toContain(
      PROFILE_COPY.blocksFailed,
    );
    await renderPage({ tab: "workouts" });
    expect(testId("workouts-failed")!.textContent).toContain(
      PROFILE_COPY.workoutsFailed,
    );
    log.mockRestore();
  });

  it("your own fields failing: the page's error line with Retry", async () => {
    happyReads();
    mockGetMySocial.mockRejectedValue(new Error("x"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    await renderPage();
    expect(testId("profile-failed")!.textContent).toContain(
      PROFILE_COPY.profileFailed,
    );
    expect($("h1")!.textContent).toBe("You");
    expect(linkTo("/settings")).toHaveLength(1);
    expect(testId("profile-header")).toBeNull();
    log.mockRestore();
  });

  it("a new account (design §6.11): zeros, the empty lines, no achievements", async () => {
    happyReads();
    mockGetMySocial.mockResolvedValue({
      ...ME,
      username: "riley_lifts",
      displayName: "Riley",
      bio: null,
      discoverable: true,
    });
    mockSummary.mockResolvedValue({
      counts: { workouts: 0, friends: 0, goalsReached: 0 },
      achievements: [],
      blockWorkouts: {},
      highlights: [],
    });
    mockLibrary.mockResolvedValue({ active: null, drafts: [], previous: [] });
    mockFriends.mockResolvedValue({
      friends: [],
      incoming: [],
      outgoing: [],
      blocked: [],
    });
    mockInvitations.mockResolvedValue({ incoming: [], outgoing: [] });
    mockCounts.mockResolvedValue({
      incomingRequests: 0,
      pendingInvitations: 0,
    });
    mockMonth.mockResolvedValue(month("2026-12", {}, null));
    await renderPage();
    // Nothing finished, so the Workouts panel reads no month (RD-B-81).
    expect(mockMonth).not.toHaveBeenCalled();
    expect($$("a[aria-label='0 workouts']").length).toBeGreaterThan(0);
    expect(text()).toContain(PROFILE_COPY.highlightsEmpty);
    expect(testId("achievements")).toBeNull();
    expect(testId("highlights-blocks")).toBeNull();
    expect(text()).toContain("FriendsNo requests waiting");
    expect(text()).toContain(PROFILE_COPY.noRequestsSentence);
    await renderPage({ tab: "blocks" });
    expect(text()).toContain(PROFILE_COPY.blocksEmpty);
    await renderPage({ tab: "workouts" });
    expect(text()).toContain(PROFILE_COPY.workoutsEmpty);
  });

  it("a username-less account (design §6.11)", async () => {
    happyReads();
    mockGetMySocial.mockResolvedValue({
      ...ME,
      username: null,
      displayName: null,
    });
    await renderPage();
    expect(testId("profile-handle")!.textContent).toBe("You");
    expect($("h1")!.textContent).toBe(PROFILE_COPY.noUsernameName);
    expect(linkTo("/settings/account")[0].textContent).toBe(
      PROFILE_COPY.chooseUsername,
    );
  });
});
