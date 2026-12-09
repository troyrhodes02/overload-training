/**
 * Help search (Overload 2.0 A5, spec §8.4; RD-A5-4, RD-A5-5). Deterministic,
 * synchronous and pure: a lifter's words are matched against each article's
 * title, question phrasings, synonyms, summary and body, with fixed
 * stemming, synonym groups and a bounded typo allowance. No AI, no network,
 * no storage and no logging: the words never leave the device.
 *
 * The constants are exported and pinned by tests; tuning one is a reviewed
 * change with the self-retrieval test green (every article's first question
 * finds that article).
 */
import { onPlatform } from "./types";
import type { HelpArticle, HelpBlock, HelpPlatform } from "./types";
import { HELP_STOPWORDS, HELP_SYNONYMS } from "./synonyms";
import { HELP_VALUES, plainHelpText } from "./values";

/** Field weights (spec §8.4 step 4). */
export const HELP_FIELD_WEIGHTS = {
  title: 6,
  questions: 5,
  synonyms: 4,
  summary: 2,
  body: 1,
} as const;

/** Match quality (step 5). */
export const HELP_MATCH_EXACT = 1;
export const HELP_MATCH_PREFIX = 0.8;
export const HELP_MATCH_TYPO = 0.6;
/** The shortest last token that matches as a prefix while typing. */
export const HELP_PREFIX_MIN = 3;
/**
 * Added when the whole query appears in the title or one question, as whole
 * words ("log" earns it from "log a set", never from "logging"; RD-A5-72).
 */
export const HELP_PHRASE_BONUS = 8;
/** The lowest score a result may have (step 6). */
export const HELP_MIN_SCORE = 3;
/** The most results shown. */
export const HELP_MAX_RESULTS = 8;
/** A best match needs this score… (step 7) */
export const HELP_BEST_MIN = 8;
/** …and this lead over the second result. */
export const HELP_BEST_LEAD = 1.25;

const STOPWORDS = new Set(HELP_STOPWORDS);

/** Strips accents without relying on a runtime's Unicode tables. */
function decompose(s: string): string {
  return typeof s.normalize === "function" ? s.normalize("NFKD") : s;
}

/**
 * Step 1: accents stripped, lower-case, curly quotes made straight and then
 * apostrophes dropped ("can't" → "cant"), "&" → "and", everything outside
 * a–z, 0–9 and "+" a space, spaces collapsed. A point between two digits
 * stays, so a decimal is one token ("Overload 2.0" is "2.0", never a "2"
 * that a query like "2 sessions" would match; RD-A5-72).
 */
