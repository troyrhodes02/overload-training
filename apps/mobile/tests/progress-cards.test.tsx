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
import { Share } from "react-native";
import {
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
  shareCardImage,
} from "../src/cards/card-share";
import { pickCardPhoto } from "../src/cards/card-photo";
import { cardPreviewSize, progressCardHref } from "../src/cards/card-model";
import { CARD_CANVAS_TIMING } from "../src/cards/CardCanvas";
import { focusManager, type QueryClient } from "@tanstack/react-query";
import {
  ProgressCardScreen,
  loadCardPhotoPicker,
} from "../src/cards/ProgressCardScreen";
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
jest.mock("expo-router", () => ({
  Stack: {
    Screen: ({
      options,
    }: {
      options?: {
        unstable_headerLeftItems?: (
          p: object,
        ) => { element?: React.ReactNode }[];
      };
    }) => <>{options?.unstable_headerLeftItems?.({})[0]?.element}</>,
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
  getMediaLibraryPermissionsAsync: jest.fn(),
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

async function openGoalComposer(
  extra: Record<string, unknown> = {},
  pickPhoto: Parameters<typeof ProgressCardScreen>[0]["pickPhoto"] = null,
) {
  serve({ "GET /cards/goals/goal-1": GOAL, ...extra });
  await render(
    <Providers>
      <ProgressCardScreen kind="goal" id="goal-1" pickPhoto={pickPhoto} />
    </Providers>,
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: CARD_COPY.share }),
    ).not.toBeDisabled(),
  );
}

// ---------------------------------------------------------------- M1

describe("M1 entry buttons", () => {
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

  it("a reached goal offers Share achievement, which opens the goal card", async () => {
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
    "finished %s with sets %s → Share a set shown %s",
    async (finished, withSets, shown) => {
      mockApi.request.mockImplementation(async (raw: string) => {
        const path = raw.replace(/\?fields=core$/, "");
        if (path === "/history/ls-1") return workout(finished, withSets);
        if (path === "/workouts/ls-1")
          return { workout: { status: "complete" }, progression: [] };
        throw new ApiError("not_found", "nope", 404);
      });
      await render(
        <Providers>
          <LoggedWorkoutScreen loggedSessionId="ls-1" inProgress={false} />
        </Providers>,
      );
      await screen.findByText(/Old Gym/);
      const button = screen.queryByRole("button", { name: CARD_COPY.shareSet });
      if (!shown) {
        expect(button).toBeNull();
        return;
      }
      expect(button).not.toBeNull();
      expect(button!.props.accessibilityHint).toBe(CARD_COPY.shareSetHint);
      await fireEvent.press(button!);
      expect(mockRouter.push).toHaveBeenCalledWith(
        "/progress-card?kind=workout&id=ls-1",
      );
    },
  );

  it("hrefs and the preview size", () => {
    expect(progressCardHref("workout", "a/b")).toBe(
      "/progress-card?kind=workout&id=a%2Fb",
    );
    expect(cardPreviewSize(393)).toEqual({ width: 244, height: 434 });
    expect(cardPreviewSize(1024)).toEqual({ width: 280, height: 498 });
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
      document: { getElementById: () => canvas, fonts: { add() {} } },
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

describe("the card photo", () => {
  const picker = ImagePicker.launchImageLibraryAsync as jest.Mock;
  const manipulate = ImageManipulator.manipulate as jest.Mock;

  function manipulator(base64: string | undefined = "UEhPVE8=") {
    const resize = jest.fn();
    const saveAsync = jest.fn(async () => ({
      uri: "file:///cache/manipulated.jpg",
      base64,
    }));
    manipulate.mockReturnValue({
      resize,
      renderAsync: async () => ({ saveAsync, release() {} }),
      release() {},
    });
    return { resize, saveAsync };
  }

  it("picks without EXIF, covers the card, re-encodes, and deletes both files", async () => {
    picker.mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///cache/picked.heic", width: 3024, height: 4032 }],
    });
    const m = manipulator();
    await expect(pickCardPhoto()).resolves.toEqual({ base64: "UEhPVE8=" });
    expect(picker).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ["images"], exif: false }),
    );
    expect(m.resize).toHaveBeenCalledWith({ width: 1440, height: 1920 });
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

  it("cancel is null; a denied library is 'denied'; a broken image is 'failed'", async () => {
    picker.mockResolvedValueOnce({ canceled: true, assets: null });
    await expect(pickCardPhoto()).resolves.toBeNull();

    picker.mockRejectedValueOnce(new Error("denied"));
    (
      ImagePicker.getMediaLibraryPermissionsAsync as jest.Mock
    ).mockResolvedValueOnce({ status: "denied" });
    await expect(pickCardPhoto()).resolves.toBe("denied");

    picker.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: "file:///cache/picked.jpg", width: 10, height: 10 }],
    });
    manipulate.mockImplementationOnce(() => {
      throw new Error("decode");
    });
    await expect(pickCardPhoto()).resolves.toBe("failed");
    expect(mockFs).toContain("delete file:///cache/picked.jpg");
  });

  it("a build without the picker offers no photo", () => {
    expect(loadCardPhotoPicker(() => false)).toBeNull();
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
      screen.getByRole("switch", { name: "Display name" }).props.value,
    ).toBe(false);
    expect(screen.getByRole("switch", { name: "Username" }).props.value).toBe(
      false,
    );
    expect(screen.getByRole("switch", { name: "Date" }).props.value).toBe(true);
    // The fonts and the mark arrive before the first drawing.
    expect(mockWeb.requests[0].type).toBe("init");
  });

  it("a switch redraws the card with exactly that line", async () => {
    await openGoalComposer();
    await fireEvent(
      screen.getByRole("switch", { name: "Username" }),
      "valueChange",
      true,
    );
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
        <ProgressCardScreen kind="goal" id="goal-1" pickPhoto={null} />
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
        <ProgressCardScreen kind="goal" id="goal-1" pickPhoto={null} />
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

describe("M3 photo", () => {
  it("no picker in the build: no Photo choice", async () => {
    await openGoalComposer({}, null);
    expect(screen.queryByRole("button", { name: "Photo" })).toBeNull();
    expect(screen.getByRole("button", { name: "Dark" })).toBeTruthy();
  });

  it("a cancelled picker keeps the previous style", async () => {
    const pick = jest.fn(async () => null);
    await openGoalComposer({}, pick);
    await fireEvent.press(screen.getByRole("button", { name: "Photo" }));
    await waitFor(() => expect(pick).toHaveBeenCalled());
    expect(
      screen.getByRole("button", { name: "Dark" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      requestsOf("draw").every(
        (r) => (r.design as { background: string }).background !== "photo",
      ),
    ).toBe(true);
  });

  it("a denied library says so and Dark keeps working", async () => {
    await openGoalComposer({}, async () => "denied" as const);
    await fireEvent.press(screen.getByRole("button", { name: "Photo" }));
    expect(await screen.findByText(CARD_COPY.photoPermission)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: CARD_COPY.share }),
    ).not.toBeDisabled();
  });

  it("a chosen photo is drawn from memory and shared as a JPEG", async () => {
    await openGoalComposer({}, async () => ({ base64: "UEhPVE8=" }));
    await fireEvent.press(screen.getByRole("button", { name: "Photo" }));
    await waitFor(() =>
      expect(
        (requestsOf("draw").at(-1)!.design as { background: string })
          .background,
      ).toBe("photo"),
    );
    expect(requestsOf("photo").at(-1)!.base64).toBe("UEhPVE8=");
    expect(
      screen.getByRole("button", { name: CARD_COPY.changePhoto }),
    ).toBeTruthy();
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
        <ProgressCardScreen kind="workout" id="ls-1" pickPhoto={null} />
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
        <ProgressCardScreen kind="workout" id="ls-1" pickPhoto={null} />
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
        <ProgressCardScreen kind="workout" id="ls-1" pickPhoto={null} />
      </Providers>,
    );
    expect(await screen.findByText(CARD_COPY.noSets)).toBeTruthy();
  });

  it("an offline read offers Try again", async () => {
    serve({ "GET /cards/workouts/ls-1": new ApiError("network", "offline") });
    await render(
      <Providers>
        <ProgressCardScreen kind="workout" id="ls-1" pickPhoto={null} />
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
        <ProgressCardScreen kind="goal" id="goal-1" pickPhoto={null} />
      </Providers>,
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: CARD_COPY.share }),
      ).not.toBeDisabled(),
    );
    await fireEvent(
      screen.getByRole("switch", { name: "Username" }),
      "valueChange",
      true,
    );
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
    expect(screen.getByRole("switch", { name: "Username" }).props.value).toBe(
      true,
    );
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    focusManager.setFocused(undefined);
  });

  it("#4 a reloaded page's stale request never marks a good drawing failed", async () => {
    CARD_CANVAS_TIMING.replyTimeoutMs = 60;
    await openGoalComposer();
    // The page is about to be killed: the next draw gets no answer.
    mockWeb.hold.add("draw");
    await fireEvent(
      screen.getByRole("switch", { name: "Date" }),
      "valueChange",
      false,
    );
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

  it("#5 the style can't change while the image is being prepared", async () => {
    let release: (v: unknown) => void = () => undefined;
    let reads = 0;
    const pick = jest.fn(async () => ({ base64: "UEhPVE8=" }));
    await openGoalComposer(
      {
        "GET /cards/goals/goal-1": () =>
          ++reads === 1 ? GOAL : new Promise((r) => (release = r)),
      },
      pick,
    );
    await fireEvent.press(
      screen.getByRole("button", { name: CARD_COPY.share }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Photo" }));
    expect(pick).not.toHaveBeenCalled();
    release(GOAL);
    await waitFor(() => expect(shareSpy).toHaveBeenCalled());
    expect(requestsOf("export").at(-1)).toMatchObject({ mime: "image/png" });
    expect(
      screen.getByRole("button", { name: "Dark" }).props.accessibilityState,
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
        <ProgressCardScreen kind="goal" id="goal-1" pickPhoto={null} />
      </Providers>,
    );
    expect(await screen.findByText(CARD_COPY.identityMissing)).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Display name" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Username" })).toBeNull();
  });
});
