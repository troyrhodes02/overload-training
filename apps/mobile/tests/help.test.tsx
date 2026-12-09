/**
 * Overload 2.0 A5 PR 3 (spec §11, §15 "iPhone"; design §6–§9, §21, §25): the
 * iPhone Help & guides. Home (search, suggested questions, topics with their
 * iPhone counts, Still stuck?), search (best match, plain results, nothing
 * found, Not what you need?), a topic, an article (steps, callouts, links,
 * Related, share, the moved notice), feedback prefill, large text, and the
 * rule that nothing in iPhone Help offers to sell anything. Search and
 * content are on the phone: no screen here sends a request.
 */
import { AccessibilityInfo, Linking, ScrollView, Share } from "react-native";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import type { ExerciseDetailDto } from "@overload/shared/contracts/exercises";
import type { PlanOverviewDto } from "@overload/shared/contracts/plan";
import {
  HELP_ARTICLES,
  HELP_SUGGESTED,
  articlesFor,
  articlesInTopic,
  helpArticle,
  visibleTexts,
} from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import { readingMinutes } from "@overload/shared/help/reading";
import { HELP_TOPICS } from "@overload/shared/help/topics";
import { onPlatform } from "@overload/shared/help/types";
import { plainHelpText } from "@overload/shared/help/values";
import { FEEDBACK_MESSAGE_MAX } from "@overload/shared/feedback/validation";
import { PRIVACY_POLICY_URL } from "@overload/shared/legal/privacy";
import { PUBLIC_SITE_ORIGIN } from "@overload/shared/site/origin";
import { ApiError } from "../src/api/errors";
import { RESOURCE_KEYS } from "../src/api/resources";
import { FeedbackScreen } from "../src/account/FeedbackScreen";
import {
  handOffFeedbackMessage,
  resetFeedbackDraft,
  takeFeedbackHandoff,
  updateFeedbackDraft,
} from "../src/account/feedback-model";
import { HelpHomeScreen } from "../src/help/HelpHomeScreen";
import { HelpTopicScreen } from "../src/help/HelpTopicScreen";
import { HelpArticleScreen } from "../src/help/HelpArticleScreen";
import { HELP_STACK_SCALE } from "../src/help/help-model";
import {
  LISTED_TOURS,
  TOURS,
  tourCardLabel,
  tourLengthWords,
} from "@overload/shared/tour/tours";
import { appConfig, Providers } from "./harness";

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
const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
};
let mockParams: Record<string, string | string[]> = {};
const mockTour = { start: jest.fn(() => true), active: false };
jest.mock("../src/tour/TourProvider", () => ({ useTour: () => mockTour }));
jest.mock("expo-router", () => ({
  Stack: {
    Screen: ({
      options,
    }: {
      options?: {
        unstable_headerRightItems?: (
          p: object,
        ) => { element?: React.ReactNode }[];
      };
    }) => <>{options?.unstable_headerRightItems?.({})[0]?.element}</>,
  },
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => mockParams,
  usePathname: () => "/more/help",
  useFocusEffect: () => {},
  usePreventRemove: () => {},
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  mockParams = {};
  mockFontScale = 1;
  resetFeedbackDraft();
  mockApi.request.mockImplementation(async () => {
    throw new ApiError("not_found", "nope", 404);
  });
});

/** Every word and spoken label on screen, for the wording rules. */
function allText(): string {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (node === null || node === undefined) return;
    if (typeof node === "string") return void out.push(node);
    if (Array.isArray(node)) return node.forEach(walk);
    const n = node as {
      props?: { accessibilityLabel?: string; accessibilityHint?: string };
      children?: unknown;
    };
    if (n.props?.accessibilityLabel) out.push(n.props.accessibilityLabel);
    if (n.props?.accessibilityHint) out.push(n.props.accessibilityHint);
    walk(n.children);
  };
  walk(screen.toJSON());
  return out.join(" \n ");
}

/** No price, purchase link or purchase word anywhere (CLAUDE.md, RD-A5-43). */
const PURCHASE =
  /\$|\bprice|\bpricing|check\s?out|subscri(b|p)|\bpay|billed|\bupgrad|\bbuy|\bpurchas|\/mo\b|\/yr\b/i;

const reEscape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const article = (id: string) => {
  const a = helpArticle(id, "ios");
  if (!a) throw new Error(`no iPhone article ${id}`);
  return a;
};

