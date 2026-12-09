"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SPOTLIGHT_COPY } from "@overload/shared/progression/spotlight-display";

/** The failed Spotlight's Retry (RD-A3-36): reads Today again, 44 px tall. */
export function SpotlightRetry() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => router.refresh())}
      className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-[15px] font-semibold text-accent-text hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:text-text-secondary"
    >
      {SPOTLIGHT_COPY.retry}
    </button>
  );
}
