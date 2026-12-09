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
      "progress on the exercise page (RIR not carried)",
      call("progress", { rirEffect: "unknown" }),
      "progressGeneral",
      `Why +${PROGRESS_INCREMENT_LBS} lb next time?`,
      "how-calls-work",
      "progress",
    ],
    [
      "bodyweight progress on the exercise page",
      call("progress", { rirEffect: "unknown", externalLoad: false }),
      "progressGeneral",
      "Why make it harder next time?",
      "how-calls-work",
      "progress",
    ],
    [
      "hold on the exercise page (RIR not carried)",
      call("hold", { rirEffect: "unknown" }),
      "holdGeneral",
      "Why the same weight?",
      "how-calls-work",
      null,
    ],
    [
      "a stalled hold on the exercise page",
      call("hold", { rirEffect: "unknown", tag: "stalled" }),
      "holdFlat",
      "Why Hold — trend flat?",
      "hold-trend-flat",
      "holdFlat",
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
        words.bodyweightExplanation ?? "",
        ...words.steps,
        ...(words.bodyweightSteps ?? []),
      ]) {
        expect([text, literalNumberProblems(text)]).toEqual([text, []]);
      }
    }
  });
});

describe("a call whose RIR qualifier the screen doesn't carry (RD-A5-109)", () => {
  // The words that would contradict an at-limit or released-by-RIR call.
  const PLAIN_HOLD = /Until then, the weight stays|once you reach the top/;
  const PLAIN_PROGRESS = /Reaching the top of your planned range/;
  const text = (h: CallHelp) =>
    [h.explanation, ...h.steps].map((t) => plainHelpText(t)).join(" ");
  const atLimit = {
    recommendation: {
      kind: "hold" as const,
      tone: "quiet" as const,
      action: "Stay at 185 lb next time",
      evidence: "Top of range, but a set was at 0 RIR",
    },
  };

  it("an exercise-page Hold held at the limit never says the plain Hold's words", () => {
    for (const externalLoad of [true, false]) {
      const h = callHelp(
        call("hold", { ...atLimit, rirEffect: "unknown", externalLoad }),
      );
      expect(text(h)).not.toMatch(PLAIN_HOLD);
      expect(text(h)).toContain("The line above says why.");
    }
  });

  it("an exercise-page Progress released by RIR never says the plain Progress words", () => {
    const h = callHelp(call("progress", { rirEffect: "unknown" }));
    expect(text(h)).not.toMatch(PLAIN_PROGRESS);
    expect(text(h)).toContain("The line above says why.");
  });

  it("the workout card, which carries the qualifier, keeps the precise words", () => {
    const held = callHelp(
      call("hold", { ...atLimit, rirEffect: "held_at_limit" }),
    );
    expect(plainHelpText(held.explanation)).toBe(
      plainHelpText(CALL_HELP.holdAtLimit.explanation),
    );
    expect(held.articleId).toBe("rir-and-calls");
    expect(plainHelpText(callHelp(call("hold")).explanation)).toMatch(
      PLAIN_HOLD,
    );
    expect(
      plainHelpText(
        callHelp(call("progress", { rirEffect: "released_stall" })).explanation,
      ),
    ).toBe(plainHelpText(CALL_HELP.progressReleased.explanation));
  });
});

describe("bodyweight calls speak of reps, never a weight (RD-A5-110)", () => {
  const kinds = Object.keys(CALL_HELP) as CallHelpKind[];
  // One bodyweight call of each recommendation kind and RIR qualifier.
  const bodyweightCalls: CallHelpInput[] = [
    call("progress", { externalLoad: false }),
    call("progress", { externalLoad: false, rirEffect: "released_stall" }),
    call("progress", { externalLoad: false, rirEffect: "unknown" }),
    call("hold", { externalLoad: false }),
    call("hold", { externalLoad: false, rirEffect: "held_at_limit" }),
    call("hold", { externalLoad: false, rirEffect: "unknown" }),
    call("hold", { externalLoad: false, tag: "stalled" }),
    call("reassess", { externalLoad: false }),
    call("deload", { externalLoad: false, tag: "deload" }),
    call("scheduled_deload", { externalLoad: false }),
  ];

  it("covers every kind a bodyweight call can be", () => {
    const covered = new Set(bodyweightCalls.map(callHelpKind));
    // Loaded Progress is the one kind a bodyweight call never is: it is
    // progressBodyweight instead.
    expect(kinds.filter((k) => !covered.has(k))).toEqual(["progress"]);
  });

  it.each(bodyweightCalls.map((c) => [callHelpKind(c), c] as const))(
    "%s: the title, explanation and steps never name a weight or a load",
    (_kind, input) => {
      const h = callHelp(input);
      const all = [h.title, h.explanation, ...h.steps]
        .map((t) => plainHelpText(t))
        .join(" ");
      expect(all).not.toMatch(/weight/i);
      expect(all).not.toMatch(/\blbs?\b/);
    },
  );

  it("the loaded words keep their weight", () => {
    for (const kind of ["hold", "holdAtLimit", "reassess"] as const) {
      expect(plainHelpText(CALL_HELP[kind].explanation)).toMatch(/weight/);
      expect(CALL_HELP[kind].bodyweightExplanation).toBeDefined();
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
