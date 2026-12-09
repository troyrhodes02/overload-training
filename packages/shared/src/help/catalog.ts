/**
 * The Help catalogue (Overload 2.0 A5, spec §7.2, §8.3, §9; RD-A5-1, RD-A5-2,
 * RD-A5-43). The 62 articles in topic order, the per-platform views every
 * client reads (an article absent on a platform is out of its catalogue,
 * search, topic counts, Related lists and contexts), the suggested
 * questions, and `validateHelpCatalog`, which a unit test runs.
 *
 * This is the module a workout's help sheet loads on demand (RD-A5-52):
 * nothing on the set-entry path imports it.
 */
import { isTourId } from "../tour/tours";
import { ACCOUNT_ARTICLES } from "./articles/account";
import { GETTING_STARTED_ARTICLES } from "./articles/getting-started";
import { GOALS_ARTICLES } from "./articles/goals";
import { LOGGING_ARTICLES } from "./articles/logging";
import { PLANS_ARTICLES } from "./articles/plans";
import { PRIVACY_ARTICLES } from "./articles/privacy";
import { PROGRESS_ARTICLES } from "./articles/progress";
import { SHARING_ARTICLES } from "./articles/sharing";
import { HELP_CONTEXTS, HELP_CONTEXT_IDS } from "./contextual";
import {
  HELP_DESTINATIONS,
  destinationOn,
  destinationParams,
  isHelpDestinationId,
} from "./destinations";
import { articleWords } from "./reading";
import { buildHelpIndex, searchHelp, type HelpIndex } from "./search";
import { HELP_TOPICS } from "./topics";
import { HELP_PLATFORMS, onPlatform } from "./types";
import type {
  HelpArticle,
  HelpBlock,
  HelpPlatform,
  HelpTopicId,
} from "./types";
import {
  HELP_VALUES,
  HELP_VALUE_NAMES,
  helpPlaceholders,
  literalNumberProblems,
  plainHelpText,
} from "./values";

/** Every article, in topic order, then each topic file's order. */
export const HELP_ARTICLES: readonly HelpArticle[] = [
  ...GETTING_STARTED_ARTICLES,
  ...LOGGING_ARTICLES,
  ...PROGRESS_ARTICLES,
  ...PLANS_ARTICLES,
  ...GOALS_ARTICLES,
  ...SHARING_ARTICLES,
  ...ACCOUNT_ARTICLES,
  ...PRIVACY_ARTICLES,
];

const byPlatform: Record<HelpPlatform, readonly HelpArticle[]> = {
  web: HELP_ARTICLES.filter((a) => onPlatform(a, "web")),
  ios: HELP_ARTICLES.filter((a) => onPlatform(a, "ios")),
};

/** The catalogue a platform shows (the public web is "web"). */
export function articlesFor(platform: HelpPlatform): readonly HelpArticle[] {
  return byPlatform[platform];
}

/** The article with `id` on `platform`, or null (unknown, or absent there). */
export function helpArticle(
  id: string,
  platform: HelpPlatform,
): HelpArticle | null {
  return byPlatform[platform].find((a) => a.id === id) ?? null;
}

/** A topic's articles on `platform`, in display order. */
export function articlesInTopic(
  topic: HelpTopicId,
  platform: HelpPlatform,
): readonly HelpArticle[] {
  return byPlatform[platform].filter((a) => a.topic === topic);
}

/** An article's Related list on `platform` (validation keeps it whole). */
export function relatedArticles(
  article: HelpArticle,
  platform: HelpPlatform,
): readonly HelpArticle[] {
  return article.related
    .map((id) => helpArticle(id, platform))
    .filter((a): a is HelpArticle => a !== null);
}

export type HelpSuggestion = {
  /** The chip's words, which fill the search field (RD-A5-6). */
  readonly phrase: string;
  /** The article the phrase must find as its best match. */
  readonly articleId: string;
};

/** The four suggested questions (design §6, spec §9). */
export const HELP_SUGGESTED: readonly HelpSuggestion[] = [
  { phrase: "Why did it say deload?", articleId: "why-deload" },
  { phrase: "What is RIR?", articleId: "what-is-rir" },
  {
    phrase: "Change an exercise after logging",
    articleId: "correct-an-exercise",
  },
  {
    phrase: "Swap today with another day",
    articleId: "swap-or-skip-a-day",
  },
];

const indexes: Partial<Record<HelpPlatform, HelpIndex>> = {};

/** The search index for a platform's catalogue, built once per process. */
export function helpIndexFor(platform: HelpPlatform): HelpIndex {
  const existing = indexes[platform];
  if (existing) return existing;
  const built = buildHelpIndex(byPlatform[platform], platform);
  indexes[platform] = built;
  return built;
}

/** Articles must be re-checked within this many days (RD-A5-24). */
export const HELP_REVIEW_WINDOW_DAYS = 180;

