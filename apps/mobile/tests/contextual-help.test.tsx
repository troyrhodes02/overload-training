/**
 * Overload 2.0 A5 PR 4 (design §12 CX1–CX3, §17, §21, §25; spec §8.7,
 * §11.2, §15, AC 7–8; RD-A5-8, RD-A5-9, RD-A5-52, RD-A5-61): the iPhone "?"
 * and its help sheet. A call's "?" exists only with the call the server
 * returned; the sheet repeats the call's own chip, action and evidence and
 * the kind's explanation; the article opens inside the sheet; nothing
 * navigates; closing returns VoiceOver focus to the "?"; the article text
 * loads on demand. Each CX3 entry point opens its own article.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AccessibilityInfo, Linking, View } from "react-native";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { articlesFor, helpArticle } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  HELP_CONTEXTS,
  HELP_CONTEXT_IDS,
  callHelp,
  callHelpKind,
  type CallHelpInput,
  type CallHelpKind,
  type HelpContextId,
} from "@overload/shared/help/contextual";
import { sheetSteps } from "@overload/shared/help/sheet";
import { plainHelpText } from "@overload/shared/help/values";
import { HelpButton } from "../src/help/HelpButton";
import { HelpSheetHost } from "../src/help/HelpSheetHost";
import { iosRelated } from "../src/help/help-model";
import { DeloadWeekBanner } from "../src/insights/DeloadWeekBanner";
import { LockLine } from "../src/plan/builder-ui";
import { RirPicker } from "../src/workout/RirPicker";
import { Providers } from "./harness";

jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));

// The sheet's Modal as a host that keeps its props while hidden, so a test
// can play iOS's `onDismiss` after the slide (RN's mock renders nothing).
jest.mock("react-native/Libraries/Modal/Modal", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  function Modal(props: { visible?: boolean; children?: React.ReactNode }) {
    return createElement(
      "RCTModalHostView",
      { ...props, testID: "help-sheet-modal" },
      props.visible === false ? null : props.children,
    );
  }
  return { __esModule: true, default: Modal };
});

// Counts evaluations of the sheet's catalogue parts (RD-A5-52).
let mockCatalogEvaluations = 0;
jest.mock("../src/help/HelpSheetCatalog", () => {
  mockCatalogEvaluations += 1;
  return jest.requireActual("../src/help/HelpSheetCatalog");
});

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

const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
const focusEvent = jest
  .spyOn(AccessibilityInfo, "sendAccessibilityEvent")
  .mockImplementation(() => {});

beforeEach(() => {
  jest.clearAllMocks();
  mockFontScale = 1;
});

/** One call of each CX1 kind, with its own words (RD-A5-61). */
const CALLS: Record<CallHelpKind, CallHelpInput> = {
  progress: input(
    "progress",
    "Try 185 lb today (+5 lb)",
    "8 reps on every set, 2 sessions running at Northside Strength",
    { tag: "progress" },
  ),
  progressBodyweight: input(
    "progress",
    "Add a rep or make it harder today",
    "12 reps on every set, 2 sessions running",
    { tag: "progress", externalLoad: false },
  ),
  progressReleased: input(
    "progress",
    "Try 190 lb today (+5 lb)",
    "Flat trend, but every set had 2+ in reserve",
    { tag: "progress", rirEffect: "released_stall" },
  ),
  // The exercise page's call carries no RIR qualifier (RD-A5-109).
  progressGeneral: input(
    "progress",
    "Try 190 lb next time (+5 lb)",
    "8 reps on every set, 2 sessions running",
    { tag: "progress", rirEffect: "unknown", when: "next" },
  ),
  hold: input("hold", "Stay at 185 lb today", "7 reps on the last set", {}),
  holdGeneral: input(
    "hold",
    "Stay at 185 lb next time",
    "Top of range, but a set was at 0 RIR",
    { rirEffect: "unknown", when: "next" },
  ),
  holdAtLimit: input(
    "hold",
    "Stay at 185 lb today",
    "Top of range, but a set was at 0 RIR",
    { rirEffect: "held_at_limit" },
  ),
  holdFlat: input(
    "hold",
    "Stay at 185 lb today",
    "e1RM flat across 3 sessions",
    { tag: "stalled" },
  ),
  reassess: input(
    "reassess",
    "Reassess 185 lb today",
    "A set fell below 6 reps",
    {},
  ),
  deload: input(
    "deload",
    "Lower the weight today",
    "A set below 8 reps, 2 sessions running at Northside Strength",
    { tag: "deload" },
  ),
  deloadWeek: input(
    "scheduled_deload",
    "Deload week: 165 lb today",
    "Planned recovery, every lift",
    {},
  ),
};

