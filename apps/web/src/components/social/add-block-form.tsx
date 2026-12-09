"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  acceptInvitationAction,
  addSharedBlockAction,
} from "@/app/(app)/shared/actions";
import { Button } from "@/components/ui/button";
import { SHARE_COPY } from "@overload/shared/sharing/copy";

function newRequestKey(): string {
  return `web:${crypto.randomUUID()}`;
}

/**
 * Add block to my plan (design W6/W7, RD-9): a link (`code`) or a direct
 * invitation (`invitationId`). One key per rendered form, so a double submit
 * answers with the first draft.
 */
export function AddBlockForm({
  version,
  code,
  invitationId,
  blockedReason,
}: {
  version: string;
  code?: string;
  invitationId?: string;
  blockedReason: string | null;
}) {
  const router = useRouter();
  const [requestKey, setRequestKey] = useState(newRequestKey);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function submit() {
    setError(null);
    start(async () => {
      const r = invitationId
        ? await acceptInvitationAction({
            id: invitationId,
            requestKey,
            body: { version },
          })
        : await addSharedBlockAction({ code: code ?? "", requestKey, version });
      if (r.ok && "mesocycleId" in r.data) {
        router.push(`/plan/${r.data.mesocycleId}?added=1`);
        return;
      }
      if (!r.ok) {
        setError(r.error.message);
        setRequestKey(newRequestKey());
        if (r.error.code === "conflict") router.refresh();
      }
    });
  }
  return (
    <section
      aria-labelledby="add-block-heading"
      className="layered-card rounded-card p-4"
    >
      <h2
        id="add-block-heading"
        className="text-[17px] leading-[22px] font-semibold"
      >
        {SHARE_COPY.addBlock}
      </h2>
      <p className="mt-1 text-sm text-text-secondary">
        {SHARE_COPY.addBlockHelp} {SHARE_COPY.customNote}
      </p>
      {blockedReason ? (
        <p className="mt-3 text-sm text-destructive-text">{blockedReason}</p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive-text">
          {error}
        </p>
      ) : null}
      <Button
        type="button"
        className="mt-4 h-12 w-full rounded-full sm:w-auto sm:px-6"
        disabled={pending || blockedReason !== null}
        onClick={submit}
      >
        {SHARE_COPY.addBlock}
      </Button>
    </section>
  );
}
