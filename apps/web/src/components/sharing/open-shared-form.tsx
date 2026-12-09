"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseShareInput } from "@overload/shared/sharing/code";
import { SHARE_COPY } from "@overload/shared/sharing/copy";

/**
 * Pitch 27 S3: a pasted link (any host) or a typed code → the share page.
 * Parsing is the shared rule; the server resolves the code itself.
 * Overload 2.0 A4 (design §11): a Layered field and Open, as shipped.
 */
export function OpenSharedForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const code = parseShareInput(value);
    if (!code) {
      setError(true);
      return;
    }
    router.push(`/share/${code}`);
  }

  return (
    <section className="grid gap-3">
      <div className="grid gap-1">
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">
          {SHARE_COPY.openTitle}
        </h1>
        <p className="text-[15px] leading-[21px] text-text-secondary">
          {SHARE_COPY.openHelp}
        </p>
      </div>
      <form
        className="layered-card flex flex-col gap-2 rounded-card p-4 sm:flex-row"
        onSubmit={submit}
        noValidate
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="share-code" className="sr-only">
            {SHARE_COPY.openField}
          </Label>
          <Input
            id="share-code"
            className="h-12 rounded-control bg-surface-raised font-mono tracking-[0.04em]"
            placeholder={SHARE_COPY.openField}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={value}
            aria-invalid={error}
            aria-describedby={error ? "share-code-error" : undefined}
            onChange={(e) => {
              setValue(e.target.value);
              setError(false);
            }}
          />
          {error ? (
            <p
              id="share-code-error"
              role="alert"
              className="text-[13px] leading-[18px] text-destructive-text"
            >
              {SHARE_COPY.openInvalid}
            </p>
          ) : null}
        </div>
        <Button type="submit" className="h-12 rounded-full px-6 sm:self-start">
          {SHARE_COPY.open}
        </Button>
      </form>
    </section>
  );
}