export const HELP_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const HELP_ID_MAX = 64;
export const HELP_TITLE_MAX = 72;
export const HELP_SUMMARY_MAX = 180;
export const HELP_QUESTIONS_MIN = 3;
export const HELP_QUESTIONS_MAX = 6;
export const HELP_RELATED_MIN = 1;
export const HELP_RELATED_MAX = 4;
/** The rendered body's hard limit; about 250 is the aim. */
export const HELP_BODY_WORDS_MAX = 300;

/** Words no Help text may carry (spec §8.3). */
export const HELP_FORBIDDEN: readonly { name: string; re: RegExp }[] = [
  { name: "a dollar sign", re: /\$/ },
  { name: "a monthly price", re: /\/\s?mo\b/i },
  { name: "a yearly price", re: /\/\s?yr\b/i },
  { name: "upgrade now", re: /upgrade now/i },
  { name: "AI", re: /\bAI\b/ },
  { name: "chatbot", re: /chat\s?bot/i },
  { name: "coach", re: /\bcoach/i },
];

/**
 * What an iPhone reader may never see (RD-A5-43, RD-A5-70; 21j RD-15, OD-11):
 * a price, a checkout, or any purchase prompt, by stem so every form of the
 * word is caught ("upgrade", "upgrading", "purchases", "pricing", "buying",
 * "subscription", "subscriber").
 * "No card needed" stays allowed: it describes the trial, not a purchase.
 */
export const IPHONE_BILLING_FORBIDDEN: readonly { name: string; re: RegExp }[] =
  [
    {
      name: "a price",
      re: /\$|\b\d+(\.\d{2})?\s?(\/|per\s)(mo|month|yr|year)\b/i,
    },
    { name: "checkout", re: /check\s?out/i },
    // "subscribe", "subscription", "subscriber" and every other form.
    { name: "subscribe", re: /subscri(b|p)/i },
    { name: "upgrade", re: /\bupgrad/i },
    { name: "purchase", re: /\bpurchas/i },
    { name: "pricing", re: /\bpric/i },
    { name: "buy", re: /\bbuy/i },
  ];

/** Route fragments that would be a purchase path. */
export const PURCHASE_ROUTE =
  /billing|checkout|pricing|subscri|purchase|upgrade/i;

/** Every block's own text, with the platforms it renders on. */
function blockTexts(
  block: HelpBlock,
): { text: string; platforms?: readonly HelpPlatform[] }[] {
  switch (block.type) {
    case "p":
      return [{ text: block.text, platforms: block.platforms }];
    case "h":
      return [{ text: block.text }];
    case "steps":
      return block.items.map((text) => ({ text, platforms: block.platforms }));
    case "callout":
      return [
        ...(block.lead ? [{ text: block.lead }] : []),
        { text: block.text },
      ];
  }
}

/**
 * The text of `article` a reader on `platform` can see: title, summary,
 * questions, synonyms, the body blocks that render there, and the resolved
 * deep-link labels (placeholders filled).
 */
export function visibleTexts(
  article: HelpArticle,
  platform: HelpPlatform,
): string[] {
  const texts = [
    article.title,
    article.summary,
    ...article.questions,
    ...article.synonyms,
  ];
  for (const block of article.body) {
    for (const t of blockTexts(block)) {
      if (!t.platforms || t.platforms.includes(platform)) texts.push(t.text);
    }
  }
  for (const link of article.deepLinks) {
    for (const id of [link.destination, link.fallbackDestination]) {
      if (!id || !isHelpDestinationId(id) || !destinationOn(id, platform)) {
        continue;
      }
      const d = HELP_DESTINATIONS[id];
      const label =
        (id === link.destination ? link.label : link.fallbackLabel) ??
        (d.kind === "route" && platform === "ios" && d.iosLabel
          ? d.iosLabel
          : d.label);
      texts.push(label);
    }
  }
  return texts.map((t) => plainHelpText(t, HELP_VALUES));
}

/**
 * The source strings the literal-number guard reads (spec §8.2): title,
 * summary, questions, body and link labels.
 */
export function numberGuardedTexts(article: HelpArticle): string[] {
  return [
    article.title,
    article.summary,
    ...article.questions,
    ...article.body.flatMap((b) => blockTexts(b).map((t) => t.text)),
    ...article.deepLinks.flatMap((l) =>
      [l.label, l.fallbackLabel].filter((x): x is string => !!x),
    ),
  ];
}

