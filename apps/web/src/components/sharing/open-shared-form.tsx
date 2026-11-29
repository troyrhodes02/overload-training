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
    <section className="rounded-xl border border-border bg-card p-4">
      <h1 className="font-semibold">{SHARE_COPY.openTitle}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {SHARE_COPY.openHelp}
      </p>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={submit}
        noValidate
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="share-code" className="sr-only">
            {SHARE_COPY.openField}
          </Label>
          <Input
            id="share-code"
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
              className="text-sm text-destructive"
            >
              {SHARE_COPY.openInvalid}
            </p>
          ) : null}
        </div>
        <Button type="submit" className="sm:self-start">
          {SHARE_COPY.open}
        </Button>
      </form>
    </section>
  );
}