function input(
  kind: CallHelpInput["recommendation"]["kind"],
  action: string,
  evidence: string,
  patch: Partial<CallHelpInput>,
): CallHelpInput {
  return {
    recommendation: {
      kind,
      tone: kind === "hold" || kind === "scheduled_deload" ? "quiet" : "strong",
      action,
      evidence,
    },
    tag: null,
    rirEffect: null,
    repTarget: "6–8",
    when: "today",
    externalLoad: true,
    ...patch,
  };
}

const CHIP_WORDS: Record<string, string> = {
  progress: "Progress",
  deload: "Deload",
  holdFlat: "Hold — trend flat",
  deloadWeek: "Deload week",
};

async function show(ui: React.ReactElement) {
  await render(<Providers>{ui}</Providers>);
}

const modal = () =>
  screen.getByTestId("help-sheet-modal", { includeHiddenElements: true });

const helpButton = (context: HelpContextId) =>
  screen.queryByTestId(`help-button-${context}`);

async function openSheet(context: HelpContextId) {
  await act(async () => fireEvent.press(helpButton(context)!));
  return screen.getByTestId("help-sheet");
}

/** Let the on-demand article parts resolve. */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  });

function expectNoNavigation() {
  expect(router.push).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
  expect(router.back).not.toHaveBeenCalled();
  expect(openURL).not.toHaveBeenCalled();
}

describe("the article text loads on demand (RD-A5-52)", () => {
  // First in the file: nothing before it has opened a sheet.
  it("the catalogue parts are evaluated on the first open, never before", async () => {
    await show(<HelpButton context="workout.call" call={CALLS.progress} />);
    expect(mockCatalogEvaluations).toBe(0);
    const s = within(await openSheet("workout.call"));
    expect(s.getByTestId("call-help")).toBeTruthy();
    await settle();
    expect(mockCatalogEvaluations).toBe(1);
    expect(s.queryByTestId("help-sheet-loading")).toBeNull();
    const article = helpArticle(callHelp(CALLS.progress).articleId, "ios")!;
    expect(
      s.getByRole("button", { name: new RegExp(article.title) }),
    ).toBeTruthy();
  });
});