/** Every source string an article authors (for the forbidden-word checks). */
function authoredTexts(article: HelpArticle): string[] {
  return [...numberGuardedTexts(article), ...article.synonyms];
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(date: string): number | null {
  const m = DATE.exec(date);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  return d.getUTCFullYear() === Number(m[1]) &&
    d.getUTCMonth() === Number(m[2]) - 1 &&
    d.getUTCDate() === Number(m[3])
    ? t
    : null;
}

function isOneSentence(s: string): boolean {
  const t = s.trim();
  return /[.?!]$/.test(t) && !/[.?!]\s+[A-Z]/.test(t.slice(0, -1));
}

function hasMarkup(s: string): boolean {
  return s.includes("**") || helpPlaceholders(s).length > 0;
}

/**
 * Every problem with the catalogue (spec §8.3), or an empty list. `today` is
 * the clock the review window is measured from.
 */
export function validateHelpCatalog(
  articles: readonly HelpArticle[] = HELP_ARTICLES,
  today: Date = new Date(),
): string[] {
  const problems: string[] = [];
  const ids = new Map<string, HelpArticle>();
  const titles = new Set<string>();
  const questions = new Map<string, string>();
  const emoji = new RegExp("\\p{Extended_Pictographic}", "u");
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );

  for (const a of articles) {
    const at = `article ${a.id}`;
    if (!HELP_ID_PATTERN.test(a.id) || a.id.length > HELP_ID_MAX) {
      problems.push(`${at}: id must be kebab-case, at most ${HELP_ID_MAX}`);
    }
    if (a.id === "topic") problems.push(`${at}: "topic" is reserved`);
    if (ids.has(a.id)) problems.push(`${at}: duplicate id`);
    ids.set(a.id, a);

    if (a.title.length === 0 || a.title.length > HELP_TITLE_MAX) {
      problems.push(`${at}: title must be 1–${HELP_TITLE_MAX} characters`);
    }
    if (titles.has(a.title)) problems.push(`${at}: duplicate title`);
    titles.add(a.title);
    if (a.summary.length > HELP_SUMMARY_MAX || !isOneSentence(a.summary)) {
      problems.push(
        `${at}: summary must be one sentence, at most ${HELP_SUMMARY_MAX}`,
      );
    }
    for (const s of [a.title, a.summary, ...a.questions]) {
      if (hasMarkup(s))
        problems.push(`${at}: no bold or placeholder in "${s}"`);
    }

    if (!HELP_TOPICS.some((t) => t.id === a.topic)) {
      problems.push(`${at}: unknown topic ${a.topic}`);
    }
    if (
      a.questions.length < HELP_QUESTIONS_MIN ||
      a.questions.length > HELP_QUESTIONS_MAX
    ) {
      problems.push(
        `${at}: ${HELP_QUESTIONS_MIN}–${HELP_QUESTIONS_MAX} questions`,
      );
    }
    for (const q of a.questions) {
      const key = q.trim().toLowerCase();
      const other = questions.get(key);
      if (other !== undefined) {
        problems.push(`${at}: question "${q}" is also ${other}'s`);
      }
      questions.set(key, a.id);
    }
    for (const s of a.synonyms) {
      if (s !== s.toLowerCase()) {
        problems.push(`${at}: synonym "${s}" must be lower-case`);
      }
    }

    if (a.platforms !== undefined) {
      const ok =
        a.platforms.length > 0 &&
        new Set(a.platforms).size === a.platforms.length &&
        a.platforms.every((pl) => HELP_PLATFORMS.includes(pl));
      if (!ok) problems.push(`${at}: platforms must be a subset of web, ios`);
    }

    if (a.tour !== undefined && !isTourId(a.tour)) {
      problems.push(`${at}: unknown tour ${a.tour}`);
    }

    for (const link of a.deepLinks) {
      if (!isHelpDestinationId(link.destination)) {
        problems.push(`${at}: unknown destination ${link.destination}`);
        continue;
      }
      if (destinationParams(link.destination).length > 0) {
        const fb = link.fallbackDestination;
        if (!fb || !isHelpDestinationId(fb)) {
          problems.push(
            `${at}: ${link.destination} takes a parameter and needs a fallback`,
          );
        } else if (destinationParams(fb).length > 0) {
          problems.push(`${at}: fallback ${fb} must take no parameter`);
        } else {
          for (const pl of HELP_PLATFORMS) {
            if (destinationOn(link.destination, pl) !== destinationOn(fb, pl)) {
              problems.push(
                `${at}: fallback ${fb} must exist where ${link.destination} does`,
              );
            }
          }
        }
      } else if (
        link.fallbackDestination !== undefined &&
        !isHelpDestinationId(link.fallbackDestination)
      ) {
        problems.push(`${at}: unknown fallback ${link.fallbackDestination}`);
      }
    }

    for (const text of authoredTexts(a)) {
      for (const name of helpPlaceholders(text)) {
        if (!(HELP_VALUE_NAMES as readonly string[]).includes(name)) {
          problems.push(`${at}: unknown placeholder {{${name}}}`);
        }
      }
      const plain = plainHelpText(text, HELP_VALUES);
      for (const f of HELP_FORBIDDEN) {
        if (f.re.test(plain)) problems.push(`${at}: contains ${f.name}`);
      }
      if (emoji.test(plain)) problems.push(`${at}: contains an emoji`);
    }

    for (const text of numberGuardedTexts(a)) {
      for (const rule of literalNumberProblems(text)) {
        problems.push(`${at}: ${rule} in "${text}"`);
      }
    }

    for (const pl of HELP_PLATFORMS) {
      if (onPlatform(a, pl) && articleWords(a, pl) > HELP_BODY_WORDS_MAX) {
        problems.push(`${at}: body over ${HELP_BODY_WORDS_MAX} words on ${pl}`);
      }
    }

    const reviewed = utcDay(a.lastReviewed);
    if (reviewed === null) {
      problems.push(`${at}: lastReviewed must be a real YYYY-MM-DD date`);
    } else {
      // One day of slack for a clock still on the previous UTC day.
      if (reviewed > todayUtc + DAY_MS) {
        problems.push(`${at}: lastReviewed is in the future`);
      }
      if (todayUtc - reviewed > HELP_REVIEW_WINDOW_DAYS * DAY_MS) {
        problems.push(
          `${at}: last reviewed over ${HELP_REVIEW_WINDOW_DAYS} days ago; review it`,
        );
      }
    }
  }

  for (const a of articles) {
    const at = `article ${a.id}`;
    if (
      a.related.length < HELP_RELATED_MIN ||
      a.related.length > HELP_RELATED_MAX
    ) {
      problems.push(`${at}: ${HELP_RELATED_MIN}–${HELP_RELATED_MAX} related`);
    }
    for (const r of a.related) {
      const target = ids.get(r);
      if (!target) problems.push(`${at}: related ${r} does not exist`);
      else if (r === a.id) problems.push(`${at}: relates to itself`);
      else {
        for (const pl of HELP_PLATFORMS) {
          if (onPlatform(a, pl) && !onPlatform(target, pl)) {
            problems.push(`${at}: related ${r} is not on ${pl}`);
          }
        }
      }
    }
  }

  for (const t of HELP_TOPICS) {
    for (const pl of HELP_PLATFORMS) {
      if (!articles.some((a) => a.topic === t.id && onPlatform(a, pl))) {
        problems.push(`topic ${t.id}: no article on ${pl}`);
      }
    }
  }

  const present = (id: string, pl: HelpPlatform) => {
    const a = ids.get(id);
    return !!a && onPlatform(a, pl);
  };
  for (const s of HELP_SUGGESTED) {
    for (const pl of HELP_PLATFORMS) {
      if (!present(s.articleId, pl)) {
        problems.push(`suggestion "${s.phrase}": ${s.articleId} not on ${pl}`);
      }
    }
  }
  for (const id of HELP_CONTEXT_IDS) {
    const c = HELP_CONTEXTS[id];
    for (const pl of c.platforms) {
      if (!present(c.articleId, pl)) {
        problems.push(`context ${id}: ${c.articleId} not on ${pl}`);
      }
    }
  }

  // The iPhone billing guard (RD-A5-43).
  for (const a of articles.filter((x) => onPlatform(x, "ios"))) {
    for (const text of visibleTexts(a, "ios")) {
      for (const f of IPHONE_BILLING_FORBIDDEN) {
        if (f.re.test(text)) {
          problems.push(`article ${a.id}: iPhone text contains ${f.name}`);
        }
      }
    }
    for (const link of a.deepLinks) {
      for (const id of [link.destination, link.fallbackDestination]) {
        if (!id || !isHelpDestinationId(id)) continue;
        const route = HELP_DESTINATIONS[id].ios;
        if (route !== null && PURCHASE_ROUTE.test(route)) {
          problems.push(`article ${a.id}: ${id} is a purchase path on iPhone`);
        }
      }
    }
  }

  // Search: every chip and every article's first question finds its article.
  // Run only on the real catalogue (a fragment has no meaningful ranking).
  if (articles === HELP_ARTICLES) {
    for (const pl of HELP_PLATFORMS) {
      const index = helpIndexFor(pl);
      for (const s of HELP_SUGGESTED) {
        const best = searchHelp(s.phrase, index).best?.article.id;
        if (best !== s.articleId) {
          problems.push(
            `search (${pl}): "${s.phrase}" finds ${best ?? "no best match"}, not ${s.articleId}`,
          );
        }
      }
      for (const a of byPlatform[pl]) {
        const q = a.questions[0];
        const best = searchHelp(q, index).best?.article.id;
        if (best !== a.id) {
          problems.push(
            `search (${pl}): "${q}" finds ${best ?? "no best match"}, not ${a.id}`,
          );
        }
      }
    }
  }

  return problems;
}
