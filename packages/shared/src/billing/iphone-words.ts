/**
 * The words an iPhone reader may never see (Overload 2.0 A6, spec §7.3 and
 * §9.3; RD-A6-14, RD-A6-53). CLAUDE.md: no purchase flow in the app until the
 * store billing path is decided, so nothing on the phone names a price, a
 * checkout or a purchase prompt.
 *
 * Two sets, both matched by stem so every form of a word is caught:
 *
 * - `IPHONE_PURCHASE_FORBIDDEN` applies to every iPhone-visible string. It is
 *   the A5 Help guard (RD-A5-43, RD-A5-70), moved here; `help/catalog.ts`
 *   re-exports this same object as `IPHONE_BILLING_FORBIDDEN`.
 * - `IPHONE_PLAN_STATE_FORBIDDEN` is the same set with one difference: the
 *   nouns "subscription" and "subscriptions" are allowed. It applies only to
 *   the plan-state words `billingCopy` returns for display on iPhone (labels
 *   and explanations), because the approved `p3e-access-*` board draws "Paid
 *   subscriptions are temporarily unavailable." The verb ("subscribe",
 *   "subscribing", "subscribed") stays refused.
 *
 * Pure and display-only: the server never reads these to decide anything.
 */

export type ForbiddenWord = { readonly name: string; readonly re: RegExp };

/**
 * Every iPhone-visible string: a price or a rate, a checkout, or any form of
 * subscribe, upgrade, purchase, price or buy. "No card needed" stays allowed:
 * it describes the trial, not a purchase.
 */
export const IPHONE_PURCHASE_FORBIDDEN: readonly ForbiddenWord[] = [
  {
    name: "a price",
    re: /\$|\b\d+(\.\d{2})?\s?(\/|per\s)(mo|month|yr|year)\b/i,
  },
  // A rate with no number in front ("/mo", "per month"), RD-A6-53.
  {
    name: "a rate",
    re: /\/\s?(mo|month|yr|year)\b|\bper\s(mo|month|yr|year)\b/i,
  },
  { name: "checkout", re: /check[\s-]*out/i },
  // "subscribe", "subscription", "subscriber" and every other form.
  { name: "subscribe", re: /subscri(b|p)/i },
  // Matched anywhere in a word, as the screen checks they replace were
  // ("preupgrade", "Rebuy"), so no check gets weaker (spec §7.3, RD-A6-57).
  { name: "upgrade", re: /upgrad/i },
  { name: "purchase", re: /purchas/i },
  // "pric" anywhere would refuse "apricot" and "caprice"; a word start or a
  // price-changing prefix ("overpriced", "repriced") is refused instead.
  { name: "pricing", re: /(\b|over|under|re)pric/i },
  { name: "buy", re: /buy/i },
];

/**
 * Plan-state words only (`billingCopy` labels and explanations): the purchase
 * set, except that the nouns "subscription" and "subscriptions" pass.
 */
export const IPHONE_PLAN_STATE_FORBIDDEN: readonly ForbiddenWord[] =
  IPHONE_PURCHASE_FORBIDDEN.map((f) =>
    f.name === "subscribe"
      ? {
          name: "subscribe",
          // "subscrib…" always; "subscrip…" unless it is the whole noun.
          // "subscription-based" is refused: the noun must stand alone.
          re: /subscrib|subscrip(?!tions?\b(?!-))/i,
        }
      : f,
  );

/** Each rule `text` breaks, as "<rule> (“<matched words>”)". Empty when clean. */
export function iphoneWordProblems(
  text: string,
  set: readonly ForbiddenWord[] = IPHONE_PURCHASE_FORBIDDEN,
): string[] {
  const problems: string[] = [];
  for (const f of set) {
    const m = f.re.exec(text);
    if (m) problems.push(`${f.name} (“${m[0]}”)`);
  }
  return problems;
}

/**
 * Throws when `text` holds a word from `set`, naming each rule it breaks and
 * the words that broke it. Used by the unit tests on both clients, over A6's
 * own strings and over a screen's rendered text.
 */
export function assertIphoneWords(
  text: string,
  set: readonly ForbiddenWord[] = IPHONE_PURCHASE_FORBIDDEN,
): void {
  const problems = iphoneWordProblems(text, set);
  if (problems.length > 0) {
    throw new Error(
      `iPhone text has a purchase word: ${problems.join(", ")}\nin: ${text}`,
    );
  }
}