describe("the call's ? (CX1, AC 7)", () => {
  it("is absent with no call, so a Free account (call withheld) never sees it", async () => {
    await show(<HelpButton context="workout.call" call={null} />);
    expect(helpButton("workout.call")).toBeNull();
    await show(<HelpButton context="exercise.call" />);
    expect(helpButton("exercise.call")).toBeNull();
  });

  it("is a labelled button with a 44-point target when a call was returned", async () => {
    await show(<HelpButton context="workout.call" call={CALLS.progress} />);
    const b = helpButton("workout.call")!;
    expect(b.props.accessibilityRole).toBe("button");
    expect(b.props.accessibilityLabel).toBe("Why this call?");
    const style =
      typeof b.props.style === "function"
        ? b.props.style({ pressed: false })
        : b.props.style;
    expect(style).toEqual(expect.objectContaining({ width: 44, height: 44 }));
    expect(screen.queryByTestId("help-sheet")).toBeNull();
  });

  it.each(Object.keys(CALLS) as CallHelpKind[])(
    "%s: the sheet shows the call's own chip, action and evidence, and the kind's words",
    async (kind) => {
      const call = CALLS[kind];
      expect(callHelpKind(call)).toBe(kind);
      const model = callHelp(call);
      await show(<HelpButton context="workout.call" call={call} />);
      const sheet = await openSheet("workout.call");
      const s = within(sheet);
      expect(sheet.props.accessibilityViewIsModal).toBe(true);
      expect(s.getByRole("header", { name: model.title })).toBeTruthy();
      expect(s.getByTestId("call-help-action")).toHaveTextContent(
        call.recommendation.action,
      );
      // Verbatim, with a full stop (never reworded or recomputed).
      expect(s.getByTestId("call-help-evidence")).toHaveTextContent(
        `${call.recommendation.evidence}.`,
      );
      expect(s.getByText(/Your plan says 6–8 reps\./)).toBeTruthy();
      expect(
        s.getByText(plainHelpText(model.explanation), { exact: false }),
      ).toBeTruthy();
      const chip = model.tag ? CHIP_WORDS[model.tag] : null;
      if (chip) expect(s.getByText(chip)).toBeTruthy();
      else expect(s.queryByText("Progress")).toBeNull();
      expect(s.getAllByTestId("help-step-disc")).toHaveLength(
        model.steps.length,
      );
      await settle();
      const article = helpArticle(model.articleId, "ios")!;
      expect(s.getByRole("button", { name: new RegExp(article.title) }));
      expect(s.getByRole("button", { name: HELP_COPY.backToSet })).toBeTruthy();
      expectNoNavigation();
    },
  );

  it("the bodyweight progress call talks about reps, never a load (RD-A5-61)", async () => {
    const model = callHelp(CALLS.progressBodyweight);
    await show(
      <HelpButton context="workout.call" call={CALLS.progressBodyweight} />,
    );
    const s = within(await openSheet("workout.call"));
    expect(s.getByText(model.title)).toBeTruthy();
    expect(plainHelpText(model.explanation)).not.toMatch(/\d+ lb/);
    expect(s.getByTestId("call-help-action")).toHaveTextContent(
      "Add a rep or make it harder today",
    );
  });

  it("leaves out the plan line when the card shows no target", async () => {
    await show(
      <HelpButton
        context="exercise.call"
        call={{ ...CALLS.hold, repTarget: null, when: "next" }}
      />,
    );
    const s = within(await openSheet("exercise.call"));
    expect(s.queryByText(/Your plan says/)).toBeNull();
    // Outside a workout the sheet closes with Done.
    expect(s.getByRole("button", { name: HELP_COPY.done })).toBeTruthy();
    expect(s.queryByRole("button", { name: HELP_COPY.backToSet })).toBeNull();
  });
});

