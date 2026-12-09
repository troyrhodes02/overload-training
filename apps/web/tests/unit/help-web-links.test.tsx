/**
 * Overload 2.0 A5 PR 2 (spec §10.1; RD-A5-7, RD-A5-11, RD-A5-27, RD-A5-30):
 * the web's links into Help. `/support` is only a redirect now and no source
 * file links to it; Help's feedback links pre-fill the form safely; the help
 * icons come from the shared icon map; and Plan & Billing's Questions point
 * at real web articles.
 */
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { icons } from "@overload/shared/design/icons";
import { helpArticle } from "@overload/shared/help/catalog";
import { HELP_TOPICS } from "@overload/shared/help/topics";
import nextConfig from "../../next.config";
import {
  feedbackHashMessage,
  feedbackPrefill,
  feedbackQuestionHref,
} from "@/lib/feedback/prefill";
import { HELP_ICONS, TOPIC_ICONS } from "@/components/help/help-icons";
import {
  BILLING_QUESTIONS,
  BILLING_QUESTION_IDS,
} from "@/components/settings/billing-questions";

jest.mock("@/app/(app)/feedback/actions", () => ({
  submitFeedbackAction: jest.fn(),
}));
const mockRequireAccount = jest.fn();
jest.mock("@/lib/data/account", () => ({
  requireAccount: () => mockRequireAccount(),
}));
import { SendFeedback } from "@/components/send-feedback/send-feedback-form";

const WEB = path.resolve(__dirname, "..", "..");

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

describe("/support moved to /help (RD-A5-11)", () => {
  it("no source file names the old route except the redirect's guard in auth-routes", () => {
    const allowed = new Set([path.join(WEB, "src/lib/auth-routes.ts")]);
    const offenders = walk(path.join(WEB, "src"))
      .filter((f) => !allowed.has(f))
      .filter((f) =>
        /["']\/support(?:["'#?/])/.test(fs.readFileSync(f, "utf8")),
      )
      .map((f) => path.relative(WEB, f));
    expect(offenders).toEqual([]);
    expect(fs.existsSync(path.join(WEB, "src/app/support/page.tsx"))).toBe(
      false,
    );
  });

  it("next.config.ts redirects /support to /help permanently (308)", async () => {
    expect(await nextConfig.redirects?.()).toEqual([
      { source: "/support", destination: "/help", permanent: true },
    ]);
  });
});

describe("/feedback pre-fill from Help (RD-A5-7, RD-A5-85)", () => {
  it("accepts a shared category only; the query never carries a message", () => {
    expect(feedbackPrefill({ category: "question" })).toEqual({
      category: "question",
    });
    expect(feedbackPrefill({ category: "admin" })).toEqual({ category: "" });
    expect(feedbackPrefill({ category: ["question", "bug"] })).toEqual({
      category: "",
    });
    expect(feedbackPrefill({})).toEqual({ category: "" });
  });

  it("Help's link keeps the words in the hash, never in the path or query", () => {
    expect(feedbackQuestionHref("")).toBe("/feedback?category=question");
    expect(feedbackQuestionHref("   ")).toBe("/feedback?category=question");
    const href = feedbackQuestionHref("  rest timer? & more  ");
    const [beforeHash, hash] = href.split("#");
    expect(beforeHash).toBe("/feedback?category=question");
    expect(new URL(href, "https://x.test").search).toBe("?category=question");
    expect(hash).toBe(`message=${encodeURIComponent("rest timer? & more")}`);
    expect(beforeHash).not.toMatch(/rest|timer|more/);
  });

  it("the form's hash reader trims to the shipped limit and ignores repeats and nothing", () => {
    const words = "  how do I add a set?  ";
    expect(feedbackHashMessage(`#message=${encodeURIComponent(words)}`)).toBe(
      "how do I add a set?",
    );
    const long = feedbackQuestionHref("x".repeat(2500));
    expect(feedbackHashMessage(`#${long.split("#")[1]}`)).toHaveLength(2000);
    expect(feedbackHashMessage("#message=a&message=b")).toBe("");
    expect(feedbackHashMessage("")).toBe("");
    expect(feedbackHashMessage("#other=1")).toBe("");
    // Round trip through Help's link.
    const href = feedbackQuestionHref("100% sure + 1");
    expect(feedbackHashMessage(`#${href.split("#")[1]}`)).toBe("100% sure + 1");
  });

  it("the server render opens with Question chosen and an empty message (the words are read in the browser)", () => {
    const html = renderToStaticMarkup(
      <SendFeedback prefill={{ category: "question" }} />,
    );
    expect(html).toMatch(/aria-checked="true"[^>]*id="fb-category-question"/);
    expect(html).toMatch(/<textarea[^>]*><\/textarea>/);
    expect(html).not.toContain("Sent. Thanks");
  });

  it("the server-rendered /feedback page never holds the words, even if ?message= is sent", async () => {
    const { default: FeedbackPage } = await import("@/app/(app)/feedback/page");
    const html = renderToStaticMarkup(
      await FeedbackPage({
        searchParams: Promise.resolve({
          category: "question",
          message: "secret words",
        } as { category: string }),
      }),
    );
    expect(mockRequireAccount).toHaveBeenCalledTimes(1);
    expect(html).toMatch(/aria-checked="true"[^>]*id="fb-category-question"/);
    expect(html).not.toContain("secret words");
  });
});

describe("Help icons come from the shared map (RD-A5-30)", () => {
  const kebab = (name: string) =>
    name
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .replace(/([a-zA-Z])(\d)/g, "$1-$2")
      .toLowerCase();

  it("each concept's Lucide component is the map's Lucide name", () => {
    for (const [concept, Icon] of Object.entries(HELP_ICONS)) {
      const spec = icons[concept as keyof typeof icons];
      expect(spec).toBeDefined();
      const name = (Icon as { displayName?: string }).displayName ?? "";
      expect(kebab(name)).toBe(spec.lucide);
    }
  });

  it("every topic has its map icon", () => {
    for (const t of HELP_TOPICS) {
      expect(TOPIC_ICONS[t.id]).toBe(
        HELP_ICONS[t.icon as keyof typeof HELP_ICONS],
      );
    }
  });
});

describe("Plan & Billing → Questions (RD-A5-27, RD-A5-43)", () => {
  it("are the three web articles, in the board's order", () => {
    expect(BILLING_QUESTIONS.map((a) => a.id)).toEqual([
      ...BILLING_QUESTION_IDS,
    ]);
    for (const id of BILLING_QUESTION_IDS) {
      expect(helpArticle(id, "web")).not.toBeNull();
    }
  });
});
