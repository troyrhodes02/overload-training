import { readFileSync } from "node:fs";
import { join } from "node:path";
import { helpArticle } from "@overload/shared/help/catalog";
import {
  CALL_HELP,
  HELP_CONTEXTS,
  HELP_CONTEXT_IDS,
  callHelp,
  callHelpKind,
  type CallHelp,
  type CallHelpInput,
  type CallHelpKind,
} from "@overload/shared/help/contextual";
import {
  literalNumberProblems,
  plainHelpText,
} from "@overload/shared/help/values";
import { PROGRESS_INCREMENT_LBS } from "@overload/shared/progression/config";
import type { RecommendationDto } from "@overload/shared/progression/types";

/**
 * Overload 2.0 A5 (design §12, spec §8.7, §15 `help-contextual.test.ts`;
 * RD-A5-8, RD-A5-9, RD-A5-47, RD-A5-52). The call sheet is `callHelp`
 * (RD-A5-54: the spec's `recommendationHelp`, renamed so the deliberate-
 * absences guard on "recommend" stays as strict as it is).
 */

const call = (
  kind: RecommendationDto["kind"],
  patch: Partial<CallHelpInput> = {},
): CallHelpInput => ({
  recommendation: {
    kind,
    tone: kind === "hold" || kind === "scheduled_deload" ? "quiet" : "strong",
    action: `The ${kind} action as the card says it`,
    evidence: "Top of range 2 sessions running",
  },
  tag: null,
  rirEffect: null,
  repTarget: "6–8",
  when: "next",
  externalLoad: true,
  ...patch,
});

describe("contexts (design §12 CX3)", () => {
  it("every context's article exists on each of its platforms", () => {
    for (const id of HELP_CONTEXT_IDS) {
      const c = HELP_CONTEXTS[id];
      expect(c.platforms.length).toBeGreaterThan(0);
      expect(c.label.length).toBeGreaterThan(0);
      for (const pl of c.platforms) {
        expect([id, pl, helpArticle(c.articleId, pl)?.id]).toEqual([
          id,
          pl,
          c.articleId,
        ]);
      }
    }
  });

  it("every call kind's article exists on both platforms", () => {
    for (const [kind, words] of Object.entries(CALL_HELP)) {
      for (const pl of ["web", "ios"] as const) {
        expect([kind, helpArticle(words.articleId, pl)?.id]).toEqual([
          kind,
          words.articleId,
        ]);
      }
    }
  });

  it("the plan contexts are iPhone-only and the calls depend on the call", () => {
    expect(HELP_CONTEXTS["plan.lockLine"].platforms).toEqual(["ios"]);
    expect(HELP_CONTEXTS["plan.toFinish"].platforms).toEqual(["ios"]);
    expect(HELP_CONTEXTS["workout.call"].byCall).toBe(true);
    expect(HELP_CONTEXTS["exercise.call"].byCall).toBe(true);
  });
});

