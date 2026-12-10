import { Ban, EyeOff, Lock, UserPlus, type LucideIcon } from "lucide-react";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { cn } from "@/lib/utils";

/**
 * Overload 2.0 B — the profile's notes (design §4 "Notes", §6.1, §6.8, §6.9,
 * §10; contract `Note`): the raised surface with a 1 px edge, a leading map
 * icon in `textSecondary` (hidden from assistive technology), `callout`
 * words with the first clause bold. A standing note is a `note` region and
 * is never announced.
 */
export function ProfileNote({
  icon: Icon,
  strong,
  rest,
  className,
  testId,
}: {
  icon: LucideIcon;
  strong?: string;
  rest: string;
  className?: string;
  testId?: string;
}) {
  return (
    <div
      role="note"
      data-testid={testId}
      className={cn(
        "flex items-start gap-2.5 rounded-[14px] bg-surface-raised px-3.5 py-3 text-sm leading-5 text-text-secondary ring-1 ring-edge ring-inset",
        className,
      )}
    >
      <Icon aria-hidden strokeWidth={2} className="mt-0.5 size-4 shrink-0" />
      <p className="min-w-0">
        {strong ? (
          <strong className="font-semibold text-foreground">{strong} </strong>
        ) : null}
        {rest}
      </p>
    </div>
  );
}

/**
 * The owner note (design §6.1; RD-B-18; the icon map's `ownerOnly`): who
 * sees your profile, said once under it.
 */
export function OwnerNote({ className }: { className?: string }) {
  return (
    <ProfileNote
      icon={EyeOff}
      strong={PROFILE_COPY.ownerNote.strong}
      rest={PROFILE_COPY.ownerNote.rest}
      className={className}
      testId="owner-note"
    />
  );
}

/**
 * A person's privacy line (design §6.8; the icon map's `private`): their
 * training stays private, named by the display name as written or
 * `@username` (RD-B-21).
 */
export function PrivacyNote({ name }: { name: string }) {
  const line = PROFILE_COPY.privacyLine(name);
  return <ProfileNote icon={Lock} strong={line.strong} rest={line.rest} />;
}

/**
 * A relationship's note (design §6.9; RD-B-14): an incoming request
 * (`addFriend`) or an account you blocked (`blockedPerson`). Neither says
 * anything about the other account's settings.
 */
export function RelationshipNote({
  kind,
  name,
}: {
  kind: "incoming" | "blocked";
  name: string;
}) {
  if (kind === "incoming") {
    return (
      <ProfileNote icon={UserPlus} rest={PROFILE_COPY.incomingNote(name)} />
    );
  }
  const line = PROFILE_COPY.blockedNote(name);
  return <ProfileNote icon={Ban} strong={line.strong} rest={line.rest} />;
}
