/**
 * Pitch 28 design §15 (spec §7.2, §14.7): progress cards on the iPhone.
 * M1 offers a card only on a reached goal and a finished workout with saved
 * sets; M2 picks one set; M3 draws the card with the SHARED renderer in a web
 * view, keeps identity off by default, re-reads the source before every
 * share, writes one temporary file, hands it to the share sheet without
 * "Save Image", and deletes it however the sheet ends. The photo is picked
 * without EXIF, resized, re-encoded, and its files deleted at once.
 */
import vm from "node:vm";
import { ActionSheetIOS, Linking, Share } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type {
  GoalCardSourceDto,
  SetCardSourceDto,
  WorkoutCardSetsDto,
} from "@overload/shared/contracts/cards";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  CARD_DEFAULT_SELECTION,
  cardLines,
  cardSummary,
} from "@overload/shared/cards/content";
import { CARD_RENDERER_SOURCE } from "@overload/shared/cards/render-source.generated";
import type { LoggedWorkoutDetailViewDto } from "@overload/shared/contracts/views";
import { ApiError } from "../src/api/errors";
import {
  CARD_BRIDGE_SOURCE,
  allowCardNavigation,
  cardHtml,
  deliverScript,
  parseReply,
} from "../src/cards/bridge";
import {
  CardWriteFailed,
  SAVE_TO_CAMERA_ROLL,
  canSaveToPhotos,
  shareCardFile,
  shareCardImage,
} from "../src/cards/card-share";
import { pickCardMedia, videoFrom } from "../src/cards/card-media";
import {
  CardVideoCancelled,
  CardVideoFailed,
  cardMediaSupport,
  exportCardVideo,
} from "../src/cards/card-video";
import { composerCardSize, progressCardHref } from "../src/cards/card-model";
import { CARD_CANVAS_TIMING } from "../src/cards/CardCanvas";
import { focusManager, type QueryClient } from "@tanstack/react-query";
import {
  ProgressCardScreen,
  loadCardMediaPicker,
  type CardMediaKit,
} from "../src/cards/ProgressCardScreen";
import { EditSetScreen } from "../src/workout/EditSetScreen";
import { GoalScreen } from "../src/goals/GoalScreen";
import { LoggedWorkoutScreen } from "../src/history/LoggedWorkoutScreen";
import { haptic } from "../src/ui/haptics";
import { Providers } from "./harness";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator } from "expo-image-manipulator";

// ---------------------------------------------------------------- mocks

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/config/env", () => ({
  ENV: { ok: true, config: { apiOrigin: "https://staging.test" } },
  APP_VERSION: "0.1.0",
  webOrigin: () => "https://staging.test",
}));
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
/** The latest Stack.Screen options (R3: the sheet's swipe-to-dismiss). */
const mockScreen: { options: Record<string, unknown> | null } = {
  options: null,
};
jest.mock("expo-router", () => ({
  Stack: {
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
        {void (mockScreen.options = options as Record<string, unknown>)}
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
jest.mock("../src/ui/haptics", () => ({
  haptic: {
    light: jest.fn(),
    success: jest.fn(),
    warning: jest.fn(),
    selection: jest.fn(),
  },
}));
jest.mock("../src/cards/card-assets", () => ({
  loadCardAssets: async () => ({
    fonts: { "400": "Zm9udA==", "500": null, "600": null },
    mark: "bWFyaw==",
  }),
}));
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  getMediaLibraryPermissionsAsync: jest.fn(),
}));
/** The R1 native video module; null is a build without it (RD-34). */
type MockVideoModule = {
  exportVideo: jest.Mock;
  cancel: jest.Mock;
  cameraAvailable: jest.Mock;
  addListener: jest.Mock;
  emit: (progress: number) => void;
};
let mockVideoModule: MockVideoModule | null = null;
jest.mock("../modules/overload-card-video", () => ({
  ...jest.requireActual("../modules/overload-card-video"),
  cardVideoModule: () => mockVideoModule,
}));
/** expo-video: the preview layer records what it was given. */
const mockVideoLayer: {
  uri: string | null;
  still: boolean | null;
  placement: unknown;
} = {
  uri: null,
  still: null,
  placement: null,
};
jest.mock("../src/cards/CardVideoLayer", () => ({
  CardVideoLayer: (p: { uri: string; still: boolean; placement?: unknown }) => {
    mockVideoLayer.uri = p.uri;
    mockVideoLayer.still = p.still;
    mockVideoLayer.placement = p.placement ?? null;
    return null;
  },
}));
jest.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: "jpeg" },
}));

/** Everything the file layer did, in order. */
const mockFs: string[] = [];
let mockWriteFails = false;
jest.mock("expo-file-system", () => {
  const join = (base: { uri: string } | string, name?: string) => {
    const root = typeof base === "string" ? base : base.uri;
    return name === undefined ? root : `${root}/${name}`;
  };
  class Directory {
    uri: string;
    constructor(base: { uri: string } | string, name: string) {
      this.uri = join(base, name);
    }
    get exists() {
      return true;
    }
    create() {
      mockFs.push(`mkdir ${this.uri}`);
    }
    delete() {
      mockFs.push(`rmdir ${this.uri}`);
    }
  }
  class File {
    uri: string;
    exists = true;
    constructor(base: { uri: string } | string, name?: string) {
      this.uri = join(base, name);
    }
    create() {
      mockFs.push(`create ${this.uri}`);
    }
    async write(content: string, options?: { encoding?: string }) {
      if (mockWriteFails) throw new Error("ENOSPC");
      mockFs.push(`write ${this.uri} ${options?.encoding} ${content}`);
    }
    delete() {
      mockFs.push(`delete ${this.uri}`);
    }
  }
  return { Directory, File, Paths: { cache: { uri: "file:///cache" } } };
});

/**
 * The web view: records every request the app injects and answers it the
 * way the page's bridge does (a failure can be forced per request type).
 */
type Request = { type: string; id: number; [k: string]: unknown };
const mockWeb = {
  requests: [] as Request[],
  fail: new Set<string>(),
  /** Request types the page leaves unanswered (a page about to be killed). */
  hold: new Set<string>(),
  props: null as null | Record<string, unknown>,
  /** Deliver a message from the page, as if it had posted it. */
  emit: (_m: object): void => undefined,
};
jest.mock("react-native-webview", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } =
    jest.requireActual<typeof import("react-native")>("react-native");
  type MockWebViewProps = {
    onMessage: (e: { nativeEvent: { data: string } }) => void;
    testID?: string;
  };
  const WebView = React.forwardRef<unknown, MockWebViewProps>(
    function WebView(props, ref) {
      const latest = React.useRef(props);
      latest.current = props;
      mockWeb.props = props as Record<string, unknown>;
      const say = (m: object) =>
        setTimeout(
          () =>
            latest.current.onMessage({
              nativeEvent: { data: JSON.stringify(m) },
            }),
          0,
        );
      mockWeb.emit = say;
      React.useImperativeHandle(ref, () => ({
        injectJavaScript(script: string) {
          const m = JSON.parse(
            script.slice(script.indexOf("(") + 1, script.lastIndexOf(")")),
          ) as Request;
          mockWeb.requests.push(m);
          if (mockWeb.hold.has(m.type)) return;
          if (mockWeb.fail.has(m.type)) {
            say({ type: "failed", id: m.id, stage: m.type });
          } else if (m.type === "export") {
            say({ type: "exported", id: m.id, base64: `IMG(${m.mime})` });
          } else if (m.type === "snapshots") {
            say({
              type: "snapshots",
              id: m.id,
              images: (m.templates as string[]).map((t) => `SNAP(${t})`),
            });
          } else {
            say({ type: "done", id: m.id });
          }
        },
        reload() {},
      }));
      React.useEffect(() => {
        say({ type: "ready" });
      }, []);
      return <View testID={props.testID} />;
    },
  );
  return { WebView };
});

type Call = { method?: string };
function serve(routes: Record<string, unknown>) {
  mockApi.request.mockImplementation(async (path: string, opts: Call = {}) => {
    const key = `${opts.method ?? "GET"} ${path}`;
    const r = routes[key];
    if (r === undefined) throw new ApiError("not_found", "nope", 404);
    if (r instanceof Error) throw r;
    return typeof r === "function" ? (r as () => unknown)() : r;
  });
}

let shareSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockFs.length = 0;
  mockWriteFails = false;
  mockWeb.requests = [];
  mockWeb.fail.clear();
  mockWeb.hold.clear();
  mockVideoModule = null;
  mockVideoLayer.uri = null;
  mockVideoLayer.still = null;
  mockVideoLayer.placement = null;
  CARD_CANVAS_TIMING.replyTimeoutMs = 15_000;
  shareSpy = jest.spyOn(Share, "share").mockImplementation(async (c) => {
    mockFs.push(`share ${(c as { url: string }).url}`);
    return { action: Share.sharedAction, activityType: undefined };
  });
});

// ---------------------------------------------------------------- fixtures

const GOAL: GoalCardSourceDto = {
  kind: "goal",
  goalId: "goal-1",
  exerciseName: "Barbell Bench Press",
  targetWeightLbs: 315,
  targetReps: 1,
  achieved: { weightLbs: 320, reps: 1 },
  reachedOnIso: "2026-11-29",
  identity: { displayName: "Troy R", username: "troy" },
};

const SET: SetCardSourceDto = {
  kind: "set",
  loggedSetId: "set-2",
  loggedSessionId: "ls-1",
  exerciseName: "Barbell Squat",
  weightLbs: 225,
  reps: 5,
  performedOnIso: "2026-11-27",
  identity: { displayName: null, username: null },
};

const WORKOUT: WorkoutCardSetsDto = {
  loggedSessionId: "ls-1",
  title: "Lower",
  dateIso: "2026-11-27",
  exercises: [
    {
      loggedExerciseId: "le-1",
      exerciseName: "Barbell Squat",
      sets: [
        { loggedSetId: "set-1", setNumber: 1, weightLbs: 225, reps: 5 },
        { loggedSetId: "set-2", setNumber: 2, weightLbs: 225, reps: 5 },
      ],
    },
    {
      loggedExerciseId: "le-2",
      exerciseName: "Pullup",
      sets: [{ loggedSetId: "set-3", setNumber: 1, weightLbs: null, reps: 12 }],
    },
  ],
  identity: { displayName: null, username: null },
} as WorkoutCardSetsDto;

const requestsOf = (type: string) =>
  mockWeb.requests.filter((r) => r.type === type);

