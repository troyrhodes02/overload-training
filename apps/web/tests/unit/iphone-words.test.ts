import fs from "node:fs";
import path from "node:path";
import { billingCopy } from "@overload/shared/billing/copy";
import {
  FREE_ALWAYS,
  PLAN_LIST_HEADINGS,
  proFeatures,
} from "@overload/shared/billing/features";
import {
  assertIphoneWords,
  iphoneWordProblems,
  IPHONE_PLAN_STATE_FORBIDDEN,
  IPHONE_PURCHASE_FORBIDDEN,
  type ForbiddenWord,
} from "@overload/shared/billing/iphone-words";
import {
  EXPLORE_PRO,
  LOCK_COPY,
  PLAN_CHECK_COPY,
  PRO_NOTE,
} from "@overload/shared/entitlements/copy";
import type { DisplayState } from "@overload/shared/entitlements/types";
import { SPOTLIGHT_COPY } from "@overload/shared/progression/spotlight-display";
import { IPHONE_BILLING_FORBIDDEN } from "@overload/shared/help/catalog";
import { walkTs, WEB_ROOT } from "../support/code-roots";

/**
 * Overload 2.0 A6 (spec §7.3, §9.3, §15; RD-A6-14, RD-A6-53): the iPhone's
 * purchase-word guard, shared with A5's Help guard, and the narrower
 * plan-state guard.
 */
const refused = (t: string, set: readonly ForbiddenWord[]) =>
  iphoneWordProblems(t, set).length > 0;

const DISPLAY_STATES: readonly DisplayState[] = [
  "free",
  "included",
  "trial",
  "paid_monthly",
  "paid_annual",
  "comp",
  "canceling",
  "grace",
];

describe("the two sets", () => {
  it("A5's IPHONE_BILLING_FORBIDDEN is the same object (one set, RD-A6-14)", () => {
    expect(IPHONE_BILLING_FORBIDDEN).toBe(IPHONE_PURCHASE_FORBIDDEN);
  });

  it("the plan-state set differs only in its subscribe rule", () => {
    expect(IPHONE_PLAN_STATE_FORBIDDEN.map((f) => f.name)).toEqual(
      IPHONE_PURCHASE_FORBIDDEN.map((f) => f.name),
    );
    IPHONE_PLAN_STATE_FORBIDDEN.forEach((f, i) => {
      if (f.name === "subscribe") {
        expect(f).not.toBe(IPHONE_PURCHASE_FORBIDDEN[i]);
      } else {
        expect(f).toBe(IPHONE_PURCHASE_FORBIDDEN[i]);
      }
    });
  });

  it.each([
    "Subscribe to Pro",
    "Upgrade to Pro",
    "$4.99",
    "per month",
    "Buy Pro",
    "4.99/mo",
    "/mo",
    "/yr",
    "9.99 per month",
    "49 per year",
    "Go to checkout",
    "Check out",
    "subscribing",
    "subscribed",
    "subscriber",
    "upgrading",
    "purchases",
    "pricing",
    "prices",
    "buying",
  ])("both sets refuse %p", (t) => {
    expect(refused(t, IPHONE_PURCHASE_FORBIDDEN)).toBe(true);
    expect(refused(t, IPHONE_PLAN_STATE_FORBIDDEN)).toBe(true);
  });

  it.each([
    "Paid subscriptions are temporarily unavailable.",
    "Your subscription ends on Jan 7.",
  ])("the plan-state set lets the noun through: %p", (t) => {
    expect(iphoneWordProblems(t, IPHONE_PLAN_STATE_FORBIDDEN)).toEqual([]);
    // Everywhere else the noun is still refused.
    expect(refused(t, IPHONE_PURCHASE_FORBIDDEN)).toBe(true);
  });

  it.each([
    "No card needed",
    "Renews monthly. Manage or cancel anytime.",
    "Plans and billing are managed on the Overload website.",
    "Log 3 sets per session",
    "Explore Pro",
  ])("neither set refuses %p", (t) => {
    expect(iphoneWordProblems(t, IPHONE_PURCHASE_FORBIDDEN)).toEqual([]);
    expect(iphoneWordProblems(t, IPHONE_PLAN_STATE_FORBIDDEN)).toEqual([]);
  });

  it("assertIphoneWords throws with the rule and the words, and passes clean text", () => {
    expect(() => assertIphoneWords("Upgrade to Pro for $4.99")).toThrow(
      /a price \(“\$”\).*upgrade \(“Upgrad”\)/,
    );
    expect(() => assertIphoneWords("Your subscription ends on Jan 7.")).toThrow(
      /subscribe/,
    );
    expect(() =>
      assertIphoneWords(
        "Your subscription ends on Jan 7.",
        IPHONE_PLAN_STATE_FORBIDDEN,
      ),
    ).not.toThrow();
    expect(() => assertIphoneWords("Logging every set")).not.toThrow();
  });
});

/**
 * The four mobile screen tests' regexes that `assertIphoneWords` replaces
 * (spec §7.3), with the set that replaces each. A check may never get
 * weaker: every word each regex was written for, in every form, is refused
 * by its replacement, and so is every corpus string the old regex refused.
 */