describe("the article inside the sheet (CX2, RD-A5-9)", () => {
  it("opens in the same sheet with no deep link or contact, and Back returns", async () => {
    const model = callHelp(CALLS.progress);
    const article = helpArticle(model.articleId, "ios")!;
    await show(<HelpButton context="workout.call" call={CALLS.progress} />);
    const sheet = await openSheet("workout.call");
    await settle();
    await act(async () =>
      fireEvent.press(
        within(sheet).getByRole("button", { name: new RegExp(article.title) }),
      ),
    );
    await settle();
    const s = within(screen.getByTestId("help-sheet"));
    expect(s.getByTestId(`help-sheet-article-${article.id}`)).toBeTruthy();
    expect(s.getByRole("header", { name: article.title })).toBeTruthy();
    expect(s.queryByTestId("call-help")).toBeNull();
    // No deep link, tour or contact action inside the sheet.
    expect(s.queryByRole("link")).toBeNull();
    expect(s.queryByText(HELP_COPY.stillStuckContact)).toBeNull();
    await act(async () =>
      fireEvent.press(s.getByRole("button", { name: HELP_COPY.back })),
    );
    expect(screen.getByTestId("call-help")).toBeTruthy();
    expect(screen.getByRole("header", { name: model.title })).toBeTruthy();
    expectNoNavigation();
  });

  it("an article with a tour shows no Take the tour inside a sheet (A5 PR 5, RD-A5-9)", async () => {
    const article = helpArticle("edit-a-finished-workout", "ios")!;
    expect(article.tour).toBe("fix-logged-workout");
    await show(<HelpButton context="history.editWorkout" />);
    const sheet = await openSheet("history.editWorkout");
    await settle();
    await act(async () =>
      fireEvent.press(
        within(sheet).getByRole("button", { name: HELP_COPY.readFullGuide }),
      ),
    );
    await settle();
    const s = within(screen.getByTestId("help-sheet"));
    expect(s.getByRole("header", { name: article.title })).toBeTruthy();
    expect(s.queryByText(/^Take the \d+-second tour$/)).toBeNull();
    expectNoNavigation();
  });

  it("a Related row opens inside the sheet too", async () => {
    await show(<HelpButton context="workout.rir" />);
    const sheet = await openSheet("workout.rir");
    await settle();
    await act(async () =>
      fireEvent.press(
        within(sheet).getByRole("button", { name: HELP_COPY.readFullGuide }),
      ),
    );
    await settle();
    const first = helpArticle(HELP_CONTEXTS["workout.rir"].articleId, "ios")!;
    const related = first.related
      .map((id) => helpArticle(id, "ios"))
      .find(Boolean)!;
    await act(async () =>
      fireEvent.press(
        screen.getByRole("button", { name: new RegExp(related.title) }),
      ),
    );
    await settle();
    expect(screen.getByTestId(`help-sheet-article-${related.id}`)).toBeTruthy();
    await act(async () =>
      fireEvent.press(screen.getByRole("button", { name: HELP_COPY.back })),
    );
    expect(screen.getByTestId(`help-sheet-article-${first.id}`)).toBeTruthy();
    expectNoNavigation();
  });

  it("Back to the set closes the sheet and returns VoiceOver focus to the ?", async () => {
    await show(<HelpButton context="workout.call" call={CALLS.hold} />);
    const sheet = await openSheet("workout.call");
    await act(async () =>
      fireEvent.press(
        within(sheet).getByRole("button", { name: HELP_COPY.backToSet }),
      ),
    );
    expect(screen.queryByTestId("help-sheet")).toBeNull();
    // iOS reports the sheet gone; focus goes back to the "?".
    expect(modal().props.visible).toBe(false);
    await act(async () => modal().props.onDismiss());
    expect(focusEvent).toHaveBeenCalledTimes(1);
    expect(focusEvent.mock.calls[0][1]).toBe("focus");
    expect(
      screen.queryByTestId("help-sheet-modal", { includeHiddenElements: true }),
    ).toBeNull();
    expect(helpButton("workout.call")).toBeTruthy();
    expectNoNavigation();
  });

  it("inside a HelpSheetHost the sheet renders beside the content, not inside the ?'s parent (RD-A5-113)", async () => {
    await show(
      <HelpSheetHost>
        <View testID="card">
          <HelpButton context="workout.call" call={CALLS.hold} />
        </View>
      </HelpSheetHost>,
    );
    const sheet = await openSheet("workout.call");
    expect(
      within(screen.getByTestId("card")).queryByTestId("help-sheet"),
    ).toBeNull();
    type Up = { parent: Up | null };
    let n: Up | null = sheet as unknown as Up;
    const card = screen.getByTestId("card");
    while (n) {
      expect(n).not.toBe(card);
      n = n.parent;
    }
    await act(async () =>
      fireEvent.press(
        within(sheet).getByRole("button", { name: HELP_COPY.backToSet }),
      ),
    );
    expect(screen.queryByTestId("help-sheet")).toBeNull();
    // The focus still goes back to the "?" once iOS reports the sheet gone.
    await act(async () => modal().props.onDismiss());
    expect(focusEvent).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByTestId("help-sheet-modal", { includeHiddenElements: true }),
    ).toBeNull();
    // A second open starts again at its first page.
    await openSheet("workout.call");
    expect(screen.getByTestId("call-help-action")).toBeTruthy();
  });

  it("the close capsule and a swipe down close it too", async () => {
    await show(<HelpButton context="workout.swap" />);
    await openSheet("workout.swap");
    await act(async () =>
      fireEvent.press(screen.getByRole("button", { name: HELP_COPY.close })),
    );
    expect(screen.queryByTestId("help-sheet")).toBeNull();
    await act(async () => modal().props.onDismiss());
    await openSheet("workout.swap");
    await act(async () => modal().props.onRequestClose());
    expect(screen.queryByTestId("help-sheet")).toBeNull();
  });

  it("is a page sheet that fades under Reduce Motion", async () => {
    await show(<HelpButton context="workout.swap" />);
    await openSheet("workout.swap");
    expect(modal().props.presentationStyle).toBe("pageSheet");
    expect(modal().props.animationType).toBe("slide");

    jest
      .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
      .mockResolvedValueOnce(true);
    await show(<HelpButton context="workout.swap" />);
    await openSheet("workout.swap");
    await settle();
    expect(modal().props.animationType).toBe("fade");
  });

  it("at the largest text size everything wraps and the buttons stretch", async () => {
    mockFontScale = 3.1;
    await show(<HelpButton context="workout.call" call={CALLS.deload} />);
    const s = within(await openSheet("workout.call"));
    await settle();
    // No fixed heights on text: the close action grows with its label.
    const close = s.getByRole("button", { name: HELP_COPY.backToSet });
    const style =
      typeof close.props.style === "function"
        ? close.props.style({ pressed: false })
        : close.props.style;
    expect(style.height).toBeUndefined();
    expect(style.minHeight).toBe(44);
    expect(style.alignSelf).toBe("stretch");
  });
});

