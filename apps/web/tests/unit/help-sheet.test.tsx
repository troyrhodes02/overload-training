/**
 * @jest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Overload 2.0 A5 PR 4 (design §12 CX1–CX3, §17, §21; spec §8.7, §10.2,
 * §15, AC 7–8; RD-A5-8, RD-A5-9, RD-A5-52): the web "?" and its help sheet.
 * A call's "?" exists only with the call the server returned; the sheet
 * repeats the call's own tag, action and evidence and the kind's
 * explanation; the article opens inside the sheet; nothing navigates; Back
 * to the set and Escape return focus to the "?"; the catalogue loads on
 * demand.
 */
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: jest.fn(),
  }),
  usePathname: () => "/log/ls-1",
}));

import { helpArticle } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  HELP_CONTEXTS,
  HELP_CONTEXT_IDS,
  callHelp,
  callHelpKind,
  type CallHelpInput,
  type CallHelpKind,
} from "@overload/shared/help/contextual";
import { sheetSteps } from "@overload/shared/help/sheet";
import { plainHelpText } from "@overload/shared/help/values";
import { HelpButton } from "@/components/help/help-button";
import { resetHelpCatalogForTests } from "@/components/help/help-catalog-loader";

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  jest.clearAllMocks();
  resetHelpCatalogForTests();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const trigger = () =>
  container.querySelector<HTMLButtonElement>("[data-help-context]");
const sheet = () => document.querySelector<HTMLElement>("[data-help-sheet]");
const title = () => sheet()?.querySelector("h2");
const buttonIn = (el: ParentNode, text: string) =>
  [...el.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text,
  );
/** Let the on-demand catalogue import resolve and render. */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  });

async function open() {
  await act(async () => trigger()!.click());
  await settle();
}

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

const TAG_WORDS: Record<string, string> = {
  progress: "Progress",
  deload: "Deload",
  holdFlat: "Hold — trend flat",
  deloadWeek: "Deload week",
};

describe("the call's ? (CX1, AC 7)", () => {
  it("is absent with no call, so a Free account (call withheld) never sees it", () => {
    act(() => root.render(<HelpButton context="workout.call" call={null} />));
    expect(container.innerHTML).toBe("");
    act(() => root.render(<HelpButton context="exercise.call" />));
    expect(container.innerHTML).toBe("");
  });

  it("is a labelled 44 px button when the server returned a call", () => {
    act(() =>
      root.render(<HelpButton context="workout.call" call={CALLS.progress} />),
    );
    const b = trigger()!;
    expect(b.getAttribute("aria-label")).toBe("Why this call?");
    expect(b.className).toContain("size-11");
    expect(b.getAttribute("aria-haspopup")).toBe("dialog");
    expect(sheet()).toBeNull();
  });

  it.each(Object.keys(CALLS) as CallHelpKind[])(
    "%s: the sheet shows the call's own tag, action and evidence, and the kind's words",
    async (kind) => {
      const call = CALLS[kind];
      expect(callHelpKind(call)).toBe(kind);
      const model = callHelp(call);
      act(() => root.render(<HelpButton context="workout.call" call={call} />));
      await open();
      const s = sheet()!;
      expect(s.getAttribute("role")).toBe("dialog");
      expect(title()!.textContent).toBe(model.title);
      expect(s.querySelector("[data-call-help-action]")!.textContent).toBe(
        call.recommendation.action,
      );
      // Verbatim, with a full stop (never reworded).
      expect(s.querySelector("[data-call-help-evidence]")!.textContent).toBe(
        `${call.recommendation.evidence}.`,
      );
      expect(s.textContent).toContain("Your plan says 6–8 reps.");
      expect(s.textContent).toContain(plainHelpText(model.explanation));
      for (const step of model.steps) {
        expect(s.textContent).toContain(plainHelpText(step));
      }
      const tag = model.tag ? TAG_WORDS[model.tag] : null;
      const help = s.querySelector("[data-call-help]")!;
      const tagText = help.querySelector("p")!.textContent!;
      if (tag) expect(tagText.startsWith(tag)).toBe(true);
      else expect(tagText).toBe(call.recommendation.action);
      // The article row names the kind's article once the catalogue loads.
      const row = s.querySelector("[data-help-article-row]")!;
      expect(row.getAttribute("data-help-article-row")).toBe(model.articleId);
      expect(row.textContent).toContain(
        helpArticle(model.articleId, "web")!.title,
      );
      expect(buttonIn(s, HELP_COPY.backToSet)).toBeTruthy();
    },
  );

  it("leaves out the plan line when the card shows no target", async () => {
    act(() =>
      root.render(
        <HelpButton
          context="workout.call"
          call={{ ...CALLS.progress, repTarget: null }}
        />,
      ),
    );
    await open();
    expect(sheet()!.textContent).not.toContain("Your plan says");
  });
});