describe("the replaced screen regexes (spec §7.3)", () => {
  const REPLACED: readonly {
    where: string;
    old: RegExp;
    set: readonly ForbiddenWord[];
  }[] = [
    {
      where: "screens.test.tsx (More, then Settings)",
      old: /upgrade|subscribe|buy|price|\$/i,
      set: IPHONE_PURCHASE_FORBIDDEN,
    },
    {
      where: "account-settings.test.tsx (More)",
      old: /subscribe|upgrade|\$/i,
      set: IPHONE_PURCHASE_FORBIDDEN,
    },
    {
      where: "account-settings.test.tsx (Plan & access)",
      old: /\$|price|checkout|subscribe/i,
      set: IPHONE_PLAN_STATE_FORBIDDEN,
    },
    {
      // "Explore Pro" is not a purchase word: that test keeps it as its own
      // assertion beside the scan.
      where: "insights.test.tsx (the workout on Free)",
      old: /Upgrade|Subscribe|\$/,
      set: IPHONE_PURCHASE_FORBIDDEN,
    },
  ];

  /** Every word the old regexes were written for, in its forms and cases. */
  const FORMS = [
    "upgrade",
    "Upgrade",
    "UPGRADE",
    "upgrades",
    "upgraded",
    "upgrading",
    "Upgrade to Pro",
    "subscribe",
    "Subscribe",
    "subscribes",
    "subscribed",
    "subscribing",
    "Subscribe to Pro",
    "buy",
    "Buy",
    "buys",
    "buying",
    "Buy Pro",
    "price",
    "Price",
    "prices",
    "priced",
    "See the price",
    "checkout",
    "Checkout",
    "check out",
    "Check out now",
    "$",
    "$4.99",
    "$49/yr",
    // Inside a word, as the old screen regexes matched (RD-A6-57).
    "overpriced",
    "underpriced",
    "Repriced",
    "Rebuy",
    "preupgrade",
    "pro_upgrade",
  ];

  /** Real words: A6's own iPhone strings and every plan-state sentence. */
  const corpus = [
    ...FORMS,
    ...Object.values(PRO_NOTE).flatMap((n) =>
      n.title ? [n.title, n.message] : [n.message],
    ),
    ...Object.values(LOCK_COPY),
    ...Object.values(PLAN_CHECK_COPY),
    ...proFeatures({ client: "app", planImport: true }),
    ...FREE_ALWAYS,
    ...DISPLAY_STATES.flatMap((s) =>
      Object.values(billingCopy(s, { trialDaysLeft: 9, endsOn: "Jan 7" })),
    ),
  ];

  it.each(REPLACED.map((r) => [r.where, r]))(
    "%s: the replacing set refuses everything the old regex refused",
    (_where, r) => {
      const { old, set } = r as (typeof REPLACED)[number];
      let caught = 0;
      for (const t of corpus) {
        if (old.test(t)) {
          caught += 1;
          expect([t, refused(t, set)]).toEqual([t, true]);
        }
      }
      // The comparison is not vacuous.
      expect(caught).toBeGreaterThan(5);
    },
  );
});

describe("A6's own iPhone-visible words (spec §9.3)", () => {
  it("PRO_NOTE, LOCK_COPY, PLAN_CHECK_COPY, the app's Pro lines and FREE_ALWAYS pass the purchase set", () => {
    const words = [
      ...Object.values(PRO_NOTE).flatMap((n) =>
        n.title ? [n.title, n.message] : [n.message],
      ),
      ...Object.values(LOCK_COPY),
      ...Object.values(PLAN_CHECK_COPY),
      ...proFeatures({ client: "app", planImport: true }),
      ...proFeatures({ client: "app", planImport: false }),
      ...FREE_ALWAYS,
      ...Object.values(PLAN_LIST_HEADINGS),
      // The Spotlight's lines, its Retry hint included (RD-A6-79).
      ...Object.values(SPOTLIGHT_COPY),
    ];
    for (const w of words) expect(() => assertIphoneWords(w)).not.toThrow();
  });

  it.each(DISPLAY_STATES)(
    "billingCopy(%s) passes the plan-state set, with and without dates and days",
    (state) => {
      for (const input of [
        { trialDaysLeft: null, endsOn: null },
        { trialDaysLeft: 9, endsOn: null },
        { trialDaysLeft: null, endsOn: "Jan 7" },
        { trialDaysLeft: 1, endsOn: "December 4, 2026" },
      ]) {
        for (const text of Object.values(billingCopy(state, input))) {
          expect(() =>
            assertIphoneWords(text, IPHONE_PLAN_STATE_FORBIDDEN),
          ).not.toThrow();
        }
      }
    },
  );

  it("EXPLORE_PRO is web-only: nothing in the iPhone app imports it", () => {
    const mobileSrc = path.resolve(WEB_ROOT, "..", "mobile", "src");
    const files = walkTs(mobileSrc);
    expect(files.length).toBeGreaterThan(50);
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      expect([f, /\bEXPLORE_PRO\b/.test(src)]).toEqual([f, false]);
    }
    expect(EXPLORE_PRO).toBe("Explore Pro");
  });
});

describe("matching inside words and joined forms (RD-A6-57)", () => {
  it.each([
    "overpriced",
    "underpriced",
    "Repriced",
    "Rebuy",
    "preupgrade",
    "pro_upgrade",
    "Check-out",
    "check  out",
  ])("refuses %s", (t) => {
    expect(() => assertIphoneWords(t)).toThrow();
  });

  it("lets ordinary words that only contain the letters pass", () => {
    for (const t of ["apricot", "caprice", "Your full history"]) {
      expect(() => assertIphoneWords(t)).not.toThrow();
    }
  });

  it("the plan-state set refuses a hyphenated subscription compound", () => {
    expect(() =>
      assertIphoneWords("subscription-based", IPHONE_PLAN_STATE_FORBIDDEN),
    ).toThrow();
    expect(() =>
      assertIphoneWords(
        "Paid subscriptions are temporarily unavailable.",
        IPHONE_PLAN_STATE_FORBIDDEN,
      ),
    ).not.toThrow();
  });
});
