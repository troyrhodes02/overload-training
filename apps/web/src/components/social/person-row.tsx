import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { PersonDto } from "@overload/shared/contracts/social";
import { relationshipHint } from "@overload/shared/social/copy";

/** A person in a list (design W1): name or @username, then the hint. */
export function PersonRow({
  person,
  trailing,
  href = `/people/${person.username}`,
}: {
  person: PersonDto;
  trailing?: React.ReactNode;
  href?: string | null;
}) {
  const hint = relationshipHint(person.relationship);
  const body = (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium">
        {person.displayName ?? `@${person.username}`}
      </p>
      <p className="truncate text-sm text-muted-foreground">
        @{person.username}
        {hint && person.relationship !== "none" ? ` · ${hint}` : ""}
      </p>
    </div>
  );
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2">
      {href ? (
        <Link
          href={href}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {body}
          {trailing ? null : (
            <ChevronRight
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
        </Link>
      ) : (
        body
      )}
      {trailing}
    </li>
  );
}

export function PeopleList({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      {title ? (
        <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </h2>
      ) : null}
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {children}
      </ul>
    </section>
  );
}