describe("every CX3 context on iPhone opens its article (AC 8)", () => {
  const CX3 = HELP_CONTEXT_IDS.filter(
    (id) =>
      !HELP_CONTEXTS[id].byCall && HELP_CONTEXTS[id].platforms.includes("ios"),
  );

  it("covers the design's iPhone entry points, plan ones included", () => {
    expect([...CX3].sort()).toEqual(
      [
        "exercise.header",
        "exercise.trend",
        "history.editWorkout",
        "plan.lockLine",
        "plan.toFinish",
        "settings.privacy",
        "today.missedDay",
        "workout.correct",
        "workout.deloadWeek",
        "workout.gymWeight",
        "workout.rir",
        "workout.swap",
      ].sort(),
    );
  });

  it.each(CX3)(
    "%s: the summary and first steps, then the full guide in the sheet",
    async (context) => {
      const ctx = HELP_CONTEXTS[context];
      const article = helpArticle(ctx.articleId, "ios")!;
      expect(article).toBeTruthy();
      await show(<HelpButton context={context} />);
      expect(helpButton(context)!.props.accessibilityLabel).toBe(ctx.label);
      const sheet = await openSheet(context);
      await settle();
      const s = within(sheet);
      expect(s.getByRole("header", { name: article.title })).toBeTruthy();
      expect(s.getByTestId("help-sheet-summary")).toBeTruthy();
      expect(s.getByText(article.summary)).toBeTruthy();
      const steps = sheetSteps(article, "ios");
      expect(steps.length).toBeLessThanOrEqual(2);
      expect(s.queryAllByTestId("help-step-disc")).toHaveLength(steps.length);
      await act(async () =>
        fireEvent.press(
          s.getByRole("button", { name: HELP_COPY.readFullGuide }),
        ),
      );
      await settle();
      expect(
        screen.getByTestId(`help-sheet-article-${article.id}`),
      ).toBeTruthy();
      expectNoNavigation();
    },
  );

  it("a context not offered on iPhone renders nothing", async () => {
    const webOnly = HELP_CONTEXT_IDS.filter(
      (id) => !HELP_CONTEXTS[id].platforms.includes("ios"),
    );
    for (const id of webOnly) {
      await show(<HelpButton context={id} />);
      expect(helpButton(id)).toBeNull();
    }
  });
});

