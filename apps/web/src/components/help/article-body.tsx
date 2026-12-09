import { Fragment } from "react";
import {
  onPlatform,
  type HelpBlock,
  type HelpTone,
} from "@overload/shared/help/types";
import {
  deloadCadenceSegments,
  renderHelpText,
  type HelpSegment,
} from "@overload/shared/help/values";
import { Tag } from "@/components/layered/tag";
import { CallTag } from "@/components/progression/call-tag";

/**
 * The lifter's active block, for the deload callout's personal fact (spec
 * §8.7, RD-A5-21): signed in only, from the account's own plan. The public
 * web never passes one.
 */
export type HelpBlockFact = { everyWeeks: number; blockName: string };

/** Inline help text: plain words with **bold** (the only mark). */
export function Segments({ segments }: { segments: readonly HelpSegment[] }) {
  return (
    <>
      {segments.map((s, i) =>
        s.bold ? (
          <strong key={i} className="font-semibold text-foreground">
            {s.text}
          </strong>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </>
  );
}

/** A help text with its placeholders filled from the shared constants. */
export function HelpText({ text }: { text: string }) {
  return <Segments segments={renderHelpText(text)} />;
}

/**
 * The shipped call tag a callout or the call sheet leads with (design §4
 * state treatments; CX1): words and icon, never colour alone.
 */
export function ToneTag({ tone }: { tone: HelpTone | undefined }) {
  if (tone === "progress") return <CallTag tag="progress" />;
  if (tone === "deload") return <CallTag tag="deload" />;
  if (tone === "holdFlat") return <CallTag tag="stalled" />;
  if (tone === "deloadWeek") return <Tag tone="neutral">Deload week</Tag>;
  return null;
}

/** Numbered steps on raised discs, as an ordered list (design §9, CX1). */
export function HelpSteps({ items }: { items: readonly string[] }) {
  return (
    <ol role="list" className="grid list-none gap-3 p-0">
      {items.map((item, n) => (
        <li key={n} className="flex gap-3">
          <span
            aria-hidden
            className="mt-px grid size-[26px] shrink-0 place-items-center rounded-full bg-surface-raised text-[13px] font-semibold tabular-nums ring-1 ring-edge ring-inset"
          >
            {n + 1}
          </span>
          <span className="min-w-0">
            <HelpText text={item} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * An article's body on the web (spec §7.3; design §9 HC4): paragraphs,
 * sub-headings (real headings, one level under the article title), numbered
 * steps as an ordered list, and callouts as notes led by the shipped call
 * tag. Blocks marked for another platform are left out; the public web is
 * "web". Pure markup: safe in server and client components alike.
 */
export function ArticleBody({
  blocks,
  headingLevel = 2,
  blockFact = null,
}: {
  blocks: readonly HelpBlock[];
  /** The sub-headings' level: 2 under a page's h1, 3 under an h2. */
  headingLevel?: 2 | 3;
  blockFact?: HelpBlockFact | null;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="grid gap-4 text-base leading-6 text-foreground">
      {blocks.map((b, i) => {
        if (b.type === "p") {
          if (!onPlatform(b, "web")) return null;
          return (
            <p key={i}>
              <HelpText text={b.text} />
            </p>
          );
        }
        if (b.type === "h") {
          return (
            <H
              key={i}
              className="-mb-1 pt-1 text-[17px] leading-[22px] font-semibold"
            >
              <HelpText text={b.text} />
            </H>
          );
        }
        if (b.type === "steps") {
          if (!onPlatform(b, "web")) return null;
          return <HelpSteps key={i} items={b.items} />;
        }
        const fact = b.fact === "deloadCadence" ? blockFact : null;
        return (
          <div
            key={i}
            role="note"
            className="layered-panel grid gap-2 rounded-panel p-3.5"
          >
            {b.tone && b.tone !== "note" ? (
              <div>
                <ToneTag tone={b.tone} />
              </div>
            ) : null}
            <p className="text-[15px] leading-[22px] text-text-secondary">
              {b.lead ? (
                <>
                  <strong className="font-semibold text-foreground">
                    <HelpText text={b.lead} />
                  </strong>{" "}
                </>
              ) : null}
              {fact ? (
                <Segments segments={deloadCadenceSegments(fact)} />
              ) : (
                <HelpText text={b.text} />
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}