export function normalizeHelpText(text: string): string {
  return decompose(text)
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/'/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9+.]+/g, " ")
    .replace(/(^|[^0-9])\.+|\.+(?=[^0-9]|$)/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True when `phrase` holds `query` as whole words, except that the last word
 * may still be being typed: like a prefix match (step 5), it may be the start
 * of a word once it has HELP_PREFIX_MIN letters ("corre" earns the bonus from
 * "correct an exercise"; "2" never does from "overload 2.0"; RD-A5-72).
 */
export function helpPhraseContains(phrase: string, query: string): boolean {
  if (` ${phrase} `.includes(` ${query} `)) return true;
  const last = query.slice(query.lastIndexOf(" ") + 1);
  return last.length >= HELP_PREFIX_MIN && ` ${phrase}`.includes(` ${query}`);
}

const VOWELS = new Set(["a", "e", "i", "o", "u"]);

/**
 * Step 2's fixed suffix rule: "ing" or "ed" off a word longer than four
 * letters (then a doubled final consonant collapses: "logged" → "log",
 * "swapping" → "swap"); a plural "s" off a word longer than three ("sets"
 * → "set"); then a final "e" off a word longer than four ("exercises" and
 * "exercise" → "exercis"), so both forms of a word meet.
 */
export function stemHelpToken(token: string): string {
  let t = token;
  let stripped = false;
  if (t.length > 4 && t.endsWith("ing")) {
    t = t.slice(0, -3);
    stripped = true;
  } else if (t.length > 4 && t.endsWith("ed")) {
    t = t.slice(0, -2);
    stripped = true;
  } else if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) {
    t = t.slice(0, -1);
  }
  if (
    stripped &&
    t.length > 3 &&
    t[t.length - 1] === t[t.length - 2] &&
    !VOWELS.has(t[t.length - 1]) &&
    /[a-z]/.test(t[t.length - 1])
  ) {
    t = t.slice(0, -1);
  }
  if (t.length > 4 && t.endsWith("e")) t = t.slice(0, -1);
  return t;
}

/** Normalized, stopwords dropped, stemmed. */
export function helpTokens(text: string): string[] {
  const n = normalizeHelpText(text);
  if (n === "") return [];
  return n
    .split(" ")
    .filter((w) => w !== "" && !STOPWORDS.has(w))
    .map(stemHelpToken);
}

/** A synonym group's terms as token runs, built once. */
const GROUPS: readonly { key: string; runs: readonly string[][] }[] =
  HELP_SYNONYMS.map((g) => ({
    key: `~${g.id}`,
    runs: g.terms.map(helpTokens).filter((r) => r.length > 0),
  }));

/** Where `run` occurs in `tokens`, as start indexes. */
function occurrences(
  tokens: readonly string[],
  run: readonly string[],
): number[] {
  const at: number[] = [];
  for (let i = 0; i + run.length <= tokens.length; i++) {
    if (run.every((t, j) => tokens[i + j] === t)) at.push(i);
  }
  return at;
}

/** The synonym groups a token list mentions, and which tokens mention them. */
function groupMentions(
  tokens: readonly string[],
): { key: string; positions: number[] }[] {
  const out: { key: string; positions: number[] }[] = [];
  for (const g of GROUPS) {
    const positions = new Set<number>();
    for (const run of g.runs) {
      for (const start of occurrences(tokens, run)) {
        for (let j = 0; j < run.length; j++) positions.add(start + j);
      }
    }
    if (positions.size > 0) out.push({ key: g.key, positions: [...positions] });
  }
  return out;
}

type IndexEntry = {
  readonly article: HelpArticle;
  readonly order: number;
  /** Each term (a stemmed word, or "~group") with its best field weight. */
  readonly terms: ReadonlyMap<string, number>;
  /** The normalized title and questions, for the phrase bonus. */
  readonly phrases: readonly string[];
};

export type HelpIndex = {
  readonly platform: HelpPlatform;
  readonly entries: readonly IndexEntry[];
  /** Every word in the index (no group keys), for prefix and typo matches. */
  readonly vocabulary: readonly string[];
};

function blockText(block: HelpBlock, platform: HelpPlatform): string[] {
  switch (block.type) {
    case "p":
      return onPlatform(block, platform) ? [block.text] : [];
    case "h":
      return [block.text];
    case "steps":
      return onPlatform(block, platform) ? [...block.items] : [];
    case "callout":
      return [block.lead ?? "", block.text];
  }
}

/**
 * Step 4: the index for one platform's catalogue, with only the body blocks
 * that render there. Call it with `articlesFor(platform)`; the catalogue
 * memoises one per platform (`helpIndexFor`).
 */
export function buildHelpIndex(
  articles: readonly HelpArticle[],
  platform: HelpPlatform,
): HelpIndex {
  const vocabulary = new Set<string>();
  const entries = articles.map((article, order) => {
    const terms = new Map<string, number>();
    const add = (text: string, weight: number) => {
      const tokens = helpTokens(plainHelpText(text, HELP_VALUES));
      for (const t of tokens) {
        vocabulary.add(t);
        if ((terms.get(t) ?? 0) < weight) terms.set(t, weight);
      }
      for (const { key } of groupMentions(tokens)) {
        if ((terms.get(key) ?? 0) < weight) terms.set(key, weight);
      }
    };
    const w = HELP_FIELD_WEIGHTS;
    add(article.title, w.title);
    article.questions.forEach((q) => add(q, w.questions));
    article.synonyms.forEach((s) => add(s, w.synonyms));
    add(article.summary, w.summary);
    for (const block of article.body) {
      for (const text of blockText(block, platform)) add(text, w.body);
    }
    const phrases = [article.title, ...article.questions].map((t) =>
      normalizeHelpText(plainHelpText(t, HELP_VALUES)),
    );
    return { article, order, terms, phrases };
  });
  return { platform, entries, vocabulary: [...vocabulary] };
}

/** Optimal string alignment distance (Damerau–Levenshtein), capped. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    d.push(new Array<number>(b.length + 1).fill(0));
    d[i][0] = i;
  }
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2][j - 2] + 1);
      }
      d[i][j] = v;
    }
  }
  return d[a.length][b.length];
}

/** The typo allowance for a query token (none under four letters). */
function typoAllowance(token: string): number {
  if (token.length >= 8) return 2;
  if (token.length >= 4) return 1;
  return 0;
}

export type HelpSearchHit = {
  readonly article: HelpArticle;
  readonly score: number;
};

/** A character range [start, end) in the best match's summary. */
export type HelpHighlight = readonly [number, number];

export type HelpSearchResult = {
  /** At most HELP_MAX_RESULTS, best first; ties keep catalogue order. */
  readonly hits: readonly HelpSearchHit[];
  /** The first hit, when it clearly leads (step 7). */
  readonly best: {
    readonly article: HelpArticle;
    readonly highlights: readonly HelpHighlight[];
  } | null;
};

const EMPTY: HelpSearchResult = { hits: [], best: null };

/** Per query token: every term that satisfies it, with its match quality. */
function tokenMatches(
  tokens: readonly string[],
  index: HelpIndex,
): Map<string, number>[] {
  const mentions = groupMentions(tokens);
  return tokens.map((token, i) => {
    const m = new Map<string, number>([[token, HELP_MATCH_EXACT]]);
    for (const g of mentions) {
      if (g.positions.includes(i)) m.set(g.key, HELP_MATCH_EXACT);
    }
    const isLast = i === tokens.length - 1;
    const allowance = typoAllowance(token);
    for (const term of index.vocabulary) {
      if (term === token) continue;
      let q = 0;
      if (isLast && token.length >= HELP_PREFIX_MIN && term.startsWith(token)) {
        q = HELP_MATCH_PREFIX;
      } else if (
        allowance > 0 &&
        editDistance(token, term, allowance) <= allowance
      ) {
        q = HELP_MATCH_TYPO;
      }
      if (q > (m.get(term) ?? 0)) m.set(term, q);
    }
    return m;
  });
}

/** The summary's words that matched, as character ranges (step 8). */
function highlightsFor(
  summary: string,
  matched: ReadonlySet<string>,
): HelpHighlight[] {
  const out: HelpHighlight[] = [];
  const word = /[A-Za-z0-9À-ɏ’'+]+/g;
  let m: RegExpExecArray | null;
  while ((m = word.exec(summary)) !== null) {
    const tokens = helpTokens(m[0]);
    if (tokens.some((t) => matched.has(t))) {
      out.push([m.index, m.index + m[0].length]);
    }
  }
  return out;
}

/**
 * Steps 5 to 9: the articles that match `query`, best first. An empty
 * query (or one of only stopwords) matches nothing; the home screen shows
 * instead.
 */
export function searchHelp(query: string, index: HelpIndex): HelpSearchResult {
  const tokens = helpTokens(query);
  if (tokens.length === 0) return EMPTY;
  const normalized = normalizeHelpText(query);
  const perToken = tokenMatches(tokens, index);

  const scored = index.entries.map((entry) => {
    let sum = 0;
    let covered = 0;
    perToken.forEach((matches) => {
      let best = 0;
      for (const [term, quality] of matches) {
        const weight = entry.terms.get(term);
        if (weight !== undefined && weight * quality > best) {
          best = weight * quality;
        }
      }
      if (best > 0) covered++;
      sum += best;
    });
    const coverage = covered / tokens.length;
    let score = sum * (0.5 + 0.5 * coverage);
    if (
      normalized.length >= HELP_PREFIX_MIN &&
      entry.phrases.some((p) => helpPhraseContains(p, normalized))
    ) {
      score += HELP_PHRASE_BONUS;
    }
    return { entry, score };
  });

  const hits = scored
    .filter((s) => s.score >= HELP_MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.entry.order - b.entry.order)
    .slice(0, HELP_MAX_RESULTS);
  if (hits.length === 0) return EMPTY;

  const [first, second] = hits;
  const leads =
    first.score >= HELP_BEST_MIN &&
    (second === undefined || first.score >= HELP_BEST_LEAD * second.score);

  let best: HelpSearchResult["best"] = null;
  if (leads) {
    const matched = new Set<string>();
    for (const matches of perToken) {
      for (const [term] of matches) {
        if (term.startsWith("~")) {
          const group = GROUPS.find((g) => g.key === term);
          group?.runs.forEach((r) => r.length === 1 && matched.add(r[0]));
        } else if (first.entry.terms.has(term)) {
          matched.add(term);
        }
      }
    }
    best = {
      article: first.entry.article,
      highlights: highlightsFor(first.entry.article.summary, matched),
    };
  }

  return {
    hits: hits.map((h) => ({ article: h.entry.article, score: h.score })),
    best,
  };
}