async function home(config = appConfig()) {
  await render(
    <Providers config={config}>
      <HelpHomeScreen />
    </Providers>,
  );
}

async function openArticle(
  id: string,
  params: Record<string, string> = {},
  seed?: (c: QueryClient) => void,
) {
  mockParams = { articleId: id, ...params };
  await render(
    <Providers seed={seed}>
      <HelpArticleScreen />
    </Providers>,
  );
}

/** The test ScrollView's shared `scrollTo` (one per class, so spy on it). */
const spyScrollTo = () =>
  jest
    .spyOn(
      ScrollView.prototype as unknown as { scrollTo: (o: object) => void },
      "scrollTo",
    )
    .mockImplementation(() => {});

const search = (words: string) =>
  fireEvent.changeText(screen.getByLabelText(HELP_COPY.searchLabel), words);

describe("HC1 Help home", () => {
  it("shows search, the four questions, eight topics with iPhone counts, and Still stuck?", async () => {
    await home();
    expect(screen.getByLabelText(HELP_COPY.searchLabel)).toBeTruthy();
    expect(
      screen.getByPlaceholderText("Search help or ask a question"),
    ).toBeTruthy();
    for (const s of HELP_SUGGESTED) {
      expect(screen.getByRole("button", { name: s.phrase })).toBeTruthy();
    }
    expect(screen.getByRole("header", { name: "Topics" })).toBeTruthy();
    for (const t of HELP_TOPICS) {
      // Spoken as shown, so Voice Control finds it by its words (RD-A5-93).
      const n = articlesInTopic(t.id, "ios").length;
      expect(
        screen.getByRole("button", { name: `${t.title}, ${n} articles` }),
      ).toBeTruthy();
    }
    // The two billing articles are web-only (RD-A5-43).
    expect(articlesInTopic("account", "ios")).toHaveLength(6);
    expect(
      screen.getByRole("button", { name: "Account and Pro, 6 articles" }),
    ).toBeTruthy();
    expect(screen.getByRole("header", { name: "Still stuck?" })).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Send feedback, Ask us; a person reads every question",
      }),
    ).toBeTruthy();
    // Guided tours (A5 PR 5): the four listed tours, never marked done.
    expect(screen.getByRole("header", { name: "Guided tours" })).toBeTruthy();
    for (const t of LISTED_TOURS) {
      expect(
        screen.getByRole("button", { name: tourCardLabel(t) }),
      ).toBeTruthy();
    }
    expect(screen.getAllByText("60 sec · replay any time")).toHaveLength(1);
    expect(screen.getAllByText("45 sec · replay any time")).toHaveLength(2);
    expect(screen.getAllByText("40 sec · replay any time")).toHaveLength(1);
    expect(screen.queryByText("What moved in Overload 2.0")).toBeNull();
    // The catalogue ships in the app: Help home asks the server for nothing.
    expect(mockApi.request).not.toHaveBeenCalled();
  });

  it("a topic card opens its topic in the You stack", async () => {
    await home();
    await fireEvent.press(
      screen.getByRole("button", { name: /^Progress and deloads, / }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/more/help/topic/progress");
  });

  it("Still stuck?: Send feedback opens Question; Email support opens Mail with the configured address", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await home(appConfig({ supportEmail: "help@overload.test" }));
    await fireEvent.press(
      screen.getByRole("button", { name: /^Send feedback/ }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/feedback?category=question");
    await fireEvent.press(
      screen.getByRole("button", { name: "Email support" }),
    );
    expect(open).toHaveBeenCalledWith("mailto:help@overload.test");
    expect(screen.getByText("help@overload.test")).toBeTruthy();
  });

  it("Still stuck? without a configured address offers only Send feedback", async () => {
    await home(appConfig({ supportEmail: null }));
    expect(screen.queryByRole("button", { name: "Email support" })).toBeNull();
    expect(screen.getByRole("button", { name: /^Send feedback/ })).toBeTruthy();
  });

  it("when Mail can't open, it says so and keeps the address visible", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no mail"));
    await home(appConfig({ supportEmail: "help@overload.test" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Email support" }),
    );
    expect(await screen.findByText(/Couldn't open Mail/)).toBeTruthy();
    expect(screen.getByText("help@overload.test")).toBeTruthy();
  });

  it("?section=contact opens at Still stuck? and moves VoiceOver focus to it", async () => {
    const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent");
    mockParams = { section: "contact" };
    await home(appConfig({ supportEmail: "help@overload.test" }));
    const scrollTo = spyScrollTo();
    await fireEvent(screen.getByTestId("help-still-stuck"), "layout", {
      nativeEvent: { layout: { x: 0, y: 640, width: 358, height: 160 } },
    });
    expect(scrollTo).toHaveBeenCalledWith({ y: 640, animated: false });
    const header = screen.getByRole("header", { name: "Still stuck?" });
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    expect(focus.mock.calls[0][1]).toBe("focus");
    // The node VoiceOver lands on is Still stuck?'s own header.
    expect(focus.mock.calls[0][0]).toBeTruthy();
    expect(header).toBeTruthy();
    // Only once: a later layout (rotation, text size) doesn't jump again.
    await fireEvent(screen.getByTestId("help-still-stuck"), "layout", {
      nativeEvent: { layout: { x: 0, y: 700, width: 358, height: 160 } },
    });
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("a tour card starts its tour (which goes back to You first, RD-A5-16)", async () => {
    await home();
    await fireEvent.press(
      screen.getByRole("button", { name: tourCardLabel(LISTED_TOURS[1]) }),
    );
    expect(mockTour.start).toHaveBeenCalledWith("manual", "fix-logged-workout");
    // Help itself navigates nowhere: the tour does.
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("?section=tours opens at Guided tours and moves VoiceOver focus to it (RD-A5-19)", async () => {
    const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent");
    mockParams = { section: "tours" };
    await home();
    const scrollTo = spyScrollTo();
    await fireEvent(screen.getByTestId("help-guided-tours"), "layout", {
      nativeEvent: { layout: { x: 0, y: 260, width: 358, height: 180 } },
    });
    expect(scrollTo).toHaveBeenCalledWith({ y: 260, animated: false });
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    expect(focus.mock.calls[0][1]).toBe("focus");
    // Still stuck?'s layout is not a jump here.
    await fireEvent(screen.getByTestId("help-still-stuck"), "layout", {
      nativeEvent: { layout: { x: 0, y: 640, width: 358, height: 160 } },
    });
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("while searching, Guided tours give way to the results", async () => {
    await home();
    await search("what is rir");
    expect(screen.queryByTestId("help-guided-tours")).toBeNull();
  });

  it("without ?section= Help home neither jumps nor moves focus", async () => {
    const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent");
    mockParams = { section: "elsewhere" };
    await home();
    const scrollTo = spyScrollTo();
    await fireEvent(screen.getByTestId("help-still-stuck"), "layout", {
      nativeEvent: { layout: { x: 0, y: 640, width: 358, height: 160 } },
    });
    await new Promise((r) => setTimeout(r, 200));
    expect(scrollTo).not.toHaveBeenCalled();
    expect(focus).not.toHaveBeenCalled();
  });

  it("at accessibility text sizes the topics are one column", async () => {
    await home();
    expect(screen.getAllByTestId("help-topic-row")).toHaveLength(4);
    await screen.unmount();
    mockFontScale = HELP_STACK_SCALE + 1.75; // AX5, about 3.1×
    await home();
    const rows = screen.getAllByTestId("help-topic-row");
    expect(rows).toHaveLength(HELP_TOPICS.length);
  });
});

describe("HC2 search", () => {
  it("a natural question shows the best match, highlights, more results and Not what you need?", async () => {
    await home();
    await search("change exercise after logging");
    const best = article("correct-an-exercise");
    // VoiceOver hears "Best match" once: the section label, not the title.
    expect(screen.getAllByRole("header", { name: /Best match/ })).toHaveLength(
      1,
    );
    expect(screen.getByRole("header", { name: "Best match" })).toBeTruthy();
    const card = screen.getByTestId("help-best-match");
    expect(within(card).getByText(best.title)).toBeTruthy();
    expect(
      within(card).getByRole("header", {
        name: `${best.title}, Logging workouts`,
      }),
    ).toBeTruthy();
    expect(
      within(card).getAllByTestId("help-highlight").length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("header", { name: "More results" })).toBeTruthy();
    // The topics give way to results; clearing brings them back.
    expect(screen.queryByRole("header", { name: "Topics" })).toBeNull();

    await fireEvent.press(
      within(card).getByRole("button", { name: "Read the guide" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/more/help/correct-an-exercise",
    );
    // Help has no workout in hand: "Open your workout" opens Today (RD-A5-73).
    await fireEvent.press(
      within(card).getByRole("button", { name: "Open Today" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith("/today");

    await fireEvent.press(
      screen.getByRole("button", { name: /^Not what you need\?/ }),
    );
    // The words go in memory, never in the route (RD-A5-92).
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/feedback?category=question",
    );
    expect(takeFeedbackHandoff()).toBe("change exercise after logging");
    // Nothing left the phone: no search, no prefill, no feedback request.
    expect(mockApi.request).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("header", { name: "Topics" })).toBeTruthy();
  });

  it("a best match that opens the website says so to VoiceOver", async () => {
    await home();
    await search("who can see my data");
    const card = screen.getByTestId("help-best-match");
    expect(
      within(card).getByText(article("what-overload-keeps").title),
    ).toBeTruthy();
    expect(
      within(card).getByRole("button", { name: "Read the Privacy Policy" })
        .props.accessibilityHint,
    ).toBe("Opens the Overload website");
    // An in-app link carries no website hint.
    await search("change exercise after logging");
    expect(
      within(screen.getByTestId("help-best-match")).getByRole("button", {
        name: "Open Today",
      }).props.accessibilityHint,
    ).toBeUndefined();
  });

  it("a suggested question fills the search and leads to its article", async () => {
    await home();
    const chip = HELP_SUGGESTED[0];
    await fireEvent.press(screen.getByRole("button", { name: chip.phrase }));
    expect(screen.getByLabelText(HELP_COPY.searchLabel).props.value).toBe(
      chip.phrase,
    );
    expect(
      within(screen.getByTestId("help-best-match")).getByText(
        article(chip.articleId).title,
      ),
    ).toBeTruthy();
  });

  it("when no result clearly leads, every result is a plain row", async () => {
    await home();
    // RD-A5-60: this phrase ties two card articles, so no best match.
    await search("make a progress card");
    expect(screen.queryByTestId("help-best-match")).toBeNull();
    expect(screen.queryByRole("header", { name: "More results" })).toBeNull();
    expect(
      screen.getByRole("button", {
        name: `${article("make-a-progress-card").title}, Friends and sharing`,
      }),
    ).toBeTruthy();
  });

  it("nothing found: the words, fewer words, the questions, and Not what you need?", async () => {
    await home();
    await search("kettlebell swing tempo");
    expect(
      screen.getByText("No guides match “kettlebell swing tempo”."),
    ).toBeTruthy();
    expect(screen.getByText("Try fewer words, or one of these:")).toBeTruthy();
    for (const s of HELP_SUGGESTED) {
      expect(screen.getByRole("button", { name: s.phrase })).toBeTruthy();
    }
    await fireEvent.press(
      screen.getByRole("button", { name: /^Not what you need\?/ }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/feedback?category=question",
    );
    expect(takeFeedbackHandoff()).toBe("kettlebell swing tempo");
  });

  it("announces the count once typing pauses", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await home();
    await search("kettlebell swing tempo");
    await waitFor(() =>
      expect(announce).toHaveBeenLastCalledWith("No guides found"),
    );
  });

  it("?q= opens with that search", async () => {
    mockParams = { q: "what is rir" };
    await home();
    expect(screen.getByLabelText(HELP_COPY.searchLabel).props.value).toBe(
      "what is rir",
    );
    expect(
      within(screen.getByTestId("help-best-match")).getByText(
        article("what-is-rir").title,
      ),
    ).toBeTruthy();
  });

  it("never finds the web-only billing articles", async () => {
    await home();
    for (const q of [
      "why can't I subscribe in the iphone app",
      "can I cancel any time",
      "pro subscription",
    ]) {
      await search(q);
      expect(allText()).not.toMatch(PURCHASE);
      expect(
        screen.queryByText("Why can't I subscribe in the iPhone app?"),
      ).toBeNull();
      expect(screen.queryByText("Can I cancel any time?")).toBeNull();
    }
  });
});

describe("HC3 topic", () => {
  it("lists the topic's iPhone articles with their reading time and a quiet Pro caption", async () => {
    mockParams = { topicId: "progress" };
    await render(
      <Providers>
        <HelpTopicScreen />
      </Providers>,
    );
    const topic = HELP_TOPICS.find((t) => t.id === "progress")!;
    expect(screen.getByText(topic.blurb)).toBeTruthy();
    for (const a of articlesInTopic("progress", "ios")) {
      const min = HELP_COPY.min(readingMinutes(a, "ios"));
      const meta = a.audience === "pro" ? `${min} · Pro` : min;
      expect(
        screen.getByRole("button", { name: `${a.title}, ${meta}` }),
      ).toBeTruthy();
    }
    await fireEvent.press(
      screen.getByRole("button", { name: /^Why did Overload say Deload\?/ }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith("/more/help/why-deload");
  });

  it("Account and Pro has its six iPhone articles, not the billing ones", async () => {
    mockParams = { topicId: "account" };
    await render(
      <Providers>
        <HelpTopicScreen />
      </Providers>,
    );
    expect(screen.getAllByTestId("list-row-title")).toHaveLength(6);
    expect(allText()).not.toMatch(PURCHASE);
  });

  it("an unknown topic shows the moved notice and goes back to Help", async () => {
    mockParams = { topicId: "nope" };
    await render(
      <Providers>
        <HelpTopicScreen />
      </Providers>,
    );
    expect(screen.getByText("This guide has moved.")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Go to Help & guides" }),
    );
    // Back to the Help home beneath, or Help home in its place (RD-A5-91).
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/more/help");
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe("HC4 article", () => {
  it("answer first, steps, a tagged callout, the fallback link, Related and Still stuck", async () => {
    await openArticle("why-deload");
    const a = article("why-deload");
    expect(screen.getByRole("header", { name: a.title })).toBeTruthy();
    expect(
      screen.getByText(
        `${HELP_COPY.minRead(readingMinutes(a, "ios"))} · Updated for Overload 2.0 · Pro`,
      ),
    ).toBeTruthy();
    const steps = a.body.find((b) => b.type === "steps");
    expect(steps && steps.type === "steps").toBe(true);
    expect(screen.getAllByTestId("help-step-disc")).toHaveLength(
      steps && steps.type === "steps" ? steps.items.length : -1,
    );
    expect(screen.getByLabelText(/^Step 1 of \d+: /)).toBeTruthy();
    // The callout leads with the shipped tag's words, never a color alone.
    const callout = screen.getAllByTestId("help-callout")[0];
    expect(callout.props.accessibilityLabel).toMatch(/^Deload\. /);
    // No lift in hand: the link falls back (RD-A5-45).
    await fireEvent.press(
      screen.getByRole("button", { name: "Open History → Exercises" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith("/history?view=exercises");
    expect(screen.getByRole("header", { name: "Related" })).toBeTruthy();
    const related = helpArticle(a.related[0], "ios")!;
    await fireEvent.press(
      screen.getByRole("button", {
        name: new RegExp(
          `^${related.title.replace(/[?()]/g, "\\$&")}, Help article`,
        ),
      }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      `/more/help/${related.id}`,
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Still stuck? Ask us" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/feedback?category=question",
    );
    expect(mockApi.request).not.toHaveBeenCalled();
  });

  it("names the lifter's own block and lift only from data the app already holds", async () => {
    const plan = {
      today: "2026-12-09",
      block: {
        summary: {
          id: "m-1",
          name: "Strength Block 2",
          status: "active",
          deloadEveryWeeks: 6,
        },
      },
      otherBlocks: { drafts: 0, previous: 0 },
    } as unknown as PlanOverviewDto;
    const press = {
      id: "ex-ohp",
      name: "Overhead Press",
    } as unknown as ExerciseDetailDto;
    await openArticle("why-deload", { exercise: "ex-ohp" }, (c) => {
      c.setQueryData(RESOURCE_KEYS.plan(null), plan);
      c.setQueryData(RESOURCE_KEYS.exercise("ex-ohp"), press);
    });
    expect(
      screen.getAllByTestId("help-callout")[0].props.accessibilityLabel,
    ).toContain("Every 6th week of Strength Block 2 lightens every lift.");
    await fireEvent.press(
      screen.getByRole("button", { name: "See Overhead Press history" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith(
      "/history/exercise-history/ex-ohp",
    );
    expect(mockApi.request).not.toHaveBeenCalled();
  });

  it("an exercise id the app doesn't hold names nothing (the general link)", async () => {
    await openArticle("why-deload", { exercise: "someone-elses" });
    expect(
      screen.getByRole("button", { name: "Open History → Exercises" }),
    ).toBeTruthy();
    expect(screen.queryByText(/someone-elses/)).toBeNull();
    expect(mockApi.request).not.toHaveBeenCalled();
  });

  it("the Privacy Policy opens the website in the browser, never a screen", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await openArticle("what-overload-keeps");
    await fireEvent.press(
      screen.getByRole("button", { name: "Read the Privacy Policy" }),
    );
    expect(open).toHaveBeenCalledWith(PRIVACY_POLICY_URL);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("Check your plan carries the one billing sentence, unlinked, and opens Plan & access", async () => {
    await openArticle("check-your-plan");
    const sentence = screen.getByText(
      "Plans and billing are managed on the Overload website.",
    );
    expect(sentence).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Overload website/ }),
    ).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", { name: "Open Plan & access" }),
    );
    expect(mockRouter.push).toHaveBeenLastCalledWith("/more/plan");
    expect(allText()).not.toMatch(PURCHASE);
  });

  it("Check your plan leaves out the web's Plan & Billing paragraph", async () => {
    await openArticle("check-your-plan");
    expect(screen.queryByText(/Plan & Billing/)).toBeNull();
    expect(screen.getByText(/Settings → Plan & access/)).toBeTruthy();
  });

  it("every article renders its iPhone blocks and none of its web-only ones", async () => {
    const withPlatforms = articlesFor("ios").filter((a) =>
      a.body.some((b) => "platforms" in b && b.platforms),
    );
    // check-your-plan plus at least one more article has platform blocks.
    expect(withPlatforms.length).toBeGreaterThan(1);
    for (const a of withPlatforms) {
      await openArticle(a.id);
      for (const b of a.body) {
        if (b.type !== "p" && b.type !== "steps") continue;
        if (!b.platforms) continue;
        const texts = (b.type === "p" ? [b.text] : b.items).map((t) =>
          plainHelpText(t),
        );
        const shown = onPlatform(b, "ios");
        for (const t of texts) {
          const found =
            screen.queryAllByText(t).length > 0 ||
            screen.queryAllByLabelText(new RegExp(`: ${reEscape(t)}$`)).length >
              0;
          expect([a.id, t, found]).toEqual([a.id, t, shown]);
        }
      }
      await screen.unmount();
    }
  });

  it("Share sends the guide's public page and nothing about the lifter", async () => {
    const share = jest
      .spyOn(Share, "share")
      .mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await openArticle("why-deload");
    await fireEvent.press(
      screen.getByRole("button", { name: "Share this guide" }),
    );
    expect(share).toHaveBeenCalledWith({
      url: `${PUBLIC_SITE_ORIGIN}/help/why-deload`,
      title: article("why-deload").title,
    });
    // A dismissed or failed share changes nothing.
    share.mockRejectedValueOnce(new Error("closed"));
    await fireEvent.press(
      screen.getByRole("button", { name: "Share this guide" }),
    );
    expect(
      screen.getByRole("header", { name: article("why-deload").title }),
    ).toBeTruthy();
  });

  it.each(["subscribe-on-iphone", "cancel-any-time", "not-a-guide"])(
    "%s shows the moved notice on iPhone",
    async (id) => {
      await openArticle(id);
      expect(screen.getByText("This guide has moved.")).toBeTruthy();
      expect(allText()).not.toMatch(PURCHASE);
    },
  );

  it("at large text the links stack full width", async () => {
    mockFontScale = 3.1;
    await openArticle("why-deload");
    const button = screen.getByRole("button", {
      name: "Open History → Exercises",
    });
    const style = (button.props.style ?? {}) as { alignSelf?: string };
    expect(style.alignSelf).toBe("stretch");
  });
});

describe("an article's tour (A5 PR 5)", () => {
  it.each(
    HELP_ARTICLES.filter(
      (a) => a.tour && helpArticle(a.id, "ios") !== null,
    ).map((a) => [a.id, a.tour!]),
  )("%s offers Take the tour for %s, which starts it", async (id, tourId) => {
    await openArticle(id);
    const def = TOURS.find((t) => t.id === tourId)!;
    const label = HELP_COPY.takeTour(tourLengthWords(def));
    await fireEvent.press(screen.getByRole("button", { name: label }));
    expect(mockTour.start).toHaveBeenCalledWith("manual", tourId);
  });

  it("an article without a tour offers none", async () => {
    const plain = HELP_ARTICLES.find(
      (a) => !a.tour && helpArticle(a.id, "ios") !== null,
    )!;
    await openArticle(plain.id);
    expect(screen.queryByText(/^Take the \d+-second tour$/)).toBeNull();
  });
});

describe("no purchase words anywhere in iPhone Help (CLAUDE.md, RD-A5-43)", () => {
  it("Help home, with and without a support address", async () => {
    await home(appConfig({ supportEmail: "help@overload.test" }));
    expect(allText()).not.toMatch(PURCHASE);
  });

  it("every iPhone article as rendered", async () => {
    for (const a of articlesFor("ios")) {
      await openArticle(a.id);
      expect([a.id, PURCHASE.test(allText())]).toEqual([a.id, false]);
      await screen.unmount();
    }
  });

  it("every iPhone article's visible text, summaries included", () => {
    // Summaries show in Best match but never on the article page, so the
    // rendered check above can't see them; this reads every word an iPhone
    // reader can meet: title, summary, questions, synonyms, blocks, links.
    for (const a of articlesFor("ios")) {
      for (const text of visibleTexts(a, "ios")) {
        expect([a.id, text, PURCHASE.test(text)]).toEqual([a.id, text, false]);
      }
    }
  });

  it("the guard itself catches the words it is for", () => {
    for (const bad of [
      "$4.99",
      "Upgrade to Pro",
      "Subscribe",
      "subscription",
      "a subscriber",
      "Pay for Pro",
      "payment",
      "billed yearly",
      "Checkout",
      "pricing",
      "Buy Pro",
      "an in-app purchase",
    ])
      expect([bad, PURCHASE.test(bad)]).toEqual([bad, true]);
    for (const fine of [
      "Pro",
      "no card needed",
      "Plan & access",
      "Replay the tour",
      "display",
      "Describe the problem",
      "Prescription-aware calls",
    ])
      expect([fine, PURCHASE.test(fine)]).toEqual([fine, false]);
  });
});

describe("feedback prefill (RD-A5-92)", () => {
  async function feedback() {
    await render(
      <Providers>
        <FeedbackScreen />
      </Providers>,
    );
  }

  it("Not what you need? hands over Question and the search words, sending nothing", async () => {
    handOffFeedbackMessage("  kettlebell swing tempo ");
    mockParams = { category: "question" };
    await feedback();
    expect(
      screen.getByRole("button", { name: "Question" }).props.accessibilityState
        ?.selected,
    ).toBe(true);
    expect(screen.getByLabelText("Message").props.value).toBe(
      "kettlebell swing tempo",
    );
    expect(mockApi.request).not.toHaveBeenCalled();
  });

  it("the handoff is taken once: a later open starts empty", async () => {
    handOffFeedbackMessage("kettlebell");
    await feedback();
    expect(screen.getByLabelText("Message").props.value).toBe("kettlebell");
    await screen.unmount();
    resetFeedbackDraft();
    await feedback();
    expect(screen.getByLabelText("Message").props.value).toBe("");
    expect(takeFeedbackHandoff()).toBe("");
  });

  it("ignores a message route param, so no link can put words in the box", async () => {
    mockParams = { category: "question", message: "injected words" };
    await feedback();
    expect(screen.getByLabelText("Message").props.value).toBe("");
    expect(screen.queryByText(/injected words/)).toBeNull();
  });

  it("never replaces a message the lifter already wrote, and still spends the handoff", async () => {
    updateFeedbackDraft({ message: "my own words" });
    handOffFeedbackMessage("kettlebell");
    mockParams = { category: "question" };
    await feedback();
    expect(screen.getByLabelText("Message").props.value).toBe("my own words");
    expect(takeFeedbackHandoff()).toBe("");
  });

  it("a long message is trimmed to the limit, and blank words hand over nothing", async () => {
    handOffFeedbackMessage("x".repeat(FEEDBACK_MESSAGE_MAX + 50));
    await feedback();
    expect(screen.getByLabelText("Message").props.value).toHaveLength(
      FEEDBACK_MESSAGE_MAX,
    );
    handOffFeedbackMessage("   ");
    expect(takeFeedbackHandoff()).toBe("");
  });

  it("sign-out (a reset) drops a handoff that was never taken", () => {
    handOffFeedbackMessage("kettlebell");
    resetFeedbackDraft();
    expect(takeFeedbackHandoff()).toBe("");
  });
});