/** A build without the pickers (RD-34). */
const NO_MEDIA: Partial<CardMediaKit> = {
  support: { photo: false, camera: false, video: false },
  pick: null,
};
const ALL_MEDIA = {
  photo: true,
  camera: true,
  video: true,
  videoFraming: true,
};
/** A kit with this picker, on a build with (or without) the R1 module. */
function withPicker(
  pick: CardMediaKit["pick"],
  support: CardMediaKit["support"] = ALL_MEDIA,
  extra: Partial<CardMediaKit> = {},
): Partial<CardMediaKit> {
  return { support, pick, ...extra };
}

async function openGoalComposer(
  extra: Record<string, unknown> = {},
  media: Partial<CardMediaKit> = NO_MEDIA,
) {
  serve({ "GET /cards/goals/goal-1": GOAL, ...extra });
  await render(
    <Providers>
      <ProgressCardScreen kind="goal" id="goal-1" media={media} />
    </Providers>,
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: CARD_COPY.share }),
    ).not.toBeDisabled(),
  );
}

// ---------------------------------------------------------------- M1

describe("M1 entry points (R1: icons, design §16.2)", () => {
  const archived = (outcome: "completed" | "manual") => ({
    kind: "archived",
    goalId: "goal-1",
    exerciseId: "ex-bench",
    exerciseName: "Barbell Bench Press",
    exerciseArchived: false,
    scopeGymId: null,
    scopeLabel: "All gyms",
    targetWeightLbs: 315,
    targetReps: 1,
    targetLabel: "315 × 1",
    createdAtIso: "2026-10-01T00:00:00.000Z",
    createdLabel: "Oct 1, 2026",
    outcome,
    archivedAtIso: "2026-11-29T15:00:00.000Z",
    archivedLabel: "Nov 29, 2026",
    unacknowledged: false,
    alreadyReached: false,
    newGoalHref: null,
  });

  it("a reached goal has a header share icon, which opens the goal card", async () => {
    serve({ "GET /goals/goal-1": archived("completed") });
    await render(
      <Providers>
        <GoalScreen goalId="goal-1" />
      </Providers>,
    );
    const button = await screen.findByRole("button", {
      name: CARD_COPY.shareAchievement,
    });
    expect(button.props.accessibilityHint).toBe(CARD_COPY.shareAchievementHint);
    await fireEvent.press(button);
    expect(mockRouter.push).toHaveBeenCalledWith(
      "/progress-card?kind=goal&id=goal-1",
    );
  });

  it("a manually archived goal offers no card", async () => {
    serve({ "GET /goals/goal-1": archived("manual") });
    await render(
      <Providers>
        <GoalScreen goalId="goal-1" />
      </Providers>,
    );
    await screen.findByText("Set Oct 1, 2026");
    expect(
      screen.queryByRole("button", { name: CARD_COPY.shareAchievement }),
    ).toBeNull();
  });

  const workout = (
    finished: boolean,
    withSets: boolean,
  ): LoggedWorkoutDetailViewDto =>
    ({
      detail: {
        loggedSessionId: "ls-1",
        sessionName: "Lower",
        dateIso: "2026-11-27",
        dateLabel: "Fri, Nov 27",
        gymName: "Old Gym",
        finished,
        exercises: [
          {
            loggedExerciseId: "le-1",
            exerciseId: "e1",
            historyHref: "",
            performedName: "Barbell Squat",
            plannedName: "Barbell Squat",
            swapped: false,
            archived: false,
            skipped: !withSets,
            requiresExternalWeight: true,
            plannedSets: 2,
            sets: withSets
              ? [
                  {
                    loggedSetId: "set-1",
                    setNumber: 1,
                    weightLbs: 225,
                    reps: 5,
                    rir: null,
                    extra: false,
                  },
                ]
              : [],
          },
        ],
      },
      summary: null,
      goals: [],
    }) as unknown as LoggedWorkoutDetailViewDto;

  it.each([
    [true, true, true],
    [false, true, false],
    [true, false, false],
  ])(
    "finished %s with sets %s → the share icon shown %s",
    async (finished, withSets, shown) => {
      mockApi.request.mockImplementation(async (raw: string) => {
        const path = raw.replace(/\?fields=core$/, "");
        if (path === "/history/ls-1") return workout(finished, withSets);
        if (path === "/workouts/ls-1")
          return { workout: { status: "complete" }, progression: [] };
        throw new ApiError("not_found", "nope", 404);
      });
      const sheet = jest
        .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
        .mockImplementation(() => undefined);
      await render(
        <Providers>
          <LoggedWorkoutScreen loggedSessionId="ls-1" inProgress={false} />
        </Providers>,
      );
      await screen.findByText(/Old Gym/);
      // The two large R0 buttons are gone in every case.
      expect(
        screen.queryByRole("button", { name: CARD_COPY.shareSet }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: CARD_COPY.menuStructure }),
      ).toBeNull();
      const icon = screen.queryByRole("button", { name: CARD_COPY.shareIcon });
      if (!shown) {
        expect(icon).toBeNull();
        return;
      }
      expect(icon!.props.accessibilityHint).toBe(CARD_COPY.shareIconHint);
      await fireEvent.press(icon!);
      const [options, choose] = sheet.mock.calls[0];
      expect(options.options).toEqual([
        CARD_COPY.menuStructure,
        CARD_COPY.menuSetCard,
        "Cancel",
      ]);
      expect(options.cancelButtonIndex).toBe(2);
      choose(1);
      expect(mockRouter.push).toHaveBeenLastCalledWith(
        "/progress-card?kind=workout&id=ls-1",
      );
      choose(0);
      expect(mockRouter.push).toHaveBeenLastCalledWith(
        expect.stringMatching(/^\/share-workout\?.*structure.*ls-1/),
      );
      choose(2);
      expect(mockRouter.push).toHaveBeenCalledTimes(2);
      sheet.mockRestore();
    },
  );

  it("hrefs and the composer's card size", () => {
    expect(progressCardHref("workout", "a/b")).toBe(
      "/progress-card?kind=workout&id=a%2Fb",
    );
    expect(progressCardHref("set", "set-2")).toBe(
      "/progress-card?kind=set&id=set-2",
    );
    // About half an iPhone's height, 9:16.
    expect(composerCardSize({ height: 852 }, 361)).toEqual({
      width: 240,
      height: 426,
    });
    // Never wider than 80 % of the page.
    expect(composerCardSize({ height: 2000 }, 361).width).toBeLessThanOrEqual(
      289,
    );
    // A large text size shrinks the card so Share stays reachable.
    expect(
      composerCardSize({ height: 852, fontScale: 1.6 }, 361).height,
    ).toBeLessThan(426);
  });
});

// ---------------------------------------------------------------- bridge

describe("the web view page and its bridge", () => {
  /** Run the real page scripts against a recording canvas. */
  function page() {
    const posts: Record<string, unknown>[] = [];
    const texts: string[] = [];
    const ctx = {
      fillStyle: "",
      font: "",
      textAlign: "left",
      textBaseline: "alphabetic",
      fillRect() {},
      clearRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      arcTo() {},
      closePath() {},
      fill() {},
      fillText(t: string) {
        texts.push(t);
      },
      measureText: (t: string) => ({ width: t.length * 20 }),
      drawImage() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      save() {},
      restore() {},
    };
    const canvas = {
      getContext: () => ctx,
      toDataURL: (mime: string) => `data:${mime};base64,QUJD`,
    };
    class Image {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        setTimeout(() => this.onload?.(), 0);
      }
    }
    const context: Record<string, unknown> = {
      document: {
        getElementById: () => canvas,
        // Offscreen canvases for the carousel's snapshots.
        createElement: () => ({
          width: 0,
          height: 0,
          getContext: () => ctx,
          toDataURL: (mime: string) => `data:${mime};base64,U05BUA==`,
        }),
        fonts: { add() {} },
      },
      Image,
      Promise,
      JSON,
      String,
      setTimeout,
      ReactNativeWebView: {
        postMessage: (s: string) => posts.push(JSON.parse(s)),
      },
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(CARD_RENDERER_SOURCE, context);
    vm.runInContext(CARD_BRIDGE_SOURCE, context);
    const send = (m: object) =>
      (context.__overloadReceive as (m: object) => void)(m);
    return { posts, texts, send };
  }

  const settle = () => new Promise((r) => setTimeout(r, 10));

  it("says ready, then answers init, draw, and export in order", async () => {
    const p = page();
    expect(p.posts).toEqual([{ type: "ready" }]);
    const lines = cardLines(GOAL, CARD_DEFAULT_SELECTION);
    p.send({
      type: "init",
      id: 1,
      fonts: { "400": null, "500": null, "600": null },
      mark: "bWFyaw==",
    });
    p.send({ type: "photo", id: 2, base64: null });
    p.send({
      type: "draw",
      id: 3,
      lines,
      design: { template: "classic", background: "dark" },
    });
    p.send({ type: "export", id: 4, mime: "image/png" });
    await settle();
    expect(p.posts.slice(1)).toEqual([
      { type: "done", id: 1 },
      { type: "done", id: 2 },
      { type: "done", id: 3 },
      { type: "exported", id: 4, base64: "QUJD" },
    ]);
    // The shared renderer drew the card's own lines, and only them.
    expect(p.texts).toContain(lines.result);
    expect(p.texts).toContain(lines.eyebrow);
  });

  it("a failed step answers failed and the next request still runs", async () => {
    const p = page();
    p.send({
      type: "draw",
      id: 1,
      lines: null,
      design: { template: "classic", background: "dark" },
    });
    p.send({ type: "export", id: 2, mime: "image/jpeg", quality: 0.92 });
    await settle();
    expect(p.posts.slice(1)).toEqual([
      { type: "failed", id: 1, stage: "draw" },
      { type: "exported", id: 2, base64: "QUJD" },
    ]);
  });

  it("snapshots draws every template, small, as JPEGs (R1, RD-37)", async () => {
    const p = page();
    const lines = cardLines(SET, CARD_DEFAULT_SELECTION);
    p.send({
      type: "snapshots",
      id: 1,
      lines,
      background: "video",
      templates: ["classic", "spotlight", "panel"],
      width: 480,
      height: 852,
    });
    await settle();
    expect(p.posts.slice(1)).toEqual([
      {
        type: "snapshots",
        id: 1,
        images: ["U05BUA==", "U05BUA==", "U05BUA=="],
      },
    ]);
    // Each template drew the card's lines and the lockup's word.
    expect(p.texts.filter((t) => t === "Overload")).toHaveLength(3);
    expect(
      parseReply(JSON.stringify({ type: "snapshots", id: 1, images: ["a"] })),
    ).toEqual({ type: "snapshots", id: 1, images: ["a"] });
    expect(
      parseReply(JSON.stringify({ type: "snapshots", id: 1, images: [1] })),
    ).toBeNull();
  });

  it("the page loads nothing from the network and allows no navigation", () => {
    const html = cardHtml();
    expect(html).toContain(CARD_RENDERER_SOURCE);
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/<(img|link|iframe)\b/i);
    expect(allowCardNavigation("about:blank")).toBe(true);
    expect(allowCardNavigation("https://example.com")).toBe(false);
    expect(allowCardNavigation("file:///etc/hosts")).toBe(false);
  });

  it("delivers JSON and accepts only well-formed replies", () => {
    expect(deliverScript(7, { type: "photo", base64: null })).toBe(
      'window.__overloadReceive({"type":"photo","base64":null,"id":7});true;',
    );
    expect(parseReply('{"type":"ready"}')).toEqual({ type: "ready" });
    expect(parseReply('{"type":"done","id":2}')).toEqual({
      type: "done",
      id: 2,
    });
    expect(parseReply('{"type":"exported","id":2}')).toBeNull();
    expect(parseReply('{"type":"done"}')).toBeNull();
    expect(parseReply("not json")).toBeNull();
  });
});