describe("callHelp (design §12 CX1)", () => {
  it.each<
    [
      string,
      CallHelpInput,
      CallHelpKind,
      string,
      string,
      CallHelp["tag"] | null,
    ]
  >([
    [
      "progress",
      call("progress"),
      "progress",
      `Why +${PROGRESS_INCREMENT_LBS} lb next time?`,
      "how-calls-work",
      "progress",
    ],
    [
      "progress today",
      call("progress", { when: "today" }),
      "progress",
      `Why +${PROGRESS_INCREMENT_LBS} lb today?`,
      "how-calls-work",
      "progress",
    ],
    [
      "bodyweight progress",
      call("progress", { externalLoad: false }),
      "progressBodyweight",
      "Why make it harder next time?",
      "how-calls-work",
      "progress",
    ],
    [
      "released progress",
      call("progress", { rirEffect: "released_stall" }),
      "progressReleased",
      `Why +${PROGRESS_INCREMENT_LBS} lb next time?`,
      "rir-and-calls",
      "progress",
    ],
    [
      "released bodyweight progress",
      call("progress", { rirEffect: "released_stall", externalLoad: false }),
      "progressReleased",
      "Why make it harder next time?",
      "rir-and-calls",
      "progress",
    ],
    [
      "hold",
      call("hold"),
      "hold",
      "Why the same weight?",
      "how-calls-work",
      null,
    ],
    [
      "bodyweight hold",
      call("hold", { externalLoad: false }),
      "hold",
      "Why hold steady?",
      "how-calls-work",
      null,
    ],
    [
      "hold at the limit",
      call("hold", { rirEffect: "held_at_limit" }),
      "holdAtLimit",
      "Why the same weight?",
      "rir-and-calls",
      null,
    ],
    [
      "a stalled hold",
      call("hold", { tag: "stalled" }),
      "holdFlat",
      "Why Hold — trend flat?",
      "hold-trend-flat",
      "holdFlat",
    ],
    [
      "reassess",
      call("reassess"),
      "reassess",
      "Why reassess the weight?",
      "how-calls-work",
      null,
    ],
    [
      "bodyweight reassess",
      call("reassess", { externalLoad: false }),
      "reassess",
      "Why reassess the difficulty?",
      "how-calls-work",
      null,
    ],
    [
      "deload",
      call("deload", { tag: "deload" }),
      "deload",
      "Why Deload?",
      "why-deload",
      "deload",
    ],
    [
      "a scheduled deload",
      call("scheduled_deload"),
      "deloadWeek",
      "Why a deload week?",
      "planned-deload-weeks",
      "deloadWeek",
    ],
  ])("%s", (_name, input, kind, title, articleId, tag) => {
    expect(callHelpKind(input)).toBe(kind);
    const h = callHelp(input);
    expect(h.title).toBe(title);
    expect(h.articleId).toBe(articleId);
    expect(h.tag).toBe(tag);
    expect(h.action).toBe(input.recommendation.action);
    expect(h.evidence).toBe(`${input.recommendation.evidence}.`);
    expect(h.planLine).toBe("Your plan says 6–8 reps.");
    expect(h.steps.length).toBeGreaterThan(0);
    expect(h.steps.length).toBeLessThanOrEqual(2);
  });

  it("keeps evidence verbatim and adds no plan line without a target", () => {
    const h = callHelp(
      call("hold", {
        repTarget: null,
        recommendation: {
          kind: "hold",
          tone: "quiet",
          action: "Stay at 135 lb",
          evidence: "Short of 8 reps on set 2.",
        },
      }),
    );
    expect(h.evidence).toBe("Short of 8 reps on set 2.");
    expect(h.action).toBe("Stay at 135 lb");
    expect(h.planLine).toBeNull();
  });

  it("the Progress and Deload explanations say the count in words, with its unit, never the evidence's", () => {
    for (const kind of ["progress", "deload"] as const) {
      const text = plainHelpText(callHelp(call(kind)).explanation);
      // RD-A5-66: sessions, never a bare "twice" that reads as two sets.
      expect(text).toContain("in two sessions in a row");
      expect(text).not.toMatch(/twice|sessions running/);
    }
  });

  it("Hold — trend flat says the e1RM hasn't gone up and promises no RIR release (R33)", () => {
    const words = CALL_HELP.holdFlat;
    const all = [words.explanation, ...words.steps]
      .map((t) => plainHelpText(t))
      .join(" ");
    expect(all).toContain("hasn't gone up");
    expect(all).not.toMatch(/stayed flat|no longer holds|releases?/);
  });

  it("no sheet text types a rule number", () => {
    for (const words of Object.values(CALL_HELP)) {
      for (const text of [
        words.title,
        words.bodyweightTitle ?? "",
        words.explanation,
        ...words.steps,
      ]) {
        expect([text, literalNumberProblems(text)]).toEqual([text, []]);
      }
    }
  });
});

describe("the sheet loads without the catalogue (RD-A5-52)", () => {
  it("contextual.ts imports neither catalog.ts nor articles/*", () => {
    const source = readFileSync(
      join(
        __dirname,
        "..",
        "..",
        "..",
        "..",
        "packages",
        "shared",
        "src",
        "help",
        "contextual.ts",
      ),
      "utf8",
    );
    const imports = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map(
      (m) => m[1],
    );
    expect(imports.length).toBeGreaterThan(0);
    for (const path of imports) {
      expect(path).not.toMatch(/catalog|articles/);
    }
  });
});
