/**
 * Pitch 27 design §15 (spec §10 "Mobile"): sharing on the iPhone. M1 creates
 * the link and hands it to the system share sheet; M3 shows only what the
 * server's preview holds, with one explicit action per kind; M4a never offers
 * an occupied day and sends one key per intent; M4b opens the prepared
 * workout, and names a workout in progress with Resume first; the code entry
 * parses any pasted link; a link opened signed out is kept until sign-in.
 */
import { Alert, Share } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { SharePreviewDto } from "@overload/shared/contracts/sharing";
import { ApiError } from "../src/api/errors";
import { ShareWorkoutScreen } from "../src/sharing/ShareWorkoutScreen";
import { SharedWorkoutScreen } from "../src/sharing/SharedWorkoutScreen";
import { AddSharedScreen } from "../src/sharing/AddSharedScreen";
import { RecordSharedScreen } from "../src/sharing/RecordSharedScreen";
import { OpenShareScreen } from "../src/sharing/OpenShareScreen";
import {
  recordDateOptions,
  rememberPendingShare,
  takePendingShare,
} from "../src/sharing/share-model";
import { Providers } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => ({
  Stack: {
    Screen: ({
      options,
    }: {
      options?: {
        headerLeft?: () => React.ReactNode;
        headerRight?: () => React.ReactNode;
        // headerActions (src/ui/stackOptions.ts): one custom item a side.
        unstable_headerLeftItems?: (
          p: object,
        ) => { element?: React.ReactNode }[];
        unstable_headerRightItems?: (
          p: object,
        ) => { element?: React.ReactNode }[];
      };
    }) => (
      <>
        {options?.headerLeft?.()}
        {options?.headerRight?.()}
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

type Call = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
};
function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(async (path: string, opts: Call = {}) => {
    const key = `${opts.method ?? "GET"} ${path}`;
    const r = routes[key];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return typeof r === "function" ? (r as (o: Call) => unknown)(opts) : r;
  });
}

const CODE = "7K3QMZ8DXW2P4RTB9HJC";
const share = {
  id: "s1",
  kind: "structure" as const,
  title: "Wing-It workout",
  code: CODE,
  url: `https://staging.example.app/share/${CODE}`,
  exerciseCount: 2,
  expiresAt: "2026-12-28T00:00:00.000Z",
  createdAt: "2026-11-28T00:00:00.000Z",
};

const templatePreview: SharePreviewDto = {
  status: "live",
  kind: "template",
  title: "Push Day 1",
  version: "0123456789abcdef",
  isOwn: false,
  exercises: [
    {
      position: 1,
      name: "Barbell Bench Press",
      primaryMuscle: "chest",
      equipmentType: "barbell",
      custom: false,
      sets: 3,
      repRange: { min: 6, max: 8 },
      available: true,
    },
    {
      position: 2,
      name: "Cable Fly",
      primaryMuscle: "chest",
      equipmentType: "cable",
      custom: true,
      sets: 2,
      repRange: { min: 12, max: 15 },
      available: true,
    },
  ],
  options: {
    blocks: [
      {
        id: "b1",
        name: "Hypertrophy Block 3",
        status: "active",
        days: [1, 2, 3, 4, 5, 6, 7].map((d) => ({
          dayOfWeek: d,
          occupiedBy: d === 1 ? "Upper" : null,
        })),
      },
    ],
    gyms: [],
    today: "2026-11-28",
    earliestDate: "2026-11-14",
  },
};

const structurePreview: SharePreviewDto = {
  ...templatePreview,
  kind: "structure",
  title: "Wing-It workout",
  exercises: templatePreview.exercises.map((e) => ({ ...e, repRange: null })),
  options: {
    blocks: [],
    gyms: [{ id: "g1", name: "Downtown Gym" }],
    today: "2026-11-28",
    earliestDate: "2026-11-14",
  },
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("M1 Share workout", () => {
  it("creates the link on open and hands it to the share sheet", async () => {
    serve({ "POST /shares": { share } });
    const spy = jest
      .spyOn(Share, "share")
      .mockResolvedValue({ action: "sharedAction" } as never);
    await render(
      <Providers>
        <ShareWorkoutScreen kind="structure" id="ls1" />
      </Providers>,
    );
    expect(await screen.findByText("7K3Q-MZ8D-XW2P-4RTB-9HJC")).toBeTruthy();
    expect(mockApi.request).toHaveBeenCalledWith("/shares", {
      method: "POST",
      body: { kind: "structure", loggedSessionId: "ls1" },
    });
    expect(
      screen.getByText(/Your weights, reps, and RIR aren't shared\./),
    ).toBeTruthy();
    // Pitch 27B (RD-35): Share via…, the intro, link, and code on their own lines.
    await fireEvent.press(screen.getByText("Share via…"));
    await waitFor(() => expect(spy).toHaveBeenCalled());
    expect(spy.mock.calls[0][0]).toEqual({
      message: `Here's a workout from Overload:\n\n${share.url}\n\nCode: 7K3Q-MZ8D-XW2P-4RTB-9HJC`,
    });
  });

  it("asks before it stops sharing", async () => {
    serve({
      "POST /shares": { share },
      "DELETE /shares/s1": { share: { id: "s1", revoked: true } },
    });
    const alert = jest.spyOn(Alert, "alert");
    await render(
      <Providers>
        <ShareWorkoutScreen kind="structure" id="ls1" />
      </Providers>,
    );
    await fireEvent.press(await screen.findByText("Stop sharing"));
    expect(alert.mock.calls[0][0]).toBe("Stop sharing this link?");
    const buttons = alert.mock.calls[0][2] as {
      text: string;
      onPress?: () => void;
    }[];
    buttons.find((b) => b.text === "Stop sharing")!.onPress!();
    expect(await screen.findByText(/This link no longer works/)).toBeTruthy();
  });
});

describe("M3 Shared workout", () => {
  it("shows the snapshot with the template action and writes nothing", async () => {
    serve({ [`GET /shared/${CODE}`]: templatePreview });
    await render(
      <Providers>
        <SharedWorkoutScreen code={CODE} />
      </Providers>,
    );
    expect(await screen.findByText("Push Day 1")).toBeTruthy();
    expect(screen.getByText("Template")).toBeTruthy();
    expect(screen.getByText("3 × 6–8")).toBeTruthy();
    expect(screen.queryByText("Record my workout")).toBeNull();
    await fireEvent.press(screen.getByText("Add to my plan"));
    expect(mockRouter.push).toHaveBeenCalledWith(`/share/${CODE}/plan`);
    expect(
      mockApi.request.mock.calls.every(
        ([, o]) => !o?.method || o.method === "GET",
      ),
    ).toBe(true);
  });

  it("says plainly when a link isn't valid or is no longer available", async () => {
    serve({});
    const { unmount } = await render(
      <Providers>
        <SharedWorkoutScreen code={CODE} />
      </Providers>,
    );
    expect(
      await screen.findByText("This link isn't valid. Check the link or code."),
    ).toBeTruthy();
    await unmount();
    serve({ [`GET /shared/${CODE}`]: { status: "unavailable" } });
    await render(
      <Providers>
        <SharedWorkoutScreen code={CODE} />
      </Providers>,
    );
    expect(
      await screen.findByText("This shared workout is no longer available."),
    ).toBeTruthy();
  });
});

describe("M4a Add to my plan", () => {
  it("defaults to off the schedule, never offers an occupied day, and sends a key", async () => {
    const posted: Call[] = [];
    serve({
      [`GET /shared/${CODE}`]: templatePreview,
      [`POST /shared/${CODE}/plan`]: (o: Call) => {
        posted.push(o);
        return { mesocycleId: "b1", sessionId: "s9", createdMesocycle: false };
      },
    });
    await render(
      <Providers>
        <AddSharedScreen code={CODE} />
      </Providers>,
    );
    expect(await screen.findByText("Has Upper")).toBeTruthy();
    await fireEvent.press(screen.getByText("Monday"));
    await fireEvent.press(screen.getAllByText("Add to my plan").at(-1)!);
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0].body).toEqual({
      version: "0123456789abcdef",
      mesocycleId: "b1",
      dayOfWeek: null,
    });
    expect(posted[0].headers?.["Idempotency-Key"]).toMatch(/^ovl-/);
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith(
        "/plan/session/s9?mesocycleId=b1",
      ),
    );
  });
});

describe("M4b Record my workout", () => {
  it("opens the prepared workout on the chosen date and gym", async () => {
    const posted: Call[] = [];
    serve({
      [`GET /shared/${CODE}`]: structurePreview,
      "GET /gyms": {
        gyms: [{ id: "g1", name: "Downtown Gym", address: null }],
      },
      [`POST /shared/${CODE}/workout`]: (o: Call) => {
        posted.push(o);
        return { loggedSessionId: "ls9" };
      },
    });
    await render(
      <Providers>
        <RecordSharedScreen code={CODE} />
      </Providers>,
    );
    expect(await screen.findByText(/starts empty/)).toBeTruthy();
    await fireEvent.press(await screen.findByText("Yesterday, Nov 27"));
    await fireEvent.press(screen.getAllByText("Record my workout").at(-1)!);
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0].body).toEqual({
      version: "0123456789abcdef",
      date: "2026-11-27",
      gymId: "g1",
    });
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/workout/ls9"),
    );
  });

  it("names a workout in progress with Resume first", async () => {
    serve({
      [`GET /shared/${CODE}`]: structurePreview,
      "GET /gyms": {
        gyms: [{ id: "g1", name: "Downtown Gym", address: null }],
      },
      [`POST /shared/${CODE}/workout`]: new ApiError(
        "conflict",
        "Finish Pull Day 1 first.",
        409,
        {
          loggedSessionId: "ls1",
          sessionName: "Pull Day 1",
        },
      ),
    });
    const alert = jest.spyOn(Alert, "alert");
    await render(
      <Providers>
        <RecordSharedScreen code={CODE} />
      </Providers>,
    );
    await fireEvent.press(
      (await screen.findAllByText("Record my workout")).at(-1)!,
    );
    await waitFor(() => expect(alert).toHaveBeenCalled());
    const buttons = alert.mock.calls[0][2] as {
      text: string;
      onPress?: () => void;
    }[];
    expect(buttons[0].text).toBe("Resume Pull Day 1");
  });
});