// ---------------------------------------------------------------- share

describe("sharing the image file", () => {
  it("writes, shares without Save Image, then deletes", async () => {
    const outcome = await shareCardImage(
      "QUJD",
      "overload-goal-2026-11-29.png",
    );
    expect(outcome).toBe("shared");
    const file = "file:///cache/progress-cards/overload-goal-2026-11-29.png";
    expect(mockFs).toEqual([
      "rmdir file:///cache/progress-cards",
      "mkdir file:///cache/progress-cards",
      `create ${file}`,
      `write ${file} base64 QUJD`,
      `share ${file}`,
      "rmdir file:///cache/progress-cards",
    ]);
    expect(shareSpy).toHaveBeenCalledWith(
      { url: file },
      { excludedActivityTypes: [SAVE_TO_CAMERA_ROLL] },
    );
  });

  it("a dismissed sheet is not an error, and the file is still deleted", async () => {
    shareSpy.mockResolvedValueOnce({ action: Share.dismissedAction });
    await expect(shareCardImage("QUJD", "x.png")).resolves.toBe("dismissed");
    expect(mockFs.at(-1)).toBe("rmdir file:///cache/progress-cards");
  });

  it("a sheet that fails still deletes the file", async () => {
    shareSpy.mockRejectedValueOnce(new Error("no sheet"));
    await expect(shareCardImage("QUJD", "x.png")).rejects.toThrow("no sheet");
    expect(mockFs.at(-1)).toBe("rmdir file:///cache/progress-cards");
  });

  it("a failed write shares nothing", async () => {
    mockWriteFails = true;
    await expect(shareCardImage("QUJD", "x.png")).rejects.toBeInstanceOf(
      CardWriteFailed,
    );
    expect(shareSpy).not.toHaveBeenCalled();
    expect(mockFs.at(-1)).toBe("rmdir file:///cache/progress-cards");
  });
});

// ---------------------------------------------------------------- photo

describe("the card's photo or video (card-media, RD-30, RD-40)", () => {
  const library = ImagePicker.launchImageLibraryAsync as jest.Mock;
  const camera = ImagePicker.launchCameraAsync as jest.Mock;
  const cameraPermission =
    ImagePicker.requestCameraPermissionsAsync as jest.Mock;
  const manipulate = ImageManipulator.manipulate as jest.Mock;

  function manipulator(base64: string | undefined = "UEhPVE8=") {
    const resize = jest.fn();
    const saveAsync = jest.fn(async () => ({
      uri: "file:///cache/manipulated.jpg",
      base64,
      width: 2880,
      height: 3840,
    }));
    manipulate.mockReturnValue({
      resize,
      renderAsync: async () => ({ saveAsync, release() {} }),
      release() {},
    });
    return { resize, saveAsync };
  }
  const nativeModule = (camera = true): MockVideoModule => ({
    exportVideo: jest.fn(),
    cancel: jest.fn(),
    cameraAvailable: jest.fn(async () => camera),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    emit: () => undefined,
  });

  it("a library photo: no EXIF, covers the card, re-encoded, both files deleted", async () => {
    library.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: "file:///cache/picked.heic",
          width: 3024,
          height: 4032,
          type: "image",
        },
      ],
    });
    const m = manipulator();
    await expect(pickCardMedia("library", { video: false })).resolves.toEqual({
      kind: "photo",
      base64: "UEhPVE8=",
      width: 2880,
      height: 3840,
    });
    expect(library).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ["images"], exif: false }),
    );
    // Twice the size that covers the card, so zooming stays sharp (RD-60).
    expect(m.resize).toHaveBeenCalledWith({ width: 2880, height: 3840 });
    expect(m.saveAsync).toHaveBeenCalledWith({
      format: "jpeg",
      compress: 0.9,
      base64: true,
    });
    expect(mockFs).toEqual([
      "delete file:///cache/picked.heic",
      "delete file:///cache/manipulated.jpg",
    ]);
  });

  it("the R1 build offers videos from the library, and keeps the clip's file", async () => {
    library.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: "file:///cache/ImagePicker/clip.mov",
          width: 1920,
          height: 1080,
          type: "video",
          duration: 72_000,
          fileSize: 50_000_000,
        },
      ],
    });
    await expect(pickCardMedia("library", { video: true })).resolves.toEqual({
      kind: "video",
      uri: "file:///cache/ImagePicker/clip.mov",
      seconds: 72,
      bytes: 50_000_000,
      width: 1920,
      height: 1080,
    });
    expect(library).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ["images", "videos"] }),
    );
    // Kept for the preview and the export; the composer deletes it later.
    expect(mockFs).toEqual([]);
  });

  it("too short, too large, and a video on a build without video are refused and deleted", () => {
    const clip = (duration: number, fileSize: number) => ({
      uri: "file:///cache/c.mov",
      width: 1080,
      height: 1920,
      duration,
      fileSize,
    });
    expect(videoFrom(clip(990, 1000))).toBe("too-short");
    expect(videoFrom(clip(1000, 1000))).toMatchObject({ seconds: 1 });
    expect(videoFrom(clip(5000, 1024 ** 3 + 1))).toBe("too-large");
    expect(mockFs).toEqual([
      "delete file:///cache/c.mov",
      "delete file:///cache/c.mov",
    ]);
  });

  it("the camera: asks the device first, then permission; photo or video up to 30 s", async () => {
    mockVideoModule = nativeModule(true);
    cameraPermission.mockResolvedValue({ granted: true });
    camera.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickCardMedia("camera", { video: true })).resolves.toBeNull();
    expect(camera).toHaveBeenCalledWith({
      mediaTypes: ["images", "videos"],
      videoMaxDuration: 30,
      quality: 1,
      exif: false,
    });
  });

  it("no camera on the device: never opens the picker (it would end the app)", async () => {
    mockVideoModule = nativeModule(false);
    await expect(pickCardMedia("camera", { video: true })).resolves.toBe(
      "no-camera",
    );
    expect(cameraPermission).not.toHaveBeenCalled();
    expect(camera).not.toHaveBeenCalled();
    // A build without the module has no camera either.
    mockVideoModule = null;
    await expect(pickCardMedia("camera", { video: true })).resolves.toBe(
      "no-camera",
    );
  });

  it("camera denied is 'denied'; library cancel is null; a broken image is 'failed'", async () => {
    mockVideoModule = nativeModule(true);
    cameraPermission.mockResolvedValueOnce({ granted: false });
    await expect(pickCardMedia("camera", { video: true })).resolves.toBe(
      "denied",
    );
    expect(camera).not.toHaveBeenCalled();

    library.mockResolvedValueOnce({ canceled: true, assets: null });
    await expect(pickCardMedia("library", { video: true })).resolves.toBeNull();

    library.mockRejectedValueOnce(new Error("denied"));
    (
      ImagePicker.getMediaLibraryPermissionsAsync as jest.Mock
    ).mockResolvedValueOnce({ status: "denied" });
    await expect(pickCardMedia("library", { video: true })).resolves.toBe(
      "denied",
    );

    library.mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: "file:///cache/picked.jpg",
          width: 10,
          height: 10,
          type: "image",
        },
      ],
    });
    manipulate.mockImplementationOnce(() => {
      throw new Error("decode");
    });
    await expect(pickCardMedia("library", { video: true })).resolves.toBe(
      "failed",
    );
    expect(mockFs).toContain("delete file:///cache/picked.jpg");
  });

  it("what this build can do (RD-34)", () => {
    expect(
      cardMediaSupport({ pickers: () => false, module: () => ({}) }),
    ).toEqual({
      photo: false,
      camera: false,
      video: false,
      videoFraming: false,
    });
    expect(
      cardMediaSupport({ pickers: () => true, module: () => null }),
    ).toEqual({
      photo: true,
      camera: false,
      video: false,
      videoFraming: false,
    });
    // The R1 module: camera and video, but no framed export (R3, RD-61).
    expect(
      cardMediaSupport({ pickers: () => true, module: () => ({}) }),
    ).toEqual({ photo: true, camera: true, video: true, videoFraming: false });
    expect(
      cardMediaSupport({
        pickers: () => true,
        module: () => ({ videoInfo: () => undefined }),
      }),
    ).toEqual({ photo: true, camera: true, video: true, videoFraming: true });
    expect(
      loadCardMediaPicker({ photo: false, camera: false, video: false }),
    ).toBeNull();
    expect(
      loadCardMediaPicker({ photo: true, camera: false, video: false }),
    ).toBe(pickCardMedia);
  });
});

// ---------------------------------------------------------------- M3

