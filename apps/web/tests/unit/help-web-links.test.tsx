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
import { feedbackPrefill } from "@/lib/feedback/prefill";
import { HELP_ICONS, TOPIC_ICONS } from "@/components/help/help-icons";
import {
  BILLING_QUESTIONS,
  BILLING_QUESTION_IDS,
} from "@/components/settings/billing-questions";

jest.mock("@/app/(app)/feedback/actions", () => ({
  submitFeedbackAction: jest.fn(),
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

describe("/feedback pre-fill from Help (RD-A5-7)", () => {
  it("accepts a shared category and the words, trimmed to the shipped limit", () => {
    expect(
      feedbackPrefill({ category: "question", message: "  how?  " }),
    ).toEqual({ category: "question", message: "how?" });
    expect(feedbackPrefill({ message: "x".repeat(2500) }).message).toHaveLength(
      2000,
    );
  });

  it("ignores an unknown category, repeated values and nothing at all", () => {
    expect(feedbackPrefill({ category: "admin", message: ["a", "b"] })).toEqual(
      {
        category: "",
        message: "",
      },
    );
    expect(feedbackPrefill({})).toEqual({ category: "", message: "" });
  });

  it("the form opens with Question chosen and the words in the message, not sent", () => {
    const html = renderToStaticMarkup(
      <SendFeedback
        prefill={{ category: "question", message: "rest timer?" }}
      />,
    );
    expect(html).toMatch(/aria-checked="true"[^>]*id="fb-category-question"/);
    expect(html).toContain("rest timer?");
    expect(html).not.toContain("Sent. Thanks");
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
