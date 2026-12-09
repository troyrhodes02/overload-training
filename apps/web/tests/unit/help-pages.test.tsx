/**
 * Overload 2.0 A5 PR 2 (spec §10.1, §14; design §6–§11): the Help pages.
 * Signed in (`/you/help*`): every page resolves the acting account first
 * (`requireAccount`, which also sends a suspended account to /suspended), and
 * only there does an article name the lifter's block or lift. Public
 * (`/help*`): static, indexable, the same for every visitor, no account read,
 * general words only, and the shipped contact card at `#contact`.
 */
import type { MarketingContext } from "@/lib/marketing/cta";

const mockRequireAccount = jest.fn();
jest.mock("@/lib/data/account", () => ({
  requireAccount: () => mockRequireAccount(),
}));
const mockBlockFact = jest.fn();
const mockExercise = jest.fn();
jest.mock("@/lib/help/personal", () => ({
  getHelpBlockFact: (...a: unknown[]) => mockBlockFact(...a),
  getHelpExercise: (...a: unknown[]) => mockExercise(...a),
}));
const mockInAppShell = jest.fn<Promise<boolean>, []>();
jest.mock("@/lib/platform/request", () => ({
  isAppShellRequest: () => mockInAppShell(),
}));
const mockContext = jest.fn<Promise<MarketingContext>, []>();
jest.mock("@/lib/marketing/context", () => ({
  getMarketingContext: () => mockContext(),
}));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
jest.mock("next/link", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: ({
      href,
      children,
      ...rest
    }: { href: string; children: React.ReactNode } & Record<string, unknown>) =>
      createElement("a", { href, ...rest }, children),
  };
});
jest.mock("sonner", () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

import { articlesFor, articlesInTopic } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import { HELP_TOPICS } from "@overload/shared/help/topics";
import { LISTED_TOURS, tourCardLabel } from "@overload/shared/tour/tours";

const ACCOUNT = { userId: "11111111-1111-4111-8111-111111111111" };
const FACT = { everyWeeks: 6, blockName: "Strength Block 2" };
const LIFT = {
  exerciseId: "22222222-2222-4222-8222-222222222222",
  exerciseName: "Overhead Press",
};

async function renderHtml(node: React.ReactNode): Promise<string> {
  const { renderToReadableStream } = await import("react-dom/server");
  const stream = await renderToReadableStream(node);
  await stream.allReady;
  return new Response(stream).text();
}
const text = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

beforeEach(() => {
  jest.clearAllMocks();
  mockRequireAccount.mockResolvedValue(ACCOUNT);
  mockBlockFact.mockResolvedValue(FACT);
  mockExercise.mockResolvedValue(LIFT);
  mockInAppShell.mockResolvedValue(false);
  mockContext.mockResolvedValue({
    signedIn: false,
    signupMode: "public",
    billingEnabled: false,
  } as MarketingContext);
});

const params = <T,>(p: T) => ({ params: Promise.resolve(p) });

describe("signed in: /you/help", () => {
  it("home resolves the account first, then shows search, chips, Guided tours, topics and Still stuck", async () => {
    const { default: Page } = await import("@/app/(app)/you/help/page");
    const html = await renderHtml(await Page());
    expect(mockRequireAccount).toHaveBeenCalledTimes(1);
    expect(mockBlockFact).toHaveBeenCalledWith(ACCOUNT);
    expect(html).toContain("data-wide-page");
    expect((html.match(/<h1/g) ?? []).length).toBe(1);
    expect(text(html)).toContain("Help & guides");
    expect(html).toContain('type="search"');
    for (const t of HELP_TOPICS) {
      expect(html).toContain(`href="/you/help/topic/${t.id}"`);
      expect(text(html)).toContain(
        `${t.title} ${HELP_COPY.articleCount(articlesInTopic(t.id, "web").length)}`,
      );
    }
    expect(text(html)).toContain("Still stuck?");
    expect(html).toContain('href="/feedback?category=question"');
    expect(html).toContain("mailto:");
    // Guided tours (A5 PR 5): the four listed tours, as the phone row and
    // the desktop reading pane's grid; never What moved (the invitation's).
    expect(html).toContain('data-help-tours="row"');
    expect(html).toContain('data-help-tours="grid"');
    for (const t of LISTED_TOURS) {
      expect(html).toContain(`aria-label="${tourCardLabel(t)}"`);
      expect(html).toContain(`data-tour-start="${t.id}"`);
      expect(text(html)).toContain(
        `${t.title} ${HELP_COPY.sec(t.seconds)} · ${HELP_COPY.replayAnyTime}`,
      );
    }
    expect(html).not.toContain('data-tour-start="whats-moved"');
    // Guided tours sits above Topics on a phone.
    const t = text(html);
    expect(t.indexOf("Guided tours")).toBeLessThan(t.indexOf("Topics"));
  });

  it("a refused account never reaches the catalogue (requireAccount throws or redirects)", async () => {
    mockRequireAccount.mockRejectedValue(new Error("NEXT_REDIRECT /suspended"));
    const { default: Home } = await import("@/app/(app)/you/help/page");
    const { default: Topic } =
      await import("@/app/(app)/you/help/topic/[topicId]/page");
    const { default: Article } =
      await import("@/app/(app)/you/help/[articleId]/page");
    await expect(Home()).rejects.toThrow("NEXT_REDIRECT");
    await expect(Topic(params({ topicId: "progress" }))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    await expect(
      Article({
        ...params({ articleId: "why-deload" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(mockBlockFact).not.toHaveBeenCalled();
    expect(mockExercise).not.toHaveBeenCalled();
  });

  it("a topic lists its articles with the first in the reading pane; an unknown topic is not-found", async () => {
    const { default: Page } =
      await import("@/app/(app)/you/help/topic/[topicId]/page");
    const html = await renderHtml(await Page(params({ topicId: "progress" })));
    for (const a of articlesInTopic("progress", "web")) {
      expect(html).toContain(`href="/you/help/${a.id}"`);
    }
    expect(text(html)).toContain("Progress and deloads");
    await expect(Page(params({ topicId: "nope" }))).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });

  it("an article names the lifter's block and lift, through the scoped reads", async () => {
    const { default: Page } =
      await import("@/app/(app)/you/help/[articleId]/page");
    const html = await renderHtml(
      await Page({
        ...params({ articleId: "why-deload" }),
        searchParams: Promise.resolve({ exercise: LIFT.exerciseId }),
      }),
    );
    expect(mockExercise).toHaveBeenCalledWith(ACCOUNT, LIFT.exerciseId);
    expect(text(html)).toContain("Every 6th week of Strength Block 2");
    expect(text(html)).toContain("See Overhead Press history");
    expect(html).toContain(`href="/history/exercises/${LIFT.exerciseId}"`);
    expect(html).toContain('aria-label="Share this guide"');
    expect(html).toContain('aria-current="page"');
  });

  it("with no active block or lift, the general words and the fallback link", async () => {
    mockBlockFact.mockResolvedValue(null);
    mockExercise.mockResolvedValue(null);
    const { default: Page } =
      await import("@/app/(app)/you/help/[articleId]/page");
    const html = await renderHtml(
      await Page({
        ...params({ articleId: "why-deload" }),
        searchParams: Promise.resolve({ exercise: ["a", "b"] }),
      }),
    );
    expect(mockExercise).toHaveBeenCalledWith(ACCOUNT, undefined);
    expect(text(html)).toContain("Every Nth week of your block");
    expect(html).toContain('href="/history/exercises"');
  });

  it("the topics pane marks the topic as the page on a topic, and as selected only on its article", async () => {
    const { default: Topic } =
      await import("@/app/(app)/you/help/topic/[topicId]/page");
    const { default: Article } =
      await import("@/app/(app)/you/help/[articleId]/page");
    // The topics pane's row (the phone back link also points at the topic).
    const topicRow = (html: string) =>
      [...html.matchAll(/<a[^>]*href="\/you\/help\/topic\/progress"[^>]*>/g)]
        .map((m) => m[0])
        .find((a) => a.includes("aria-current")) ?? "";
    const onTopic = await renderHtml(
      await Topic(params({ topicId: "progress" })),
    );
    expect(topicRow(onTopic)).toContain('aria-current="page"');
    const onArticle = await renderHtml(
      await Article({
        ...params({ articleId: "why-deload" }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(topicRow(onArticle)).toContain('aria-current="true"');
    expect(topicRow(onArticle)).not.toContain('aria-current="page"');
    // The article's own row is the page.
    expect(onArticle).toMatch(
      /<a[^>]*href="\/you\/help\/why-deload"[^>]*aria-current="page"/,
    );
  });

  it("in the app shell, the web-only billing articles are left out everywhere (RD-A5-86)", async () => {
    mockInAppShell.mockResolvedValue(true);
    const HIDDEN = ["cancel-any-time", "subscribe-on-iphone"];
    const { default: Home } = await import("@/app/(app)/you/help/page");
    const { default: Topic } =
      await import("@/app/(app)/you/help/topic/[topicId]/page");
    const { default: Article } =
      await import("@/app/(app)/you/help/[articleId]/page");

    // Counts: the Account topic shows two fewer than the web catalogue.
    const home = text(await renderHtml(await Home()));
    const account = HELP_TOPICS.find((t) => t.id === "account")!;
    const webCount = articlesInTopic("account", "web").length;
    expect(home).toContain(
      `${account.title} ${HELP_COPY.articleCount(webCount - HIDDEN.length)}`,
    );

    // The topic list.
    const topic = await renderHtml(await Topic(params({ topicId: "account" })));
    for (const id of HIDDEN) expect(topic).not.toContain(`/you/help/${id}"`);

    // The article page itself has moved.
    for (const id of HIDDEN) {
      const html = text(
        await renderHtml(
          await Article({
            ...params({ articleId: id }),
            searchParams: Promise.resolve({}),
          }),
        ),
      );
      expect(html).toContain("This guide has moved.");
    }

    // Outside the shell they are all there.
    mockInAppShell.mockResolvedValue(false);
    const web = await renderHtml(await Topic(params({ topicId: "account" })));
    for (const id of HIDDEN) expect(web).toContain(`/you/help/${id}"`);
  });

  it("an unknown article shows This guide has moved., not an error", async () => {
    const { default: Page } =
      await import("@/app/(app)/you/help/[articleId]/page");
    const html = await renderHtml(
      await Page({
        ...params({ articleId: "gone-away" }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(text(html)).toContain("This guide has moved.");
    expect(html).toContain('href="/you/help"');
  });
});

describe("public: /help", () => {
  it("home: search, topics with web counts, and the contact card at #contact; no account read", async () => {
    const { default: Page } = await import("@/app/(marketing)/help/page");
    const html = await renderHtml(<Page />);
    expect(mockRequireAccount).not.toHaveBeenCalled();
    expect(mockBlockFact).not.toHaveBeenCalled();
    expect((html.match(/<h1/g) ?? []).length).toBe(1);
    expect(html).toContain('type="search"');
    expect(html).toContain('id="contact"');
    expect(text(html)).toContain("Email support");
    for (const t of HELP_TOPICS) {
      expect(html).toContain(`href="/help/topic/${t.id}"`);
    }
    expect(html).not.toContain("/you/help");
  });

  it("the contact card follows the session's presence only (signed in → Send feedback)", async () => {
    mockContext.mockResolvedValue({
      signedIn: true,
      signupMode: "public",
      billingEnabled: false,
    } as MarketingContext);
    const { default: Page } = await import("@/app/(marketing)/help/page");
    const html = await renderHtml(<Page />);
    expect(html).toContain('href="/feedback"');
    expect(mockRequireAccount).not.toHaveBeenCalled();
  });

  it("an article: general words, plain links, Contact us, no share and no personal read", async () => {
    const { default: Page } =
      await import("@/app/(marketing)/help/[articleId]/page");
    const html = await renderHtml(
      await Page(params({ articleId: "why-deload" })),
    );
    expect(mockRequireAccount).not.toHaveBeenCalled();
    expect(mockBlockFact).not.toHaveBeenCalled();
    expect(mockExercise).not.toHaveBeenCalled();
    expect(text(html)).toContain("Every Nth week of your block");
    expect(html).toContain('href="/history/exercises"');
    expect(html).toContain('href="/help#contact"');
    expect(html).not.toContain("Share this guide");
    expect(html).not.toContain("/you/help");
    expect(html).toContain('href="/help/topic/progress"');
  });

  it("every web article and topic is prerendered; an unknown article is noindex and has moved", async () => {
    const article = await import("@/app/(marketing)/help/[articleId]/page");
    const topic = await import("@/app/(marketing)/help/topic/[topicId]/page");
    expect(article.generateStaticParams()).toEqual(
      articlesFor("web").map((a) => ({ articleId: a.id })),
    );
    expect(topic.generateStaticParams()).toEqual(
      HELP_TOPICS.map((t) => ({ topicId: t.id })),
    );
    const meta = await article.generateMetadata(params({ articleId: "x-y" }));
    expect(meta.robots).toEqual({ index: false, follow: true });
    const ok = await article.generateMetadata(
      params({ articleId: "why-deload" }),
    );
    expect(ok.alternates?.canonical).toBe(
      "https://www.overloadtraining.app/help/why-deload",
    );
    const html = await renderHtml(
      await article.default(params({ articleId: "x-y" })),
    );
    expect(text(html)).toContain("This guide has moved.");
    expect(html).toContain('href="/help"');
  });

  it("a topic lists its web articles; an unknown topic is not-found", async () => {
    const { default: Page } =
      await import("@/app/(marketing)/help/topic/[topicId]/page");
    const html = await renderHtml(await Page(params({ topicId: "account" })));
    for (const a of articlesInTopic("account", "web")) {
      expect(html).toContain(`href="/help/${a.id}"`);
    }
    await expect(Page(params({ topicId: "nope" }))).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});