describe("M3 composer", () => {
  it("previews the card as one image, with identity off by default", async () => {
    await openGoalComposer();
    const preview = screen.getByTestId("card-preview");
    expect(preview.props.accessibilityRole).toBe("image");
    expect(preview.props.accessibilityLabel).toBe(
      cardSummary(cardLines(GOAL, CARD_DEFAULT_SELECTION)),
    );
    expect(preview.props.accessibilityLabel).not.toContain("Troy R");
    expect(preview.props.accessibilityLabel).not.toContain("troy");
    // The drawing surface is hidden from VoiceOver and takes no touches.
    expect(mockWeb.props?.originWhitelist).toEqual(["about:*"]);
    const last = requestsOf("draw").at(-1)!;
    expect(last.lines).toEqual(cardLines(GOAL, CARD_DEFAULT_SELECTION));
    expect(
      screen.getByRole("switch", { name: "Display name" }).props
        .accessibilityState.checked,
    ).toBe(false);
    expect(
      screen.getByRole("switch", { name: "Username" }).props.accessibilityState
        .checked,
    ).toBe(false);
    expect(
      screen.getByRole("switch", { name: "Date" }).props.accessibilityState
        .checked,
    ).toBe(true);
    // The fonts and the mark arrive before the first drawing.
    expect(mockWeb.requests[0].type).toBe("init");
  });

  it("a switch redraws the card with exactly that line", async () => {
    await openGoalComposer();
    await fireEvent.press(screen.getByRole("switch", { name: "Username" }));
    await waitFor(() =>
      expect(requestsOf("draw").at(-1)!.lines).toEqual(
        cardLines(GOAL, { ...CARD_DEFAULT_SELECTION, username: true }),
      ),
    );
    expect(
      screen.getByTestId("card-preview").props.accessibilityLabel,
    ).toContain("@troy");
  });

  it("Share re-reads, exports, shares a temporary PNG, deletes it, and says success", async () => {
    await openGoalComposer();
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    await waitFor(() => expect(haptic.success).toHaveBeenCalled());
    const calls = mockApi.request.mock.calls.map(([p]) => p);
    expect(calls.filter((p) => p === "/cards/goals/goal-1")).toHaveLength(2);
    expect(requestsOf("export").at(-1)).toMatchObject({ mime: "image/png" });
    const file = "file:///cache/progress-cards/overload-goal-2026-11-29.png";
    expect(mockFs).toContain(`write ${file} base64 IMG(image/png)`);
    expect(mockFs.indexOf(`share ${file}`)).toBeGreaterThan(
      mockFs.indexOf(`write ${file} base64 IMG(image/png)`),
    );
    expect(mockFs.at(-1)).toBe("rmdir file:///cache/progress-cards");
    // Nothing was written to the account.
    expect(
      mockApi.request.mock.calls.filter(
        ([, o]) => o?.method && o.method !== "GET",
      ),
    ).toEqual([]);
  });

  it("dismissing the sheet is silent", async () => {
    shareSpy.mockImplementationOnce(async () => ({
      action: Share.dismissedAction,
    }));
    await openGoalComposer();
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    await waitFor(() => expect(shareSpy).toHaveBeenCalled());
    expect(haptic.success).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a source that changed redraws, says so, and shares nothing until pressed again", async () => {
    let reads = 0;
    const changed = { ...GOAL, achieved: { weightLbs: 315, reps: 1 } };
    await openGoalComposer({
      "GET /cards/goals/goal-1": () => (++reads === 1 ? GOAL : changed),
    });
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    expect(await screen.findByText(CARD_COPY.goalChanged)).toBeTruthy();
    expect(shareSpy).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(requestsOf("draw").at(-1)!.lines).toEqual(
        cardLines(changed, CARD_DEFAULT_SELECTION),
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1));
  });

  it("a source gone at share time shows Gone and shares nothing", async () => {
    let reads = 0;
    await openGoalComposer({
      "GET /cards/goals/goal-1": () => {
        if (++reads === 1) return GOAL;
        throw new ApiError("not_found", "nope", 404);
      },
    });
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    expect(await screen.findByText(CARD_COPY.gone)).toBeTruthy();
    expect(shareSpy).not.toHaveBeenCalled();
  });

  it("a failed drawing shows Try again, keeps the selections, and redraws", async () => {
    mockWeb.fail.add("draw");
    serve({ "GET /cards/goals/goal-1": GOAL });
    await render(
      <Providers>
        <ProgressCardScreen kind="goal" id="goal-1" media={NO_MEDIA} />
      </Providers>,
    );
    expect(await screen.findByText(CARD_COPY.renderFailed)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: CARD_COPY.share }),
    ).toBeDisabled();
    mockWeb.fail.clear();
    const before = requestsOf("draw").length;
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.tryAgain }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    expect(requestsOf("draw").length).toBeGreaterThan(before);
    expect(screen.queryByText(CARD_COPY.renderFailed)).toBeNull();
  });

  it.each([
    [new ApiError("not_found", "nope", 404), CARD_COPY.gone],
    [
      new ApiError("invalid_state_transition", "not reached", 400),
      CARD_COPY.notReached,
    ],
  ])("an unavailable goal reads as its own words (%s)", async (error, text) => {
    serve({ "GET /cards/goals/goal-1": error });
    await render(
      <Providers>
        <ProgressCardScreen kind="goal" id="goal-1" media={NO_MEDIA} />
      </Providers>,
    );
    expect(await screen.findByText(text)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it("Cancel closes the modal", async () => {
    await openGoalComposer();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------- photo in M3

/** Open the media menu from the chip and choose `label` (or Cancel). */
async function chooseMedia(chipName: RegExp | string, label: string) {
  const sheet = jest
    .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
    .mockImplementationOnce((options, choose) => {
      const i = options.options.indexOf(label);
      choose(i < 0 ? options.cancelButtonIndex! : i);
    });
  await fireEvent.press(screen.getByRole("radio", { name: chipName }));
  const options = sheet.mock.calls.at(-1)?.[0].options;
  sheet.mockRestore();
  return options;
}

describe("M3 photo", () => {
  it("no picker in the build: no media chip", async () => {
    await openGoalComposer({}, NO_MEDIA);
    expect(screen.queryByTestId("card-media-chip")).toBeNull();
    expect(screen.getByRole("radio", { name: "Dark" })).toBeTruthy();
  });

  it("a cancelled picker keeps the previous background", async () => {
    const pick = jest.fn(async () => null);
    await openGoalComposer({}, withPicker(pick));
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.library);
    await waitFor(() =>
      expect(pick).toHaveBeenCalledWith("library", { video: true }),
    );
    expect(
      screen.getByRole("radio", { name: "Dark" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      requestsOf("draw").every(
        (r) => (r.design as { background: string }).background !== "photo",
      ),
    ).toBe(true);
  });

  it("a denied library says so, offers Settings, and Dark keeps working", async () => {
    const settings = jest
      .spyOn(Linking, "openSettings")
      .mockResolvedValue(undefined);
    await openGoalComposer(
      {},
      withPicker(async () => "denied" as const),
    );
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.library);
    expect(await screen.findByText(CARD_COPY.photoPermission)).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.openSettings }),
    );
    expect(settings).toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: CARD_COPY.share }),
    ).not.toBeDisabled();
    settings.mockRestore();
  });

  it("a chosen photo is drawn from memory and shared as a JPEG", async () => {
    await openGoalComposer(
      {},
      withPicker(async () => ({
        kind: "photo" as const,
        base64: "UEhPVE8=",
        width: 1440,
        height: 1920,
      })),
    );
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.library);
    await waitFor(() =>
      expect(
        (requestsOf("draw").at(-1)!.design as { background: string })
          .background,
      ).toBe("photo"),
    );
    expect(requestsOf("photo").at(-1)!.base64).toBe("UEhPVE8=");
    expect(
      screen.getByRole("radio", { name: CARD_COPY.mediaPhoto }).props
        .accessibilityState,
    ).toMatchObject({ selected: true });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    await waitFor(() => expect(shareSpy).toHaveBeenCalled());
    expect(requestsOf("export").at(-1)).toMatchObject({
      mime: "image/jpeg",
      quality: 0.92,
    });
    expect(mockFs).toContain(
      "share file:///cache/progress-cards/overload-goal-2026-11-29.jpg",
    );
    // The photo never went to the server.
    expect(JSON.stringify(mockApi.request.mock.calls)).not.toContain(
      "UEhPVE8=",
    );
  });
});

// ---------------------------------------------------------------- M2

