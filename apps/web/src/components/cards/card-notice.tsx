import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { LayeredCard } from "@/components/layered/card";
import { BACK_LINK, TITLE } from "./card-classes";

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
    <section className="grid gap-3">
      <div className="grid gap-1">
        <Link href={backHref} className={BACK_LINK}>
          <ChevronLeft aria-hidden className="size-4" /> {backLabel}
        </Link>
        <h1 className={TITLE}>{title}</h1>
      </div>
      <LayeredCard>
        <p className="text-[15px] leading-[21px] text-text-secondary">{text}</p>
      </LayeredCard>
    </section>
  );
}
