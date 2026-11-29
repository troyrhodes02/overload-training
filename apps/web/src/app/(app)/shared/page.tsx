import Link from "next/link";
import { Inbox } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireAccount } from "@/lib/data/account";
import { listInvitations } from "@/lib/social/invitations";
import { listShares } from "@/lib/sharing/shares";
import { InvitationButton } from "@/components/social/invitation-buttons";
import { SharedWorkoutsSection } from "@/components/sharing/shared-workouts-section";
import {
  INVITATION_KIND_LABEL,
  INVITATION_STATUS_LABEL,
  SOCIAL_COPY,
  personLabel,
} from "@overload/shared/social/copy";
import type { InvitationSummaryDto } from "@overload/shared/contracts/social";

export const metadata = { title: "Shared · Overload" };

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function Row({
  item,
  direction,
}: {
  item: InvitationSummaryDto;
  direction: "in" | "out";
}) {
  const line = `${INVITATION_KIND_LABEL[item.kind]} · ${item.summary} · ${
    direction === "in"
      ? SOCIAL_COPY.fromLine(personLabel(item.person))
      : SOCIAL_COPY.toLine(personLabel(item.person))
  }`;
  const body = (
    <div className="min-w-0 flex-1">
      <p className="truncate font-medium">{item.title}</p>
      <p className="truncate text-sm text-muted-foreground">{line}</p>
    </div>
  );
  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-3">
      <Inbox aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      {direction === "in" ? (
        <Link
          href={`/shared/${item.id}`}
          className="flex min-w-0 flex-1 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {body}
        </Link>
      ) : (
        body
      )}
      {item.status === "pending" && direction === "in" ? (
        <span className="text-sm text-muted-foreground">
          {dateLabel(item.createdAt)}
        </span>
      ) : (
        <Badge variant={item.status === "pending" ? "default" : "secondary"}>
          {INVITATION_STATUS_LABEL[item.status]}
        </Badge>
      )}
      {direction === "out" && item.status === "pending" ? (
        <InvitationButton id={item.id} op="withdraw" />
      ) : null}
    </li>
  );
}

/** Pitch 27B W5: Shared with me and Shared by me (with 27A's links). */
export default async function SharedPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const account = await requireAccount();
  const [{ incoming, outgoing }, links, sp] = await Promise.all([
    listInvitations(account),
    listShares(account),
    searchParams,
  ]);
  const pending = incoming.filter((i) => i.status === "pending");
  const earlier = incoming.filter((i) => i.status !== "pending");
  return (
    <section className="mx-auto max-w-2xl space-y-6 pb-20 md:pb-0">
      <h1 className="text-2xl font-semibold tracking-tight">Shared</h1>
      <Tabs defaultValue={sp.tab === "by" ? "by" : "with"}>
        <TabsList>
          <TabsTrigger value="with">
            {SOCIAL_COPY.sharedWithMe}
            {pending.length > 0 ? (
              <Badge variant="secondary" className="ml-1 tabular-nums">
                {pending.length}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="by">{SOCIAL_COPY.sharedByMe}</TabsTrigger>
        </TabsList>
        <TabsContent value="with" className="space-y-4 pt-4">
          {incoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {SOCIAL_COPY.nothingShared}
            </p>
          ) : (
            <>
              {pending.length > 0 ? (
                <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                  {pending.map((i) => (
                    <Row key={i.id} item={i} direction="in" />
                  ))}
                </ul>
              ) : null}
              {earlier.length > 0 ? (
                <details className="rounded-xl border border-border bg-card">
                  <summary className="cursor-pointer px-4 py-3 text-sm text-muted-foreground">
                    Earlier
                  </summary>
                  <ul className="divide-y divide-border border-t border-border">
                    {earlier.map((i) => (
                      <Row key={i.id} item={i} direction="in" />
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          )}
        </TabsContent>
        <TabsContent value="by" className="space-y-6 pt-4">
          {outgoing.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {SOCIAL_COPY.nothingSent}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {outgoing.map((i) => (
                <Row key={i.id} item={i} direction="out" />
              ))}
            </ul>
          )}
          <SharedWorkoutsSection shares={links} timeZone={account.timeZone} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