describe("M2 choose a set", () => {
  it("lists each exercise's saved sets; a row opens the composer, Back returns", async () => {
    serve({
      "GET /cards/workouts/ls-1": WORKOUT,
      "GET /cards/sets/set-2": SET,
    });
    await render(
      <Providers>
        <ProgressCardScreen kind="workout" id="ls-1" media={NO_MEDIA} />
      </Providers>,
    );
    expect(await screen.findByText(CARD_COPY.pickerIntro)).toBeTruthy();
    expect(screen.getByText("Barbell Squat")).toBeTruthy();
    expect(screen.getByText("Pullup")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Set 1, 12 reps" })).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Set 2, 225 lb × 5" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    expect(requestsOf("draw").at(-1)!.lines).toEqual(
      cardLines(SET, CARD_DEFAULT_SELECTION),
    );
    // No identity on the profile: no identity switches, and the hint.
    expect(screen.queryByRole("switch", { name: "Display name" })).toBeNull();
    expect(screen.getByText(CARD_COPY.identityMissing)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByText(CARD_COPY.pickerIntro)).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("an unfinished workout says so, with Close", async () => {
    serve({
      "GET /cards/workouts/ls-1": new ApiError(
        "invalid_state_transition",
        "not finished",
        400,
      ),
    });
    await render(
      <Providers>
        <ProgressCardScreen kind="workout" id="ls-1" media={NO_MEDIA} />
      </Providers>,
    );
    expect(await screen.findByText(CARD_COPY.notFinished)).toBeTruthy();
  });

  it("a workout with no saved sets says so", async () => {
    serve({
      "GET /cards/workouts/ls-1": {
        ...WORKOUT,
        exercises: [{ ...WORKOUT.exercises[0], sets: [] }],
      },
    });
    await render(
      <Providers>
        <ProgressCardScreen kind="workout" id="ls-1" media={NO_MEDIA} />
      </Providers>,
    );
    expect(await screen.findByText(CARD_COPY.noSets)).toBeTruthy();
  });

  it("an offline read offers Try again", async () => {
    serve({ "GET /cards/workouts/ls-1": new ApiError("network", "offline") });
    await render(
      <Providers>
        <ProgressCardScreen kind="workout" id="ls-1" media={NO_MEDIA} />
      </Providers>,
    );
    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeTruthy();
  });
});

// ---------------------------------------------------------------- review fixes

describe("review fixes (PR #414)", () => {
  it("#3 a failed background refetch never replaces the open composer", async () => {
    let client: QueryClient | null = null;
    serve({ "GET /cards/goals/goal-1": GOAL });
    await render(
      <Providers seed={(c) => (client = c)}>
        <ProgressCardScreen kind="goal" id="goal-1" media={NO_MEDIA} />
      </Providers>,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    await fireEvent.press(screen.getByRole("switch", { name: "Username" }));
    const reads = () =>
      mockApi.request.mock.calls.filter(([p]) => p === "/cards/goals/goal-1")
        .length;
    const before = reads();
    // Returning to the app does not refetch behind the card.
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(reads()).toBe(before);
    // Even a refetch that fails keeps the composer and the choices.
    serve({ "GET /cards/goals/goal-1": new ApiError("network", "offline") });
    await client!.refetchQueries({ queryKey: ["card-goal", "goal-1"] });
    await new Promise((r) => setTimeout(r, 20));
    expect(reads()).toBe(before + 1);
    expect(
      screen.getByRole("switch", { name: "Username" }).props.accessibilityState
        .checked,
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    focusManager.setFocused(undefined);
  });

  it("#4 a reloaded page's stale request never marks a good drawing failed", async () => {
    CARD_CANVAS_TIMING.replyTimeoutMs = 60;
    await openGoalComposer();
    // The page is about to be killed: the next draw gets no answer.
    mockWeb.hold.add("draw");
    await fireEvent.press(screen.getByRole("switch", { name: "Date" }));
    await waitFor(() =>
      expect(requestsOf("draw").at(-1)!.lines).toEqual(
        cardLines(GOAL, { ...CARD_DEFAULT_SELECTION, date: false }),
      ),
    );
    // The reloaded page says ready and answers again.
    mockWeb.hold.clear();
    mockWeb.emit({ type: "ready" });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    // Well past the old request's timeout: still fine.
    await new Promise((r) => setTimeout(r, 150));
    expect(screen.queryByText(CARD_COPY.renderFailed)).toBeNull();
    expect(
      screen.getByRole("button", { name: CARD_COPY.share }),
    ).not.toBeDisabled();
  });

  it("#5 the background can't change while the image is being prepared", async () => {
    let release: (v: unknown) => void = () => undefined;
    let reads = 0;
    const pick = jest.fn(async () => null);
    await openGoalComposer(
      {
        "GET /cards/goals/goal-1": () =>
          ++reads === 1 ? GOAL : new Promise((r) => (release = r)),
      },
      withPicker(pick),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    const sheet = jest.spyOn(ActionSheetIOS, "showActionSheetWithOptions");
    await fireEvent.press(screen.getByRole("radio", { name: CARD_COPY.media }));
    await fireEvent.press(screen.getByRole("radio", { name: "Light" }));
    expect(sheet).not.toHaveBeenCalled();
    sheet.mockRestore();
    release(GOAL);
    await waitFor(() => expect(shareSpy).toHaveBeenCalled());
    expect(requestsOf("export").at(-1)).toMatchObject({ mime: "image/png" });
    expect(
      screen.getByRole("radio", { name: "Dark" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it("#6 a source no longer eligible at Share says so in its own words", async () => {
    let reads = 0;
    await openGoalComposer({
      "GET /cards/goals/goal-1": () => {
        if (++reads === 1) return GOAL;
        throw new ApiError("invalid_state_transition", "not reached", 400);
      },
    });
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    expect(await screen.findByText(CARD_COPY.notReached)).toBeTruthy();
    expect(shareSpy).not.toHaveBeenCalled();
  });

  it("#7 a blank display name or username gets no switch", async () => {
    serve({
      "GET /cards/goals/goal-1": {
        ...GOAL,
        identity: { displayName: "   ", username: " " },
      },
    });
    await render(
      <Providers>
        <ProgressCardScreen kind="goal" id="goal-1" media={NO_MEDIA} />
      </Providers>,
    );
    expect(await screen.findByText(CARD_COPY.identityMissing)).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Display name" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Username" })).toBeNull();
  });
});

// ---------------------------------------------------------------- R1

describe("R1 composer (design §16.3, RD-37, RD-38)", () => {
  const drawn = () =>
    requestsOf("draw").at(-1)!.design as {
      template: string;
      background: string;
    };

  it("the template pager: swipe, VoiceOver adjust, name, dots, snapshots", async () => {
    await openGoalComposer();
    expect(drawn()).toEqual({ template: "classic", background: "dark" });
    const pager = screen.getByTestId("card-template-pager");
    expect(pager.props.accessibilityRole).toBe("adjustable");
    expect(pager.props.accessibilityLabel).toBe(
      `${CARD_COPY.templatePosition("Classic", 0, 3)}. ${cardSummary(
        cardLines(GOAL, CARD_DEFAULT_SELECTION),
      )}`,
    );
    expect(pager.props.accessibilityHint).toBe(CARD_COPY.templateHint);
    // The neighbour pages are snapshots from the same renderer.
    await waitFor(() =>
      expect(screen.getByTestId("card-snapshot-spotlight")).toBeTruthy(),
    );
    expect(requestsOf("snapshots").at(-1)).toMatchObject({
      templates: ["classic", "spotlight", "panel"],
      background: "dark",
    });
    // A swipe that settles on page 2.
    const scroll = screen.getByTestId("card-template-scroll");
    const pageWidth = (scroll.props.style as { width: number }).width;
    await fireEvent(scroll, "scrollBeginDrag");
    await fireEvent(scroll, "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: pageWidth, y: 0 } },
    });
    await waitFor(() => expect(drawn().template).toBe("spotlight"));
    expect(
      screen.getByTestId("card-template-name", {
        includeHiddenElements: true,
      }),
    ).toHaveTextContent("Spotlight");
    expect(haptic.selection).toHaveBeenCalled();
    // VoiceOver: swipe up / down.
    await fireEvent(pager, "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    await waitFor(() => expect(drawn().template).toBe("panel"));
    await fireEvent(pager, "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect(drawn().template).toBe("panel");
    await fireEvent(pager, "accessibilityAction", {
      nativeEvent: { actionName: "decrement" },
    });
    await waitFor(() => expect(drawn().template).toBe("spotlight"));
    // Branding has no switch, on any template.
    expect(screen.queryByText(/branding/i)).toBeNull();
  });

  it("background chips are radios; details are switches (identity off)", async () => {
    await openGoalComposer();
    await fireEvent.press(screen.getByRole("radio", { name: "Light" }));
    await waitFor(() => expect(drawn().background).toBe("light"));
    expect(
      screen.getByRole("radio", { name: "Light" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    const name = screen.getByRole("switch", { name: "Display name" });
    expect(name.props.accessibilityState).toMatchObject({ checked: false });
    expect(
      screen.getByRole("switch", { name: CARD_COPY.details.achieved }).props
        .accessibilityState,
    ).toMatchObject({ checked: true });
  });

  it("the media menu: camera and library; Remove once media is set", async () => {
    const pick = jest.fn(async () => ({
      kind: "photo" as const,
      base64: "UEhPVE8=",
      width: 1440,
      height: 1920,
    }));
    await openGoalComposer({}, withPicker(pick));
    expect(
      await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.camera),
    ).toEqual([
      CARD_COPY.mediaMenu.camera,
      CARD_COPY.mediaMenu.library,
      CARD_COPY.mediaMenu.cancel,
    ]);
    expect(pick).toHaveBeenCalledWith("camera", { video: true });
    await waitFor(() => expect(drawn().background).toBe("photo"));
    // Dark, then the chip makes the photo the background again (no menu).
    await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));
    const sheet = jest.spyOn(ActionSheetIOS, "showActionSheetWithOptions");
    await fireEvent.press(
      screen.getByRole("radio", { name: CARD_COPY.mediaPhoto }),
    );
    expect(sheet).not.toHaveBeenCalled();
    sheet.mockRestore();
    await waitFor(() => expect(drawn().background).toBe("photo"));
    // Now the chip opens the menu, with Remove.
    expect(
      await chooseMedia(CARD_COPY.mediaPhoto, CARD_COPY.mediaMenu.remove),
    ).toEqual([
      CARD_COPY.mediaMenu.camera,
      CARD_COPY.mediaMenu.library,
      CARD_COPY.mediaMenu.remove,
      CARD_COPY.mediaMenu.cancel,
    ]);
    await waitFor(() => expect(drawn().background).toBe("dark"));
    expect(screen.getByRole("radio", { name: CARD_COPY.media })).toBeTruthy();
    // Cancel changes nothing.
    pick.mockClear();
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.cancel);
    expect(pick).not.toHaveBeenCalled();
  });

  it("an older build: Photo from the library only, and a note", async () => {
    const pick = jest.fn(async () => null);
    await openGoalComposer(
      {},
      withPicker(pick, { photo: true, camera: false, video: false }),
    );
    expect(
      await chooseMedia(CARD_COPY.photoChip, CARD_COPY.mediaMenu.library),
    ).toEqual([CARD_COPY.mediaMenu.library, CARD_COPY.mediaMenu.cancel]);
    expect(pick).toHaveBeenCalledWith("library", { video: false });
    expect(screen.getByText(CARD_COPY.needsUpdate)).toBeTruthy();
  });

  it.each([
    ["denied", CARD_COPY.cameraDenied, true],
    ["no-camera", CARD_COPY.noCamera, false],
    ["too-short", CARD_COPY.videoTooShort, false],
    ["too-large", CARD_COPY.videoTooLarge, false],
    ["failed", CARD_COPY.videoUnusable, false],
  ] as const)(
    "camera result %s says so; Dark keeps working",
    async (result, text, settings) => {
      await openGoalComposer(
        {},
        withPicker(async () => result),
      );
      await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.camera);
      expect(await screen.findByText(text)).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: CARD_COPY.openSettings }) !== null,
      ).toBe(settings);
      expect(drawn().background).toBe("dark");
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled();
    },
  );
});

describe("R1 video cards (design §16.7, spec §21.3)", () => {
  const CLIP = {
    kind: "video" as const,
    uri: "file:///cache/ImagePicker/clip.mov",
    seconds: 72,
    bytes: 50_000_000,
    width: 1920,
    height: 1080,
  };
  const output = { uri: "file:///cache/progress-cards/out.mp4" };
  type CardFile = Awaited<ReturnType<CardMediaKit["exportVideo"]>>;

  /** An export that reports progress and waits to be released or cancelled. */
  function controllableExport() {
    let finish: (ok: boolean) => void = () => undefined;
    const exportVideo = jest.fn(
      (o: Parameters<CardMediaKit["exportVideo"]>[0]) =>
        new Promise<CardFile>((resolve, reject) => {
          o.onProgress(0.3);
          o.signal.addEventListener("abort", () =>
            reject(new CardVideoCancelled()),
          );
          finish = (ok) =>
            ok
              ? resolve(output as unknown as CardFile)
              : reject(new CardVideoFailed("ERR_CARD_VIDEO_EXPORT"));
        }),
    );
    return { exportVideo, finish: (ok: boolean) => finish(ok) };
  }

  async function openWithVideo(
    kit: Partial<CardMediaKit>,
    extra: Record<string, unknown> = {},
  ) {
    await openGoalComposer(
      extra,
      withPicker(async () => CLIP, ALL_MEDIA, kit),
    );
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.library);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.shareVideo }),
      ).not.toBeDisabled(),
    );
  }

  it("a picked clip plays under the overlay; a long one uses its first 30 s", async () => {
    await openWithVideo({});
    expect(
      (requestsOf("draw").at(-1)!.design as { background: string }).background,
    ).toBe("video");
    expect(mockVideoLayer.uri).toBe(CLIP.uri);
    expect(mockVideoLayer.still).toBe(false);
    expect(
      screen.getByRole("radio", { name: CARD_COPY.mediaVideo("1:12") }),
    ).toBeTruthy();
    expect(screen.getByTestId("card-first-seconds")).toHaveTextContent(
      CARD_COPY.firstSeconds("1:12"),
    );
    expect(screen.getByText(CARD_COPY.exportNoteVideo)).toBeTruthy();
  });

  it("Share video: re-reads, overlay PNG, progress, the module, the share sheet", async () => {
    const ex = controllableExport();
    const shareFile = jest.fn(async () => "shared" as const);
    await openWithVideo({ exportVideo: ex.exportVideo, shareFile });
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    );
    expect(await screen.findByText(CARD_COPY.making(30))).toBeTruthy();
    expect(
      mockApi.request.mock.calls.filter(([p]) => p === "/cards/goals/goal-1"),
    ).toHaveLength(2);
    expect(requestsOf("export").at(-1)).toMatchObject({ mime: "image/png" });
    expect(ex.exportVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceUri: CLIP.uri,
        overlayBase64: "IMG(image/png)",
        fileName: "overload-goal-2026-11-29.mp4",
      }),
    );
    // The preview holds still while the video is made.
    expect(mockVideoLayer.still).toBe(true);
    ex.finish(true);
    await waitFor(() => expect(shareFile).toHaveBeenCalledWith(output));
    await waitFor(() => expect(haptic.success).toHaveBeenCalled());
    expect(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    ).toBeTruthy();
    // Nothing was written to the account, and the clip never left the phone.
    expect(
      mockApi.request.mock.calls.filter(
        ([, o]) => o?.method && o.method !== "GET",
      ),
    ).toEqual([]);
    expect(JSON.stringify(mockApi.request.mock.calls)).not.toContain(
      "clip.mov",
    );
  });

  it("Cancel stops at once: no share, no error, files swept", async () => {
    const ex = controllableExport();
    const shareFile = jest.fn();
    await openWithVideo({ exportVideo: ex.exportVideo, shareFile });
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    );
    await fireEvent.press(
      await screen.findByRole("button", { name: CARD_COPY.cancelExportLabel }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.shareVideo }),
      ).toBeTruthy(),
    );
    expect(shareFile).not.toHaveBeenCalled();
    expect(screen.queryByText(CARD_COPY.videoFailed)).toBeNull();
    expect(mockFs).toContain("rmdir file:///cache/progress-cards");
  });

  it("a failed export says so with Try again, keeping the clip and choices", async () => {
    const ex = controllableExport();
    const shareFile = jest.fn(async () => "shared" as const);
    await openWithVideo({ exportVideo: ex.exportVideo, shareFile });
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    );
    await screen.findByText(CARD_COPY.making(30));
    ex.finish(false);
    expect(await screen.findByText(CARD_COPY.videoFailed)).toBeTruthy();
    expect(haptic.warning).toHaveBeenCalled();
    expect(mockVideoLayer.uri).toBe(CLIP.uri);
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.tryAgain }),
    );
    await waitFor(() => expect(ex.exportVideo).toHaveBeenCalledTimes(2));
    ex.finish(true);
    await waitFor(() => expect(shareFile).toHaveBeenCalled());
  });

  it("a second tap while the first is starting makes one video (review R1 #1)", async () => {
    const ex = controllableExport();
    await openWithVideo({ exportVideo: ex.exportVideo });
    const button = screen.getByRole("button", { name: CARD_COPY.shareVideo });
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    await screen.findByText(CARD_COPY.making(30));
    // Still busy between the re-read and the module: the chips are off.
    expect(screen.getByRole("radio", { name: "Dark" })).toBeDisabled();
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.cancelExportLabel }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.shareVideo }),
      ).not.toBeDisabled(),
    );
    expect(ex.exportVideo).toHaveBeenCalledTimes(1);
    expect(
      mockApi.request.mock.calls.filter(([p]) => p === "/cards/goals/goal-1"),
    ).toHaveLength(2);
  });

  it("a changed source stops before any encoding (RD-39)", async () => {
    const ex = controllableExport();
    let reads = 0;
    const changed = { ...GOAL, achieved: { weightLbs: 315, reps: 1 } };
    await openWithVideo(
      { exportVideo: ex.exportVideo },
      { "GET /cards/goals/goal-1": () => (++reads === 1 ? GOAL : changed) },
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    );
    expect(await screen.findByText(CARD_COPY.goalChanged)).toBeTruthy();
    expect(ex.exportVideo).not.toHaveBeenCalled();
  });

  it("the clip's file is deleted when it is removed", async () => {
    await openWithVideo({});
    await chooseMedia(CARD_COPY.mediaVideo("1:12"), CARD_COPY.mediaMenu.remove);
    await waitFor(() => expect(mockFs).toContain(`delete ${CLIP.uri}`));
  });
});

