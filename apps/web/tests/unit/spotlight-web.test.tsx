import { renderToStaticMarkup } from "react-dom/server";

/**
 * Overload 2.0 A3 Spotlight on the web (OVE-352; design.md §10.3–§10.4,
 * preview.spotlight.tsx, spec §14, §16): the card renders each state from the
 * server's DTO, is one link to the lift's Exercise history named by the
 * server's sentence, and a Free card has no value, pill, sparkline or call.
 * Also pins the web ring's one-line "86%" (RD-A3-32).
 */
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
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

import {
  SpotlightCard,
  SpotlightSection,
  SpotlightSkeleton,
} from "@/components/today/spotlight";
import { Ring } from "@/components/layered/ring";
import type { SpotlightDto } from "@overload/shared/contracts/views";
import { spotlightSentence } from "@overload/shared/progression/spotlight";

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const PRO: Omit<SpotlightDto, "accessibilityLabel"> = {
  exerciseId: "e-bench",
  exerciseName: "Barbell Bench Press",
  historyHref: "/exercises/e-bench",
  rule: 3,
  source: { kind: "today", dateIso: "2026-12-07", dateLabel: "Dec 7" },
  state: "progress",
  bodyweight: false,
  bestSet: {
    weightLbs: 180,
    reps: 8,
    dateIso: "2026-12-03",
    dateLabel: "Dec 3",
  },
  previousBest: null,
  value: { amount: 228, unit: "lb", caption: "Estimated 1RM" },
  change: { amount: 18, sinceDateIso: "2026-10-19", sinceLabel: "Oct 19" },
  sparkline: [210, 213, 213, 204, 217, 221, 224, 228].map((value, i) => ({
    value,
    scheduledDeload: i === 3,
  })),
  call: {
    tag: "progress",
    recommendation: {
      kind: "progress",
      tone: "strong",
      action: "Try 185 lb today (+5 lb)",
      evidence: "8 reps on every set, 2 sessions running at Northside Strength",
    },
  },
  locked: null,
};

const make = (over: Partial<SpotlightDto> = {}): SpotlightDto => {
  const d = { ...PRO, ...over };
  return { ...d, accessibilityLabel: spotlightSentence(d) };
};

const FREE = make({
  rule: 4,
  state: "free",
  source: { kind: "recent", dateIso: "2026-12-03", dateLabel: "Dec 3" },
  value: null,
  change: null,
  sparkline: null,
  call: null,
  locked: "progression_insights",
});

function card(s: SpotlightDto) {
  return renderToStaticMarkup(<SpotlightCard spotlight={s} />);
}

