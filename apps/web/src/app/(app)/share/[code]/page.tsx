import Link from "next/link";
import { Link as LinkIcon } from "lucide-react";
import { Tag } from "@/components/layered/tag";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/data/account";
import { getSharePreview } from "@/lib/sharing/preview";
import { normalizeShareCode } from "@overload/shared/sharing/code";
import { SHARE_COPY, SHARE_KIND_LABEL } from "@overload/shared/sharing/copy";
import { SharedExerciseList } from "@/components/sharing/shared-exercise-list";
import {
  AddToPlanForm,
  RecordWorkoutForm,
} from "@/components/sharing/share-import-forms";
import { AddBlockForm } from "@/components/social/add-block-form";
import { BlockPreview } from "@/components/social/block-preview";

export const metadata = { title: "Shared workout · Overload" };

/**
 * Pitch 27 S2: a share someone sent. Signed out, the proxy sends the visitor
 * to sign in and back here. Reading it writes nothing (RD-7); the two actions
 * are explicit, and each says what it will do.
 */
export default async function SharedWorkoutPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const account = await requireAccount();
  const { code: raw } = await params;
  const code = normalizeShareCode(decodeURIComponent(raw));
  const preview = code ? await getSharePreview(account, code) : null;

  if (!preview || preview.status === "unavailable") {
    return (
      <section className="mx-auto max-w-2xl">
        <div className="layered-card rounded-card p-6 text-center">
          <LinkIcon
            aria-hidden
            className="mx-auto size-5 text-text-secondary"
          />
          <p role="alert" className="mt-3 text-[15px] font-semibold">
            {preview ? SHARE_COPY.unavailable : SHARE_COPY.invalid}
          </p>
          <Button
            asChild
            variant="secondary"
            className="mt-4 h-11 rounded-full"
          >
            <Link href="/share">{SHARE_COPY.openTitle}</Link>
          </Button>
        </div>
      </section>
    );
  }

  const blocked = preview.exercises.some((e) => !e.available);
  return (
    <section className="mx-auto grid max-w-2xl gap-4 pb-20 md:pb-0">
      <header>
        <p className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
          {SHARE_COPY.previewEyebrow}
        </p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="min-w-0 text-[22px] leading-7 font-semibold tracking-[-0.02em]">
            {preview.title}
          </h1>
          <Tag tone="neutral">{SHARE_KIND_LABEL[preview.kind]}</Tag>
        </div>
        <p className="mt-2 text-[14px] leading-5 text-text-secondary">
          {preview.kind === "template"
            ? SHARE_COPY.previewTemplate
            : preview.kind === "structure"
              ? SHARE_COPY.previewStructure
              : SHARE_COPY.previewBlock}
        </p>
        {preview.isOwn ? (
          <p className="mt-1 text-sm text-text-secondary">{SHARE_COPY.own}</p>
        ) : null}
      </header>
      {preview.kind === "block" && preview.block ? (
        <BlockPreview block={preview.block} />
      ) : (
        <SharedExerciseList exercises={preview.exercises} />
      )}
      {preview.kind === "block" ? (
        <AddBlockForm
          code={code!}
          version={preview.version}
          blockedReason={blocked ? SHARE_COPY.exerciseUnavailable : null}
        />
      ) : preview.kind === "template" ? (
        <AddToPlanForm
          code={code!}
          version={preview.version}
          blocks={preview.options.blocks}
          hasCustom={preview.exercises.some((e) => e.custom)}
          blockedReason={blocked ? SHARE_COPY.exerciseUnavailable : null}
        />
      ) : (
        <RecordWorkoutForm
          code={code!}
          version={preview.version}
          gyms={preview.options.gyms}
          today={preview.options.today}
          earliestDate={preview.options.earliestDate}
          blockedReason={blocked ? SHARE_COPY.exerciseUnavailable : null}
        />
      )}
    </section>
  );
}
