"use client";

import { useState, useTransition, type FormEvent } from "react";
import { updateSocialAction } from "@/app/(app)/people/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { MySocialDto } from "@overload/shared/contracts/social";
import {
  INCOMING_SHARE_POLICIES,
  type IncomingSharePolicyValue,
} from "@overload/shared/enums";
import {
  INCOMING_SHARE_LABEL,
  SOCIAL_COPY,
} from "@overload/shared/social/copy";
import { BIO_MAX, DISPLAY_NAME_MAX } from "@overload/shared/social/limits";
import {
  changedSocialFields,
  socialProfileDraft,
} from "@overload/shared/social/profile-changes";

/** Settings → Profile & privacy (design W3). */
export function PrivacyForm({ initial }: { initial: MySocialDto }) {
  const [displayName, setDisplayName] = useState(initial.displayName ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [discoverable, setDiscoverable] = useState(initial.discoverable);
  const [incoming, setIncoming] = useState<IncomingSharePolicyValue>(
    initial.incomingShares,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string>("");
  const [pending, start] = useTransition();
  // What this form last loaded or saved. A save sends only the fields changed
  // since, so a bio edit here never writes back a privacy choice made on the
  // phone after this page opened (post-TestFlight cleanup).
  const [baseline, setBaseline] = useState(() => socialProfileDraft(initial));

  function submit(e: FormEvent) {
    e.preventDefault();
    setStatus("");
    start(async () => {
      const draft = {
        displayName,
        bio,
        discoverable,
        incomingShares: incoming,
      };
      const r = await updateSocialAction(changedSocialFields(baseline, draft));
      if (r.ok) {
        // Show what is stored now, including a choice made on another device
        // since this page opened, and measure the next save against it.
        const saved = socialProfileDraft(r.data);
        setDisplayName(saved.displayName);
        setBio(saved.bio);
        setDiscoverable(saved.discoverable);
        setIncoming(saved.incomingShares);
        setBaseline(saved);
        setErrors({});
        setStatus(SOCIAL_COPY.saved);
      } else {
        setErrors(r.error.details ?? {});
        setStatus(r.error.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {initial.username ? null : (
        <p className="text-sm text-muted-foreground">
          {SOCIAL_COPY.needUsername}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="social-display-name">{SOCIAL_COPY.displayName}</Label>
        <Input
          id="social-display-name"
          value={displayName}
          maxLength={DISPLAY_NAME_MAX}
          onChange={(e) => setDisplayName(e.target.value)}
          aria-invalid={errors.displayName ? true : undefined}
          aria-describedby={
            errors.displayName ? "social-display-name-error" : undefined
          }
        />
        {errors.displayName ? (
          <p
            id="social-display-name-error"
            className="text-sm text-destructive"
          >
            {errors.displayName}
          </p>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="social-bio">{SOCIAL_COPY.bio}</Label>
        <Textarea
          id="social-bio"
          value={bio}
          maxLength={BIO_MAX}
          onChange={(e) => setBio(e.target.value)}
          aria-invalid={errors.bio ? true : undefined}
          aria-describedby="social-bio-count"
        />
        <p
          id="social-bio-count"
          className="text-right text-xs text-muted-foreground tabular-nums"
        >
          {[...bio].length}/{BIO_MAX}
        </p>
        {errors.bio ? (
          <p className="text-sm text-destructive">{errors.bio}</p>
        ) : null}
      </div>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Label htmlFor="social-discoverable">
            {SOCIAL_COPY.discoverable}
          </Label>
          <p
            id="social-discoverable-help"
            className="text-sm text-muted-foreground"
          >
            {SOCIAL_COPY.discoverableHelp}
          </p>
        </div>
        <Switch
          id="social-discoverable"
          checked={discoverable}
          onCheckedChange={setDiscoverable}
          aria-describedby="social-discoverable-help"
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          {SOCIAL_COPY.incomingShares}
        </legend>
        <RadioGroup
          value={incoming}
          onValueChange={(v) => setIncoming(v as IncomingSharePolicyValue)}
          aria-describedby="social-incoming-help"
        >
          {INCOMING_SHARE_POLICIES.map((v) => (
            <div key={v} className="flex items-center gap-2">
              <RadioGroupItem value={v} id={`social-incoming-${v}`} />
              <Label htmlFor={`social-incoming-${v}`} className="font-normal">
                {INCOMING_SHARE_LABEL[v]}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <p id="social-incoming-help" className="text-sm text-muted-foreground">
          {SOCIAL_COPY.incomingHelp}
        </p>
      </fieldset>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          Save
        </Button>
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-muted-foreground"
        >
          {status}
        </p>
      </div>
    </form>
  );
}
