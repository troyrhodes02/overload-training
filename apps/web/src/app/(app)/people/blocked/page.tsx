import { requireAccount } from "@/lib/data/account";
import { listFriends } from "@/lib/social/friends";
import { PeopleList, PersonRow } from "@/components/social/person-row";
import { RelationshipButton } from "@/components/social/relationship-actions";
import { SOCIAL_COPY } from "@overload/shared/social/copy";

export const metadata = { title: "Blocked · Overload" };

/** Pitch 27B W1: the account's blocks, each with Unblock. */
export default async function BlockedPage() {
  const account = await requireAccount();
  const { blocked } = await listFriends(account);
  return (
    <section className="mx-auto max-w-2xl space-y-6 pb-20 md:pb-0">
      <h1 className="text-2xl font-semibold tracking-tight">
        {SOCIAL_COPY.blocked}
      </h1>
      {blocked.length === 0 ? (
        <p className="text-sm text-muted-foreground">{SOCIAL_COPY.noBlocked}</p>
      ) : (
        <PeopleList>
          {blocked.map((p) => (
            <PersonRow
              key={p.username}
              person={p}
              href={null}
              trailing={
                <RelationshipButton
                  username={p.username}
                  op="unblock"
                  label={SOCIAL_COPY.unblock}
                  size="sm"
                />
              }
            />
          ))}
        </PeopleList>
      )}
    </section>
  );
}