describe("import screens without a live preview (review #2)", () => {
  it("say the share is no longer available instead of loading forever", async () => {
    serve({
      [`GET /shared/${CODE}`]: { status: "unavailable" },
      "GET /gyms": { gyms: [] },
    });
    const { unmount } = await render(
      <Providers>
        <AddSharedScreen code={CODE} />
      </Providers>,
    );
    expect(
      await screen.findByText("This shared workout is no longer available."),
    ).toBeTruthy();
    await unmount();
    await render(
      <Providers>
        <RecordSharedScreen code={CODE} />
      </Providers>,
    );
    expect(
      await screen.findByText("This shared workout is no longer available."),
    ).toBeTruthy();
  });
});

describe("Open a shared workout and links opened signed out", () => {
  it("parses a pasted web link and refuses junk", async () => {
    await render(
      <Providers>
        <OpenShareScreen />
      </Providers>,
    );
    const field = screen.getByLabelText("Link or code");
    await fireEvent.changeText(field, "nope");
    await fireEvent.press(screen.getByText("Open"));
    expect(
      screen.getByText("Enter a share link or a 20-character code."),
    ).toBeTruthy();
    await fireEvent.changeText(
      field,
      `https://www.overloadtraining.app/share/${CODE.toLowerCase()}`,
    );
    await fireEvent.press(screen.getByText("Open"));
    expect(mockRouter.push).toHaveBeenCalledWith(`/share/${CODE}`);
  });

  it("keeps a share link opened signed out, once, and ignores other links", () => {
    expect(rememberPendingShare("overload-dev://today")).toBe(false);
    expect(takePendingShare()).toBeNull();
    expect(rememberPendingShare(`overload-dev://share/${CODE}`)).toBe(true);
    expect(takePendingShare()).toBe(CODE);
    expect(takePendingShare()).toBeNull();
  });

  it("offers today back to the earliest allowed day", () => {
    const days = recordDateOptions("2026-11-28", "2026-11-14");
    expect(days).toHaveLength(15);
    expect(days[0]).toEqual({ iso: "2026-11-28", label: "Today, Nov 28" });
    expect(days[1].label).toBe("Yesterday, Nov 27");
    expect(days[2].label).toBe("Thu, Nov 26");
    expect(days.at(-1)!.iso).toBe("2026-11-14");
  });
});
