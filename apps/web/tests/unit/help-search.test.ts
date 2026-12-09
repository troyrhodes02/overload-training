import {
  HELP_ARTICLES,
  HELP_SUGGESTED,
  articlesFor,
  helpIndexFor,
} from "@overload/shared/help/catalog";
import {
  HELP_MAX_RESULTS,
  buildHelpIndex,
  editDistance,
  helpPhraseContains,
  helpTokens,
  normalizeHelpText,
  searchHelp,
  stemHelpToken,
} from "@overload/shared/help/search";
import { HELP_STOPWORDS, HELP_SYNONYMS } from "@overload/shared/help/synonyms";
import type { HelpArticle } from "@overload/shared/help/types";

/**
 * Overload 2.0 A5 (spec §8.4, §15 `help-search.test.ts`; RD-A5-6): search is
 * deterministic, pure TypeScript over the catalogue, with no network.
 */

const web = helpIndexFor("web");
const ios = helpIndexFor("ios");
const ids = (q: string, index = web) =>
  searchHelp(q, index).hits.map((h) => h.article.id);
const best = (q: string, index = web) =>
  searchHelp(q, index).best?.article.id ?? null;

describe("normalization", () => {
  it("folds accents, case, curly quotes, apostrophes and punctuation", () => {
    expect(normalizeHelpText("Café “Didn’t” — swap/skip & Co.")).toBe(
      "cafe didnt swap skip and co",
    );
    expect(normalizeHelpText("What's RÍR?")).toBe("whats rir");
    expect(normalizeHelpText("+5 lb")).toBe("+5 lb");
  });

  it("drops stopwords and stems", () => {
    expect(HELP_STOPWORDS).toContain("the");
    expect(helpTokens("Why can't I swap the exercises after logging?")).toEqual(
      ["cant", "swap", "exercis", "log"],
    );
    expect(
      ["logging", "logged", "swapped", "sets", "class", "running"].map(
        stemHelpToken,
      ),
    ).toEqual(["log", "log", "swap", "set", "class", "run"]);
  });

  it("measures typos with transpositions", () => {
    expect(editDistance("delaod", "deload")).toBe(1);
    expect(editDistance("reserv", "reserve")).toBe(1);
    expect(editDistance("abc", "xyz")).toBe(3);
  });

  it("every synonym group is lower-case and has at least two terms", () => {
    for (const g of HELP_SYNONYMS) {
      expect(g.terms.length).toBeGreaterThanOrEqual(2);
      for (const t of g.terms) expect(t).toBe(t.toLowerCase());
    }
  });
});

describe("the board's queries", () => {
  it.each<[string, string]>([
    ["change exercise after logging", "correct-an-exercise"],
    ["why did it say deload", "why-deload"],
    ["Why did it say Deload?", "why-deload"],
    ["what is rir", "what-is-rir"],
  ])("%j → %s as the best match", (q, id) => {
    expect(best(q)).toBe(id);
    expect(best(q, ios)).toBe(id);
  });

  it("the best match carries highlights inside its summary", () => {
    const r = searchHelp("why did it say deload", web);
    expect(r.best).not.toBeNull();
    const summary = r.best!.article.summary;
    expect(r.best!.highlights.length).toBeGreaterThan(0);
    for (const [s, e] of r.best!.highlights) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(e).toBeLessThanOrEqual(summary.length);
      expect(e).toBeGreaterThan(s);
    }
  });
});

