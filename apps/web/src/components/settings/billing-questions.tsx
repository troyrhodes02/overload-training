"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Accordion } from "radix-ui";
import { ACCOUNT_ARTICLES } from "@overload/shared/help/articles/account";
import { HELP_COPY } from "@overload/shared/help/copy";
import type { HelpArticle } from "@overload/shared/help/types";
import { LayeredCard } from "@/components/layered/card";

/**
 * The three questions Plan & Billing answers (design §12 CX4; spec RD-A5-27),
 * in the board's order. All three are written to be true in every billing
 * state; the last two are web-only articles (RD-A5-43).
 */
export const BILLING_QUESTION_IDS = [
  "back-to-free",
  "cancel-any-time",
  "subscribe-on-iphone",
] as const;

/**
 * Only the Account and Pro topic file is read here, never the whole
 * catalogue, so Plan & Billing's bundle stays small.
 */
export const BILLING_QUESTIONS: readonly HelpArticle[] =
  BILLING_QUESTION_IDS.map((id) => {
    const article = ACCOUNT_ARTICLES.find((a) => a.id === id);
    if (!article) throw new Error(`Missing help article: ${id}`);
    return article;
  });

/**
 * CX4 Plan & Billing → Questions (Overload 2.0 A5, `p3e-dBilling-*`; A4
 * deferred it, RD-A4-21): a card of three disclosure rows, each opening to
 * its article's summary and Read the guide. Informational only: no price, no
 * action, nothing about the account's plan, so it reads the same in every
 * billing state. Web only (the iPhone board has no Questions block).
 */
export function BillingQuestions() {
  return (
    <LayeredCard className="px-5 pt-4 pb-2" data-billing-questions="">
      <h2 className="pb-1 text-[17px] leading-[22px] font-semibold">
        {HELP_COPY.questions}
      </h2>
      <Accordion.Root type="multiple">
        {BILLING_QUESTIONS.map((q) => (
          <Accordion.Item
            key={q.id}
            value={q.id}
            className="border-t border-edge"
          >
            <Accordion.Header asChild>
              <h3>
                <Accordion.Trigger className="group flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left text-base leading-[22px] text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  {q.title}
                  <ChevronDown
                    aria-hidden
                    strokeWidth={2}
                    className="size-[18px] shrink-0 text-text-secondary transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                  />
                </Accordion.Trigger>
              </h3>
            </Accordion.Header>
            <Accordion.Content className="pb-3.5">
              <p className="text-[15px] leading-[21px] text-text-secondary">
                {q.summary}
              </p>
              <Link
                href={`/you/help/${q.id}`}
                className="mt-2 inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-accent-text hover:underline"
              >
                {HELP_COPY.readGuide}
                <ChevronRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </LayeredCard>
  );
}
