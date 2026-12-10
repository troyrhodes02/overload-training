import Link from "next/link";
import type { ReactNode } from "react";
import { CircleCheck } from "lucide-react";
import { Button, HIT_AREA_44 } from "@/components/ui/button";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";

/**
 * Pitch 27C RD-20 (design W4): after a shared block is added. Import and
 * Activate stay separate: this says draft, and Activate now opens the same
 * confirmation as anywhere else (passed in as `children`).
 */
export function ImportedBanner({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="imported-banner-title"
      className="layered-card rounded-card p-4"
    >
      <p
        id="imported-banner-title"
        role="status"
        className="flex items-center gap-2 font-semibold"
      >
        <CircleCheck aria-hidden className="size-4 text-progress" />
        {PLAN_LIBRARY_COPY.addedTitle}
      </p>
      <p className="mt-1 text-sm text-text-secondary">
        {PLAN_LIBRARY_COPY.addedBody}
      </p>
      <div className="mt-3 flex flex-wrap items-start gap-2">
        <Button asChild variant="outline" className={`h-9 ${HIT_AREA_44}`}>
          <Link href="/plan">{PLAN_LIBRARY_COPY.viewLibrary}</Link>
        </Button>
        {children}
      </div>
    </section>
  );
}
