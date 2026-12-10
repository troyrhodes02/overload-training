"use client";

import { Button } from "@/components/ui/button";
import { LayeredCard } from "@/components/layered/card";

/**
 * The signed-in fallback for a failure no page handles itself (Overload 2.0
 * A6, spec §10.1 item 12; RD-A6-27): the Layered card with the page's one
 * `h1`, the shipped words, and a primary "Try again". A plan-check failure
 * no longer lands here (spec §6): those pages show their Free parts and the
 * plan-check line instead.
 */
export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="mx-auto w-full max-w-md py-8">
      <LayeredCard className="space-y-2 p-6">
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">
          Something went wrong.
        </h1>
        <p className="text-[15px] leading-[21px] text-text-secondary">
          That wasn&apos;t supposed to happen. Try again.
        </p>
        <div className="pt-2">
          <Button onClick={reset}>Try again</Button>
        </div>
      </LayeredCard>
    </section>
  );
}
