"use client";

import { useState, useTransition } from "react";
import { Check, Copy } from "lucide-react";
import { revokeShareAction } from "@/app/(app)/share/actions";
import { Tag } from "@/components/layered/tag";
import { Button } from "@/components/ui/button";
import {
  SHARE_COPY,
  SHARE_KIND_LABEL,
  shareExpiryLine,
} from "@overload/shared/sharing/copy";
import type { ShareDto } from "@overload/shared/contracts/sharing";

/**
 * Pitch 27 S4: the account's live share links, in Settings. Copy a link
 * again, or stop sharing it (confirmed inline). No counts of opens or
 * imports: the sender never learns what a recipient did.
 */
export function SharedWorkoutsSection({
  shares,
  timeZone,
}: {
  shares: ShareDto[];
  timeZone: string;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [stopped, setStopped] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const live = shares.filter((s) => !stopped.has(s.id));

  async function copy(s: ShareDto) {
    try {
      await navigator.clipboard.writeText(s.url);
      setCopied(s.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Couldn't copy the link.");
    }
  }

  function stop(id: string) {
    setError(null);
    start(async () => {
      const result = await revokeShareAction({ shareId: id });
      if (result.ok) {
        setStopped((prev) => new Set(prev).add(id));
        setConfirm(null);
      } else setError(result.error.message);
    });
  }

  return (
    <section aria-labelledby="shares-heading" className="space-y-2">
      <h2
        id="shares-heading"
        className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
      >
        {SHARE_COPY.listTitle}
      </h2>
      <p className="px-1 text-[13px] leading-[18px] text-text-secondary">
        {SHARE_COPY.listHelp}
      </p>
      {live.length === 0 ? (
        <p className="px-1 text-[15px] leading-[21px] text-text-secondary">
          {SHARE_COPY.listEmpty}
        </p>
      ) : (
        <ul className="layered-card divide-y divide-edge overflow-hidden rounded-card">
          {live.map((s) => (
            <li key={s.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base leading-[22px] font-semibold">
                      {s.title}
                    </span>
                    <Tag tone="neutral">{SHARE_KIND_LABEL[s.kind]}</Tag>
                  </div>
                  <p className="text-[13px] leading-[18px] text-text-secondary">
                    {shareExpiryLine(s.expiresAt, timeZone)}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => copy(s)}
                  >
                    {copied === s.id ? (
                      <Check aria-hidden />
                    ) : (
                      <Copy aria-hidden />
                    )}
                    <span aria-live="polite">
                      {copied === s.id
                        ? SHARE_COPY.copied
                        : SHARE_COPY.copyLink}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive-text hover:text-destructive-text"
                    onClick={() => setConfirm(s.id)}
                  >
                    {SHARE_COPY.stop}
                  </Button>
                </div>
              </div>
              {confirm === s.id ? (
                <div
                  role="alertdialog"
                  aria-label={SHARE_COPY.stopConfirmTitle}
                  className="layered-panel mt-3 rounded-panel p-3.5 text-[15px] leading-[21px]"
                >
                  {SHARE_COPY.stopConfirmTitle} {SHARE_COPY.stopConfirmBody}
                  <div className="mt-2 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={pending}
                      onClick={() => stop(s.id)}
                    >
                      {SHARE_COPY.stop}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirm(null)}
                    >
                      {SHARE_COPY.keep}
                    </Button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive-text">
          {error}
        </p>
      ) : null}
    </section>
  );
}