describe("SpotlightCard", () => {
  it("Pro progress: one link to the history, named by the server's sentence", () => {
    const s = make();
    const html = card(s);
    const links = html.match(/<a /g) ?? [];
    expect(links).toHaveLength(1);
    expect(html).toContain('href="/exercises/e-bench"');
    expect(html).toContain(`aria-label="${s.accessibilityLabel}"`);
    const t = text(html);
    expect(t).toContain("Progress spotlight");
    expect(t).toContain("In today's workout");
    expect(t).toContain("228 lb");
    expect(t).toContain("Estimated 1RM");
    expect(t).toContain("+18 lb since Oct 19");
    expect(t).toContain("Progress");
    expect(t).toContain("Try 185 lb today (+5 lb)");
    expect(t).toContain("Exercise history ›");
    expect(html).toContain('data-testid="spotlight-sparkline"');
    expect(html).toContain('data-points="8"');
    // No page dots (RD-A3-28), no upgrade line.
    expect(html).not.toContain("spotlight-locked");
    expect(html).not.toMatch(/role="tablist"|aria-roledescription="carousel"/);
  });

  it("Hold — trend flat: the neutral pill in words and the stalled tag", () => {
    const t = text(
      card(
        make({
          rule: 1,
          state: "hold_flat",
          change: { ...PRO.change!, amount: 0 },
          call: {
            tag: "stalled",
            recommendation: {
              ...PRO.call!.recommendation!,
              kind: "hold",
              action: "Stay at 60 lb today",
            },
          },
        }),
      ),
    );
    expect(t).toContain("No change since Oct 19");
    expect(t).toContain("Hold — trend flat");
    expect(t).toContain("Stay at 60 lb today");
  });

  it("Deload: the negative pill and the Deload tag", () => {
    const t = text(
      card(
        make({
          rule: 1,
          state: "deload",
          change: { ...PRO.change!, amount: -9 },
          call: {
            tag: "deload",
            recommendation: {
              ...PRO.call!.recommendation!,
              kind: "deload",
              action: "Lower the weight today",
            },
          },
        }),
      ),
    );
    expect(t).toContain("−9 lb since Oct 19");
    expect(t).toContain("Deload");
    expect(t).toContain("Lower the weight today");
  });

  it("New best set: the tag, the set, its date, the previous best and an e1RM pill", () => {
    const t = text(
      card(
        make({
          rule: 2,
          state: "new_best",
          source: {
            kind: "last_workout",
            dateIso: "2026-12-03",
            dateLabel: "Dec 3",
          },
          bestSet: {
            weightLbs: 205,
            reps: 8,
            dateIso: "2026-12-03",
            dateLabel: "Dec 3",
          },
          previousBest: {
            weightLbs: 200,
            reps: 8,
            dateIso: "2026-11-21",
            dateLabel: "Nov 21",
          },
          change: {
            amount: 7,
            sinceDateIso: "2026-10-22",
            sinceLabel: "Oct 22",
          },
        }),
      ),
    );
    expect(t).toContain("From your last workout");
    expect(t).toContain("New best set");
    expect(t).toContain("205 × 8");
    expect(t).toContain("Best set · Dec 3");
    expect(t).toContain("Previous best 200 × 8 · Nov 21");
    expect(t).toContain("e1RM +7 lb since Oct 22");
  });

  it("Not enough history: the name and the one sentence only", () => {
    const html = card(
      make({
        rule: 4,
        state: "insufficient",
        source: { kind: "recent", dateIso: "2026-12-03", dateLabel: "Dec 3" },
        value: null,
        change: null,
        sparkline: null,
        call: null,
      }),
    );
    const t = text(html);
    expect(t).toContain("Last trained Dec 3");
    expect(t).toContain(
      "Log it in one more session and its trend shows up here.",
    );
    expect(html).not.toContain("spotlight-figure");
    expect(html).not.toContain("spotlight-pill");
    expect(html).not.toContain("spotlight-sparkline");
    expect(html).not.toContain("spotlight-call");
  });

  it("Bodyweight: most reps and the reps pill", () => {
    const t = text(
      card(
        make({
          exerciseName: "Pullups",
          bodyweight: true,
          value: { amount: 15, unit: "reps", caption: "Most reps" },
          change: { ...PRO.change!, amount: 3 },
        }),
      ),
    );
    expect(t).toContain("15 reps");
    expect(t).toContain("Most reps");
    expect(t).toContain("+3 reps since Oct 19");
  });

  it("Free bodyweight: the locked line never mentions e1RM", () => {
    const t = text(
      card({
        ...FREE,
        exerciseName: "Pullups",
        bodyweight: true,
        bestSet: {
          weightLbs: null,
          reps: 12,
          dateIso: "2026-12-03",
          dateLabel: "Dec 3",
        },
      }),
    );
    expect(t).toContain("The trend and today's call are part of Pro.");
    expect(t).not.toMatch(/e1RM/);
  });

  it("Free: the best set and the quiet locked line, with no value, pill, sparkline or call", () => {
    const html = card(FREE);
    const t = text(html);
    expect(t).toContain("180 × 8");
    expect(t).toContain("Best set · Dec 3");
    expect(t).toContain("The e1RM trend and today's call are part of Pro.");
    expect(t).toContain("Last trained Dec 3");
    expect(t).not.toContain("In today's workout");
    expect(t).not.toContain("Estimated 1RM");
    expect(html).not.toContain("spotlight-pill");
    expect(html).not.toContain("spotlight-sparkline");
    expect(html).not.toContain("spotlight-call");
    // The card is the one link: the locked line carries no second link.
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(FREE.accessibilityLabel).toBe(
      "Progress spotlight: Barbell Bench Press, best set 180 pounds for 8, December 3. Opens exercise history.",
    );
  });

  it("a machine's link keeps its gym scope", () => {
    expect(card(make({ historyHref: "/exercises/e-bench?gym=g-1" }))).toContain(
      'href="/exercises/e-bench?gym=g-1"',
    );
  });
});

describe("SpotlightSection", () => {
  it("nothing at all with no finished workout", () => {
    expect(renderToStaticMarkup(<SpotlightSection spotlight={null} />)).toBe(
      "",
    );
  });

  it("the failed line with a Retry when the read failed", () => {
    const html = renderToStaticMarkup(
      <SpotlightSection spotlight={undefined} />,
    );
    expect(text(html)).toContain("Progress isn't available right now.");
    expect(html).toMatch(/<button[^>]*>Retry<\/button>/);
    expect(html).toContain('role="alert"');
  });

  it("the label with All exercises, then the card", () => {
    const html = renderToStaticMarkup(<SpotlightSection spotlight={make()} />);
    expect(text(html)).toMatch(/^Progress All exercises ›/);
    expect(html).toContain('href="/history/exercises"');
  });

  it("the loading skeleton is a status in the card's shape", () => {
    const html = renderToStaticMarkup(<SpotlightSkeleton />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading progress"');
  });
});

describe("the web goal ring", () => {
  it("keeps 86% on one line", () => {
    const html = renderToStaticMarkup(
      <Ring value={0.86} label="86%" ariaLabel="Bench: 86% of the goal" />,
    );
    expect(html).toMatch(/whitespace-nowrap[^>]*>86%<\/span>/);
    expect(html).toContain("width:56px");
  });
});