describe("R1 native wrapper and sharing", () => {
  function nativeModule() {
    let listener: ((e: { progress: number }) => void) | null = null;
    const remove = jest.fn();
    const m: MockVideoModule & { remove: jest.Mock } = {
      exportVideo: jest.fn(async () => ({ uri: "x", seconds: 30 })),
      cancel: jest.fn(),
      cameraAvailable: jest.fn(async () => true),
      addListener: jest.fn((_e: string, cb: typeof listener) => {
        listener = cb;
        return { remove };
      }),
      emit: (progress: number) => listener?.({ progress }),
      remove,
    };
    return m;
  }

  it("exportCardVideo writes the overlay, calls the module, reports progress, cleans up", async () => {
    const m = nativeModule();
    m.exportVideo.mockImplementation(async () => {
      m.emit(0.5);
      return { uri: "file:///cache/progress-cards/v.mp4", seconds: 30 };
    });
    mockVideoModule = m;
    const progress: number[] = [];
    const file = await exportCardVideo({
      sourceUri: "file:///cache/clip.mov",
      overlayBase64: "T1ZFUg==",
      fileName: "v.mp4",
      onProgress: (f) => progress.push(f),
      signal: new AbortController().signal,
    });
    expect(file.uri).toBe("file:///cache/progress-cards/v.mp4");
    expect(m.exportVideo).toHaveBeenCalledWith({
      sourceUri: "file:///cache/clip.mov",
      overlayUri: "file:///cache/progress-cards/overlay.png",
      outputUri: "file:///cache/progress-cards/v.mp4",
      maxSeconds: 30,
      minSeconds: 1,
    });
    expect(progress).toEqual([0.5, 1]);
    expect(mockFs).toContain(
      "write file:///cache/progress-cards/overlay.png base64 T1ZFUg==",
    );
    expect(mockFs.at(-1)).toBe(
      "delete file:///cache/progress-cards/overlay.png",
    );
    expect(m.remove).toHaveBeenCalled();
  });

  it("cancel asks the module to stop and rejects as cancelled; a failure carries its code", async () => {
    const m = nativeModule();
    const controller = new AbortController();
    m.exportVideo.mockImplementation(
      () =>
        new Promise((_r, reject) => {
          m.cancel.mockImplementation(() =>
            reject(
              Object.assign(new Error("x"), {
                code: "ERR_CARD_VIDEO_CANCELLED",
              }),
            ),
          );
        }),
    );
    mockVideoModule = m;
    const run = exportCardVideo({
      sourceUri: "file:///c.mov",
      overlayBase64: "T1ZFUg==",
      fileName: "v.mp4",
      onProgress: () => undefined,
      signal: controller.signal,
    });
    await new Promise((r) => setTimeout(r, 0));
    controller.abort();
    await expect(run).rejects.toBeInstanceOf(CardVideoCancelled);
    expect(m.cancel).toHaveBeenCalled();
    expect(mockFs).toContain("delete file:///cache/progress-cards/v.mp4");

    m.exportVideo.mockRejectedValueOnce(
      Object.assign(new Error("x"), { code: "ERR_CARD_VIDEO_NO_VIDEO" }),
    );
    await expect(
      exportCardVideo({
        sourceUri: "file:///c.mov",
        overlayBase64: "T1ZFUg==",
        fileName: "v.mp4",
        onProgress: () => undefined,
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: "ERR_CARD_VIDEO_NO_VIDEO" });

    mockVideoModule = null;
    await expect(
      exportCardVideo({
        sourceUri: "file:///c.mov",
        overlayBase64: "T1ZFUg==",
        fileName: "v.mp4",
        onProgress: () => undefined,
        signal: new AbortController().signal,
      }),
    ).rejects.toBeInstanceOf(CardVideoFailed);
  });

  it("Cancel during the overlay write never starts the module (review R1 #4)", async () => {
    const m = nativeModule();
    mockVideoModule = m;
    // Not aborted at the first check; aborted by the time the export starts.
    let reads = 0;
    const signal = {
      get aborted() {
        return ++reads > 1;
      },
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    } as unknown as AbortSignal;
    await expect(
      exportCardVideo({
        sourceUri: "file:///c.mov",
        overlayBase64: "T1ZFUg==",
        fileName: "v.mp4",
        onProgress: () => undefined,
        signal,
      }),
    ).rejects.toBeInstanceOf(CardVideoCancelled);
    expect(m.exportVideo).not.toHaveBeenCalled();
    expect(mockFs.at(-1)).toBe(
      "delete file:///cache/progress-cards/overlay.png",
    );
  });

  it("Save Image / Save Video are offered only on the R1 build (RD-32)", async () => {
    expect(canSaveToPhotos(() => null)).toBe(false);
    expect(canSaveToPhotos(() => ({}))).toBe(true);
    const file = { uri: "file:///cache/progress-cards/v.mp4" } as Parameters<
      typeof shareCardFile
    >[0];
    await shareCardFile(file, { saveToPhotos: true });
    expect(shareSpy).toHaveBeenLastCalledWith({ url: file.uri }, {});
    await shareCardFile(file, { saveToPhotos: false });
    expect(shareSpy).toHaveBeenLastCalledWith(
      { url: file.uri },
      { excludedActivityTypes: [SAVE_TO_CAMERA_ROLL] },
    );
    expect(mockFs.at(-1)).toBe("rmdir file:///cache/progress-cards");
  });
});

describe("R1 per-set entry (Edit set, RD-36)", () => {
  const record = (finished: boolean) =>
    ({
      detail: {
        loggedSessionId: "ls-1",
        sessionName: "Lower",
        dateIso: "2026-11-27",
        dateLabel: "Fri, Nov 27",
        gymName: "Old Gym",
        finished,
        exercises: [
          {
            loggedExerciseId: "le-1",
            exerciseId: "e1",
            historyHref: "",
            performedName: "Barbell Squat",
            plannedName: "Barbell Squat",
            swapped: false,
            archived: false,
            skipped: false,
            requiresExternalWeight: true,
            plannedSets: 1,
            sets: [
              {
                loggedSetId: "set-1",
                setNumber: 1,
                weightLbs: 225,
                reps: 5,
                rir: null,
                extra: false,
              },
            ],
          },
        ],
      },
      summary: null,
      goals: [],
    }) as unknown as LoggedWorkoutDetailViewDto;

  it.each([
    ["history", true, true],
    ["history", false, false],
    ["workout", true, false],
  ] as const)(
    "from %s, finished %s → Share as card shown %s",
    async (from, finished, shown) => {
      mockApi.request.mockImplementation(async (raw: string) => {
        const path = raw.replace(/\?fields=core$/, "");
        if (path === "/history/ls-1") return record(finished);
        throw new ApiError("not_found", "nope", 404);
      });
      await render(
        <Providers>
          <EditSetScreen
            loggedSessionId="ls-1"
            loggedSetId="set-1"
            from={from}
          />
        </Providers>,
      );
      if (from === "history") await screen.findByText("Barbell Squat");
      else await new Promise((r) => setTimeout(r, 20));
      const row = screen.queryByRole("button", {
        name: CARD_COPY.shareAsCard,
      });
      if (!shown) {
        expect(row).toBeNull();
        return;
      }
      expect(row!.props.accessibilityHint).toBe(CARD_COPY.shareAsCardHint);
      await fireEvent.press(row!);
      expect(mockRouter.push).toHaveBeenCalledWith(
        "/progress-card?kind=set&id=set-1",
      );
    },
  );

  it("kind=set opens the composer straight on the set, with Cancel", async () => {
    serve({ "GET /cards/sets/set-2": SET });
    await render(
      <Providers>
        <ProgressCardScreen kind="set" id="set-2" media={NO_MEDIA} />
      </Providers>,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    expect(requestsOf("draw").at(-1)!.lines).toEqual(
      cardLines(SET, CARD_DEFAULT_SELECTION),
    );
    expect(screen.queryByText(CARD_COPY.pickerIntro)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------- R3 framing

describe("R3 Adjust: framing the photo or video (design §17.2, RD-57 to RD-62)", () => {
  /** A portrait photo kept at twice the cover size (RD-60): 3:4. */
  const PHOTO = {
    kind: "photo" as const,
    base64: "UEhPVE8=",
    width: 2880,
    height: 3840,
  };
  /** A landscape clip: Fill crops its sides, Fit letterboxes it. */
  const CLIP = {
    kind: "video" as const,
    uri: "file:///cache/ImagePicker/clip.mov",
    seconds: 12,
    bytes: 9_000_000,
    width: 1920,
    height: 1080,
  };
  const output = { uri: "file:///cache/progress-cards/out.mp4" };
  type CardFile = Awaited<ReturnType<CardMediaKit["exportVideo"]>>;
  type Framing = {
    mode: string;
    zoom: number;
    x: number;
    y: number;
    flip: boolean;
  };
  const lastFraming = () =>
    (requestsOf("draw").at(-1)!.design as { framing?: Framing }).framing;
  const touch = (pageX: number, pageY: number) => ({ pageX, pageY });
  /** A responder event: the fingers down now, the first one's location. */
  const gesture = (touches: { pageX: number; pageY: number }[]) => ({
    nativeEvent: {
      pageX: touches[0]?.pageX ?? 0,
      pageY: touches[0]?.pageY ?? 0,
      // The card's top-left is at (40, 100) on screen.
      locationX: (touches[0]?.pageX ?? 0) - 40,
      locationY: (touches[0]?.pageY ?? 0) - 100,
      touches,
    },
  });

  async function openWith(
    media: typeof PHOTO | typeof CLIP,
    kit: Partial<CardMediaKit> = {},
  ) {
    let next: typeof PHOTO | typeof CLIP = media;
    const pick = jest.fn(async () => next);
    await openGoalComposer({}, withPicker(pick, ALL_MEDIA, kit));
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.library);
    await waitFor(() =>
      expect(screen.getByTestId("card-adjust")).not.toBeDisabled(),
    );
    return {
      pick,
      replaceWith: (m: typeof PHOTO | typeof CLIP) => {
        next = m;
      },
    };
  }

  async function startAdjust() {
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.action }),
    );
    return screen.getByTestId("card-framing-surface");
  }

  it("Adjust is offered only while the photo or video is the background", async () => {
    await openGoalComposer(
      {},
      withPicker(async () => PHOTO),
    );
    expect(screen.queryByTestId("card-adjust")).toBeNull();
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.library);
    expect(await screen.findByTestId("card-adjust")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: CARD_COPY.adjust.action }).props
        .accessibilityHint,
    ).toBe(CARD_COPY.adjust.actionHint);
    await fireEvent.press(
      screen.getByRole("radio", { name: CARD_COPY.backgrounds.dark }),
    );
    expect(screen.queryByTestId("card-adjust")).toBeNull();
    // A Dark card is drawn with no framing at all.
    await waitFor(() =>
      expect(
        (requestsOf("draw").at(-1)!.design as { background: string })
          .background,
      ).toBe("dark"),
    );
    expect(lastFraming()).toBeUndefined();
  });

  it("Adjust mode pauses the template carousel, the screen's scroll, and Share; Done restores them", async () => {
    await openWith(PHOTO);
    const pager = () => screen.getByTestId("card-template-scroll");
    expect(pager().props.scrollEnabled).toBe(true);
    const surface = await startAdjust();
    expect(surface.props.accessibilityRole).toBe("adjustable");
    // The carousel can't move, so a drag never changes the template, and
    // the sheet can't be swiped away, so a downward drag moves the photo.
    expect(pager().props.scrollEnabled).toBe(false);
    expect(mockScreen.options?.gestureEnabled).toBe(false);
    expect(screen.queryByRole("button", { name: CARD_COPY.share })).toBeNull();
    expect(screen.getByTestId("card-adjust-bar")).toBeTruthy();
    expect(screen.getByTestId("card-adjust-hint")).toHaveTextContent(
      `${CARD_COPY.adjust.gestureHint} Fill, 100 %`,
    );
    // The surface keeps the gesture from the pager and the scroll view.
    expect(surface.props.onResponderTerminationRequest()).toBe(false);
    // VoiceOver reaches the surface, not the (paused) pager.
    expect(screen.getByTestId("card-template-pager").props.accessible).toBe(
      false,
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.done }),
    );
    expect(screen.queryByTestId("card-framing-surface")).toBeNull();
    expect(pager().props.scrollEnabled).toBe(true);
    expect(mockScreen.options?.gestureEnabled).toBe(true);
    expect(screen.getByRole("button", { name: CARD_COPY.share })).toBeTruthy();
    expect(screen.getByTestId("card-template-pager").props.accessible).toBe(
      true,
    );
  });

  it("one finger drags the photo, only as far as its edge; the drawing carries it", async () => {
    await openWith(PHOTO);
    const surface = await startAdjust();
    const before = requestsOf("draw").length;
    await fireEvent(surface, "responderGrant", gesture([touch(100, 300)]));
    await fireEvent(surface, "responderMove", gesture([touch(130, 280)]));
    await waitFor(() => expect(lastFraming()?.x).toBeGreaterThan(0));
    const f = lastFraming()!;
    // A 3:4 photo fills the card's height: it slides sideways, by its
    // 180 px overhang at most, and not up or down.
    expect(f.x).toBeLessThanOrEqual(180);
    expect(f.y).toBe(0);
    await fireEvent(surface, "responderMove", gesture([touch(900, 280)]));
    await waitFor(() => expect(lastFraming()?.x).toBe(180));
    await fireEvent(surface, "responderRelease", gesture([]));
    expect(requestsOf("draw").length).toBeGreaterThan(before);
    // The card's words are the same in every drawing.
    expect(requestsOf("draw").at(-1)!.lines).toEqual(
      requestsOf("draw").at(0)!.lines,
    );
  });

  it("two fingers pinch, between 100 % and 400 %, with a tick at each limit", async () => {
    await openWith(PHOTO);
    const surface = await startAdjust();
    await fireEvent(surface, "responderGrant", gesture([touch(100, 300)]));
    await fireEvent(
      surface,
      "responderStart",
      gesture([touch(100, 300), touch(200, 300)]),
    );
    await fireEvent(
      surface,
      "responderMove",
      gesture([touch(50, 300), touch(250, 300)]),
    );
    await waitFor(() => expect(lastFraming()?.zoom).toBeCloseTo(2));
    await fireEvent(
      surface,
      "responderMove",
      gesture([touch(-900, 300), touch(1100, 300)]),
    );
    await waitFor(() => expect(lastFraming()?.zoom).toBe(4));
    expect(haptic.light).toHaveBeenCalledTimes(1);
    // Pinching in stops at 100 %: Fill never shows an empty edge.
    await fireEvent(
      surface,
      "responderMove",
      gesture([touch(149, 300), touch(151, 300)]),
    );
    await waitFor(() => expect(lastFraming()?.zoom).toBe(1));
    expect(screen.getByTestId("card-adjust-hint")).toHaveTextContent(
      `${CARD_COPY.adjust.gestureHint} Fill, 100 %`,
    );
    // Lifting one finger carries on as a drag from where the pinch left off.
    await fireEvent(surface, "responderEnd", gesture([touch(151, 300)]));
    await fireEvent(surface, "responderMove", gesture([touch(161, 300)]));
    await waitFor(() => expect(lastFraming()?.x).toBeGreaterThan(0));
  });

  it("while dragging, one drawing is in flight and only the latest waits (RD-62)", async () => {
    await openWith(PHOTO);
    const surface = await startAdjust();
    const k = 1080 / (surface.props.style as { width: number }).width;
    CARD_CANVAS_TIMING.replyTimeoutMs = 50;
    mockWeb.hold.add("draw");
    const before = requestsOf("draw").length;
    await fireEvent(surface, "responderGrant", gesture([touch(100, 300)]));
    for (let i = 1; i <= 10; i++) {
      await fireEvent(
        surface,
        "responderMove",
        gesture([touch(100 + i * 2, 300)]),
      );
    }
    // Ten moves, one drawing sent: the page is still busy with it.
    expect(requestsOf("draw")).toHaveLength(before + 1);
    mockWeb.hold.delete("draw");
    // Then exactly one more: the latest framing, not the nine between.
    await waitFor(() => expect(requestsOf("draw")).toHaveLength(before + 2));
    expect(lastFraming()!.x).toBeCloseTo(Math.min(180, 20 * k), 6);
    // The superseded drawing never reports a failure.
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.adjust.done }),
      ).toBeTruthy(),
    );
    expect(screen.queryByText(CARD_COPY.renderFailed)).toBeNull();
  });

  it("Fit, Flip, and Reset change only the framing; templates keep it", async () => {
    await openWith(PHOTO);
    await startAdjust();
    const reset = () =>
      screen.getByRole("button", { name: CARD_COPY.adjust.reset });
    expect(reset()).toBeDisabled();
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.fit }),
    );
    await waitFor(() => expect(lastFraming()?.mode).toBe("fit"));
    await fireEvent.press(
      screen.getByRole("switch", { name: CARD_COPY.adjust.flip }),
    );
    await waitFor(() =>
      expect(lastFraming()).toEqual({
        mode: "fit",
        zoom: 1,
        x: 0,
        y: 0,
        flip: true,
      }),
    );
    expect(
      screen.getByRole("switch", { name: CARD_COPY.adjust.flip }),
    ).toBeChecked();
    expect(screen.getByTestId("card-adjust-hint")).toHaveTextContent(
      `${CARD_COPY.adjust.gestureHint} Fit, 100 %, flipped`,
    );
    // Fill again keeps the flip and starts centered at its own size.
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.fill }),
    );
    await waitFor(() =>
      expect(lastFraming()).toMatchObject({ mode: "fill", flip: true }),
    );
    await fireEvent.press(reset());
    await waitFor(() =>
      expect(lastFraming()).toEqual({
        mode: "fill",
        zoom: 1,
        x: 0,
        y: 0,
        flip: false,
      }),
    );
    expect(haptic.selection).toHaveBeenCalled();
    // Flip, then leave Adjust and change template: the framing stays, and
    // the neighbour pages are drawn with it.
    await fireEvent.press(
      screen.getByRole("switch", { name: CARD_COPY.adjust.flip }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.done }),
    );
    await act(async () => {
      screen.getByTestId("card-template-pager").props.onAccessibilityAction({
        nativeEvent: { actionName: "increment" },
      });
    });
    await waitFor(() =>
      expect(
        (requestsOf("draw").at(-1)!.design as { template: string }).template,
      ).toBe("spotlight"),
    );
    expect(lastFraming()?.flip).toBe(true);
    await waitFor(() =>
      expect(
        (requestsOf("snapshots").at(-1) as { framing?: Framing }).framing?.flip,
      ).toBe(true),
    );
  });

  it("VoiceOver: swipe up or down zooms, and the actions move it", async () => {
    await openWith(PHOTO);
    const surface = await startAdjust();
    expect(surface.props.accessibilityLabel).toBe(CARD_COPY.adjust.media);
    expect(surface.props.accessibilityHint).toBe(CARD_COPY.adjust.mediaHint);
    expect(surface.props.accessibilityValue).toEqual({ text: "Fill, 100 %" });
    const act_ = (actionName: string) =>
      act(async () => {
        screen
          .getByTestId("card-framing-surface")
          .props.onAccessibilityAction({ nativeEvent: { actionName } });
      });
    await act_("increment");
    expect(
      screen.getByTestId("card-framing-surface").props.accessibilityValue,
    ).toEqual({ text: "Fill, 125 %" });
    await act_("left");
    await waitFor(() => expect(lastFraming()?.x).toBe(-60));
    await act_("up");
    await waitFor(() => expect(lastFraming()?.y).toBe(-60));
    await act_("decrement");
    await waitFor(() => expect(lastFraming()?.zoom).toBe(1));
    // Two swipes before a render: both count (review #7).
    await act(async () => {
      const s = screen.getByTestId("card-framing-surface");
      s.props.onAccessibilityAction({
        nativeEvent: { actionName: "increment" },
      });
      s.props.onAccessibilityAction({
        nativeEvent: { actionName: "increment" },
      });
    });
    await waitFor(() => expect(lastFraming()?.zoom).toBeCloseTo(1.5625, 6));
    const names = (
      surface.props.accessibilityActions as { name: string; label?: string }[]
    ).map((a) => a.label ?? a.name);
    expect(names).toEqual([
      "increment",
      "decrement",
      CARD_COPY.adjust.move.left,
      CARD_COPY.adjust.move.right,
      CARD_COPY.adjust.move.up,
      CARD_COPY.adjust.move.down,
    ]);
  });

  it("a video: the preview is placed and mirrored like the export, which gets the same framing", async () => {
    const exportVideo = jest.fn(
      async (_o: Parameters<CardMediaKit["exportVideo"]>[0]) =>
        output as unknown as CardFile,
    );
    const shareFile = jest.fn(async () => "shared" as const);
    await openWith(CLIP, { exportVideo, shareFile });
    // Unchanged framing: a landscape clip fills the card's height, centered.
    await waitFor(() =>
      expect(mockVideoLayer.placement).toMatchObject({ flip: false }),
    );
    const p0 = mockVideoLayer.placement as {
      left: number;
      top: number;
      width: number;
      height: number;
    };
    // Each axis is scaled to the box inside the 1-point border, which is a
    // hair off 9:16, so the clip's shape is 16:9 to within that hair.
    expect(p0.top).toBeCloseTo(0, 6);
    expect(p0.width / p0.height).toBeCloseTo(16 / 9, 1);
    // Centered in the 298-point box inside the 300-point card's border.
    expect(p0.left + p0.width / 2).toBeCloseTo(149, 6);
    await startAdjust();
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.fit }),
    );
    await fireEvent.press(
      screen.getByRole("switch", { name: CARD_COPY.adjust.flip }),
    );
    await waitFor(() =>
      expect(mockVideoLayer.placement).toMatchObject({ flip: true }),
    );
    // Fit: the whole frame across the card's width, letterboxed.
    const p1 = mockVideoLayer.placement as { left: number; width: number };
    expect(p1.left).toBeCloseTo(0, 6);
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.done }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.shareVideo }),
      ).not.toBeDisabled(),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    );
    await waitFor(() => expect(shareFile).toHaveBeenCalledWith(output));
    expect(exportVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceUri: CLIP.uri,
        framing: { mode: "fit", zoom: 1, x: 0, y: 0, flip: true },
      }),
    );
    // The overlay is drawn unflipped: only the clip is mirrored.
    expect(requestsOf("export").at(-1)).toMatchObject({ mime: "image/png" });
    // Nothing about the media or its framing reaches the account.
    expect(
      mockApi.request.mock.calls.filter(
        ([, o]) => o?.method && o.method !== "GET",
      ),
    ).toEqual([]);
    expect(JSON.stringify(mockApi.request.mock.calls)).not.toMatch(
      /clip\.mov|framing|flip/,
    );
  });

  it("an R1 binary (no framed export) offers Adjust for a photo but not a video", async () => {
    const exportVideo = jest.fn(
      async (_o: Parameters<CardMediaKit["exportVideo"]>[0]) =>
        output as unknown as CardFile,
    );
    let next: typeof PHOTO | typeof CLIP = CLIP;
    await openGoalComposer(
      {},
      withPicker(
        async () => next,
        { ...ALL_MEDIA, videoFraming: false },
        { exportVideo, shareFile: jest.fn(async () => "shared" as const) },
      ),
    );
    await chooseMedia(CARD_COPY.media, CARD_COPY.mediaMenu.library);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.shareVideo }),
      ).not.toBeDisabled(),
    );
    expect(screen.queryByTestId("card-adjust")).toBeNull();
    // The preview covers the card, centered and unflipped, as the export will.
    const p = mockVideoLayer.placement as {
      left: number;
      top: number;
      width: number;
      height: number;
      flip: boolean;
    };
    expect(p.flip).toBe(false);
    expect(p.top).toBeCloseTo(0, 6);
    expect(p.left + p.width / 2).toBeCloseTo(149, 6);
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    );
    await waitFor(() => expect(exportVideo).toHaveBeenCalled());
    expect(exportVideo.mock.calls[0]![0]).not.toHaveProperty("framing");
    next = PHOTO;
    await chooseMedia(
      CARD_COPY.mediaVideo("0:12"),
      CARD_COPY.mediaMenu.library,
    );
    expect(await screen.findByTestId("card-adjust")).toBeTruthy();
  });

  it("an unchanged framing exports exactly as R1 did (no framing sent)", async () => {
    const exportVideo = jest.fn(
      async (_o: Parameters<CardMediaKit["exportVideo"]>[0]) =>
        output as unknown as CardFile,
    );
    await openWith(CLIP, {
      exportVideo,
      shareFile: jest.fn(async () => "shared" as const),
    });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.shareVideo }),
      ).not.toBeDisabled(),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.shareVideo }),
    );
    await waitFor(() => expect(exportVideo).toHaveBeenCalled());
    expect(exportVideo.mock.calls[0]![0]).not.toHaveProperty("framing");
  });

  it("new media starts unframed; removing it leaves Adjust", async () => {
    const { replaceWith } = await openWith(PHOTO);
    await startAdjust();
    await fireEvent.press(
      screen.getByRole("switch", { name: CARD_COPY.adjust.flip }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.adjust.done }),
    );
    await waitFor(() => expect(lastFraming()?.flip).toBe(true));
    replaceWith({ ...PHOTO, base64: "T1RIRVI=" });
    await chooseMedia(CARD_COPY.mediaPhoto, CARD_COPY.mediaMenu.library);
    await waitFor(() =>
      expect(lastFraming()).toEqual({
        mode: "fill",
        zoom: 1,
        x: 0,
        y: 0,
        flip: false,
      }),
    );
    await chooseMedia(CARD_COPY.mediaPhoto, CARD_COPY.mediaMenu.remove);
    expect(screen.queryByTestId("card-adjust")).toBeNull();
    await waitFor(() =>
      expect(
        (requestsOf("draw").at(-1)!.design as { background: string })
          .background,
      ).toBe("dark"),
    );
  });
});
