import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/data/account";
import { listFriends } from "@/lib/social/friends";
import { getMySocial } from "@/lib/social/profiles";
import { PeopleSearch } from "@/components/social/people-search";
import { PeopleList, PersonRow } from "@/components/social/person-row";
import { RelationshipButton } from "@/components/social/relationship-actions";
import { privacyLine, SOCIAL_COPY } from "@overload/shared/social/copy";

export const metadata = { title: "People · Overload" };

/**
 * Pitch 27B W1: my profile card, Find people, requests both ways, friends,
 * and the blocked count. Everything about another account comes from the
 * sanctioned social module (public fields and the relationship only).
 */
export default async function PeoplePage() {
  const account = await requireAccount();
  const [me, lists] = await Promise.all([
    getMySocial(account),
    listFriends(account),
  ]);
  return (
    <section className="mx-auto max-w-2xl space-y-6 pb-20 md:pb-0">
      <h1 className="text-2xl font-semibold tracking-tight">
        {SOCIAL_COPY.people}
      </h1>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
        <div className="min-w-0">
          <p className="truncate font-medium">
            {me.displayName ??
              (me.username ? `@${me.username}` : SOCIAL_COPY.myProfile)}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {me.username ? `@${me.username}` : SOCIAL_COPY.needUsername}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {privacyLine(me.discoverable, me.incomingShares)}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/settings#profile-privacy">
            {SOCIAL_COPY.editProfile}
          </Link>
        </Button>
      </div>
      {/* Pitch 27C RD-15: private by default, so say how to be found. */}
      {!me.discoverable && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          {SOCIAL_COPY.hiddenNotice}{" "}
          <Link
            href="/settings#profile-privacy"
            className="text-primary underline-offset-4 hover:underline"
          >
            {SOCIAL_COPY.turnOnDiscovery}
          </Link>
        </p>
      )}
      <PeopleSearch />
      {lists.incoming.length + lists.outgoing.length > 0 ? (
        <PeopleList title={SOCIAL_COPY.requests}>
          {lists.incoming.map((p) => (
            <PersonRow
              key={p.username}
              person={p}
              trailing={
                <span className="flex shrink-0 gap-1">
                  <RelationshipButton
                    username={p.username}
                    op="accept"
                    label={SOCIAL_COPY.accept}
                    variant="default"
                    size="sm"
                  />
                  <RelationshipButton
                    username={p.username}
                    op="decline"
                    label={SOCIAL_COPY.decline}
                    variant="ghost"
                    size="sm"
                  />
                </span>
              }
            />
          ))}
          {lists.outgoing.map((p) => (
            <PersonRow
              key={p.username}
              person={p}
              trailing={
                <RelationshipButton
                  username={p.username}
                  op="end"
                  label={SOCIAL_COPY.cancelRequest}
                  variant="ghost"
                  size="sm"
                />
              }
            />
          ))}
        </PeopleList>
      ) : null}
      {lists.friends.length > 0 ? (
        <PeopleList title={SOCIAL_COPY.friends}>
          {lists.friends.map((p) => (
            <PersonRow key={p.username} person={p} />
          ))}
        </PeopleList>
      ) : (
        <p className="text-sm text-muted-foreground">{SOCIAL_COPY.noFriends}</p>
      )}
      <Button asChild variant="link" className="px-1">
        <Link href="/people/blocked">
          {SOCIAL_COPY.blocked} · {lists.blocked.length}
        </Link>
      </Button>
    </section>
  );
}
