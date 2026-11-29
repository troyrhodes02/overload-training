"use client";

import { useEffect, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { searchPeopleAction } from "@/app/(app)/shared/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PersonDto } from "@overload/shared/contracts/social";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { PEOPLE_QUERY_MIN } from "@overload/shared/social/limits";
import { normalizeUsernameQuery } from "@overload/shared/social/validate";
import { PeopleList, PersonRow } from "./person-row";

/**
 * Find people (W1, RD-21): a username prefix, searched on the server after a
 * short pause. `onPick` turns rows into buttons (the Send in Overload picker);
 * without it rows open the profile.
 */
export function PeopleSearch({
  onPick,
  id = "people-q",
}: {
  onPick?: (p: PersonDto) => void;
  id?: string;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PersonDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const query = normalizeUsernameQuery(q);

  // A query too short to search shows no results (derived, not stored).
  const shown = query.length < PEOPLE_QUERY_MIN ? null : results;

  useEffect(() => {
    if (query.length < PEOPLE_QUERY_MIN) return;
    const t = setTimeout(() => {
      start(async () => {
        const r = await searchPeopleAction(query);
        if (r.ok) {
          setResults(r.data.results);
          setError(null);
        } else {
          setError(r.error.message);
        }
      });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{SOCIAL_COPY.findPeople}</Label>
      <div className="relative">
        <Search
          aria-hidden
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          id={id}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={SOCIAL_COPY.searchPlaceholder}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="pl-9"
          aria-describedby={`${id}-status`}
        />
      </div>
      <p
        id={`${id}-status`}
        aria-live="polite"
        className="text-sm text-muted-foreground"
      >
        {error
          ? error
          : query.length < PEOPLE_QUERY_MIN
            ? SOCIAL_COPY.searchHint
            : pending
              ? "Searching…"
              : shown && shown.length === 0
                ? SOCIAL_COPY.noResults
                : ""}
      </p>
      {shown && shown.length > 0 ? (
        <PeopleList>
          {shown.map((p) =>
            onPick ? (
              <li key={p.username}>
                <button
                  type="button"
                  onClick={() => onPick(p)}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {p.displayName ?? `@${p.username}`}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      @{p.username}
                    </span>
                  </span>
                </button>
              </li>
            ) : (
              <PersonRow key={p.username} person={p} />
            ),
          )}
        </PeopleList>
      ) : null}
    </div>
  );
}
