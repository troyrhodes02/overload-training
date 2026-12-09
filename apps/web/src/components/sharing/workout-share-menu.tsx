"use client";

import Link from "next/link";
import { ImageIcon, ListTree, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { useShareWorkout } from "./share-workout-button";

/**
 * Pitch 28 R1 (design §16.2, spec §21.2): one share icon for a finished
 * workout. "Share workout structure" is the unchanged Pitch 27 flow; "Share
 * a set as a card" opens the set picker.
 */
export function WorkoutShareMenu({
  loggedSessionId,
}: {
  loggedSessionId: string;
}) {
  const { create, pending, error, dialog } = useShareWorkout({
    kind: "structure",
    loggedSessionId,
  });
  return (
    <div className="flex flex-col items-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={CARD_COPY.shareIcon}
            aria-description={CARD_COPY.shareIconHint}
            disabled={pending}
          >
            <Share aria-hidden className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={create}>
            <ListTree aria-hidden />
            {CARD_COPY.menuStructure}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/cards/workout/${loggedSessionId}`}>
              <ImageIcon aria-hidden />
              {CARD_COPY.menuSetCard}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error ? (
        <p role="alert" className="mt-1 text-sm text-destructive-text">
          {error}
        </p>
      ) : null}
      {dialog}
    </div>
  );
}
