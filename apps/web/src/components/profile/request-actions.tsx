"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { relationshipAction } from "@/app/(app)/people/actions";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { Button } from "@/components/ui/button";

/**
 * A friend request's Accept and × (Decline) on the desktop side column
 * (design §6.2; `p3w-dProfile-*`). Both are the shipped relationship
 * action: the session decides who accepts, and the username only selects
 * the requester. Accept is the accent-soft pill; × is a 44 px button named
 * "Decline {name}" (design §10). Decline asks nothing (shipped). A refusal
 * shows the shipped message inline; success refreshes the page, so the row
 * and the badges move.
 */
export function RequestActions({
  username,
  name,
}: {
  username: string;
  name: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (op: "accept" | "decline") => {
    setError(null);
    start(async () => {
      const r = await relationshipAction({ op, username });
      if (!r.ok) setError(r.error.message);
    });
  };
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="flex items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant="quiet"
          disabled={pending}
          onClick={() => run("accept")}
          className="bg-accent-soft font-semibold text-accent-text hover:ring-1 hover:ring-accent-edge hover:ring-inset"
        >
          {SOCIAL_COPY.accept}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="quiet"
          disabled={pending}
          aria-label={PROFILE_COPY.declineLabel(name)}
          onClick={() => run("decline")}
          className="text-text-secondary hover:text-foreground"
        >
          <X aria-hidden strokeWidth={2} className="size-[18px]" />
        </Button>
      </span>
      {error ? (
        <span role="alert" className="text-[13px] text-destructive-text">
          {error}
        </span>
      ) : null}
    </span>
  );
}
