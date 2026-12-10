import Link from "next/link";
import { Download, Inbox } from "lucide-react";
import {
  GroupedList,
  IconTile,
  ROW_SHELL,
  ROW_TITLE,
  Row,
} from "@/components/layered/grouped-list";
import { SectionLabel } from "@/components/layered/section-label";
import { Tag } from "@/components/layered/tag";
import { cn } from "@/lib/utils";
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
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import type { InvitationSummaryDto } from "@overload/shared/contracts/social";

export const metadata = { title: "Shared · Overload" };

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function InvitationRow({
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
    <>
      <IconTile icon={Inbox} />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className={cn(ROW_TITLE, "truncate")}>{item.title}</span>
        <span className="truncate text-[13px] leading-[18px] text-text-secondary">
          {line}
        </span>
      </span>
    </>
  );
  return (
    <li className={cn(ROW_SHELL, "min-h-16")}>
      {direction === "in" ? (
        <Link
          href={`/shared/${item.id}`}
          className="-my-3 -ml-4 flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 focus-visible:-outline-offset-2"
        >
          {body}
        </Link>
      ) : (
        body
      )}
      {item.status === "pending" && direction === "in" ? (
        <span className="text-[13px] text-text-secondary tabular-nums">
          {dateLabel(item.createdAt)}
        </span>
      ) : (
        <Tag tone={item.status === "pending" ? "accent" : "neutral"}>
          {INVITATION_STATUS_LABEL[item.status]}
        </Tag>
      )}
      {direction === "out" && item.status === "pending" ? (
        <InvitationButton id={item.id} op="withdraw" />
      ) : null}
    </li>
  );
}

const LIST =
  "layered-card divide-y divide-edge overflow-hidden rounded-card p-0 text-card-foreground";
const SEGMENTS =
  "h-11 w-full rounded-control bg-surface-raised p-1 ring-1 ring-edge ring-inset group-data-[orientation=horizontal]/tabs:h-11";
const SEGMENT =
  "min-h-9 rounded-[10px] before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] text-[15px] font-semibold text-text-secondary hover:text-foreground dark:text-text-secondary dark:hover:text-foreground data-[state=active]:bg-surface data-[state=active]:text-foreground data-[state=active]:ring-1 data-[state=active]:ring-edge-strong group-data-[variant=default]/tabs-list:data-[state=active]:shadow-none dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-surface-strong dark:data-[state=active]:text-foreground";

/**
 * Pitch 27B W5: Shared with me and Shared by me (with 27A's links).
 * Overload 2.0 A4 (design §11; RD-A4-24): restyled only, in Layered, and
 * Shared with me gains More ways to share → Open a link or code (`/share`),
 * as on iPhone. What each row says is unchanged.
 */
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
    <section className="mx-auto grid max-w-2xl gap-5 pb-20 md:pb-0">
      <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em]">
        Shared
      </h1>
      <Tabs defaultValue={sp.tab === "by" ? "by" : "with"} className="gap-0">
        <TabsList className={SEGMENTS}>
          <TabsTrigger value="with" className={SEGMENT}>
            {SOCIAL_COPY.sharedWithMe}
            {pending.length > 0 ? (
              <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-soft px-1.5 text-[12px] text-accent-text tabular-nums">
                {pending.length}
              </span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="by" className={SEGMENT}>
            {SOCIAL_COPY.sharedByMe}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="with" className="grid gap-5 pt-5">
          {incoming.length === 0 ? (
            <p className="px-1 text-[15px] leading-[21px] text-text-secondary">
              {SOCIAL_COPY.nothingShared}
            </p>
          ) : (
            <>
              {pending.length > 0 ? (
                <div className="grid gap-1.5">
                  <SectionLabel>Pending</SectionLabel>
                  <ul className={LIST}>
                    {pending.map((i) => (
                      <InvitationRow key={i.id} item={i} direction="in" />
                    ))}
                  </ul>
                </div>
              ) : null}
              {earlier.length > 0 ? (
                <div className="grid gap-1.5">
                  <SectionLabel>Earlier</SectionLabel>
                  <ul className={LIST}>
                    {earlier.map((i) => (
                      <InvitationRow key={i.id} item={i} direction="in" />
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
          <div className="grid gap-1.5">
            <SectionLabel>{SHARE_COPY.moreWays}</SectionLabel>
            <GroupedList>
              <Row
                href="/share"
                lead={<IconTile icon={Download} />}
                title={SHARE_COPY.openLinkOrCode}
                subtitle={SHARE_COPY.openLinkOrCodeHelp}
              />
            </GroupedList>
          </div>
        </TabsContent>
        <TabsContent value="by" className="grid gap-6 pt-5">
          {outgoing.length === 0 ? (
            <p className="px-1 text-[15px] leading-[21px] text-text-secondary">
              {SOCIAL_COPY.nothingSent}
            </p>
          ) : (
            <ul className={LIST}>
              {outgoing.map((i) => (
                <InvitationRow key={i.id} item={i} direction="out" />
              ))}
            </ul>
          )}
          <SharedWorkoutsSection shares={links} timeZone={account.timeZone} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
