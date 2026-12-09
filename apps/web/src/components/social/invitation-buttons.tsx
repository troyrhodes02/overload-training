"use client";

import { useState, useTransition } from "react";
import {
  declineInvitationAction,
  withdrawInvitationAction,
} from "@/app/(app)/shared/actions";
import { Button } from "@/components/ui/button";
import { SOCIAL_COPY } from "@overload/shared/social/copy";

/** Withdraw (sender, W5) or Decline (recipient, W6). */
export function InvitationButton({
  id,
  op,
}: {
  id: string;
  op: "withdraw" | "decline";
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r =
              op === "withdraw"
                ? await withdrawInvitationAction({ id })
                : await declineInvitationAction({ id });
            if (!r.ok) setError(r.error.message);
          })
        }
      >
        {op === "withdraw" ? SOCIAL_COPY.withdraw : SOCIAL_COPY.decline}
      </Button>
      {error ? (
        <span role="alert" className="text-sm text-destructive-text">
          {error}
        </span>
      ) : null}
    </span>
  );
}