describe("the article inside the sheet (CX2, RD-A5-9)", () => {
  it("opens in the same sheet, with no deep link, tour or contact link, and Back returns", async () => {
    act(() =>
      root.render(<HelpButton context="workout.call" call={CALLS.deload} />),
    );
    await open();
    const s = sheet()!;
    await act(async () =>
      s.querySelector<HTMLButtonElement>("[data-help-article-row]")!.click(),
    );
    await settle();
    const article = helpArticle("why-deload", "web")!;
    expect(sheet()).toBe(s);
    expect(
      s
        .querySelector("[data-help-sheet-article]")!
        .getAttribute("data-help-sheet-article"),
    ).toBe("why-deload");
    expect(title()!.textContent).toBe(article.title);
    expect(document.activeElement).toBe(title());
    // The sheet never leaves: no links at all, no tour, no Still stuck.
    expect(s.querySelectorAll("a")).toHaveLength(0);
    expect(s.textContent).not.toContain(HELP_COPY.stillStuckAsk);
    expect(s.textContent).not.toMatch(/Take the .* tour/);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    // Related pushes inside the sheet too.
    const related = s.querySelector<HTMLButtonElement>(
      "[data-help-sheet-article] [data-help-article-row]",
    );
    expect(related).not.toBeNull();
    await act(async () => related!.click());
    await settle();
    expect(
      s
        .querySelector("[data-help-sheet-article]")!
        .getAttribute("data-help-sheet-article"),
    ).toBe(related!.getAttribute("data-help-article-row"));
    // Back, twice, returns to the explanation.
    const back = () =>
      s.querySelector<HTMLButtonElement>(
        `button[aria-label="${HELP_COPY.back}"]`,
      );
    await act(async () => back()!.click());
    await act(async () => back()?.click());
    expect(s.querySelector("[data-call-help]")).not.toBeNull();
    expect(back()).toBeNull();
  });

  it("Back to the set closes the sheet and returns focus to the ?", async () => {
    act(() =>
      root.render(<HelpButton context="workout.call" call={CALLS.progress} />),
    );
    await open();
    expect(document.activeElement).toBe(title());
    await act(async () => buttonIn(sheet()!, HELP_COPY.backToSet)!.click());
    await settle();
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("Escape closes the sheet and returns focus to the ?", async () => {
    act(() => root.render(<HelpButton context="workout.rir" />));
    await open();
    expect(sheet()).not.toBeNull();
    await act(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await settle();
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("outside a workout the sheet closes with Done, never Back to the set", async () => {
    act(() =>
      root.render(
        <HelpButton
          context="exercise.call"
          call={{ ...CALLS.progress, when: "next" }}
        />,
      ),
    );
    await open();
    expect(title()!.textContent).toBe("Why +5 lb next time?");
    expect(buttonIn(sheet()!, HELP_COPY.done)).toBeTruthy();
    expect(buttonIn(sheet()!, HELP_COPY.backToSet)).toBeUndefined();
  });
});

describe("every CX3 context on the web opens its article (AC 8)", () => {
  const webContexts = HELP_CONTEXT_IDS.filter(
    (id) =>
      !HELP_CONTEXTS[id].byCall && HELP_CONTEXTS[id].platforms.includes("web"),
  );

  it("covers the design's web entry points", () => {
    expect(webContexts.sort()).toEqual(
      [
        "exercise.header",
        "exercise.trend",
        "history.editWorkout",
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

  it("iPhone-only contexts render nothing on the web", () => {
    act(() => root.render(<HelpButton context="plan.lockLine" />));
    expect(container.innerHTML).toBe("");
    act(() => root.render(<HelpButton context="plan.toFinish" />));
    expect(container.innerHTML).toBe("");
  });

  it.each(webContexts)(
    "%s: summary and first steps, then Read the full guide opens the article in the sheet",
    async (id) => {
      const ctx = HELP_CONTEXTS[id];
      const article = helpArticle(ctx.articleId, "web")!;
      act(() => root.render(<HelpButton context={id} />));
      expect(trigger()!.getAttribute("aria-label")).toBe(ctx.label);
      await open();
      const s = sheet()!;
      expect(
        s
          .querySelector("[data-help-sheet-summary]")!
          .getAttribute("data-help-sheet-summary"),
      ).toBe(ctx.articleId);
      expect(title()!.textContent).toBe(article.title);
      expect(s.textContent).toContain(article.summary);
      for (const step of sheetSteps(article, "web")) {
        expect(s.textContent).toContain(plainHelpText(step));
      }
      await act(async () =>
        s.querySelector<HTMLButtonElement>("[data-help-read-full]")!.click(),
      );
      await settle();
      expect(
        s
          .querySelector("[data-help-sheet-article]")!
          .getAttribute("data-help-sheet-article"),
      ).toBe(ctx.articleId);
      expect(s.querySelectorAll("a")).toHaveLength(0);
      expect(mockPush).not.toHaveBeenCalled();
    },
  );
});

describe("the catalogue loads on demand (RD-A5-52)", () => {
  const src = (rel: string) =>
    readFileSync(join(__dirname, "../../src", rel), "utf8");
  const staticImports = (text: string) =>
    [...text.matchAll(/^import[\s\S]*?from\s+"([^"]+)";/gm)].map((m) => m[1]);

  it.each([
    "components/help/help-button.tsx",
    "components/help/help-sheet.tsx",
    "components/help/call-help.tsx",
    "components/help/article-body.tsx",
    "components/logging/exercise-card.tsx",
    "components/logging/rir-picker.tsx",
    "components/progression/scheduled-deload-banner.tsx",
  ])("%s never imports the catalogue statically", (rel) => {
    const imports = staticImports(src(rel));
    expect(imports.length).toBeGreaterThan(0);
    for (const m of imports) {
      expect(m).not.toMatch(
        /help\/catalog|help\/articles|lib\/help\/web-catalog/,
      );
    }
  });

  it("the loader requests the catalogue chunk with a dynamic import", () => {
    expect(src("components/help/help-catalog-loader.ts")).toMatch(
      /import\("@\/lib\/help\/web-catalog"\)/,
    );
  });

  it("the explanation renders before the article text arrives", async () => {
    const loader = await import("@/components/help/help-catalog-loader");
    const spy = jest
      .spyOn(loader, "loadHelpCatalog")
      .mockReturnValue(new Promise(() => {}));
    try {
      act(() =>
        root.render(
          <HelpButton context="workout.call" call={CALLS.progress} />,
        ),
      );
      await open();
      const s = sheet()!;
      expect(s.querySelector("[data-call-help]")).not.toBeNull();
      // The article row waits on a one-line skeleton, named "Help article".
      const row = s.querySelector("[data-help-article-row]")!;
      expect(row.getAttribute("aria-label")).toBe(HELP_COPY.helpArticle);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("review fixes (A5 PR 4 independent review)", () => {
  it("the sheet stays inside its dialog root; a closed sheet reopens at its first page (RD-A5-111)", async () => {
    act(() =>
      root.render(<HelpButton context="workout.call" call={CALLS.deload} />),
    );
    expect(sheet()).toBeNull();
    await open();
    await act(async () =>
      sheet()!
        .querySelector<HTMLButtonElement>("[data-help-article-row]")!
        .click(),
    );
    await settle();
    expect(sheet()!.querySelector("[data-help-sheet-article]")).not.toBeNull();
    await act(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await settle();
    expect(sheet()).toBeNull();
    expect(document.querySelector("[data-help-overlay]")).toBeNull();
    expect(document.activeElement).toBe(trigger());
    await open();
    expect(sheet()!.querySelector("[data-call-help]")).not.toBeNull();
    expect(sheet()!.querySelector("[data-help-sheet-article]")).toBeNull();
  });

  it("labelSuffix names which ? this is", () => {
    act(() =>
      root.render(
        <HelpButton
          context="exercise.call"
          call={CALLS.holdGeneral}
          labelSuffix="Push A, 6–8 reps"
        />,
      ),
    );
    expect(trigger()!.getAttribute("aria-label")).toBe(
      "Why this call? Push A, 6–8 reps",
    );
  });

  it("the article row's chevron is the icon map's disclosure", async () => {
    const { HELP_ICONS } = await import("@/components/help/help-icons");
    expect(HELP_ICONS.disclosure.displayName).toBe("ChevronRight");
  });

  it("Related never lists a billing article in any sheet, however deep (RD-A5-98)", async () => {
    const { APP_SHELL_HIDDEN_HELP, webRelatedArticles } =
      await import("@/lib/help/web-catalog");
    // The filter is load-bearing: the billing articles list each other.
    const cancel = helpArticle("cancel-any-time", "web")!;
    expect(webRelatedArticles(cancel, false).map((a) => a.id)).toContain(
      "subscribe-on-iphone",
    );
    expect(webRelatedArticles(cancel, true).map((a) => a.id)).not.toContain(
      "subscribe-on-iphone",
    );

    const hidden: readonly string[] = APP_SHELL_HIDDEN_HELP;
    const seen = new Set<string>();
    const rows = new Set<string>();
    const articleId = () =>
      sheet()!
        .querySelector("[data-help-sheet-article]")!
        .getAttribute("data-help-sheet-article")!;
    const relatedIds = () =>
      [
        ...sheet()!.querySelectorAll(
          "[data-help-sheet-article] [data-help-article-row]",
        ),
      ].map((r) => r.getAttribute("data-help-article-row")!);
    // Every Related row of the open article, then each unseen one in turn.
    async function walk(): Promise<void> {
      const here = articleId();
      seen.add(here);
      for (const id of relatedIds()) rows.add(id);
      for (const id of relatedIds()) {
        if (seen.has(id)) continue;
        await act(async () =>
          sheet()!
            .querySelector<HTMLButtonElement>(
              `[data-help-sheet-article] [data-help-article-row="${id}"]`,
            )!
            .click(),
        );
        await settle();
        await walk();
        await act(async () =>
          sheet()!
            .querySelector<HTMLButtonElement>(
              `button[aria-label="${HELP_COPY.back}"]`,
            )!
            .click(),
        );
        await settle();
        expect(articleId()).toBe(here);
      }
    }
    const starts: [string, CallHelpInput | null][] = [
      ...HELP_CONTEXT_IDS.filter(
        (id) =>
          !HELP_CONTEXTS[id].byCall &&
          HELP_CONTEXTS[id].platforms.includes("web"),
      ).map((id) => [id, null] as [string, null]),
      ...Object.values(CALLS).map(
        (c) => ["workout.call", c] as [string, CallHelpInput],
      ),
    ];
    for (const [context, call] of starts) {
      act(() =>
        root.render(
          <HelpButton
            key={`${context}-${call?.recommendation.action ?? ""}`}
            context={context as never}
            call={call}
          />,
        ),
      );
      await open();
      const first = sheet()!.querySelector<HTMLButtonElement>(
        call ? "[data-help-article-row]" : "[data-help-read-full]",
      )!;
      await act(async () => first.click());
      await settle();
      await walk();
      await act(async () => {
        document.activeElement!.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
      });
      await settle();
    }
    expect(seen.size).toBeGreaterThan(20);
    expect([...rows].filter((id) => hidden.includes(id))).toEqual([]);
    expect([...seen].filter((id) => hidden.includes(id))).toEqual([]);
  });
});
