import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { CARD_COPY } from "@overload/shared/cards/copy";

/** A record that can't be a card (yet): the design's sentence and a way back. */
export function CardNotice({
  title = CARD_COPY.composerTitle,
  text,
  backHref,
  backLabel,
}: {
  title?: string;
  text: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <section className="space-y-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground"
      >
        <ChevronLeft aria-hidden className="size-4" /> {backLabel}
      </Link>
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
    </section>
  );
}
