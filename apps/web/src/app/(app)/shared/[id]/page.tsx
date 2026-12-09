import Link from "next/link";
import { notFound } from "next/navigation";
import { Tag } from "@/components/layered/tag";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/data/account";
import { DomainError } from "@/lib/actions/result";
import { getInvitationPreview } from "@/lib/social/invitations";
import { SharedExerciseList } from "@/components/sharing/shared-exercise-list";
import {
  AddToPlanForm,
  RecordWorkoutForm,
} from "@/components/sharing/share-import-forms";
import { AddBlockForm } from "@/components/social/add-block-form";
import { BlockPreview } from "@/components/social/block-preview";
import { InvitationButton } from "@/components/social/invitation-buttons";
import { RelationshipButton } from "@/components/social/relationship-actions";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import {
  INVITATION_KIND_LABEL,
  SOCIAL_COPY,
  personLabel,
} from "@overload/shared/social/copy";

export const metadata = { title: "Shared with me · Overload" };

const STATE_LINE = {
  accepted: SOCIAL_COPY.invitationAdded,
  declined: SOCIAL_COPY.invitationDeclined,
  withdrawn: SOCIAL_COPY.invitationWithdrawn,
  unavailable: SOCIAL_COPY.invitationUnavailable,
} as const;

/**
 * Pitch 27B W6: one invitation addressed to the acting account. The preview
 * is the frozen snapshot plus the account's own options; accepting reuses
 * 27A's forms (template, structure) or Add block (block). Anyone else gets
 * the not-found page.
 */
export default async function InvitationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const account = await requireAccount();
  const { id } = await params;
  const inv = await getInvitationPreview(account, id).catch((e) => {
    if (e instanceof DomainError && e.code === "not_found") return null;
    throw e;
  });
  if (!inv) notFound();
  const p = inv.preview;
  return (
    <section className="mx-auto grid max-w-2xl gap-4 pb-20 md:pb-0">
      <header>
        <p className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
          {SOCIAL_COPY.sharedWithMe}
        </p>
        {p.status === "live" ? (
          <>
            <div className="mt-1 flex items-center justify-between gap-3">
              <h1 className="min-w-0 text-[22px] leading-7 font-semibold tracking-[-0.02em]">
                {p.title}
              </h1>
              <Tag tone="neutral">{INVITATION_KIND_LABEL[p.kind]}</Tag>
            </div>
            <p className="mt-1 text-[13px] leading-[18px] text-text-secondary">
              {SOCIAL_COPY.fromLine(personLabel(inv.from))}
            </p>
            <p className="mt-2 text-[14px] leading-5 text-text-secondary">
              {p.kind === "template"
                ? SHARE_COPY.previewTemplate
                : p.kind === "structure"
                  ? SHARE_COPY.previewStructure
                  : SHARE_COPY.previewBlock}
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-text-secondary">
            {SOCIAL_COPY.fromLine(personLabel(inv.from))}
          </p>
        )}
      </header>

      {p.status !== "live" ? (
        <div className="space-y-3 layered-card rounded-card p-4">
          <p role="status" className="text-[15px] font-semibold">
            {STATE_LINE[inv.status === "pending" ? "unavailable" : inv.status]}
          </p>
          <Button asChild variant="secondary" className="h-11 rounded-full">
            <Link href="/shared">{SOCIAL_COPY.sharedWithMe}</Link>
          </Button>
        </div>
      ) : (
        <>
          {p.kind === "block" && p.block ? (
            <BlockPreview block={p.block} />
          ) : (
            <SharedExerciseList exercises={p.exercises} />
          )}
          {p.kind === "template" ? (
            <AddToPlanForm
              invitationId={inv.invitationId}
              version={p.version}
              blocks={p.options.blocks}
              hasCustom={p.exercises.some((e) => e.custom)}
              blockedReason={
                p.exercises.some((e) => !e.available)
                  ? SHARE_COPY.exerciseUnavailable
                  : null
              }
            />
          ) : p.kind === "structure" ? (
            <RecordWorkoutForm
              invitationId={inv.invitationId}
              version={p.version}
              gyms={p.options.gyms}
              today={p.options.today}
              earliestDate={p.options.earliestDate}
              blockedReason={
                p.exercises.some((e) => !e.available)
                  ? SHARE_COPY.exerciseUnavailable
                  : null
              }
            />
          ) : (
            <AddBlockForm
              invitationId={inv.invitationId}
              version={p.version}
              blockedReason={
                p.exercises.some((e) => !e.available)
                  ? SHARE_COPY.exerciseUnavailable
                  : null
              }
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Review B1: the sender can always be blocked from here. */}
            <RelationshipButton
              username={inv.from.username}
              op="block"
              variant="ghost"
              label={SOCIAL_COPY.block(inv.from.username)}
              confirm={{
                title: SOCIAL_COPY.blockTitle(inv.from.username),
                body: SOCIAL_COPY.blockBody,
                action: "Block",
              }}
            />
            <InvitationButton id={inv.invitationId} op="decline" />
          </div>
        </>
      )}
    </section>
  );
}