describe("components that carry a ? (CX3)", () => {
  it("the deload-week banner on the workout and Today; the summary line has none", async () => {
    await show(<DeloadWeekBanner help="workout" />);
    expect(helpButton("workout.deloadWeek")).toBeTruthy();
    const s = within(await openSheet("workout.deloadWeek"));
    expect(
      s.getByRole("button", { name: HELP_COPY.readFullGuide }),
    ).toBeTruthy();
    await show(<DeloadWeekBanner help="page" />);
    expect(helpButton("workout.deloadWeek")).toBeTruthy();
    await show(
      <DeloadWeekBanner message="A deload week: lighter on purpose." />,
    );
    expect(helpButton("workout.deloadWeek")).toBeNull();
  });

  it("the RIR label's What is RIR? on the card, not in the edit sheet", async () => {
    await show(
      <RirPicker help value={null} setNumber={1} onChange={() => {}} />,
    );
    expect(helpButton("workout.rir")!.props.accessibilityLabel).toBe(
      "What is RIR?",
    );
    await show(<RirPicker value={null} setNumber={1} onChange={() => {}} />);
    expect(helpButton("workout.rir")).toBeNull();
  });

  it("the RIR ? sits on the label's own line; the chip row holds only the chips (RD-A5-108)", async () => {
    await show(
      <RirPicker help value={null} setNumber={1} onChange={() => {}} />,
    );
    const picker = screen.getByTestId("rir-picker");
    const labelRow = within(picker).getByTestId("rir-label-row");
    const chips = within(picker).getByTestId("rir-chips");
    // Stacked rows: the picker is a column of the label row and the chips.
    expect(picker.children).toEqual([labelRow, chips]);
    expect(picker.props.style).not.toMatchObject({ flexDirection: "row" });
    expect(
      within(labelRow).getByTestId("help-button-workout.rir"),
    ).toBeTruthy();
    expect(within(chips).queryByTestId("help-button-workout.rir")).toBeNull();
    expect(
      within(chips)
        .getAllByRole("button")
        .map((b) => b.props.accessibilityLabel),
    ).toEqual([
      "Set 1 RIR 0",
      "Set 1 RIR 1",
      "Set 1 RIR 2",
      "Set 1 RIR 3",
      "Set 1 RIR 4 or more",
    ]);
  });

  it("the active block's lock line", async () => {
    await show(<LockLine />);
    expect(helpButton("plan.lockLine")!.props.accessibilityLabel).toBe(
      HELP_CONTEXTS["plan.lockLine"].label,
    );
  });
});

describe("Related in a sheet never lists a billing article (RD-A5-98)", () => {
  it("no iPhone article's Related, nor any iPhone article, is a billing one", () => {
    const billing = ["subscribe-on-iphone", "cancel-any-time"];
    for (const id of billing) expect(helpArticle(id, "ios")).toBeNull();
    const all = articlesFor("ios");
    expect(all.length).toBeGreaterThan(50);
    for (const a of all) {
      expect([
        a.id,
        iosRelated(a).filter((r) => billing.includes(r.id)),
      ]).toEqual([a.id, []]);
    }
  });
});

describe("the sheet's static imports (RD-A5-52)", () => {
  const src = (f: string) =>
    readFileSync(join(__dirname, "..", "src", "help", f), "utf8");
  const statics = (f: string) =>
    [...src(f).matchAll(/^import[^;]*?from "([^"]+)";/gms)].map((m) => m[1]);

  it("the ?, the sheet and the call's words never import the catalogue", () => {
    for (const f of [
      "HelpButton.tsx",
      "HelpSheet.tsx",
      "HelpSheetHost.tsx",
      "CallHelpView.tsx",
      "ArticleBody.tsx",
      "HelpActionButton.tsx",
      "platform.ts",
    ]) {
      const from = statics(f);
      expect(from).not.toContain("@overload/shared/help/catalog");
      expect(from).not.toContain("./help-model");
      expect(from).not.toContain("./HelpSheetCatalog");
    }
    // Required inside the on-demand loader only (RD-A5-105).
    expect(src("HelpSheet.tsx")).toMatch(
      /new Promise<SheetParts>\(\(resolve\) => \{[^}]*require\("\.\/HelpSheetCatalog"\)/,
    );
  });
});