describe("forgiving matches", () => {
  it.each<[string, string]>([
    ["delaod", "why-deload"],
    ["rir in reserv", "what-is-rir"],
  ])("the typo %j still finds %s", (q, id) => {
    expect(ids(q).slice(0, 3)).toContain(id);
  });

  it("a prefix finds results while typing", () => {
    expect(best("corre")).toBe("correct-an-exercise");
  });

  it("the phrase bonus needs whole words (RD-A5-72)", () => {
    // "Overload 2.0" is one token: "2 sessions" never reaches the 2.0 article.
    expect(normalizeHelpText("What's new in Overload 2.0?")).toBe(
      "whats new in overload 2.0",
    );
    expect(normalizeHelpText("2.5 lb. Done.")).toBe("2.5 lb done");
    expect(ids("2 sessions")).not.toContain("whats-new-in-overload-2");
    expect(ids("2 sessions", ios)).not.toContain("whats-new-in-overload-2");
    expect(best("what changed in overload 2.0")).toBe(
      "whats-new-in-overload-2",
    );
    const has = helpPhraseContains;
    expect(has("log a set", "log a set")).toBe(true);
    expect(has("how do i log a set", "log a")).toBe(true);
    // The last word may still be being typed (three letters or more)…
    expect(has("correct an exercise after logging", "corre")).toBe(true);
    // …but never starts inside a word, and an earlier word must be whole.
    expect(has("correct an exercise after logging", "orrect an")).toBe(false);
    expect(has("whats new in overload 2.0", "2")).toBe(false);
    expect(has("logging a set", "log a set")).toBe(false);
    expect(has("catalog", "log")).toBe(false);
  });

  it('"fix wrong exercise" leads to Correct (RD-A5-72)', () => {
    expect(best("fix wrong exercise")).toBe("correct-an-exercise");
    expect(best("fix wrong exercise", ios)).toBe("correct-an-exercise");
  });

  it.each<[string, string]>([
    ["lighter weight", "why-deload"],
    ["one rep max", "how-e1rm-is-estimated"],
  ])("the synonym %j finds %s", (q, id) => {
    expect(best(q)).toBe(id);
  });
});

describe("no results", () => {
  it.each(["", "   ", "the", "?!", "zzqx blorp"])("%j finds nothing", (q) => {
    expect(searchHelp(q, web)).toEqual({ hits: [], best: null });
  });
});

describe("ranking", () => {
  it("never shows more than the cap", () => {
    expect(HELP_MAX_RESULTS).toBe(8);
    for (const q of ["log", "workout", "plan", "set", "weight", "a"]) {
      expect(ids(q).length).toBeLessThanOrEqual(HELP_MAX_RESULTS);
    }
  });

  it("keeps catalogue order on ties and is the same every time", () => {
    const r = searchHelp("log", web);
    for (let i = 1; i < r.hits.length; i++) {
      const [a, b] = [r.hits[i - 1], r.hits[i]];
      expect(a.score).toBeGreaterThanOrEqual(b.score);
      if (a.score === b.score) {
        expect(HELP_ARTICLES.indexOf(a.article)).toBeLessThan(
          HELP_ARTICLES.indexOf(b.article),
        );
      }
    }
    expect(searchHelp("log", web)).toEqual(r);
  });

  it("a tie at the top gives no best match", () => {
    const twin = (id: string): HelpArticle => ({
      ...HELP_ARTICLES[0],
      id,
      title: "Alpha bravo",
      questions: ["alpha bravo"],
    });
    const index = buildHelpIndex([twin("one-a"), twin("two-b")], "web");
    const r = searchHelp("alpha bravo", index);
    expect(r.hits.map((h) => h.article.id)).toEqual(["one-a", "two-b"]);
    expect(r.best).toBeNull();
  });
});

describe("self-retrieval", () => {
  it.each(HELP_SUGGESTED.map((s) => [s.phrase, s.articleId]))(
    "the chip %j finds %s first on both platforms",
    (phrase, id) => {
      expect(best(phrase)).toBe(id);
      expect(best(phrase, ios)).toBe(id);
    },
  );

  it("every article's first question finds it as the best match", () => {
    for (const [platform, index] of [
      ["web", web],
      ["ios", ios],
    ] as const) {
      for (const a of articlesFor(platform)) {
        expect([platform, a.questions[0], best(a.questions[0], index)]).toEqual(
          [platform, a.questions[0], a.id],
        );
      }
    }
  });

  it("the iPhone index holds only iPhone articles", () => {
    const iosIds = articlesFor("ios").map((a) => a.id);
    expect(ios.entries.map((e) => e.article.id)).toEqual(iosIds);
  });
});
